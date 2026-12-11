"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ensureUserId, startFreshSession } from "@/lib/session";
import Matches from "@/components/Matches";

type Profile = {
  id: string;
  name: string;
  building: string;
  needs: string;
  can_help: string | null;
  spot_me: string | null;
};

type FormValues = {
  name: string;
  building: string;
  needs: string;
  can_help: string;
  spot_me: string;
};

const EMPTY: FormValues = { name: "", building: "", needs: "", can_help: "", spot_me: "" };

const FIELDS: {
  key: keyof FormValues;
  label: string;
  placeholder: string;
  required: boolean;
  multiline: boolean;
}[] = [
  { key: "name", label: "Your name", placeholder: "Maya Chen", required: true, multiline: false },
  {
    key: "building",
    label: "What are you building?",
    placeholder: "A Slack bot that turns daily standups into a weekly digest.",
    required: true,
    multiline: true,
  },
  {
    key: "needs",
    label: "What are you stuck on right now?",
    placeholder: "My Postgres queries time out once a table passes a million rows.",
    required: true,
    multiline: true,
  },
  {
    key: "can_help",
    label: "What could you help someone with in 5 minutes?",
    placeholder: "Pricing a B2B SaaS, or a quick pitch deck review.",
    required: false,
    multiline: true,
  },
  {
    key: "spot_me",
    label: "How can people spot you?",
    placeholder: "Red hoodie, table by the window.",
    required: false,
    multiline: false,
  },
];

function toForm(p: Profile): FormValues {
  return {
    name: p.name,
    building: p.building,
    needs: p.needs,
    can_help: p.can_help ?? "",
    spot_me: p.spot_me ?? "",
  };
}

export default function JoinFlow() {
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [mode, setMode] = useState<"loading" | "form" | "finding" | "card">("loading");
  const [justJoined, setJustJoined] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const id = await ensureUserId();
        const { data, error } = await supabase
          .from("profiles")
          .select("id, name, building, needs, can_help, spot_me")
          .eq("id", id)
          .maybeSingle();
        if (error) throw error;
        if (cancelled) return;
        setUserId(id);
        if (data) {
          setProfile(data);
          setValues(toForm(data));
          setMode("card");
        } else {
          setMode("form");
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Something went wrong");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    setError(null);
    const row = {
      id: userId,
      name: values.name.trim(),
      building: values.building.trim(),
      needs: values.needs.trim(),
      can_help: values.can_help.trim() || null,
      spot_me: values.spot_me.trim() || null,
    };
    const { data, error } = await supabase
      .from("profiles")
      .upsert(row)
      .select("id, name, building, needs, can_help, spot_me")
      .single();
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setProfile(data);
    setJustJoined(true);

    // Embed what they build, need and can help with, so matching can run.
    setMode("finding");
    const { error: embedError } = await supabase.functions.invoke("embed", { method: "POST" });
    if (embedError) setError("Saved, but we couldn't analyse your answers yet. Try Edit → Save.");
    setMode("card");
  }

  async function handleNextPerson() {
    setMode("loading");
    setError(null);
    setProfile(null);
    setValues(EMPTY);
    setJustJoined(false);
    setUserId(null);
    window.scrollTo(0, 0);
    try {
      setUserId(await startFreshSession());
      setMode("form");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start a new session");
    }
  }

  if (mode === "loading") {
    return (
      <div className="pt-24 text-center text-zinc-400">
        {error ? <p className="text-red-400">{error}</p> : <p>Getting you in…</p>}
      </div>
    );
  }

  if (mode === "finding") {
    return (
      <div className="pt-24 text-center">
        <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-zinc-800 border-t-amber-400" />
        <p className="mt-6 text-2xl font-semibold">Finding your people...</p>
      </div>
    );
  }

  if (mode === "card" && profile) {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-sm font-medium uppercase tracking-widest text-amber-400">
            Who Was That? Room
          </p>
          <h1 className="mt-2 text-4xl font-bold">{justJoined ? "You're in" : "Your card"}</h1>
          <p className="mt-2 text-zinc-400">
            This is what people in the room will see. Your best matches are below.
          </p>
        </header>

        <article className="rounded-3xl bg-zinc-900 p-6 ring-1 ring-zinc-800">
          <h2 className="text-2xl font-semibold">{profile.name}</h2>
          <dl className="mt-5 space-y-4 text-lg">
            <CardRow label="Building" value={profile.building} />
            <CardRow label="Stuck on" value={profile.needs} accent />
            {profile.can_help && <CardRow label="Can help with" value={profile.can_help} />}
            {profile.spot_me && <CardRow label="Spot me" value={profile.spot_me} />}
          </dl>
        </article>

        {error && <p className="text-red-400">{error}</p>}

        <button
          type="button"
          onClick={() => {
            setValues(toForm(profile));
            setJustJoined(false);
            setError(null);
            setMode("form");
          }}
          className="h-14 w-full rounded-2xl bg-zinc-800 text-lg font-semibold active:bg-zinc-700"
        >
          Edit
        </button>

        {justJoined && (
          <button
            type="button"
            onClick={handleNextPerson}
            className="mx-auto block h-11 rounded-xl px-4 text-sm font-medium text-zinc-400 underline underline-offset-4 active:text-zinc-200"
          >
            Next person
          </button>
        )}

        <div className="pt-4">
          <Matches />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <header>
        <p className="text-sm font-medium uppercase tracking-widest text-amber-400">
          Who Was That? Room
        </p>
        <h1 className="mt-2 text-4xl font-bold">{profile ? "Edit your card" : "Join the room"}</h1>
        <p className="mt-2 text-zinc-400">One sentence each. Takes 30 seconds.</p>
      </header>

      {FIELDS.map((f) => {
        const common = {
          id: f.key,
          name: f.key,
          required: f.required,
          maxLength: f.key === "name" ? 60 : 160,
          placeholder: f.placeholder,
          value: values[f.key],
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setValues((v) => ({ ...v, [f.key]: e.target.value })),
          className:
            "mt-2 block w-full rounded-2xl bg-zinc-900 px-4 py-4 text-lg ring-1 ring-zinc-800 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-amber-400",
        };
        return (
          <div key={f.key}>
            <label htmlFor={f.key} className="text-base font-medium">
              {f.label}
              {!f.required && <span className="ml-2 text-sm text-zinc-500">optional</span>}
            </label>
            {f.multiline ? (
              <textarea rows={2} {...common} className={`${common.className} resize-none`} />
            ) : (
              <input type="text" autoComplete={f.key === "name" ? "name" : "off"} {...common} />
            )}
          </div>
        );
      })}

      {error && <p className="text-red-400">{error}</p>}

      <div className="space-y-3">
        <button
          type="submit"
          disabled={saving}
          className="h-14 w-full rounded-2xl bg-amber-400 text-lg font-semibold text-zinc-950 active:bg-amber-300 disabled:opacity-60"
        >
          {saving ? "Saving…" : profile ? "Save" : "I'm in"}
        </button>
        {profile && (
          <button
            type="button"
            onClick={() => setMode("card")}
            className="h-14 w-full rounded-2xl text-lg font-medium text-zinc-400"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function CardRow({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-widest text-zinc-500">{label}</dt>
      <dd className={accent ? "mt-1 text-amber-300" : "mt-1"}>{value}</dd>
    </div>
  );
}
