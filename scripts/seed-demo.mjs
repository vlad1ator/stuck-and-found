// Seed demo attendees exactly the way the app does it.
// Each one signs in anonymously with a fresh client, upserts their own
// profile (RLS: id = auth.uid()), then calls the embed Edge Function.
//
// Run: node --env-file=.env.local scripts/seed-demo.mjs
// Safe to re-run: people whose name already exists are skipped.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY");

const people = [
  {
    name: "Demo: Priya Nair",
    building: "A React Native app that helps renters document apartment repairs with photos.",
    needs: "iOS push notifications stop arriving once the app has been in the background for a day.",
    can_help: "Designing onboarding flows that people actually finish.",
    spot_me: "Yellow beanie, near the coffee bar.",
  },
  {
    name: "Demo: Tomás Rivera",
    building: "A Postgres-backed analytics dashboard for small e-commerce shops.",
    needs: "Our slowest SQL queries time out once the orders table passes a few million rows.",
    can_help: "Setting up Stripe subscriptions, metered billing and webhooks.",
    spot_me: "Green flannel shirt, front row.",
  },
  {
    name: "Demo: Aisha Bello",
    building: "A voice notes app that turns meetings into action items.",
    needs: "Finding my first 50 paying users without an ad budget.",
    can_help: "Debugging iOS push notifications, APNs certificates and background delivery.",
    spot_me: "Orange headphones around my neck.",
  },
  {
    name: "Demo: Jonas Weber",
    building: "An open-source CLI that syncs Figma design tokens into Tailwind config.",
    needs: "Charging for the hosted version with Stripe usage-based pricing.",
    can_help: "Speeding up slow Postgres queries with indexes and EXPLAIN ANALYZE.",
    spot_me: "Black t-shirt with a cat on it, standing table by the stage.",
  },
  {
    name: "Demo: Mei Lin",
    building: "A marketplace connecting local bakeries with cafés for wholesale orders.",
    needs: "Half of new signups drop off at step two of onboarding and I don't know why.",
    can_help: "Getting first customers through cold outreach and online communities.",
    spot_me: "Red hoodie, table by the window.",
  },
  {
    name: "Demo: Sam Okafor",
    building: "Semantic search over a company's internal docs using vector embeddings.",
    needs: "Choosing between HNSW and IVFFlat indexes for five million vectors.",
    can_help: null,
    spot_me: "Tall, blue baseball cap.",
  },
  {
    name: "Demo: Lena Kowalski",
    building: "A design system and Figma component library for a fintech app.",
    needs: "Getting engineers to use the shared components instead of rebuilding them in every screen.",
    can_help: "A quick UX review of your onboarding flow or landing page.",
    spot_me: "Round glasses and a sketchbook, on the couch by the entrance.",
  },
  {
    name: "Demo: Daniel Osei",
    building: "A scheduling app that lets dog walkers manage recurring clients and payments.",
    needs: "Recruiting 20 beta users this month who will give honest feedback.",
    can_help: "Pitching to angel investors and writing a one-page investor update.",
    spot_me: "Denim jacket, near the registration desk.",
  },
  {
    name: "Demo: Ravi Menon",
    building: "An AI agent that triages support tickets and drafts replies from the help docs.",
    needs: "My agent picks the wrong tool about half the time once it has more than ten tools.",
    can_help: "Writing prompts and setting up evals for LLM features.",
    spot_me: "Grey hoodie, laptop covered in robot stickers.",
  },
];

const freshClient = () =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// Find who is already seeded. Reading needs a session (RLS); the reader's
// session is reused for the first new person so no empty user is left behind.
let reader = freshClient();
const { data: readerAuth, error: readerError } = await reader.auth.signInAnonymously();
if (readerError) throw new Error(`reader sign-in failed: ${readerError.message}`);
const { data: existing, error: existingError } = await reader
  .from("profiles")
  .select("name")
  .like("name", "Demo: %");
if (existingError) throw new Error(`reading existing demo profiles failed: ${existingError.message}`);
const seeded = new Set(existing.map((r) => r.name));

const clients = [];
for (const person of people) {
  if (seeded.has(person.name)) {
    console.log(`- ${person.name} already seeded, skipping`);
    continue;
  }

  let supabase, id;
  if (reader) {
    [supabase, id, reader] = [reader, readerAuth.user.id, null];
  } else {
    supabase = freshClient();
    const { data: auth, error: authError } = await supabase.auth.signInAnonymously();
    if (authError) throw new Error(`${person.name}: sign-in failed: ${authError.message}`);
    id = auth.user.id;
  }

  const { error: upsertError } = await supabase.from("profiles").upsert({ id, ...person });
  if (upsertError) throw new Error(`${person.name}: upsert failed: ${upsertError.message}`);

  const { error: embedError } = await supabase.functions.invoke("embed", { method: "POST" });
  if (embedError) throw new Error(`${person.name}: embed failed: ${embedError.message}`);

  console.log(`✓ ${person.name} (${id})`);
  clients.push({ person, supabase });
}

// Show matches for each newly seeded person, through the same RPC the app uses.
for (const { person, supabase } of clients) {
  const { data: matches, error } = await supabase.rpc("match_people", { match_count: 3 });
  if (error) throw new Error(`match_people failed: ${error.message}`);
  console.log(`\nMatches for ${person.name} (stuck on: ${person.needs})`);
  for (const m of matches) {
    console.log(`  ${m.score.toFixed(3)}  ${m.name}`);
    console.log(`         Can help with: ${m.can_help ?? "—"} / Stuck on: ${m.needs}`);
  }
}
