# Changelog

## [0.18.0](https://github.com/workos/authkit-remix/compare/v0.17.0...v0.18.0) (2026-12-18)


### ⚠ BREAKING CHANGES

* getSignInUrl/getSignUpUrl return { url, headers }; callers must forward the headers. Deploy initiation and callback together.

### Features

* use Node 24 for npm 11+ (required by Trusted Publishers) ([#85](https://github.com/workos/authkit-remix/issues/85)) ([f762e67](https://github.com/workos/authkit-remix/commit/f762e67ee2c1a0dd8b191b68f28fbfb65733cabf))


### Bug Fixes

* bind Remix sign-in callbacks to browser-held PKCE ([#93](https://github.com/workos/authkit-remix/issues/93)) ([157696b](https://github.com/workos/authkit-remix/commit/157696bb236f42cfb8a848625bec8f5a395f52f1))
* keep session material out of switchToOrganization action data ([#92](https://github.com/workos/authkit-remix/issues/92)) ([91eb7fa](https://github.com/workos/authkit-remix/commit/91eb7fa8183f604642b3f10789bb15b8ad112a6b))
* Preserve session on transient refresh failures ([#88](https://github.com/workos/authkit-remix/issues/88)) ([5587f69](https://github.com/workos/authkit-remix/commit/5587f69c2e5e28eb0f905b9d5d90072324ed7dba))
* **session:** Reject non-user access tokens in session cookies ([#95](https://github.com/workos/authkit-remix/issues/95)) ([c7449a1](https://github.com/workos/authkit-remix/commit/c7449a128a7393e9f20fd57b9233c19539725536))
