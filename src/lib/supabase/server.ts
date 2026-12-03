import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { hardenSessionCookie } from "./cookies";

/**
 * The public intake Server Actions must NOT inherit an owner/staff session.
 * Their gated RPCs intentionally grant EXECUTE to the anon role only.
 * Anonymous mode creates a fresh, cookie-free, unprivileged client on each call.
 * Protected admin/staff callers continue to use the existing SSR cookie client.
 */
export async function createClient(options: { anonymous?: boolean } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase public environment variables are missing");
  if (options.anonymous) {
    return createSupabaseClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => cookieStore.set(name, value, hardenSessionCookie(options)));
        } catch {
          // Server Components cannot write cookies. A request middleware/proxy
          // must handle session refresh before enabling protected routes.
        }
      },
    },
  });
}
