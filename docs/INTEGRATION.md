# Sign in with PixelID

## Provider setup

Enable the Supabase OAuth server in a separate PixelID project. Use asymmetric signing keys. Keep dynamic registration disabled: only approved application owners should receive clients. Set the authorization UI to the PixelID frontend URL; it reads `authorization_id` from the query string and retains it while the user logs in.

For GitHub Pages the UI root can be `https://hellven73.github.io/pixelid/`. For the proposed domain use `https://id.pixelarcade.com.au/`. These are configuration examples, not verified live addresses. Use exact URLs from the final deployment.

Register public browser clients with token endpoint auth method `none`, authorization_code/refresh_token grant types and exact HTTPS callbacks. The application portal records approved-developer submissions but does **not** currently create OAuth clients automatically. An operator must approve and register the client in Supabase, then record its client_id and status in the application row. No confidential secrets belong in browser code.

Only set VITE_OAUTH_ENABLED=true after a staging OAuth round trip passes. Otherwise the grant/consent functionality stays gated.

## SDK installation

The SDK is source-distributed at `sdk/index.ts`; no npm package has been published. Copy it into your application or consume it as a workspace package and install the pinned `oidc-client-ts` dependency from this repository's package.json/lockfile.

```ts
import {createPixelID} from './pixelid-sdk';
const pixel = createPixelID({
  issuer: 'https://YOUR_PROJECT.supabase.co/auth/v1',
  clientId: 'YOUR_PUBLIC_OAUTH_CLIENT_ID',
  redirectUri: 'https://your-app.example/callback',
  logoutUri: 'https://your-app.example/',
  allowedRedirects: [
    'https://your-app.example/callback',
    'https://your-app.example/'
  ]
});
await pixel.signIn();
// In your callback route:
const user = await pixel.completeSignIn();
// user.profile.sub is the issuer-scoped user identity.
```

The underlying OIDC library handles PKCE, transaction state, nonce and token response validation. Do not rewrite it as a token-in-URL redirect. The SDK clears callback parameters after processing. Tokens stay in that app's sessionStorage; they are not shared with the account portal or other domains. `signOut()` revokes this app's tokens and removes local state; it does not silently sign out unrelated apps. Connected-app grants are managed in the central portal.

## Backend requirements

Use a maintained JOSE/OIDC library and the issuer's discovery/JWKS metadata. Require the expected issuer and audience, validate signature and expiry, and require the expected application client_id. Do not use an ID token as an API access token. Check relevant scopes and ownership on every operation. OAuth identity scopes do not grant permission to read PixelID's private account tables; the schema deliberately excludes product tokens from them.

Register product-specific tables/backends and policies separately for favourites, cloud saves, desktop settings or conversation history. No product is allowed to upload private local state without opt-in.

For immediate access revocation, validate the live session/grant at the resource server; a signed JWT alone remains cryptographically valid until expiration. Use short access-token lifetimes and rotate/revoke refresh tokens.

## Linking old identities

Use the migration contract in ECOSYSTEM-AUDIT.md. Require ownership of both identities and bind the OIDC transaction to a recent legacy server session. Matching email addresses are never sufficient. `pixelid_connected_accounts` is server-only and has uniqueness constraints to prevent multiple identities claiming one legacy account.

## Achievements

`pixelid_achievements` and `pixelid_user_achievements` provide the catalog and progress/unlock schema. Client writes are denied. An authorised product backend must validate game events and derive progress before using a narrowly scoped ingestion path. This release does not expose an ingestion endpoint or accept arbitrary client scores.
