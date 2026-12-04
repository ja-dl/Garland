// Password policy, shared by the forms (live checklist and meter) and the
// server actions (which enforce the required rules).

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

// Passwords and words at the top of every breached-password list. A password
// that is just one of these plus digits or symbols ("Password123!") is rejected.
const COMMON = new Set([
  "password", "passw0rd", "pass", "qwerty", "qwertyuiop", "asdf", "asdfgh", "asdfghjkl", "zxcvbn",
  "letmein", "welcome", "iloveyou", "admin", "login", "monkey", "dragon", "master", "football",
  "baseball", "basketball", "soccer", "sunshine", "princess", "shadow", "superman", "batman",
  "starwars", "trustno", "freedom", "whatever", "qazwsx", "qwe", "abc", "abcd", "abcdef", "test",
  "secret", "hello", "charlie", "michael", "jordan", "hunter", "killer", "pokemon", "naruto",
  "computer", "internet", "garland", "movie", "movies", "cinema", "netflix", "tmdb", "changeme",
  "default", "user", "guest", "love", "god", "money",
]);

export type PasswordContext = { username?: string; email?: string };

export type PasswordRule = { id: string; label: string; met: boolean };

export type PasswordCheck = {
  /** Must all be met to save the password. */
  required: PasswordRule[];
  /** Make it stronger; shown as suggestions. */
  recommended: PasswordRule[];
  ok: boolean;
  /** 0 = empty, 1 = weak (a required rule fails), 2 = fair, 3 = good, 4 = strong. */
  score: 0 | 1 | 2 | 3 | 4;
  /** First failing required rule, phrased as an error. */
  problem: string | null;
};

/** True when the password is mostly a run like "aaaa", "abcd" or "4321". */
function isPredictable(pw: string) {
  const s = pw.toLowerCase();
  let steps = 0;
  for (let i = 1; i < s.length; i++) {
    if (Math.abs(s.charCodeAt(i) - s.charCodeAt(i - 1)) <= 1) steps++;
  }
  return steps >= s.length - 2;
}

/** True for a common word padded with digits/symbols, or a password with almost no letters beyond that. */
function isCommon(pw: string) {
  const s = pw.toLowerCase();
  if (COMMON.has(s)) return true;
  const core = s.replace(/^[^a-z]+|[^a-z]+$/g, "");
  return COMMON.has(core) || COMMON.has(core.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/@/g, "a"));
}

function containsPersonalInfo(pw: string, { username, email }: PasswordContext) {
  const s = pw.toLowerCase();
  const parts = [username, email?.split("@")[0]]
    .map((p) => p?.trim().toLowerCase() ?? "")
    .filter((p) => p.length >= 3);
  return parts.some((p) => s.includes(p));
}

export function checkPassword(pw: string, context: PasswordContext = {}): PasswordCheck {
  const required: (PasswordRule & { error: string })[] = [
    {
      id: "length",
      label: `At least ${PASSWORD_MIN} characters`,
      met: pw.length >= PASSWORD_MIN && pw.length <= PASSWORD_MAX,
      error:
        pw.length > PASSWORD_MAX
          ? "That password is too long."
          : `Use at least ${PASSWORD_MIN} characters for your password.`,
    },
    {
      id: "alnum",
      label: "Letters and numbers",
      met: /\p{L}/u.test(pw) && /\p{N}/u.test(pw),
      error: "Use both letters and numbers in your password.",
    },
    {
      id: "common",
      label: "Not a common or predictable password",
      met: pw.length > 0 && !isCommon(pw) && !isPredictable(pw),
      error: "That password is too common or predictable. Try a few unrelated words.",
    },
    {
      id: "personal",
      label: "Doesn’t contain your username or email",
      met: pw.length > 0 && !containsPersonalInfo(pw, context),
      error: "Your password shouldn’t contain your username or email.",
    },
  ];
  const recommended: PasswordRule[] = [
    { id: "case", label: "Upper- and lowercase letters", met: /\p{Lu}/u.test(pw) && /\p{Ll}/u.test(pw) },
    { id: "symbol", label: "A symbol, like ! # ? or space", met: /[^\p{L}\p{N}]/u.test(pw) },
    { id: "long", label: "12 or more characters", met: pw.length >= 12 },
  ];

  const failing = required.find((r) => !r.met);
  const extras = recommended.filter((r) => r.met).length;
  const score: PasswordCheck["score"] = !pw
    ? 0
    : failing
      ? 1
      : extras === 0
        ? 2
        : extras === 1
          ? 3
          : 4;

  return {
    required: required.map(({ id, label, met }) => ({ id, label, met })),
    recommended,
    ok: !failing,
    score,
    problem: failing?.error ?? null,
  };
}

export const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"] as const;
