// Startup checks, called from src/instrumentation.ts. Never prints secrets.

const SETUP_HINT = "See .env.example and the README's Setup section.";

function report(kind: "error" | "warn", message: string) {
  const line = `[garland] ${message}`;
  if (kind === "error") console.error(line);
  else console.warn(line);
}

export async function checkEnvironment() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 13)) {
    report("error", `Node.js ${process.versions.node} is too old. Garland needs Node.js 22.13 or newer.`);
  }

  const token = process.env.TMDB_ACCESS_TOKEN?.trim();
  if (!token) {
    report("error", `TMDB_ACCESS_TOKEN is not set, so no movies can load. ${SETUP_HINT}`);
  } else if (/^[0-9a-f]{32}$/i.test(token)) {
    // The short "API Key" sits next to the token on TMDB's settings page.
    report(
      "error",
      "TMDB_ACCESS_TOKEN looks like TMDB's short API Key. Use the long \"API Read Access Token\" (starts with eyJ) from https://www.themoviedb.org/settings/api instead.",
    );
  } else {
    await verifyToken(token);
  }

  if (process.env.NODE_ENV === "production") {
    const appUrl = process.env.APP_URL;
    if (!appUrl) {
      report(
        "warn",
        "APP_URL is not set. Set it to the site's public address (e.g. https://garland.example.com) so \"Continue with TMDB\" returns users to the right place.",
      );
    } else if (!/^https:\/\//.test(appUrl) && !/^http:\/\/localhost(:\d+)?\/?$/.test(appUrl)) {
      report("warn", `APP_URL should start with https://. In production, logins only work over HTTPS.`);
    }
  }
}

/** Confirms the token works, without failing startup if TMDB is just unreachable. */
async function verifyToken(token: string) {
  try {
    const res = await fetch("https://api.themoviedb.org/3/authentication", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 401) {
      report(
        "error",
        "TMDB rejected TMDB_ACCESS_TOKEN (401). Copy the API Read Access Token again from https://www.themoviedb.org/settings/api.",
      );
    } else if (!res.ok) {
      report("warn", `Couldn't confirm the TMDB token (TMDB answered ${res.status}). Movies may not load.`);
    }
  } catch {
    report("warn", "Couldn't reach TMDB to check the token. Movies will load once the connection works.");
  }
}
