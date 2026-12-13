"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Clapperboard, Sparkles, Crown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { VIDEO_DURATIONS, VIDEO_DURATIONS_BY_MODEL, VIDEO_MODELS, VIDEO_RATIOS, type Generation } from "@/lib/video-options";
import { TakeCard } from "@/components/take-card";

type Props = {
  email: string;
  generations: Generation[];
  schemaMissing: boolean;
  credits: number;
  role: string;
  plan: string;
  planExpiresAt: string | null;
  paymentNotice: string | null;
};

export function Studio({ email, generations, schemaMissing, credits, role, plan, planExpiresAt, paymentNotice }: Props) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<string>(VIDEO_MODELS[1].id);
  const [ratio, setRatio] = useState<string>(VIDEO_RATIOS[0].id);
  const [duration, setDuration] = useState<number>(5);
  const [pending, setPending] = useState(false);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);

  const rendering = generations.some((g) => ["PENDING", "RUNNING", "THROTTLED"].includes(g.status));
  const allowedDurations = VIDEO_DURATIONS_BY_MODEL[model as keyof typeof VIDEO_DURATIONS_BY_MODEL] ?? VIDEO_DURATIONS;
  const isPro = plan === "pro" && (!planExpiresAt || new Date(planExpiresAt).getTime() > Date.now());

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

  async function startCheckout() {
    setCheckoutPending(true);
    setBillingError(null);
    try {
      const response = await fetch("/api/billing/xendit", { method: "POST" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.invoiceUrl) {
        setBillingError(body.error ?? "Tidak dapat membuat invoice Xendit.");
        return;
      }
      window.location.assign(body.invoiceUrl);
    } catch {
      setBillingError("Tidak dapat menghubungi layanan pembayaran. Coba lagi.");
    } finally {
      setCheckoutPending(false);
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
          <div className="account-strip" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 24, padding: 16, border: "1px solid var(--line)", borderRadius: 12 }}>
            <div>
              <span className="label">Paket akun</span>
              <strong style={{ display: "block", fontSize: 18 }}>{role === "admin" ? "Admin" : isPro ? "Pro" : "Free"} {isPro && <Crown size={16} style={{ display: "inline" }} />}</strong>
              {isPro && planExpiresAt && <span className="notice">Aktif sampai {new Date(planExpiresAt).toLocaleDateString("id-ID")}</span>}
            </div>
            <div>
              <span className="label">Token tersedia</span>
              <strong style={{ display: "block", fontSize: 18 }}>{credits} token</strong>
            </div>
            <a className="btn" href="#upgrade"><Sparkles size={15} /> Upgrade akun</a>
          </div>
          {paymentNotice && <p className="notice" role="status">{paymentNotice}</p>}
          <h1 id="new-take" style={{ fontSize: 32 }}>New take</h1>
          {schemaMissing && (
            <p className="error" role="alert">The generations table is not available. Check your Supabase schema.</p>
          )}
          <form className="frame" onSubmit={onSubmit}>
            <label className="field">
              <span className="label">Prompt</span>
              <textarea className="textarea" required minLength={3} maxLength={1000}
                placeholder="Slow dolly through a rain-soaked night market, neon reflections on wet asphalt"
                value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </label>

            <div className="field">
              <span className="label" id="model-label">Model</span>
              <div className="chips" role="group" aria-labelledby="model-label">
                {VIDEO_MODELS.map((m) => (
                  <button key={m.id} type="button" className="chip" aria-pressed={model === m.id} onClick={() => {
                    setModel(m.id);
                    const nextAllowed = VIDEO_DURATIONS_BY_MODEL[m.id];
                    if (!nextAllowed.includes(duration)) setDuration(nextAllowed[0]);
                  }}>{m.label}</button>
                ))}
              </div>
            </div>

            <div className="controls">
              <div className="field">
                <span className="label" id="ratio-label">Aspect</span>
                <div className="chips" role="group" aria-labelledby="ratio-label">
                  {VIDEO_RATIOS.map((r) => (
                    <button key={r.id} type="button" className="chip" aria-pressed={ratio === r.id} onClick={() => setRatio(r.id)}>{r.label}</button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="label" id="duration-label">Duration</span>
                <div className="chips" role="group" aria-labelledby="duration-label">
                  {allowedDurations.map((d) => (
                    <button key={d} type="button" className="chip" aria-pressed={duration === d} onClick={() => setDuration(d)}>{d}s</button>
                  ))}
                </div>
              </div>
            </div>

            <div className="submit-row">
              <p className="notice">1 video = 1 token. Runway API balance is billed separately.</p>
              <button className="btn btn-primary" type="submit" disabled={pending || schemaMissing || credits < 1}>
                <Clapperboard size={16} aria-hidden="true" />
                {pending ? "Sending..." : credits < 1 ? "Token habis" : "Buat video"}
              </button>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
          </form>

          <section className="upgrade" id="upgrade" style={{ marginTop: 36 }}>
            <div>
              <span className="label">Paket & langganan</span>
              <h2>Upgrade akun Anda</h2>
              <p className="notice">Pembayaran aman melalui invoice Xendit.</p>
            </div>
            <div className="plans" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginTop: 16 }}>
              <article className="plan" style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 20 }}>
                <span className="label">Free</span>
                <h3>Gratis</h3>
                <p>3 token awal</p>
                <p className="notice">Untuk mencoba AI Video Studio.</p>
                {!isPro && <strong className="notice">Paket aktif</strong>}
              </article>
              <article className="plan plan-pro" style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 20 }}>
                <span className="label">Pro bulanan</span>
                <h3>Rp49.000 <small>/ 30 hari</small></h3>
                <p>50 token tambahan</p>
                <p className="notice">Masa aktif 30 hari. Token ditambahkan setelah pembayaran terverifikasi.</p>
                <button className="btn btn-primary" type="button" onClick={startCheckout} disabled={checkoutPending}>
                  <Sparkles size={15} /> {checkoutPending ? "Menyiapkan pembayaran..." : isPro ? "Perpanjang Pro" : "Upgrade dengan Xendit"}
                </button>
              </article>
            </div>
            {billingError && <p className="error" role="alert">{billingError}</p>}
          </section>
        </section>

        <section className="reel" aria-labelledby="reel-title">
          <div className="reel-head">
            <h2 id="reel-title" style={{ fontSize: 20 }}>Your reel</h2>
            <span className="notice">{generations.length} takes</span>
          </div>
          {generations.length === 0 ? (
            <p className="empty">No takes yet. Write a prompt and call action.</p>
          ) : (
            <ul className="reel-list">{generations.map((g) => <TakeCard key={g.id} generation={g} />)}</ul>
          )}
        </section>
      </main>
    </div>
  );
}
