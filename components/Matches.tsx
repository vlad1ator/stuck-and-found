"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Match = {
  id: string;
  name: string;
  building: string;
  needs: string;
  can_help: string | null;
  spot_me: string | null;
  score: number;
};

// One-line reason, built only from the other person's own words.
function reason(m: Match) {
  const offer = m.can_help ? `Can help with: ${m.can_help}` : `Builds: ${m.building}`;
  return `${offer} / Stuck on: ${m.needs}`;
}

export default function Matches() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase.rpc("match_people", { match_count: 3 });
    if (error) setError(error.message);
    else setMatches(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // Fetch on mount; state updates happen after the RPC resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Meet these 3</h2>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="h-12 rounded-xl bg-zinc-800 px-5 text-base font-semibold active:bg-zinc-700 disabled:opacity-60"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {error && <p className="text-red-400">{error}</p>}

      {matches && matches.length === 0 && !loading && (
        <p className="rounded-2xl bg-zinc-900 p-5 text-zinc-400 ring-1 ring-zinc-800">
          No one to match with yet. Matches get better as more people join, so tap Refresh in a
          minute.
        </p>
      )}

      <ol className="space-y-4">
        {matches?.map((m) => (
          <li key={m.id} className="rounded-3xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
            <h3 className="text-xl font-semibold">{m.name}</h3>
            <p className="mt-3 text-base">
              <span className="font-bold">How to spot them: </span>
              <span className="font-bold text-amber-300">
                {m.spot_me || "Ask around, they didn't say."}
              </span>
            </p>
            <dl className="mt-3 space-y-2 text-base">
              <div>
                <dt className="inline text-zinc-500">Builds: </dt>
                <dd className="inline">{m.building}</dd>
              </div>
              <div>
                <dt className="inline text-zinc-500">Stuck on: </dt>
                <dd className="inline">{m.needs}</dd>
              </div>
              {m.can_help && (
                <div>
                  <dt className="inline text-zinc-500">Can help with: </dt>
                  <dd className="inline">{m.can_help}</dd>
                </div>
              )}
            </dl>
            <p className="mt-4 border-t border-zinc-800 pt-3 text-sm text-zinc-400">
              Why: {reason(m)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
