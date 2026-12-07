> Deployment update: the user approved sharing PixelFlow’s free Supabase project. See SHARED-DEPLOYMENT.md for the current configuration, shared trust boundary and pending Auth settings. The dedicated-project discussion below records the original design.

# Architecture and trust boundaries

## Identity

Use a **separate Supabase project** as the PixelID issuer. Supabase owns passwords, email verification/recovery, session issuance, refresh tokens, MFA and OAuth authorisation codes. The frontend is a static React application. It never issues tokens or verifies legacy passwords itself.

The chosen implementation targets the Supabase OAuth 2.1 server, with public clients using PKCE S256 and OIDC (`openid profile email`). Enable it in the new project and configure the portal as its authorization UI. This source does not implement an alternative custom token broker if that capability is unavailable; central sign-in stays off until a supported provider is enabled.

The SDK wraps oidc-client-ts. Each application has its own client ID, exact callback allowlist, sessionStorage and token lifecycle. Central portal login does not imply shared cross-domain storage. The browser client stores tokens in its own origin; use a confidential server client and HttpOnly cookies for higher-assurance application deployments.

## PostgreSQL

All project tables enable RLS. Private portal access requires a verified identity, a live auth.sessions entry, no application `client_id` claim, no operator restriction, and AAL2 if the user enrolled a verified MFA factor. This excludes OAuth product tokens from account administration and blocks portal data after global session revocation. The helper cannot revoke an already issued token at another resource server unless that server also checks session validity.

User-editable metadata never grants roles. Roles and restrictions live in an unexposed `pixelid_private` schema. RLS helper functions are SECURITY DEFINER with an empty search_path and narrowly granted execution. Public RPC entry points use SECURITY INVOKER. Private helpers that must bypass RLS repeat user/session/ownership checks. Keep the private schema out of the Data API exposure list.

Direct profile updates grant only editable columns, not account IDs or creation timestamps. Direct report inserts cannot choose their moderation status. Friendships, notifications, connections, unlocks and audit events cannot be forged by browser writes. Friend operations serialize each user pair to avoid block/request races. Requests require recipient opt-in; blocking removes both friendship and pending requests.

Public profiles use an explicit seven-field projection. No emails, private preferences, auth activity or security roles appear. Avatars use a raster-only 2 MB bucket with ownership-based writes. Its URLs are public, so the UI discloses this before upload; public profile visibility itself starts disabled.

## Privileged operations

The Edge Function rejects unexpected origins, validates the bearer using Supabase getUser, then calls a session-aware RPC using the same bearer. That RPC checks a server-held role, limits operations to the allowlist, rate limits each identity, requires MFA where enrolled and requires recent password authentication for writes. Only after that does the function use a service-role client.

Admin features currently include user-count aggregation, pending applications, report review and audit events. User restrictions, role assignment, OAuth-client activation and verified achievement ingestion require operator/server workflows and are not exposed as unimplemented frontend controls.

Deletion creates a reviewed request, not an immediate erasure. Execution requires a separate operator process that coordinates linked products, revokes sessions, removes storage objects and verifies deletion. It is not implemented in this release.

## Threat model and limits

- XSS can steal browser-held sessions: CSP, React escaping and dependency reviews reduce the risk; they do not eliminate it.
- Hosted static CSP cannot set `frame-ancestors` in a meta tag. Configure it as an HTTP response header through the final host or domain proxy.
- Password/OTP brute force and unauthenticated signup are controlled by Supabase Auth settings, not frontend timers. Enable CAPTCHA and configure server-side limits before opening registration.
- Database social/report/account-action limits are enforced server-side. They are per account; deployment still needs IP-based bot protection.
- Internal activity records cover only implemented actions; no invented device, location or comprehensive sign-in log is shown.
- Operator access to Supabase is privileged and must be protected separately.
- Free-tier quotas and pausing can interrupt service; no availability promise is made.
