# Shared PixelID / PixelFlow deployment — 2026-11-29

The user approved sharing the existing free PixelFlow Supabase project after the organisation reached its two-project limit. PixelMail stays separate and unchanged.

## Deployed backend

- Project: `lgnlijjtpwkqoavkddhb` (PixelFlow, Sydney).
- PixelID namespace: 14 `pixelid_*` public tables, private role/restriction/rate-limit tables and controlled RPCs.
- PixelOS: `pixelos_workspaces`, owner-only, verified live sessions required, 8 MB payload limit.
- Edge Function: `pixelid-account-action`, with explicit getUser authentication, live-session/role/fresh-password/MFA checks and exact origin validation.
- All project tables have RLS. Supabase security advisor returned no findings after deployment.
- Existing PixelFlow tables/policies were not changed. Its 20 games and 9 categories remained present. There were no existing shared-project user identities to migrate when this was approved.

This is a shared trust boundary: internal products use the same Supabase email/password identity pool but maintain independent browser sessions. It is **not** a claim that redirect-based SSO is enabled. No tokens are copied between origins, put in URLs or shared with embedded games.

## PixelOS integration

PixelID is a system app and desktop/app-library entry. It opens the native Account settings panel. Users can sign in using shared PixelID credentials, complete TOTP when enrolled, open the PixelID account portal, explicitly save/restore a private cloud workspace and sign out locally. Existing browser files, notes, settings and PixelFlow remain intact. Signup/recovery start at PixelID so PKCE verifiers and callbacks stay on the same origin.

## Settings still requiring dashboard access

The connected Supabase tools support database and Edge deployment but not hosted Auth configuration. Browser sign-in was not completed. Therefore these settings are not reported as applied or tested:

- Hosted minimum password length **7** (the committed config and both UI forms use 7).
- Exact production callback allowlist and PixelID Site URL.
- Production SMTP/email delivery, secure password changes and email verification/recovery journeys.
- Native OAuth server configuration, asymmetric signing keys and registered clients.
- Passkeys and optional Google/GitHub providers.

Do not label the system fully production-ready until these are configured and verified. The OAuth/passkey/provider frontend flags remain off.

## Verification

- PixelID: 48 local automated tests passed; production build passed.
- PixelOS: 70 local automated tests passed; production build passed.
- Live HTTP checks: anonymous private-profile/backup reads denied; public profile projection safely returns an empty result for unavailable profiles; missing/forged bearer and disallowed-origin Edge requests denied.
- Hosted PostgreSQL transaction: owner isolation, cross-user update/insert denial, admin enforcement, OAuth-client exclusion, revoked-session denial, private profile projection and anonymous table denial all passed. Synthetic fixtures rolled back; no test account/password persisted.
- These do not prove email delivery, a signed-token registration/login round trip, OAuth SSO or real-device MFA/passkeys.

## Rollback

Revert the frontend source revision to the last published version. All database additions are namespaced; do not remove existing PixelFlow tables or alter its policies. Preserve any new user data before reverting an additive schema. The previous frontends and current database migration history remain available through their providers.
