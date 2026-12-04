// Profile picture settings, shared by the editor and the server.

/** Side of the square image the editor exports, in pixels. */
export const AVATAR_SIZE = 256;

/** Upper bound for the exported image; a 256×256 WebP/JPEG is far smaller. */
export const AVATAR_MAX_BYTES = 512 * 1024;

/** Largest file the editor will open (it's shrunk before upload). */
export const AVATAR_SOURCE_MAX_BYTES = 15 * 1024 * 1024;

export function avatarUrl(user: { id: number; avatar_version: number | null }) {
  return user.avatar_version ? `/api/avatar/${user.id}?v=${user.avatar_version}` : null;
}
