import type { User } from "@supabase/supabase-js";

const INTERNAL_EMAIL_DOMAIN = "kdrama-journal.app";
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

export function getAvatarUrl(user: User | null | undefined): string | null {
  if (!user) return null;

  const url = user.user_metadata?.avatar_url;
  if (typeof url === "string" && url.trim()) {
    return url.trim();
  }

  return null;
}

export async function resizeAvatarToBlob(
  file: File,
  size = 256
): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Gagal membaca file gambar."));
      image.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung pemrosesan gambar.");
    }

    // Center-crop square
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;

    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.85);
    });

    if (!blob) {
      throw new Error("Gagal mengonversi foto profil.");
    }

    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
