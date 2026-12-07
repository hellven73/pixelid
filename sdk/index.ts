import {
  UserManager,
  WebStorageStateStore,
  type UserManagerSettings,
} from "oidc-client-ts";
/** Public browser client. Use a separate confidential client and HttpOnly cookies for SSR. */
export function createPixelID(options: {
  issuer: string;
  clientId: string;
  redirectUri: string;
  logoutUri: string;
  allowedRedirects: readonly string[];
}) {
  const issuer = new URL(options.issuer);
  if (issuer.protocol !== "https:")
    throw Error("PixelID issuer must use HTTPS");
  const redirect = new URL(options.redirectUri);
  if (
    redirect.protocol !== "https:" &&
    !(
      redirect.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(redirect.hostname)
    )
  )
    throw Error("Insecure redirect URI");
  if (
    options.redirectUri.includes("*") ||
    redirect.hash ||
    redirect.username ||
    redirect.password ||
    !options.allowedRedirects.includes(redirect.href)
  )
    throw Error("Redirect URI is not explicitly allowed");
  const logout = new URL(options.logoutUri);
  if (
    logout.origin !== redirect.origin ||
    !options.allowedRedirects.includes(logout.href)
  )
    throw Error("Logout URI is not explicitly allowed");
  const settings: UserManagerSettings = {
    authority: issuer.href.replace(/\/$/, ""),
    client_id: options.clientId,
    redirect_uri: redirect.href,
    post_logout_redirect_uri: logout.href,
    response_type: "code",
    scope: "openid profile email",
    automaticSilentRenew: false,
    loadUserInfo: true,
    filterProtocolClaims: true,
    disablePKCE: false,
    stateStore: new WebStorageStateStore({ store: sessionStorage }),
    userStore: new WebStorageStateStore({ store: sessionStorage }),
  };
  const manager = new UserManager(settings);
  return {
    signIn: () => manager.signinRedirect(),
    completeSignIn: async () => {
      try {
        return await manager.signinRedirectCallback();
      } finally {
        history.replaceState({}, "", redirect.pathname);
      }
    },
    getUser: () => manager.getUser(),
    refresh: () => manager.signinSilent(),
    signOut: async () => {
      try { await manager.revokeTokens(["refresh_token", "access_token"]); } finally { await manager.removeUser(); }
    },
    manager,
  };
}
