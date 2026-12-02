import "server-only";

/**
 * Turnstile gate for the owner's password login and the public quote form.
 * Both env vars absent => controlled legacy rollout (no widget, no gate).
 * Exactly one configured => block login (never treat partial setup as disabled).
 * In production the enabled gate also requires an explicit trusted hostname.
 */
export type TurnstileStatus = "disabled" | "enabled" | "misconfigured";
export function turnstileStatus(env = process.env): TurnstileStatus {
  const site = env.TURNSTILE_SITE_KEY?.trim();
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!site && !secret) return "disabled";
  return site && secret ? "enabled" : "misconfigured";
}

/** Each widget declares its purpose; a token minted for one action is never accepted for another. */
export type HumanAction = "avalon_login" | "avalon_quote" | "avalon_funnel";

export function verifyLoginHuman(
  token: FormDataEntryValue | null,
  options: { env?: NodeJS.ProcessEnv; fetcher?: typeof fetch } = {},
): Promise<"ok" | "invalid" | "unavailable"> {
  return verifyHumanToken(token, "avalon_login", options);
}

/**
 * Server-side Siteverify. Cloudflare itself rejects expired and already-redeemed tokens
 * ("timeout-or-duplicate"), so a replayed token comes back as success=false => "invalid".
 */
export async function verifyHumanToken(
  token: FormDataEntryValue | null,
  action: HumanAction,
  options: { env?: NodeJS.ProcessEnv; fetcher?: typeof fetch } = {},
): Promise<"ok" | "invalid" | "unavailable"> {
  const env = options.env ?? process.env;
  const status = turnstileStatus(env);
  // Staged rollout: the legacy direct path stays available until the server
  // configures a real intake token. Once token mode is requested, never fall back
  // to accepting an unverified human (or to a weak/malformed token).
  // The owner login retains its independent gradual rollout policy.
  const intakeSecret = env.AVALON_INTAKE_TOKEN?.trim() ?? "";
  if (action !== "avalon_login" && intakeSecret &&
      (intakeSecret.length < 32 || intakeSecret.length > 256)) return "unavailable";
  if (status === "disabled") return action === "avalon_login" || !intakeSecret ? "ok" : "unavailable";
  if (status !== "enabled") return "unavailable";
  if (typeof token !== "string" || !token || token.length > 2048) return "invalid";

  // Exact hostnames, never inferred from untrusted request headers or a suffix match.
  const expectedHostnames = (env.TURNSTILE_EXPECTED_HOSTNAME ?? "")
    .split(",").map(host => host.trim().toLowerCase()).filter(Boolean);
  if (!expectedHostnames.length || expectedHostnames.length > 4 ||
      expectedHostnames.some(host => !/^[a-z0-9.-]+$/i.test(host))) return "unavailable";
  try {
    const response = await (options.fetcher ?? fetch)("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return "unavailable";
    const body: unknown = await response.json();
    if (!body || typeof body !== "object") return "unavailable";
    const result = body as { success?: unknown; action?: unknown; hostname?: unknown };
    if (result.success !== true || result.action !== action ||
        typeof result.hostname !== "string" || !expectedHostnames.includes(result.hostname.toLowerCase())) return "invalid";
    return "ok";
  } catch {
    return "unavailable";
  }
}

/** Public site key for a widget, only when the server can actually verify its tokens. */
export function publicTurnstileSiteKey(env = process.env): string | undefined {
  return turnstileStatus(env) === "enabled" ? env.TURNSTILE_SITE_KEY!.trim() : undefined;
}
