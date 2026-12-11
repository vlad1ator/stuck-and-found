import { createClient } from "@supabase/supabase-js";

// Single shared browser client. Import only from client components.
// Security is enforced by Row Level Security in the database.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
