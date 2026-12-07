# Current status — 2026-11-29

PixelID's namespaced database and account Edge Function are deployed in the user-approved shared PixelFlow project. PixelMail is unchanged. PixelOS now has a native PixelID account panel, shared-identity sign-in and explicit owner-only cloud backups. See SHARED-DEPLOYMENT.md for evidence and limitations.

## Completed

- Account portal, seven-character form minimum, recovery and TOTP UI, profiles/social/privacy/export schemas and controlled operations.
- Hosted schema/RLS/Edge deployment and successful security advisor check.
- Shared PixelFlow public project configuration wired into PixelID and PixelOS; only publishable keys are used in frontend source.
- PixelOS launcher and account management link; local workspace preserved; explicit save/restore and local signout.
- 48 PixelID tests, 70 PixelOS tests, production builds, live API denial checks and hosted transactional RLS checks passed.

## Pending

- Hosted Auth settings (including the server password minimum), production email delivery/callback configuration and real signup/recovery tests.
- OAuth server, asymmetric signing and registered clients: redirect SSO remains disabled.
- Passkeys and optional provider setup and real-device tests.
- Requested GitHub repository creation: connector cannot create repositories, and GitHub verification was not completed.
- Custom-domain DNS, product migration adapters for PixelArcade/PixelMail, PixelAI private history sync, achievement ingestion, comprehensive admin workflows and deletion execution.

The shared account implementation does not claim cross-domain session sharing or automatically merge any old accounts by email.
