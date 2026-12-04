// Runs once when the server starts: checks the environment and prints plain
// instructions in the terminal / host logs if something needs fixing, so a
// misconfigured copy says why instead of failing on the first page view.

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkEnvironment } = await import("./lib/server/env-check");
  await checkEnvironment();
}
