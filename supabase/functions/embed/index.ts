// Embeds the caller's own profile with the built-in gte-small model.
// JWT verification is on, and the Supabase client uses the caller's
// Authorization header, so RLS limits reads and writes to their own row.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const model = new Supabase.ai.Session("gte-small");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function embed(text: string): Promise<string> {
  const embedding = await model.run(text, { mean_pool: true, normalize: true });
  // Store as a JSON array string, as in the Supabase gte-small docs.
  return JSON.stringify(embedding);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing Authorization header" }, 401);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );

  const token = authHeader.replace(/^Bearer\s+/i, "");
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "Invalid user" }, 401);
  const userId = userData.user.id;

  const { data: profile, error: loadError } = await supabase
    .from("profiles")
    .select("building, needs, can_help")
    .eq("id", userId)
    .maybeSingle();
  if (loadError) return json({ error: loadError.message }, 500);
  if (!profile) return json({ error: "Profile not found" }, 404);

  const canHelp = profile.can_help?.trim();
  const [building_embedding, needs_embedding, help_embedding] = await Promise.all([
    embed(profile.building),
    embed(profile.needs),
    canHelp ? embed(canHelp) : Promise.resolve(null),
  ]);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ building_embedding, needs_embedding, help_embedding })
    .eq("id", userId);
  if (updateError) return json({ error: updateError.message }, 500);

  return json({ ok: true });
});
