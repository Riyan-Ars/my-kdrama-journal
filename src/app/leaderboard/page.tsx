"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { getDisplayUsername } from "@/lib/auth";

type TopDramaItem = {
  rank: number;
  title: string;
  poster_path: string | null;
};

type LeaderboardRow = {
  user_id: string;
  username: string;
  avatar_url?: string | null;
  completed_count: number;
  watching_count: number;
  total_dramas: number;
  avg_rating: number | null;
  top_dramas?: TopDramaItem[];
};

function getPosterUrl(path: string | null | undefined) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `https://image.tmdb.org/t/p/w300${path}`;
}

function getMedalStyle(rank: number) {
  if (rank === 1) {
    return {
      ring: "border-amber-300/45 bg-gradient-to-b from-amber-400/20 via-fuchsia-500/10 to-white/[0.03] shadow-[0_0_50px_rgba(251,191,36,0.16)]",
      badge: "border-amber-300/50 bg-amber-400/20 text-amber-200",
      avatar: "from-amber-300/40 to-fuchsia-400/30 ring-amber-300/50 text-amber-100",
      label: "👑 #1",
    };
  }

  if (rank === 2) {
    return {
      ring: "border-slate-300/35 bg-gradient-to-b from-slate-300/15 to-white/[0.03] shadow-[0_0_36px_rgba(203,213,225,0.1)]",
      badge: "border-slate-300/40 bg-slate-300/15 text-slate-100",
      avatar: "from-slate-300/35 to-violet-400/25 ring-slate-300/40 text-slate-100",
      label: "🥈 #2",
    };
  }

  return {
    ring: "border-orange-300/30 bg-gradient-to-b from-orange-400/15 to-white/[0.03] shadow-[0_0_32px_rgba(251,146,60,0.09)]",
    badge: "border-orange-300/35 bg-orange-400/15 text-orange-200",
    avatar: "from-orange-300/30 to-pink-400/25 ring-orange-300/35 text-orange-100",
    label: "🥉 #3",
  };
}

