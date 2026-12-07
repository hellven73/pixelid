import {deployment} from "./deployment";
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL || deployment.url;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || deployment.publishableKey;
export const configured = Boolean(url && key);
export const client = configured
  ? createClient(url, key, {
      auth: {
        flowType: "pkce",
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
        storageKey: "pixelid-session",
      },
    })
  : null;
export const flags = {
  passkeys: import.meta.env.VITE_PASSKEYS_ENABLED === "true",
  oauth: import.meta.env.VITE_OAUTH_ENABLED === "true",
  google: import.meta.env.VITE_GOOGLE_ENABLED === "true",
  github: import.meta.env.VITE_GITHUB_ENABLED === "true",
};
export function db() {
  if (!client)
    throw Error(
      "PixelID is awaiting its Supabase configuration. No account data has been sent.",
    );
  return client;
}
export function check<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}
export const callback = () =>
  location.origin + location.pathname + "?callback=1";
export async function accountAction(
  action: string,
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await db().functions.invoke("pixelid-account-action", {
    body: { action, ...payload },
  });
  if (error) throw error;
  if (data?.error) throw Error(data.error);
  return data;
}
