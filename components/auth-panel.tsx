"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

function friendlyError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("not confirmed")) return "Email belum dikonfirmasi. Periksa kotak masuk dan folder spam, atau kirim ulang email konfirmasi.";
  if (m.includes("password") && (m.includes("weak") || m.includes("at least"))) return message;
  if (m.includes("rate limit")) return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  if (m.includes("invalid login credentials")) return "Email atau kata sandi salah. Jika baru mendaftar, konfirmasi email terlebih dahulu.";
  if (m.includes("email address not authorized")) return "Supabase belum diatur untuk mengirim email ke alamat ini. Admin perlu mengaktifkan SMTP khusus di Supabase.";
  return message;
}

export function AuthPanel({ initialError = null }: { initialError?: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);

  const emailRedirectTo = () => `${window.location.origin}/auth/callback`;

  async function resendConfirmation() {
    if (!email.trim()) {
      setError("Masukkan alamat email terlebih dahulu.");
      return;
    }
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: emailRedirectTo() },
      });
      if (error) setError(friendlyError(error.message));
      else setNotice("Permintaan kirim ulang berhasil diproses. Periksa kotak masuk, folder Spam, dan Promotions.");
    } catch {
      setError("Tidak dapat menghubungi layanan email. Coba lagi beberapa saat.");
    } finally {
      setResending(false);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    setCanResend(false);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          setError(friendlyError(error.message));
          if (error.message.toLowerCase().includes("not confirmed")) setCanResend(true);
        } else router.replace("/");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: emailRedirectTo() },
        });
        if (error) setError(friendlyError(error.message));
        else if (data.session) router.replace("/");
        else if (data.user && data.user.identities?.length === 0) {
          setCanResend(true);
          setNotice("Email ini sudah pernah didaftarkan tetapi belum dapat masuk. Tidak perlu membuat akun baru. Tekan Kirim Ulang Email Konfirmasi di bawah.");
        } else {
          setCanResend(true);
          setNotice("Pendaftaran diterima. Email konfirmasi akan dikirim jika layanan email Supabase aktif. Periksa Inbox, Spam, dan Promotions; jika belum masuk, tekan Kirim Ulang Email Konfirmasi.");
        }
      }
    } catch {
      setError("Tidak dapat menghubungi layanan pendaftaran. Periksa koneksi lalu coba lagi.");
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
                  setCanResend(false);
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
                minLength={mode === "signup" ? 12 : 6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode === "signup" && <span className="notice">Minimal 12 karakter sesuai kebijakan keamanan proyek.</span>}
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            {notice && <p className="notice" role="status">{notice}</p>}
            <button className="btn btn-primary" type="submit" disabled={pending || resending}>
              {pending ? "Memproses..." : mode === "login" ? "Masuk" : "Buat akun"}
            </button>
            {mode === "signup" && canResend && (
              <button className="btn" type="button" onClick={resendConfirmation} disabled={pending || resending}>
                {resending ? "Mengirim..." : "Kirim Ulang Email Konfirmasi"}
              </button>
            )}
          </form>
          {mode === "login" && (
            <button className="btn" type="button" onClick={resendConfirmation} disabled={pending || resending}>
              {resending ? "Mengirim..." : "Kirim Ulang Email Konfirmasi"}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
