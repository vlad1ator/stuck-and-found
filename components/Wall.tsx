"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/lib/supabase";
import { ensureUserId } from "@/lib/session";

type Person = { id: string; name: string; building: string; created_at: string };

const FEED_SIZE = 8;
const noopSubscribe = () => () => {};

// The join URL is this deployment's own origin, unless overridden.
function useJoinUrl() {
  return useSyncExternalStore(
    noopSubscribe,
    () => process.env.NEXT_PUBLIC_JOIN_URL || `${window.location.origin}/`,
    () => null,
  );
}

export default function Wall() {
  const joinUrl = useJoinUrl();
  const [count, setCount] = useState<number | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      try {
        await ensureUserId();
        const [{ count, error: countError }, { data, error: feedError }] = await Promise.all([
          supabase.from("profiles").select("id", { count: "exact", head: true }),
          supabase
            .from("profiles")
            .select("id, name, building, created_at")
            .order("created_at", { ascending: false })
            .limit(FEED_SIZE),
        ]);
        if (countError || feedError) throw countError ?? feedError;
        if (cancelled) return;
        setCount(count ?? 0);
        setPeople(data ?? []);

        channel = supabase
          .channel("room-radar")
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" }, (p) => {
            const row = p.new as Person;
            setCount((c) => (c ?? 0) + 1);
            setPeople((list) =>
              [row, ...list.filter((x) => x.id !== row.id)].slice(0, FEED_SIZE),
            );
          })
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (p) => {
            const row = p.new as Person;
            setPeople((list) =>
              list.map((x) => (x.id === row.id ? { ...x, name: row.name, building: row.building } : x)),
            );
          })
          .subscribe();
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not connect");
      }
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  return (
    <main className="flex min-h-screen flex-col bg-black px-12 py-10 text-white">
      <header className="flex items-baseline justify-between">
        <h1 className="text-6xl font-black tracking-tight">
          Room <span className="text-amber-400">Radar</span>
        </h1>
        <p className="text-2xl text-zinc-400">Scan, say what you&apos;re stuck on, meet your people.</p>
      </header>

      {error && <p className="mt-6 text-2xl text-red-400">{error}</p>}

      <div className="mt-10 grid flex-1 grid-cols-1 gap-12 lg:grid-cols-[auto_1fr]">
        <section className="flex flex-col items-center gap-8">
          <div className="rounded-3xl bg-white p-6">
            {joinUrl ? (
              <QRCodeSVG value={joinUrl} size={380} level="M" />
            ) : (
              <div className="h-[380px] w-[380px]" />
            )}
          </div>
          <p className="max-w-[430px] break-all text-center text-2xl text-zinc-400">{joinUrl}</p>
          <p className="text-center">
            <span className="block text-9xl font-black tabular-nums text-amber-400">
              {count ?? "–"}
            </span>
            <span className="text-4xl font-semibold">
              {count === 1 ? "builder" : "builders"} in the room
            </span>
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold uppercase tracking-widest text-zinc-500">
            Just joined
          </h2>
          <ul className="mt-6 space-y-5">
            {people.map((p, i) => (
              <li
                key={p.id}
                className={`rounded-3xl bg-zinc-900 px-8 py-6 ring-1 ring-zinc-800 ${
                  i === 0 ? "animate-[pulse_1.5s_ease-in-out_2]" : ""
                }`}
              >
                <p className="text-4xl font-bold">{p.name}</p>
                <p className="mt-2 text-2xl text-zinc-300">{p.building}</p>
              </li>
            ))}
            {people.length === 0 && count !== null && (
              <li className="text-3xl text-zinc-500">Be the first. Scan the code.</li>
            )}
          </ul>
        </section>
      </div>
    </main>
  );
}
