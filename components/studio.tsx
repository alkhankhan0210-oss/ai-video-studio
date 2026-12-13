"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Clapperboard } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { VIDEO_DURATIONS, VIDEO_DURATIONS_BY_MODEL, VIDEO_MODELS, VIDEO_RATIOS, type Generation } from "@/lib/video-options";
import { TakeCard } from "@/components/take-card";

type Props = { email: string; generations: Generation[]; schemaMissing: boolean };

export function Studio({ email, generations, schemaMissing }: Props) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<string>(VIDEO_MODELS[1].id);
  const [ratio, setRatio] = useState<string>(VIDEO_RATIOS[0].id);
  const [duration, setDuration] = useState<number>(5);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rendering = generations.some((g) => ["PENDING", "RUNNING", "THROTTLED"].includes(g.status));
  const allowedDurations = VIDEO_DURATIONS_BY_MODEL[model as keyof typeof VIDEO_DURATIONS_BY_MODEL] ?? VIDEO_DURATIONS;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/video/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, model, ratio, duration }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setError(body.error ?? "Generation failed.");
      else setPrompt("");
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.refresh();
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className={`tally${rendering ? " live" : ""}`} aria-hidden="true" />
          AI Video Studio
          <span className="notice">FREE MODE</span>
          {rendering && <span className="sr-only">Rendering in progress</span>}
        </div>
        <div className="user">
          <span>{email}</span>
          <button className="btn btn-ghost" type="button" onClick={signOut}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </header>

      <main className="studio">
        <section className="monitor" aria-labelledby="new-take">
          <h1 id="new-take" style={{ fontSize: 32 }}>New take</h1>
          {schemaMissing && (
            <p className="error" role="alert">
              The generations table is not available. Run supabase/schema.sql in your Supabase project.
            </p>
          )}
          <p className="notice" role="status">
            Mode gratis tanpa tagihan API aktif. Generator video cloud berbayar dinonaktifkan. Pembuatan video otomatis baru dapat diaktifkan setelah model open-source dijalankan pada server atau komputer GPU sendiri.
          </p>
          <form className="frame" onSubmit={onSubmit}>
            <label className="field">
              <span className="label">Prompt</span>
              <textarea
                className="textarea"
                required
                minLength={3}
                maxLength={1000}
                placeholder="Slow dolly through a rain-soaked night market, neon reflections on wet asphalt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </label>

            <div className="field">
              <span className="label" id="model-label">Model</span>
              <div className="chips" role="group" aria-labelledby="model-label">
                {VIDEO_MODELS.map((m) => (
                  <button key={m.id} type="button" className="chip" aria-pressed={model === m.id} onClick={() => {
                    setModel(m.id);
                    const nextAllowed = VIDEO_DURATIONS_BY_MODEL[m.id];
                    if (!nextAllowed.includes(duration)) setDuration(nextAllowed[0]);
                  }}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="controls">
              <div className="field">
                <span className="label" id="ratio-label">Aspect</span>
                <div className="chips" role="group" aria-labelledby="ratio-label">
                  {VIDEO_RATIOS.map((r) => (
                    <button key={r.id} type="button" className="chip" aria-pressed={ratio === r.id} onClick={() => setRatio(r.id)}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="label" id="duration-label">Duration</span>
                <div className="chips" role="group" aria-labelledby="duration-label">
                  {allowedDurations.map((d) => (
                    <button key={d} type="button" className="chip" aria-pressed={duration === d} onClick={() => setDuration(d)}>
                      {d}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="submit-row">
              <p className="notice">Model generation is currently paused to prevent paid API usage.</p>
              <button className="btn btn-primary" type="submit" disabled>
                <Clapperboard size={16} aria-hidden="true" />
                Gratis mode aktif
              </button>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
          </form>
        </section>

        <section className="reel" aria-labelledby="reel-title">
          <div className="reel-head">
            <h2 id="reel-title" style={{ fontSize: 20 }}>Your reel</h2>
            <span className="notice">{generations.length} takes</span>
          </div>
          {generations.length === 0 ? (
            <p className="empty">No takes yet. Write a prompt and call action.</p>
          ) : (
            <ul className="reel-list">
              {generations.map((g) => (
                <TakeCard key={g.id} generation={g} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
