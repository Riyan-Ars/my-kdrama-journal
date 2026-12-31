"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  normalizeUsername,
  usernameToEmail,
  validateUsername,
} from "@/lib/auth";

type AuthMode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;

      if (session) {
        router.replace("/");
        return;
      }

      setCheckingSession(false);
    });

    return () => {
      active = false;
    };
  }, [router]);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setInfo("");
    setConfirmPassword("");
  }

  function mapAuthError(message: string): string {
    const lower = message.toLowerCase();

    if (lower.includes("invalid login credentials")) {
      return "Username atau password salah.";
    }

    if (lower.includes("user already registered")) {
      return "Username sudah terdaftar. Silakan gunakan username lain atau masuk.";
    }

    if (lower.includes("email not confirmed")) {
      return "Akun belum terkonfirmasi di Supabase. Matikan 'Confirm email' di Supabase Auth → Providers → Email.";
    }

    if (lower.includes("password should be at least")) {
      return "Password minimal 6 karakter.";
    }

    if (lower.includes("rate limit")) {
      return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    }

    return message;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInfo("");

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }

    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }

    if (mode === "register" && password !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    const cleanUsername = normalizeUsername(username);
    const email = usernameToEmail(cleanUsername);

    setSubmitting(true);

    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          setError(mapAuthError(signInError.message));
          return;
        }

        router.replace("/");
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: cleanUsername,
            },
          },
        });

        if (signUpError) {
          setError(mapAuthError(signUpError.message));
          return;
        }

        // Supabase returns a user with empty identities if email is already registered (when email enumeration protection is on)
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setError("Username sudah terdaftar. Silakan masuk atau gunakan username lain.");
          return;
        }

        if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setInfo(
            "Akun berhasil dibuat! Jika Supabase masih meminta konfirmasi email, matikan 'Confirm email' di Supabase Dashboard → Authentication → Providers → Email."
          );
          setMode("login");
          setPassword("");
          setConfirmPassword("");
        }
      }
    } catch {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07040c] text-white">
        <div className="text-sm text-white/40">Memeriksa sesi...</div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07040c] px-4 py-10 text-white">
      {/* CINEMATIC BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_12%,rgba(190,70,150,0.2),transparent_32%),radial-gradient(circle_at_20%_85%,rgba(95,70,180,0.16),transparent_30%),linear-gradient(135deg,#05030a_0%,#0a0612_50%,#05030a_100%)]" />
        <div className="absolute -right-32 top-0 h-[480px] w-[480px] rounded-full bg-fuchsia-500/12 blur-[140px]" />
        <div className="absolute -left-32 bottom-0 h-[400px] w-[400px] rounded-full bg-violet-600/12 blur-[130px]" />
      </div>

      <div className="w-full max-w-[440px]">
        {/* BRAND */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-3xl border border-fuchsia-300/25 bg-fuchsia-400/10 shadow-[0_0_40px_rgba(244,114,182,0.2)]">
            <img
              src="/logo.png"
              alt="My K-Drama Journal"
              className="h-full w-full object-contain p-1.5"
            />
          </div>
          <div className="mt-4 text-[11px] font-semibold tracking-[0.35em] text-white/40">
            MY K-DRAMA
          </div>
          <div className="text-2xl font-semibold text-fuchsia-300">JOURNAL</div>
          <p className="mt-2 text-xs text-white/40">
            {mode === "login"
              ? "Masuk untuk melihat journal K-Drama kamu."
              : "Buat akun baru untuk mulai mencatat K-Drama kamu."}
          </p>
        </div>

        {/* CARD */}
        <section className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {/* MODE TOGGLE */}
          <div className="mb-6 grid grid-cols-2 rounded-2xl border border-white/[0.08] bg-black/30 p-1">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-xl py-2.5 text-xs font-medium transition ${
                mode === "login"
                  ? "bg-gradient-to-r from-fuchsia-300 to-pink-400 font-semibold text-black shadow-[0_0_20px_rgba(244,114,182,0.2)]"
                  : "text-white/45 hover:text-white"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`rounded-xl py-2.5 text-xs font-medium transition ${
                mode === "register"
                  ? "bg-gradient-to-r from-fuchsia-300 to-pink-400 font-semibold text-black shadow-[0_0_20px_rgba(244,114,182,0.2)]"
                  : "text-white/45 hover:text-white"
              }`}
            >
              Daftar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="username" className="label">
                Username
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="contoh: riyan"
                disabled={submitting}
                className="input"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimal 6 karakter"
                  disabled={submitting}
                  className="input pr-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs text-white/40 transition hover:bg-white/[0.06] hover:text-white"
                  aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                >
                  {showPassword ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label htmlFor="confirmPassword" className="label">
                  Konfirmasi Password
                </label>
                <input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Ulangi password"
                  disabled={submitting}
                  className="input"
                  required
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-xs leading-5 text-red-200">
                {error}
              </div>
            )}

            {info && (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs leading-5 text-emerald-200">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-12 w-full rounded-2xl bg-gradient-to-r from-fuchsia-300 to-pink-400 text-sm font-semibold text-black shadow-[0_0_28px_rgba(244,114,182,0.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Memproses..."
                : mode === "login"
                ? "Masuk"
                : "Buat Akun"}
            </button>
          </form>
        </section>

        <p className="mt-6 text-center text-[11px] text-white/25">
          Setiap akun memiliki daftar K-Drama sendiri yang privat.
        </p>
      </div>
    </main>
  );
}
