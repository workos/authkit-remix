import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT, type JWK, type KeyLike } from 'jose';
import { verifyAccessToken } from './session.js';

type KeyEntry = {
  kid: string;
  privateKey: KeyLike;
  jwk: JWK;
};

const RSA_KEY_SIZES = [2048, 3072, 4096] as const;

// These tests use the real jose library and a local JWKS server. `session.spec.ts` replaces jose with a mock.
describe('verifyAccessToken with RSA keys of 2048, 3072 and 4096 bits', () => {
  let server: http.Server;
  const rsaSizeKeys = new Map<number, KeyEntry>();

  const ENV_KEYS = ['WORKOS_API_HOSTNAME', 'WORKOS_API_HTTPS', 'WORKOS_API_PORT'] as const;
  let originalEnv: Record<string, string | undefined>;

  // The timeout gives time to make the 3072-bit and 4096-bit RSA keys on a slow machine.
  beforeAll(async () => {
    originalEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

    // The JWKS has all of the keys at the same time, as it has the old key and the new key when an environment
    // moves to a larger RSA key.
    for (const bits of RSA_KEY_SIZES) {
      const kid = `kid-rs256-${bits}`;
      const { privateKey, publicKey } = await generateKeyPair('RS256', { modulusLength: bits });
      rsaSizeKeys.set(bits, {
        kid,
        privateKey,
        jwk: { ...(await exportJWK(publicKey)), kid, alg: 'RS256', use: 'sig' },
      });
    }

    server = http.createServer((req, res) => {
      if (req.url === `/sso/jwks/${process.env.WORKOS_CLIENT_ID}`) {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ keys: Array.from(rsaSizeKeys.values(), (e) => e.jwk) }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const port = await new Promise<number>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port));
    });

    process.env.WORKOS_API_HOSTNAME = '127.0.0.1';
    process.env.WORKOS_API_HTTPS = 'false';
    process.env.WORKOS_API_PORT = String(port);
  }, 60_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      // jose keeps its connection to the server open. Without this call, `close` waits for the keep-alive timeout.
      server.closeAllConnections();
    });
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    }
  });

  async function signUserToken(entry: KeyEntry) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ sid: 'session_123', auth_time: now })
      .setProtectedHeader({ alg: 'RS256', kid: entry.kid })
      .setSubject('user_123')
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(entry.privateKey);
  }

  it.each(RSA_KEY_SIZES)('accepts an RS256 token signed by a %i-bit RSA key', async (bits) => {
    const entry = rsaSizeKeys.get(bits)!;
    // The modulus in the JWKS has the size under test, not the 2048-bit default of jose.
    expect(Buffer.from(entry.jwk.n!, 'base64url').length * 8).toBe(bits);

    const token = await signUserToken(entry);

    await expect(verifyAccessToken(token)).resolves.toBe(true);
  });

  it.each(RSA_KEY_SIZES)('rejects an RS256 token of a %i-bit RSA key when the signature changes', async (bits) => {
    const token = await signUserToken(rsaSizeKeys.get(bits)!);
    const [header, payload, signature] = token.split('.');
    const changedToken = `${header}.${payload}.${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;

    await expect(verifyAccessToken(changedToken)).resolves.toBe(false);
  });

  it('rejects a token whose key is not in the JWKS', async () => {
    const { privateKey } = await generateKeyPair('RS256', { modulusLength: 3072 });
    const token = await signUserToken({ kid: 'kid-not-in-jwks', privateKey, jwk: {} });

    await expect(verifyAccessToken(token)).resolves.toBe(false);
  });
});
