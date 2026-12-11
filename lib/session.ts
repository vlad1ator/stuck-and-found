import { supabase } from "@/lib/supabase";

// Guards against React StrictMode running effects twice and creating two anonymous users.
let sessionPromise: Promise<string> | null = null;

/** Returns the current user id, signing in anonymously if there is no session. */
export function ensureUserId(): Promise<string> {
  sessionPromise ??= (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return data.session.user.id;
    const { data: anon, error } = await supabase.auth.signInAnonymously();
    if (error || !anon.user) throw error ?? new Error("Could not sign in");
    return anon.user.id;
  })().catch((err) => {
    sessionPromise = null;
    throw err;
  });
  return sessionPromise;
}

/** Signs out on this device and starts a new anonymous session (shared phone / kiosk). */
export async function startFreshSession(): Promise<string> {
  await supabase.auth.signOut({ scope: "local" });
  sessionPromise = null;
  return ensureUserId();
}
