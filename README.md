# PixelID

**One account. Everything Pixel.**

React + TypeScript account portal, Supabase Auth/PostgreSQL schema, Edge Function and a reusable OIDC integration SDK. Configured for the user-approved shared PixelFlow project. Existing PixelMail and PixelArcade identities remain intact.

## Current release: shared backend deployed; hosted Auth setup pending

The user approved sharing PixelFlow’s free Supabase project. The namespaced schema, PixelOS private backup table and account Edge Function are deployed. Public frontend configuration is included; hosted Auth/email/OAuth settings still need verification. See [current deployment](docs/SHARED-DEPLOYMENT.md). No fake sessions, devices or activity are generated.

Implemented source includes email registration/login/recovery, verification callbacks, persistent PKCE sessions, TOTP enrollment/challenge/removal, optional configured providers and passkeys, profile editing and raster avatar uploads, private-by-default public profiles, privacy preferences and export, friend requests/accept/decline/block/report, notifications, read-only achievements, consent and grant revocation, approved-developer application submissions, server-authorised report moderation, deletion requests, and RLS.

Not complete: hosted end-to-end authentication verification, real OAuth app provisioning, legacy account-linking adapters, product-data synchronization, achievement ingestion, comprehensive administration, deletion execution, session listings, banner editor, public showcases and gaming statistics. See [STATUS.md](docs/STATUS.md).

## Run

```sh
npm ci
cp .env.example .env
# Fill in your separate PixelID Supabase URL and public key.
npm run dev
npm test
npm run build
```

Only publishable credentials belong in `VITE_*`. Never add service-role keys, personal access tokens or private OAuth secrets there. Dependencies are pinned; commit the lockfile.

## Contents

- `src/`: responsive dark/light portal with Motion and Lucide.
- `sdk/index.ts`: public-client OIDC integration using oidc-client-ts.
- `supabase/migrations/`: isolated schema with RLS and safe RPCs.
- `supabase/functions/account-action/`: authenticated developer/admin/deletion operations.
- `tests/database.test.ts`: PostgreSQL policy tests under actual restricted roles in PGlite, with mock Supabase auth/storage schemas.
- `tests/e2e/`: Playwright shell tests for desktop/tablet/mobile; these are not hosted auth tests.
- `docs/`: architecture, audit, integration, deployment, rollback, test results and remaining work.

Do **not** apply these migrations to PixelMail. The initial dedicated-project design was superseded by the approved shared PixelFlow deployment described in SHARED-DEPLOYMENT.md. Do not change production authentication until backup restoration and dual-account ownership flows pass staging tests.
