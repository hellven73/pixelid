export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_path: string | null;
  banner_path: string | null;
  accent: string;
  is_public: boolean;
  show_products: boolean;
  show_achievements: boolean;
  created_at: string;
};
export type Preferences = {
  user_id: string;
  language: string;
  analytics: boolean;
  friend_requests: boolean;
  discoverable: boolean;
  online_status: boolean;
  notifications: boolean;
};
export const nav = [
  "Overview",
  "Personal info",
  "Security",
  "Connected apps",
  "Data & privacy",
  "Friends",
  "Achievements",
  "Notifications",
  "Developers",
  "Administration",
] as const;
export type Page = (typeof nav)[number];
export function validUsername(value: string) {
  return (
    /^[a-z][a-z0-9_]{2,23}$/.test(value) &&
    !["admin", "support", "pixelid", "system", "moderator"].includes(value)
  );
}
export function validRedirect(value: string) {
  try {
    const u = new URL(value);
    return (
      !value.includes("*") &&
      !u.hash &&
      !u.username &&
      !u.password &&
      !u.search &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(u.hostname)))
    );
  } catch {
    return false;
  }
}
export function friendlyError(error: unknown) {
  return error instanceof Error
    ? error.message
    : typeof error === "object" && error && "message" in error
      ? String(error.message)
      : "Something went wrong. Please try again.";
}
