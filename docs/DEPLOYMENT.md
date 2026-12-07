> Current deployment: the database and Edge Function now share PixelFlow’s project with user approval. See SHARED-DEPLOYMENT.md. The standalone setup instructions below remain useful for a future dedicated project.

# Deployment and required configuration

## 1. GitHub

The connected GitHub API supports file/commit updates but has no repository-creation operation in this session. Browser access to GitHub currently reaches sign-in. The requested `hellven73/pixelid` repository has not been created yet.

After repository creation, publish the source commits to its main branch. Enable GitHub Pages with GitHub Actions. Repository variables are public URL/key values and feature flags from `.env.example`. Run the manual Pages workflow after configuration. Frontend publication alone does not activate authentication.

For the proposed custom domain, verify domain ownership and add the hosting provider's required DNS record. Change Vite's base to `/` and configure the custom domain in Pages. Do not commit a CNAME until DNS and hosting ownership are verified.

## 2. Supabase

A new project in a user-selected organisation is required. The existing PixelMail database is deliberately left untouched. Create only a $0 project; stop if a nonzero charge is quoted or the free project quota is unavailable.

Apply the committed migration to the new project, verify all RLS/grants and run Supabase advisors. Do not expose `pixelid_private` through the Data API. The schema assumes standard Supabase auth.sessions, auth.mfa_factors and storage tables; local tests mock those surrounding schemas, so hosted validation remains required.

Configure Auth before testing:

- Verified real email accounts, minimum 7-character passwords and server-side rate limits.
- Email confirmations enabled, double-confirm email changes and secure password changes.
- Production Site URL and exact callback URL (`?callback=1`) for each actual frontend deployment. Remove development callbacks from production when unused.
- TOTP enrollment/verification enabled.
- 900-second access tokens and refresh-token rotation.
- Production SMTP. Supabase's built-in email delivery is restricted and is not a public production mail service.
- CAPTCHA and unauthenticated signup/login abuse protection.
- Asymmetric JWT signing keys before OIDC.
- OAuth server with the actual frontend authorization URL and dynamic registration disabled, only if the feature is supported under the current free plan.
- Passkey RP ID and origins only on the final stable domain, if supported. Keep VITE_PASSKEYS_ENABLED=false until registration/login ceremonies pass on real devices.
- Google/GitHub provider credentials only if you enable them; keep their frontend flags false otherwise.

## 3. Edge Function

Deploy `account-action` after the migration. The function deliberately performs explicit getUser and session-aware RPC validation; gateway verify_jwt is false for compatibility with asymmetric signing keys. Never remove those explicit checks.

Set server-only `PIXELID_ALLOWED_ORIGINS` to comma-separated exact production origins. Supabase supplies SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY to the Edge runtime. None goes into the browser except the public URL/publishable key.

Assign roles through an operator database session, with verified account UUIDs:

```sql
insert into pixelid_private.roles(user_id,role)
values ('VERIFIED-ACCOUNT-UUID','admin');
```

Do not choose an administrator based on a public username or user_metadata. Database role rows take effect immediately; the client must reauthenticate within five minutes for privileged writes and complete MFA if enrolled.

## 4. Release gate

Complete the hosted checklist in TESTING.md. Do not migrate any existing account before an encrypted backup has been restored successfully in staging. The initial account portal can launch independently while integrations remain off.

Set HTTP headers at the final host/proxy: CSP including frame-ancestors 'none', X-Content-Type-Options nosniff, Referrer-Policy no-referrer and HSTS after HTTPS is verified. The HTML contains a CSP fallback, but meta tags cannot enforce frame-ancestors.

## Free-tier limitations

No paid service was introduced. Free project counts, database/storage/egress quotas, Edge invocation limits, inactivity pausing, OAuth feature availability and email-delivery limits must be checked for the selected organisation at provisioning. This release does not promise unlimited hosting or production email delivery at $0. A quota/feature restriction leaves the relevant feature disabled; there is no insecure fallback identity protocol.

Stored audit/rate-limit records need an operator-approved retention job. Deletion requests are review records, not an automatic deletion worker. Existing product hosting and databases stay separate.
