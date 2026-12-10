"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

function friendlyError(message: string, mode: Mode) {
  const m = message.toLowerCase();
  if (m.includes("not confirmed")) return "Email belum dikonfirmasi. Periksa kotak masuk dan folder spam, lalu klik tautan konfirmasi.";
  if (m.includes("password") && (m.includes("weak") || m.includes("at least"))) return message;
  if (m.includes("rate limit")) return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  if (m.includes("invalid login credentials")) return "Email atau kata sandi salah. Jika baru mendaftar, konfirmasi email terlebih dahulu.";
  return `Supabase: ${message}`;
}

export function AuthPanel({ initialError = null }: { initialError?: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setError(friendlyError(error.message, mode));
        else router.replace("/");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
          },
        });
        if (error) setError(friendlyError(error.message, mode));
        else if (data.session) router.replace("/");
        else setNotice("Pendaftaran berhasil. Periksa email dan folder spam, lalu klik tautan konfirmasi sebelum masuk.");
      }
    } catch {
      setError("Could not reach the sign-in service. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="tally" aria-hidden="true" />
          AI Video Studio
        </div>
      </header>
      <main className="auth">
        <div className="auth-card">
          <div>
            <h1>Roll camera on a sentence.</h1>
            <p className="notice" style={{ marginTop: 10 }}>
              Masuk untuk membuat prompt, menghasilkan video dengan Runway, dan menyimpan proyek Anda.
            </p>
          </div>

          <div className="tabs" role="tablist" aria-label="Account">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                className="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setNotice(null);
                }}
              >
                {m === "login" ? "Masuk" : "Daftar"}
              </button>
            ))}
          </div>

          <form className="auth-form" onSubmit={onSubmit}>
            <label className="field">
              <span className="label">Email</span>
              <input
                className="input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="label">Kata sandi</span>
              <input
                className="input"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            {notice && <p className="notice" role="status">{notice}</p>}
            <button className="btn btn-primary" type="submit" disabled={pending}>
              {pending ? "Memproses..." : mode === "login" ? "Masuk" : "Buat akun"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
