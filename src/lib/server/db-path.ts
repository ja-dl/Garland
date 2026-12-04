import path from "node:path";

/**
 * Where the SQLite file lives, by priority: DATABASE_PATH; the Railway volume,
 * if one is attached; else ./data/garland.db.
 */
export function databasePath() {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  if (process.env.RAILWAY_VOLUME_MOUNT_PATH) return path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "garland.db");
  return path.join(process.cwd(), "data", "garland.db");
}
