import type { User } from "@supabase/supabase-js";

const INTERNAL_EMAIL_DOMAIN = "kdrama-journal.local";
const USERNAME_REGEX = /^[a-z0-9._-]+$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);

  if (!username) {
    return "Username wajib diisi.";
  }

  if (username.length < 3) {
    return "Username minimal 3 karakter.";
  }

  if (username.length > 30) {
    return "Username maksimal 30 karakter.";
  }

  if (!USERNAME_REGEX.test(username)) {
    return "Username hanya boleh berisi huruf, angka, titik (.), underscore (_), atau strip (-).";
  }

  return null;
}

export function usernameToEmail(raw: string): string {
  return `${normalizeUsername(raw)}@${INTERNAL_EMAIL_DOMAIN}`;
}

export function getDisplayUsername(user: User | null | undefined): string {
  if (!user) return "";

  const metaUsername = user.user_metadata?.username;
  if (typeof metaUsername === "string" && metaUsername.trim()) {
    return metaUsername.trim();
  }

  if (user.email) {
    return user.email.split("@")[0];
  }

  return "User";
}
