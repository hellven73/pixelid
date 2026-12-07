# Existing ecosystem audit — 2026-11-29

Read-only inspection. No existing production accounts or source files were modified.

| Product | Evidence inspected | Existing architecture | PixelID status |
|---|---|---|---|
| PixelArcade | `hellven73/pixel` main `2198af831bc5036503400a41a884e16abeac8940`, its site archive; `hellven73/pixel-portal` server.mjs, arcade-runtime.mjs and release instructions | Portal uses Node SQLite users, scrypt passwords and HttpOnly cookie sessions; arcade has a bundled backend and separate account/progress tables | Legacy adapter and backup/restore rehearsal required; login unchanged |
| PixelAI | `hellven73/pixel/pixelai/{state,app,transport}.js` | Frontend and worker code in the main Pixel repository; state.js persists browser-local conversations/settings | No conversation upload or account migration performed |
| PixelMail | `hellven73/pixelmail` main `83a52a611a06a837f7d7a28c060eb23e4bee0a55`, app.js, config.js, signup Edge Function and migrations; read-only public table schema | Supabase project `ghfhmdejkqkcitzdyepj`; internal `username@pixelmail.invalid` login, custom registration endpoint; profiles and mailbox with RLS | Existing users and mail preserved. Recovery-capable PixelID account must be explicitly linked with dual ownership proof |
| PixelOS | Accessible repository inventory and direct lookup of `hellven73/pixelos` | Repository not accessible through the current connection (404); no claim that it does not exist | Cannot inspect or safely integrate until repository access is available |
| PixelFlow | User-described future product | No accessible implementation audited | SDK can be adapted after app registration |

The Supabase inventory contained one project named PixelMail in the organisation Pixel. Only schema/count metadata was needed for this audit; mailbox contents and account secrets were not read.

## Migration contract

1. Make and restore a consistent backup of the legacy database and storage. Production operators retain sensitive backups in controlled storage, not this source repository.
2. Keep the legacy login working. Add PixelID behind a feature flag in staging.
3. On the legacy backend, require a recent authenticated legacy session, CSRF protection and the appropriate password/MFA reauthentication.
4. Begin PixelID OIDC with PKCE, state and nonce bound to that server session. Validate issuer, audience, expiration, signature and nonce on return.
5. Create a one-to-one mapping from `(legacy_application, legacy_user_id)` to the verified PixelID `sub` in a transaction with uniqueness constraints. Do not match by email or username.
6. Require confirmation listing the exact data to be linked. Preserve record ownership through the legacy ID mapping. Never copy legacy password hashes into PixelID.
7. If a central connection receipt is needed, submit it through a separately authorised application backend. The browser cannot write `pixelid_connected_accounts`.
8. Revoke either side, duplicate links, replayed callbacks, preexisting sessions and recovery failure must be exercised before rollout.
9. Integrate account deletion and export across products before offering irreversible global deletion.

**No production linking adapter has been deployed.** This document is the contract for implementing them, not evidence that the migration is complete.
