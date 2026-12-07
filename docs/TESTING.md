> Updated results: 48 local PixelID tests, 70 PixelOS tests, hosted RLS assertions and six live HTTP denial checks passed. See SHARED-DEPLOYMENT.md. Historical pre-provisioning results below are superseded where indicated.

# Verification record — 2026-11-29

## Executed

- `npm test`: **46 tests passed** (20 validation/SDK-configuration tests; 26 PostgreSQL security tests).
- `npm run build`: TypeScript and Vite production build succeeded. Build chunks split across UI, Motion and Supabase.
- `npm audit --audit-level=low`: **0 known dependency vulnerabilities**, including development tooling, after updating Vite and Vitest. This is not proof of absence of vulnerabilities.
- `deno check supabase/functions/account-action/index.ts`: passed with Deno 2.5.6.
- Browser inspection of the actual unconfigured app: dark sign-in layout, light theme toggle and registration navigation rendered successfully. Authentication is explicitly disabled without configuration. No account or device data is fabricated.

PostgreSQL tests run the actual migration in PGlite, a PostgreSQL WASM runtime. They use restricted anon/authenticated roles and mock **only** the surrounding Supabase auth and storage schemas/functions. They test policy execution, not just SQL text. This does not replace a hosted Supabase integration test.

Covered: every project table has RLS; own vs other-user reads/updates; column-level owner protection; anonymous denial; private profile projection; OAuth-client exclusion from portal tables; stale/revoked sessions; unverified identities; MFA assurance; forged admin metadata; protected roles; developer restrictions; fresh-password requirement for deletion; server-held admin authorization; client achievement and application-write rejection; social opt-in, request, accept and block; block privacy; report escalation denial; social rate limiting; data export isolation; media folder ownership.

SDK tests cover redirect validation/allowlists, cross-origin logout rejection and HTTPS issuer requirements. OIDC's cryptographic transaction handling is delegated to oidc-client-ts and is **not** exercised against a hosted issuer here.

## Not executed / still required

The Playwright suite is written and wired into GitHub Actions but was not executed in this managed preview environment. Its scope is unconfigured shell behaviour at desktop/tablet/mobile widths, not authenticated journeys. Mobile CSS implementation is not a claim of testing on real iOS or Android devices.

No new Supabase project has been provisioned; therefore none of the following is verified live:

- Email signup, delivery, confirmation, resend, recovery and callback handling.
- Wrong/expired/replayed PKCE callback; different-browser email callback behaviour.
- TOTP enrollment, failed code, AAL2 challenge, removal and lost-device recovery.
- WebAuthn/passkey ceremonies and provider redirects on the final domain.
- Refresh expiry, global logout and live session invalidation against actual auth.sessions.
- OAuth server availability, discovery, asymmetric signing, consent, state/nonce/PKCE validation, token exchange, deny and revocation across different origins.
- Hosted Data API grants/RLS, actual Storage MIME/size enforcement and security advisors.
- Deployed Edge Function origin rejection, unverified bearer rejection, moderator isolation, approved developer registration and deletion review requests.
- Legacy account linking, backup restore, rollback and data-ownership preservation.
- Authenticated dashboard accessibility, keyboard/screen-reader navigation, touch usability and real-device performance.
- GitHub Actions/Pages deployment and custom-domain DNS/HTTPS.
- Actual deletion execution: **not implemented**, so it cannot be tested or claimed complete.

## Hosted release gate

Use two disposable staging identities and one restricted admin/developer identity. Never reuse production user data. Verify successful and unsuccessful variants of every supported auth operation and direct API calls that bypass the UI. Confirm policy isolation using actual issued tokens, including revoked sessions, AAL1/AAL2 and third-party client_id claims. Run Supabase security/performance advisors and reconcile every finding. Keep results, test IDs and exact deploy commits in this document before claiming production readiness.