export default function LeaderboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;

      if (!session?.user) {
        setAuthLoading(false);
        router.replace("/login");
        return;
      }

      setUser(session.user);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (!session?.user) {
        setUser(null);
        setAuthLoading(false);
        router.replace("/login");
        return;
      }

      setUser(session.user);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (!user?.id) return;

    let active = true;

    async function fetchLeaderboard() {
      setLoading(true);
      setError("");

      const { data, error: rpcError } = await supabase.rpc("get_leaderboard");

      if (!active) return;

      if (rpcError) {
        console.error("Leaderboard error:", rpcError);
        setError(rpcError.message);
        setRows([]);
      } else {
        setRows(
          ((data ?? []) as LeaderboardRow[]).map((row) => ({
            ...row,
            completed_count: Number(row.completed_count) || 0,
            watching_count: Number(row.watching_count) || 0,
            total_dramas: Number(row.total_dramas) || 0,
            avg_rating:
              row.avg_rating !== null && row.avg_rating !== undefined
                ? Number(row.avg_rating)
                : null,
            top_dramas: Array.isArray(row.top_dramas) ? row.top_dramas : [],
          }))
        );
      }

      setLoading(false);
    }

    fetchLeaderboard();

    return () => {
      active = false;
    };
  }, [user?.id]);

  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null);
    router.replace("/login");
  }

  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07040c] text-white">
        <div className="text-sm text-white/40">Memeriksa sesi...</div>
      </main>
    );
  }

  const displayName = getDisplayUsername(user);
  const myIndex = rows.findIndex((row) => row.user_id === user.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : null;
  const myRow = myIndex >= 0 ? rows[myIndex] : null;
  const podium = rows.slice(0, 3);
  const maxCompleted = Math.max(1, rows[0]?.completed_count ?? 1);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#07040c] text-white">
      {/* CINEMATIC BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_8%,rgba(217,70,239,0.2),transparent_32%),radial-gradient(circle_at_15%_80%,rgba(251,191,36,0.08),transparent_28%),radial-gradient(circle_at_50%_50%,rgba(124,58,237,0.12),transparent_40%),linear-gradient(135deg,#05030a_0%,#0b0614_50%,#05030a_100%)]" />
        <div className="absolute -right-32 top-0 h-[520px] w-[520px] rounded-full bg-fuchsia-500/12 blur-[150px]" />
        <div className="absolute -left-32 bottom-0 h-[420px] w-[420px] rounded-full bg-amber-400/10 blur-[140px]" />
      </div>

      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07040c]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-white/75 transition hover:border-fuchsia-300/30 hover:text-white"
            >
              <span>←</span>
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-fuchsia-300/25 bg-fuchsia-400/10 sm:flex">
                <img
                  src="/logo.png"
                  alt="My K-Drama Journal"
                  className="h-full w-full object-contain p-1"
                />
              </div>
              <div className="truncate text-sm font-semibold text-fuchsia-200 sm:text-base">
                Leaderboard
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/60 sm:inline">
              {displayName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-white/65 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        {/* HERO */}
        <section className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-amber-400/[0.04] px-5 py-6 shadow-[0_20px_70px_rgba(0,0,0,0.35)] sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-amber-300/15 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.35em] text-amber-300/80">
                TOP K-DRAMA FINISHERS
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">
                Leaderboard{" "}
                <span className="bg-gradient-to-r from-amber-200 via-fuchsia-300 to-pink-300 bg-clip-text text-transparent">
                  Tamat
                </span>{" "}
                🏆
              </h1>
              <p className="mt-2 max-w-lg text-xs leading-6 text-white/50 sm:text-sm">
                Peringkat pengguna berdasarkan jumlah K-Drama berstatus{" "}
                <span className="text-emerald-300">COMPLETED</span>. Daftar drama
                pribadi masing-masing tetap rahasia.
              </p>
            </div>

            {myRow && myRank !== null && (
              <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-fuchsia-300/25 bg-fuchsia-500/10 px-4 py-3 backdrop-blur-md">
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider text-fuchsia-200/70">
                    Peringkat Kamu
                  </div>
                  <div className="text-2xl font-bold text-fuchsia-200">
                    #{myRank}
                  </div>
                </div>
                <div className="h-9 w-px bg-white/10" />
                <div>
                  <div className="text-sm font-semibold text-white">
                    {myRow.completed_count} tamat
                  </div>
                  <div className="text-[11px] text-white/45">
                    dari {myRow.total_dramas} drama
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* CONTENT */}
        {loading ? (
          <div className="mt-6 space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-2xl border border-white/[0.07] bg-white/[0.03]"
              />
            ))}
          </div>
        ) : error ? (
          <section className="mt-6 rounded-3xl border border-amber-300/25 bg-amber-500/10 p-6 text-center sm:p-8">
            <div className="text-lg font-semibold text-amber-200">
              Fungsi leaderboard belum diaktifkan di Supabase
            </div>
            <p className="mx-auto mt-2 max-w-xl text-xs leading-6 text-amber-100/70 sm:text-sm">
              Jalankan file migrasi{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5 text-amber-200">
                supabase/migrations/002_leaderboard.sql
              </code>{" "}
              di <strong>Supabase Dashboard → SQL Editor</strong>, lalu refresh
              halaman ini.
            </p>
            <div className="mt-3 text-[11px] text-amber-200/50">{error}</div>
          </section>
        ) : rows.length === 0 ? (
          <section className="mt-6 rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-12 text-center">
            <div className="text-base font-medium text-white">
              Belum ada data peringkat.
            </div>
            <p className="mt-1 text-xs text-white/40">
              Tambahkan dan tamatkan drama untuk muncul di leaderboard.
            </p>
          </section>
        ) : (
          <>
            {/* PODIUM TOP 3 */}
            {podium.length > 0 && (
              <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end sm:gap-4">
                {podium.map((row, idx) => {
                  const rank = idx + 1;
                  const style = getMedalStyle(rank);
                  const isMe = row.user_id === user.id;
                  const initial = (row.username[0] || "U").toUpperCase();

                  const orderClass =
                    rank === 1
                      ? "sm:order-2 sm:py-8"
                      : rank === 2
                      ? "sm:order-1"
                      : "sm:order-3";

                  return (
                    <article
                      key={row.user_id}
                      className={`relative flex flex-col items-center rounded-3xl border p-5 text-center backdrop-blur-md transition hover:-translate-y-0.5 ${style.ring} ${orderClass}`}
                    >
                      <span
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${style.badge}`}
                      >
                        {style.label}
                      </span>

                      <div
                        className={`mt-4 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br text-xl font-bold ring-2 sm:h-16 sm:w-16 ${style.avatar}`}
                      >
                        {row.avatar_url ? (
                          <img
                            src={row.avatar_url}
                            alt={row.username}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initial
                        )}
                      </div>

                      <div className="mt-3 flex items-center gap-1.5">
                        <h2 className="truncate text-base font-semibold text-white sm:text-lg">
                          {row.username}
                        </h2>
                        {isMe && (
                          <span className="rounded-full bg-fuchsia-400/20 px-2 py-0.5 text-[9px] font-semibold text-fuchsia-200">
                            Kamu
                          </span>
                        )}
                      </div>

                      <div className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                        {row.completed_count}
                      </div>
                      <div className="text-[10px] uppercase tracking-[0.2em] text-white/45">
                        Drama Tamat
                      </div>

                      <div className="mt-4 flex items-center gap-3 text-[11px] text-white/50">
                        <span>▶ {row.watching_count}</span>
                        <span>▣ {row.total_dramas}</span>
                        <span className="text-amber-300">
                          ★ {row.avg_rating ?? "-"}
                        </span>
                      </div>

                      {/* TOP 3 POSTERS */}
                      {row.top_dramas && row.top_dramas.length > 0 && (
                        <div className="mt-4 grid w-full max-w-[230px] grid-cols-3 gap-2">
                          {[1, 2, 3].map((slot) => {
                            const fav = row.top_dramas?.find(
                              (item) => Number(item.rank) === slot
                            );
                            const poster = getPosterUrl(fav?.poster_path);

                            return (
                              <div
                                key={slot}
                                title={fav?.title ?? `Top ${slot} kosong`}
                                className="relative aspect-[2/3] overflow-hidden rounded-lg border border-white/10 bg-black/30"
                              >
                                {poster ? (
                                  <img
                                    src={poster}
                                    alt={fav?.title ?? `Top ${slot}`}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-[9px] text-white/20">
                                    #{slot}
                                  </div>
                                )}
                                <span className="absolute left-1 top-1 rounded bg-black/70 px-1 py-0.5 text-[8px] font-bold text-amber-200">
                                  #{slot}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            )}

            {/* FULL RANKING LIST */}
            <section className="mt-6 overflow-hidden rounded-3xl border border-white/[0.08] bg-[#110a1a]/80 backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3.5 sm:px-6">
                <h2 className="text-sm font-semibold text-white">
                  Semua Peringkat
                </h2>
                <span className="text-xs text-white/40">
                  {rows.length} pengguna
                </span>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {rows.map((row, idx) => {
                  const rank = idx + 1;
                  const isMe = row.user_id === user.id;
                  const initial = (row.username[0] || "U").toUpperCase();
                  const barPercent = Math.round(
                    (row.completed_count / maxCompleted) * 100
                  );

                  return (
                    <div
                      key={row.user_id}
                      className={`flex items-center gap-3 px-4 py-3.5 transition sm:gap-4 sm:px-6 sm:py-4 ${
                        isMe
                          ? "bg-fuchsia-500/[0.09]"
                          : "hover:bg-white/[0.025]"
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          rank === 1
                            ? "bg-amber-400/20 text-amber-200"
                            : rank === 2
                            ? "bg-slate-300/15 text-slate-200"
                            : rank === 3
                            ? "bg-orange-400/15 text-orange-200"
                            : "bg-white/[0.04] text-white/45"
                        }`}
                      >
                        #{rank}
                      </div>

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-fuchsia-400/25 to-violet-500/25 text-sm font-semibold text-fuchsia-100 ring-1 ring-white/10">
                        {row.avatar_url ? (
                          <img
                            src={row.avatar_url}
                            alt={row.username}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initial
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">
                            {row.username}
                          </span>
                          {isMe && (
                            <span className="shrink-0 rounded-full bg-fuchsia-400/20 px-2 py-0.5 text-[9px] font-semibold text-fuchsia-200">
                              Kamu
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 transition-all"
                            style={{ width: `${barPercent}%` }}
                          />
                        </div>
                        <div className="mt-1 flex gap-3 text-[10px] text-white/40 sm:hidden">
                          <span>▶ {row.watching_count} watching</span>
                          <span>Total {row.total_dramas}</span>
                        </div>
                      </div>

                      {/* TOP 3 MINI POSTERS (DESKTOP) */}
                      {row.top_dramas && row.top_dramas.length > 0 && (
                        <div className="hidden items-center gap-1.5 md:flex">
                          {[1, 2, 3].map((slot) => {
                            const fav = row.top_dramas?.find(
                              (item) => Number(item.rank) === slot
                            );
                            const poster = getPosterUrl(fav?.poster_path);

                            return (
                              <div
                                key={slot}
                                title={fav?.title ?? `Top ${slot} kosong`}
                                className="relative h-12 w-8 shrink-0 overflow-hidden rounded-md border border-white/10 bg-black/30"
                              >
                                {poster ? (
                                  <img
                                    src={poster}
                                    alt={fav?.title ?? `Top ${slot}`}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-[8px] text-white/20">
                                    {slot}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="hidden items-center gap-6 text-right text-xs text-white/45 sm:flex">
                        <div>
                          <div className="font-medium text-white/75">
                            {row.watching_count}
                          </div>
                          <div className="text-[10px] text-white/35">
                            Watching
                          </div>
                        </div>
                        <div>
                          <div className="font-medium text-white/75">
                            {row.total_dramas}
                          </div>
                          <div className="text-[10px] text-white/35">Total</div>
                        </div>
                        <div>
                          <div className="font-medium text-amber-300">
                            {row.avg_rating ?? "-"}
                          </div>
                          <div className="text-[10px] text-white/35">
                            Rating
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="text-lg font-bold text-emerald-300 sm:text-xl">
                          {row.completed_count}
                        </div>
                        <div className="text-[9px] uppercase tracking-wider text-white/35">
                          Tamat
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
