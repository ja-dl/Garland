"use server";

import { refresh } from "next/cache";
import { isCountryCode } from "@/lib/countries";
import { AVATAR_MAX_BYTES } from "@/lib/profile";
import { getCurrentUser } from "@/lib/server/auth";
import { run } from "@/lib/server/db";
import type { FormState } from "./auth";

/** Sniffs the image type from its first bytes; the browser-declared type isn't trusted. */
function imageType(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Saves the cropped profile picture the avatar editor produced. */
export async function uploadAvatar(formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image first." };
  if (file.size > AVATAR_MAX_BYTES) return { error: "That image is too large. Try a smaller one." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = imageType(bytes);
  if (!mime) return { error: "Use a JPEG, PNG or WebP image." };

  run(
    `INSERT INTO avatars (user_id, image, mime, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET image = excluded.image, mime = excluded.mime, updated_at = excluded.updated_at`,
    user.id,
    bytes,
    mime,
    Date.now(),
  );
  refresh();
  return { success: "Profile picture updated." };
}

export async function removeAvatar(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  run("DELETE FROM avatars WHERE user_id = ?", user.id);
  refresh();
  return { success: "Profile picture removed." };
}

export async function updateCountry(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const value = formData.get("country");
  if (value !== "" && !isCountryCode(value)) return { error: "Choose a country from the list." };
  run("UPDATE users SET country = ? WHERE id = ?", value || null, user.id);
  refresh();
  return { success: value ? "Location saved." : "Location cleared." };
}
