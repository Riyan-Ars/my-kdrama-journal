"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { getDisplayUsername } from "../lib/auth";

type Drama = {
  id: number;
  title: string;
  korean_title: string | null;
  tmdb_id: number | null;
  poster_path: string | null;
  release_date: string | null;
  total_episodes: number | null;
  current_episode: number | null;
  genres: string[] | string | null;
  tmdb_rating: number | null;
  status: string | null;
};

type DramaForm = {
  title: string;
  korean_title: string;
  tmdb_id: string;
  poster_path: string;
  release_date: string;
  total_episodes: string;
  current_episode: string;
  genres: string;
  tmdb_rating: string;
  status: string;
};

type TMDBResult = {
  id: number;
  title: string;
  korean_title?: string | null;
  poster_path?: string | null;
  release_date?: string | null;
  total_episodes?: number | null;
  tmdb_rating?: number | null;
  overview?: string | null;
  genres?: string[] | null;
};

const emptyForm: DramaForm = {
  title: "",
  korean_title: "",
  tmdb_id: "",
  poster_path: "",
  release_date: "",
  total_episodes: "",
  current_episode: "0",
  genres: "",
  tmdb_rating: "",
  status: "WATCHING",
};

const statusOptions = [
  "WATCHING",
  "COMPLETED"
];

function getPosterUrl(path: string | null | undefined) {
  if (!path) return null;

  if (
    path.startsWith("http://") ||
    path.startsWith("https://")
  ) {
    return path;
  }

  return `https://image.tmdb.org/t/p/w500${path}`;
}

function getGenres(genres: Drama["genres"]) {
  if (!genres) return [];

  if (Array.isArray(genres)) {
    return genres;
  }

  if (typeof genres === "string") {
    try {
      const parsed = JSON.parse(genres);

      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {}

    return genres
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function formatDate(date: string | null) {
  if (!date) return "-";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusClass(status: string) {
  if (status === "COMPLETED") {
    return "border-white/30 text-white";
  }

  if (status === "WATCHING") {
    return "border-white/50 text-white";
  }

  if (status === "DROPPED") {
    return "border-red-400/40 text-red-300";
  }

  return "border-white/20 text-white/55";
}

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [dramas, setDramas] = useState<Drama[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [activeNav, setActiveNav] = useState("DASHBOARD");
  const [sortMode, setSortMode] = useState("RECENT");

  const ITEMS_PER_PAGE = 10;

  const [showModal, setShowModal] = useState(false);
  const [editingDrama, setEditingDrama] =
    useState<Drama | null>(null);

  const [form, setForm] =
    useState<DramaForm>(emptyForm);

  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] =
    useState<number | null>(null);

  /*
   * ========================================
   * TMDB SEARCH
   * ========================================
   */

  const [tmdbQuery, setTmdbQuery] = useState("");
  const [tmdbResults, setTmdbResults] =
    useState<TMDBResult[]>([]);
  const [tmdbLoading, setTmdbLoading] =
    useState(false);
  const [tmdbError, setTmdbError] =
    useState("");

  const [tmdbYearEnabled, setTmdbYearEnabled] =
    useState(false);
  const [tmdbYear, setTmdbYear] =
    useState("");

  const [selectedTMDB, setSelectedTMDB] =
    useState<TMDBResult | null>(null);

  /*
   * ========================================
   * AUTH SESSION
   * ========================================
   */

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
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

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (!session?.user) {
        setUser(null);
        setDramas([]);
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

  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null);
    setDramas([]);
    router.replace("/login");
  }

  /*
   * ========================================
   * FETCH DRAMAS
   * ========================================
   */

  async function fetchDramas(userId: string) {
    setLoading(true);

    const { data, error } = await supabase
      .from("dramas")
      .select("*")
      .eq("user_id", userId)
      .order("id", { ascending: true });

    if (error) {
      console.error("Fetch dramas error:", error);

      alert(
        `Gagal mengambil data drama:\n${error.message}`
      );

      setDramas([]);
    } else {
      setDramas((data ?? []) as Drama[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (!user?.id) return;
    fetchDramas(user.id);
  }, [user?.id]);

  /*
   * ========================================
   * DASHBOARD FILTER
   * ========================================
   */

  const filteredDramas = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return [...dramas]
      .filter((drama) => {
      const matchesSearch =
        !keyword ||
        drama.title
          .toLowerCase()
          .includes(keyword) ||
        (drama.korean_title ?? "")
          .toLowerCase()
          .includes(keyword);

      const matchesFilter =
        filter === "ALL" ||
        (drama.status ?? "WATCHING") ===
          filter;

        return matchesSearch && matchesFilter;
      })
      .sort((a, b) => {
        if (sortMode === "RATING") {
          return Number(b.tmdb_rating ?? -1) - Number(a.tmdb_rating ?? -1);
        }

        if (sortMode === "RELEASE") {
          return (
            new Date(b.release_date ?? "1900-01-01").getTime() -
            new Date(a.release_date ?? "1900-01-01").getTime()
          );
        }

        return b.id - a.id;
      });
  }, [dramas, search, filter, sortMode]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDramas.length / ITEMS_PER_PAGE)
  );

  const paginatedDramas = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredDramas.slice(
      start,
      start + ITEMS_PER_PAGE
    );
  }, [filteredDramas, currentPage]);

  const inputNumberById = useMemo(() => {
    const oldestFirst = [...dramas].sort(
      (a, b) => a.id - b.id
    );

    return new Map(
      oldestFirst.map((drama, index) => [
        drama.id,
        index + 1,
      ])
    );
  }, [dramas]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const completedCount = dramas.filter(
    (drama) => drama.status === "COMPLETED"
  ).length;

  const watchingCount = dramas.filter(
    (drama) => drama.status === "WATCHING"
  ).length;

  const rated = dramas.filter(
    (drama) =>
      drama.tmdb_rating !== null &&
      drama.tmdb_rating !== undefined
  );

  const averageRating =
    rated.length > 0
      ? (
          rated.reduce(
            (sum, drama) =>
              sum + Number(drama.tmdb_rating),
            0
          ) / rated.length
        ).toFixed(1)
      : "-";

  /*
   * ========================================
   * FORM
   * ========================================
   */

  function updateForm(
    field: keyof DramaForm,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function resetTMDBSearch() {
    setTmdbQuery("");
    setTmdbYear("");
    setTmdbYearEnabled(false);
    setTmdbResults([]);
    setTmdbError("");
    setSelectedTMDB(null);
  }

  function openAddModal() {
    setEditingDrama(null);
    setForm(emptyForm);

    resetTMDBSearch();

    setShowModal(true);
  }

  function openEditModal(drama: Drama) {
    setEditingDrama(drama);

    setForm({
      title: drama.title ?? "",
      korean_title: drama.korean_title ?? "",
      tmdb_id:
        drama.tmdb_id !== null
          ? String(drama.tmdb_id)
          : "",
      poster_path: drama.poster_path ?? "",
      release_date: drama.release_date ?? "",
      total_episodes:
        drama.total_episodes !== null
          ? String(drama.total_episodes)
          : "",
      current_episode:
        drama.current_episode !== null
          ? String(drama.current_episode)
          : "0",
      genres: getGenres(drama.genres).join(", "),
      tmdb_rating:
        drama.tmdb_rating !== null
          ? String(drama.tmdb_rating)
          : "",
      status:
        drama.status ?? "WATCHING",
    });

    resetTMDBSearch();

    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;

    setShowModal(false);
    setEditingDrama(null);
    setForm(emptyForm);
    resetTMDBSearch();
  }

  /*
   * ========================================
   * TMDB SEARCH
   * ========================================
   */

  async function searchTMDB() {
    const query = tmdbQuery.trim();
    const year = tmdbYear.trim();

    if (!query) {
      setTmdbResults([]);
      setTmdbError("Masukkan judul drama terlebih dahulu.");
      return;
    }

    if (tmdbYearEnabled && year) {
      const yearNumber = Number(year);

      if (
        !Number.isInteger(yearNumber) ||
        yearNumber < 1900 ||
        yearNumber > new Date().getFullYear()
      ) {
        setTmdbResults([]);
        setTmdbError("Tahun rilis tidak valid.");
        return;
      }
    }

    setTmdbLoading(true);
    setTmdbError("");

    try {
      const params = new URLSearchParams();
      params.set("query", query);

      if (tmdbYearEnabled && year) {
        params.set("year", year);
      }

      const response = await fetch(
        `/api/tmdb/search?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ?? "Gagal mencari TMDB."
        );
      }

      const results = Array.isArray(data)
        ? data
        : Array.isArray(data?.results)
        ? data.results
        : [];

      setTmdbResults(results);
    } catch (error: any) {
      console.error("TMDB search error:", error);

      setTmdbResults([]);

      setTmdbError(
        error?.message ??
          "Gagal mencari drama dari TMDB."
      );
    } finally {
      setTmdbLoading(false);
    }
  }

  function handleTMDBKeyDown(
    event: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      searchTMDB();
    }
  }

  function selectTMDBDrama(drama: TMDBResult) {
    setSelectedTMDB(drama);

    setForm((current) => ({
      ...current,

      title: drama.title ?? "",

      korean_title:
        drama.korean_title ?? "",

      tmdb_id:
        drama.id !== undefined
          ? String(drama.id)
          : "",

      poster_path:
        drama.poster_path ?? "",

      release_date:
        drama.release_date ?? "",

      total_episodes:
        drama.total_episodes !== null &&
        drama.total_episodes !== undefined
          ? String(drama.total_episodes)
          : "",

      current_episode: "0",

      genres:
        drama.genres?.join(", ") ?? "",

      tmdb_rating:
        drama.tmdb_rating !== null &&
        drama.tmdb_rating !== undefined
          ? String(drama.tmdb_rating)
          : "",

      status: "WATCHING",
    }));
  }

  /*
   * ========================================
   * SAVE / UPDATE
   * ========================================
   */

  async function handleSaveDrama() {
    if (!form.title.trim()) {
      alert("Title wajib diisi.");
      return;
    }

    const totalEpisodes = Math.max(
      0,
      Number(form.total_episodes) || 0
    );

    let currentEpisode = Math.max(
      0,
      Number(form.current_episode) || 0
    );

    if (totalEpisodes > 0) {
      currentEpisode = Math.min(
        currentEpisode,
        totalEpisodes
      );
    }

    const rating =
      form.tmdb_rating.trim() !== ""
        ? Number(form.tmdb_rating)
        : null;

    if (
      rating !== null &&
      (Number.isNaN(rating) ||
        rating < 0 ||
        rating > 10)
    ) {
      alert("Rating harus antara 0 sampai 10.");
      return;
    }

    const genres = form.genres
      .split(",")
      .map((genre) => genre.trim())
      .filter(Boolean);

    let finalEpisode = currentEpisode;
    let finalStatus = form.status;

    if (
      form.status === "COMPLETED" &&
      totalEpisodes > 0
    ) {
      finalEpisode = totalEpisodes;
      finalStatus = "COMPLETED";
    }

    if (
      totalEpisodes > 0 &&
      currentEpisode >= totalEpisodes
    ) {
      finalEpisode = totalEpisodes;
      finalStatus = "COMPLETED";
    }

    if (
      finalStatus !== "COMPLETED" &&
      finalEpisode > 0 &&
      finalEpisode < totalEpisodes
    ) {
      finalStatus = "WATCHING";
    }

    const payload = {
      title: form.title.trim(),

      korean_title:
        form.korean_title.trim() || null,

      tmdb_id: form.tmdb_id.trim()
        ? Number(form.tmdb_id)
        : null,

      poster_path:
        form.poster_path.trim() || null,

      release_date:
        form.release_date || null,

      total_episodes: totalEpisodes,

      current_episode: finalEpisode,

      genres,

      tmdb_rating: rating,

      status: finalStatus,
    };

    setSaving(true);

    if (!user) {
      setSaving(false);
      router.replace("/login");
      return;
    }

    try {
      if (editingDrama) {
        const { data, error } =
          await supabase
            .from("dramas")
            .update(payload)
            .eq("id", editingDrama.id)
            .eq("user_id", user.id)
            .select()
            .single();

        if (error) {
          throw error;
        }

        if (!data) {
          throw new Error(
            "Drama tidak berhasil di-update."
          );
        }

        setDramas((current) =>
          current.map((item) =>
            item.id === editingDrama.id
              ? (data as Drama)
              : item
          )
        );
      } else {
        const { data, error } =
          await supabase
            .from("dramas")
            .insert({ ...payload, user_id: user.id })
            .select()
            .single();

        if (error) {
          throw error;
        }

        if (!data) {
          throw new Error(
            "Drama tidak berhasil ditambahkan."
          );
        }

        setDramas((current) => [
          ...current,
          data as Drama,
        ]);
      }

      setShowModal(false);
      setEditingDrama(null);
      setForm(emptyForm);
      resetTMDBSearch();
      setCurrentPage(1);
    } catch (error: any) {
      console.error(
        "Save drama error:",
        error
      );

      alert(
        `Gagal menyimpan drama:\n${
          error?.message ??
          "Unknown error"
        }`
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * ========================================
   * EPISODE + / -
   * ========================================
   */

  async function updateEpisode(
    drama: Drama,
    newEpisode: number
  ) {
    const total =
      Number(drama.total_episodes) || 0;

    let episode = Math.max(
      0,
      newEpisode
    );

    if (total > 0) {
      episode = Math.min(
        episode,
        total
      );
    }

    let newStatus =
      drama.status ?? "WATCHING";

    if (
      total > 0 &&
      episode >= total
    ) {
      episode = total;
      newStatus = "COMPLETED";
    } else if (episode > 0) {
      newStatus = "WATCHING";
    } else {
      newStatus = "WATCHING";
    }

    const oldEpisode =
      drama.current_episode ?? 0;

    const oldStatus =
      drama.status ?? "WATCHING";

    setDramas((current) =>
      current.map((item) =>
        item.id === drama.id
          ? {
              ...item,
              current_episode: episode,
              status: newStatus,
            }
          : item
      )
    );

    if (!user) return;

    const { error } = await supabase
      .from("dramas")
      .update({
        current_episode: episode,
        status: newStatus,
      })
      .eq("id", drama.id)
      .eq("user_id", user.id);

    if (error) {
      console.error(
        "Update episode error:",
        error
      );

      setDramas((current) =>
        current.map((item) =>
          item.id === drama.id
            ? {
                ...item,
                current_episode:
                  oldEpisode,
                status: oldStatus,
              }
            : item
        )
      );

      alert(
        `Gagal menyimpan episode:\n${error.message}`
      );
    }
  }

  /*
   * ========================================
   * DELETE
   * ========================================
   */

  async function handleDeleteDrama() {
    if (deleteId === null || !user) return;

    const targetId = deleteId;

    const previousDramas = dramas;

    setDramas((current) =>
      current.filter(
        (drama) => drama.id !== targetId
      )
    );

    setDeleteId(null);

    const { error } = await supabase
      .from("dramas")
      .delete()
      .eq("id", targetId)
      .eq("user_id", user.id);

    if (error) {
      console.error(
        "Delete drama error:",
        error
      );

      setDramas(previousDramas);

      alert(
        `Gagal menghapus drama:\n${error.message}`
      );
    }
  }

  /*
   * ========================================
   * RENDER
   * ========================================
   */

  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07040c] text-white">
        <div className="text-sm text-white/40">Memeriksa sesi...</div>
      </main>
    );
  }

  const displayName = getDisplayUsername(user);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#07040c] text-white">
      {/* CINEMATIC BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_8%,rgba(190,70,150,0.18),transparent_30%),radial-gradient(circle_at_20%_80%,rgba(95,70,180,0.12),transparent_28%),linear-gradient(135deg,#05030a_0%,#0a0612_50%,#05030a_100%)]" />
        <div className="absolute -right-32 top-0 h-[520px] w-[520px] rounded-full bg-fuchsia-500/10 blur-[140px]" />
        <div className="absolute -left-32 bottom-0 h-[420px] w-[420px] rounded-full bg-violet-600/10 blur-[130px]" />
      </div>

      <div className="mx-auto flex min-h-screen w-full max-w-[1500px]">
        {/* SIDEBAR */}
        <aside className="hidden w-[245px] shrink-0 border-r border-white/[0.07] px-6 py-8 lg:flex lg:flex-col">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 shadow-[0_0_30px_rgba(244,114,182,0.15)]">
                <img
                  src="/logo.png"
                  alt="My K-Drama Journal"
                  className="h-full w-full object-contain p-1"
                />
              </div>
              <div>
                <div className="text-[13px] font-bold tracking-[0.08em]">MY K-DRAMA</div>
                <div className="text-[18px] font-semibold text-fuchsia-300">JOURNAL</div>
              </div>
            </div>
            <p className="mt-4 text-[10px] tracking-[0.18em] text-white/30">记录每一部心动的瞬间 ✦</p>
          </div>

          <nav className="mt-12 space-y-2">
            {[
              ["DASHBOARD", "⌂", "Dashboard"],
              ["DRAMAS", "♡", "My Dramas"],
              ["CALENDAR", "□", "Calendar"],
              ["RATING", "☆", "Top Rated"],
              ["STATS", "◔", "Statistics"],
            ].map(([key, icon, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveNav(key);
                  setCurrentPage(1);

                  if (key === "DASHBOARD") {
                    setSortMode("RECENT");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  } else if (key === "DRAMAS") {
                    setSortMode("RECENT");
                    document.getElementById("dramas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  } else if (key === "CALENDAR") {
                    setSortMode("RELEASE");
                    document.getElementById("dramas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  } else if (key === "RATING") {
                    setSortMode("RATING");
                    document.getElementById("dramas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  } else if (key === "STATS") {
                    document.getElementById("stats")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className={`flex w-full items-center rounded-2xl px-4 py-3 text-left text-sm transition ${
                  activeNav === key
                    ? "border border-fuchsia-400/20 bg-gradient-to-r from-fuchsia-500/15 to-transparent text-fuchsia-200 shadow-[0_0_28px_rgba(244,114,182,0.08)]"
                    : "border border-transparent text-white/45 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-white"
                }`}
              >
                <span className="mr-3 w-4 text-center">{icon}</span>
                {label}
              </button>
            ))}
          </nav>

          <div className="mt-auto space-y-3">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-white/30">
                    Akun
                  </div>
                  <div className="truncate text-sm font-medium text-fuchsia-200">
                    {displayName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="shrink-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] text-white/60 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200"
                >
                  Keluar
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-white/[0.07] bg-white/[0.025] p-5">
              <div className="text-3xl text-fuchsia-300">“</div>
              <p className="mt-1 text-sm leading-6 text-white/55">Every drama leaves a story, every story stays with us.</p>
              <div className="mt-5 h-16 rounded-2xl bg-gradient-to-t from-fuchsia-500/10 to-violet-500/5" />
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 md:px-10 lg:px-12 lg:py-10">
          {/* MOBILE BRAND */}
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 shadow-[0_0_25px_rgba(244,114,182,0.12)]">
                <img
                  src="/logo.png"
                  alt="My K-Drama Journal"
                  className="h-full w-full object-contain p-1"
                />
              </div>
              <div>
                <div className="text-[10px] font-semibold tracking-[0.3em] text-white/40">MY K-DRAMA</div>
                <div className="text-lg font-semibold text-fuchsia-300">JOURNAL</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleLogout} className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/60 transition hover:border-red-400/30 hover:text-red-200">Keluar</button>
              <button type="button" onClick={openAddModal} className="rounded-xl bg-fuchsia-400 px-4 py-2 text-xs font-semibold text-black shadow-[0_0_24px_rgba(244,114,182,0.25)]">+ Add</button>
            </div>
          </div>

          {/* HERO */}
          <section id="dashboard" className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-white/[0.025] px-5 py-7 shadow-2xl sm:px-8 sm:py-9 lg:px-10">
            <div className="absolute inset-y-0 right-0 w-[58%] bg-[radial-gradient(ellipse_at_center,rgba(151,71,163,0.32),transparent_65%)]" />
            <div className="absolute bottom-0 right-[7%] h-28 w-40 opacity-30 [clip-path:polygon(0_100%,0_70%,12%_70%,12%_55%,20%_55%,20%_78%,30%_78%,30%_40%,38%_40%,38%_65%,48%_65%,48%_25%,56%_25%,56%_72%,68%_72%,68%_48%,77%_48%,77%_65%,90%_65%,90%_35%,100%_35%,100%_100%)] bg-gradient-to-t from-fuchsia-300/60 to-violet-300/10" />
            <div className="relative max-w-xl">
              <p className="text-[10px] font-semibold tracking-[0.35em] text-fuchsia-300/70">MY K-DRAMA JOURNAL</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">Welcome back, <span className="text-fuchsia-300">{displayName}</span>! <span className="text-fuchsia-300">♡</span></h1>
              <p className="mt-3 max-w-md text-sm leading-6 text-white/45">Track your K-Drama journey and cherish every unforgettable story.</p>
            </div>
          </section>

          {/* STATS */}
          <section id="stats" className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Total Dramas", value: dramas.length, icon: "▣", tone: "fuchsia" },
              { label: "Completed", value: completedCount, icon: "✓", tone: "emerald" },
              { label: "Watching", value: watchingCount, icon: "▶", tone: "amber" },
              { label: "Average Rating", value: averageRating, icon: "☆", tone: "violet" },
            ].map((stat) => (
              <div key={stat.label} className="group relative overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5 transition hover:-translate-y-0.5 hover:border-fuchsia-300/20">
                <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-full border text-sm ${stat.tone === "emerald" ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-300" : stat.tone === "amber" ? "border-amber-300/20 bg-amber-400/10 text-amber-300" : stat.tone === "violet" ? "border-violet-300/20 bg-violet-400/10 text-violet-300" : "border-fuchsia-300/20 bg-fuchsia-400/10 text-fuchsia-300"}`}>
                  {stat.icon}
                </div>
                <div className="text-2xl font-semibold sm:text-3xl">{stat.value}</div>
                <div className="mt-1 text-[10px] tracking-[0.12em] text-white/35">{stat.label}</div>
              </div>
            ))}
          </section>

          {/* SEARCH / FILTER */}
          <section className="mt-6 flex flex-col gap-3 xl:flex-row">
            <div className="relative min-w-0 flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30">⌕</span>
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari drama favorit kamu..."
                className="h-14 w-full rounded-2xl border border-white/[0.10] bg-white/[0.025] pl-11 pr-5 text-sm text-white outline-none placeholder:text-white/25 transition focus:border-fuchsia-400/50 focus:bg-fuchsia-400/[0.02] focus:shadow-[0_0_25px_rgba(244,114,182,0.08)]"
              />
            </div>

            <div className="flex shrink-0 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-1">
              {[
                ["ALL", "All"],
                ["WATCHING", "Watching"],
                ["COMPLETED", "Completed"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setFilter(value);
                    setCurrentPage(1);
                  }}
                  className={`rounded-xl px-4 py-3 text-xs transition sm:px-5 ${filter === value ? "bg-gradient-to-r from-fuchsia-300 to-pink-400 font-semibold text-black shadow-[0_0_22px_rgba(244,114,182,0.2)]" : "text-white/45 hover:text-white"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className="h-14 shrink-0 rounded-2xl bg-gradient-to-r from-fuchsia-300 to-pink-400 px-6 text-sm font-semibold text-black shadow-[0_0_30px_rgba(244,114,182,0.2)] transition hover:scale-[1.01] hover:shadow-[0_0_40px_rgba(244,114,182,0.3)]"
            >
              + Add Drama <span className="ml-1">✦</span>
            </button>
          </section>

          <div className="mt-6 flex items-center justify-between">
            <div className="text-sm text-white/40"><span className="font-semibold text-fuchsia-300">{filteredDramas.length}</span> drama ditemukan</div>
            <div className="hidden rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-2 text-xs text-white/45 sm:block">✦ Terbaru ditambahkan</div>
          </div>

          {/* DRAMA GRID */}
          <section id="dramas" className="mt-4 scroll-mt-6">
            {loading ? (
              <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-16 text-center text-sm text-white/35">Loading drama...</div>
            ) : filteredDramas.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-16 text-center">
                <div className="text-lg font-medium">Belum ada drama.</div>
                <button type="button" onClick={openAddModal} className="mt-4 text-sm text-fuchsia-300 underline underline-offset-4">Tambahkan drama pertama</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {paginatedDramas.map((drama) => {
                  const total = Number(drama.total_episodes) || 0;
                  const current = Number(drama.current_episode) || 0;
                  const progress = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
                  const poster = getPosterUrl(drama.poster_path);
                  const status = drama.status ?? "WATCHING";
                  const genres = getGenres(drama.genres);
                  const number = inputNumberById.get(drama.id) ?? "-";

                  return (
                    <article key={drama.id} className="group overflow-hidden rounded-3xl border border-white/[0.08] bg-[#110c18]/80 shadow-xl transition duration-300 hover:-translate-y-1 hover:border-fuchsia-300/25 hover:shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
                      <div className="relative aspect-[4/5] overflow-hidden bg-white/[0.03]">
                        {poster ? (
                          <img src={poster} alt={drama.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-white/20">NO POSTER</div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#100914] via-transparent to-black/10" />
                        <div className="absolute left-3 top-3 rounded-lg border border-fuchsia-300/20 bg-[#170d1d]/80 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-200 backdrop-blur">#{number}</div>
                        <div className={`absolute right-3 top-3 rounded-full border px-2.5 py-1 text-[9px] font-bold tracking-wider backdrop-blur ${status === "COMPLETED" ? "border-emerald-300/30 bg-emerald-400/15 text-emerald-300" : "border-amber-300/30 bg-amber-400/15 text-amber-300"}`}>
                          {status}
                        </div>
                      </div>

                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <button type="button" onClick={() => openEditModal(drama)} className="min-w-0 text-left">
                            <h2 className="truncate text-base font-semibold text-white sm:text-lg">{drama.title}</h2>
                            {drama.korean_title && <div className="mt-1 truncate text-xs text-white/35">{drama.korean_title}</div>}
                          </button>
                          <div className="flex shrink-0 gap-1">
                            <button type="button" onClick={() => openEditModal(drama)} className="rounded-lg px-2 py-1 text-white/35 transition hover:bg-white/5 hover:text-white" title="Edit">⋮</button>
                            <button type="button" onClick={() => setDeleteId(drama.id)} className="hidden rounded-lg px-2 py-1 text-red-300/40 transition hover:bg-red-400/10 hover:text-red-300 sm:block" title="Delete">×</button>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-white/45">
                          <span>◷ {current}/{total || "-"}</span>
                          <span className="text-amber-300">★ {drama.tmdb_rating ?? "-"}</span>
                          <span>▣ {formatDate(drama.release_date)}</span>
                        </div>

                        <div className="mt-4">
                          <div className="mb-2 flex items-center justify-between text-[10px] text-white/35"><span>PROGRESS</span><span>{progress}%</span></div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                            <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 shadow-[0_0_10px_rgba(244,114,182,0.5)] transition-all" style={{ width: `${progress}%` }} />
                          </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2">
                          <button type="button" disabled={current <= 0} onClick={() => updateEpisode(drama, current - 1)} className="h-8 w-8 rounded-full border border-white/[0.10] text-xs text-white/50 transition hover:border-fuchsia-300/30 hover:text-white disabled:opacity-20">−</button>
                          <button type="button" disabled={total > 0 && current >= total} onClick={() => updateEpisode(drama, current + 1)} className="h-8 w-8 rounded-full border border-white/[0.10] text-xs text-white/50 transition hover:border-fuchsia-300/30 hover:text-white disabled:opacity-20">+</button>
                          <div className="ml-auto flex flex-wrap justify-end gap-1">
                            {genres.slice(0, 3).map((genre) => <span key={genre} className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[9px] text-white/45">{genre}</span>)}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* PAGINATION */}
          {filteredDramas.length > ITEMS_PER_PAGE && (
            <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1} className="rounded-xl border border-white/[0.09] bg-white/[0.025] px-4 py-2 text-xs text-white/50 transition hover:border-fuchsia-300/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-20">←</button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                <button key={page} type="button" onClick={() => setCurrentPage(page)} className={`h-9 min-w-9 rounded-xl px-3 text-xs transition ${currentPage === page ? "bg-gradient-to-r from-fuchsia-300 to-pink-400 font-semibold text-black shadow-[0_0_20px_rgba(244,114,182,0.2)]" : "border border-white/[0.09] bg-white/[0.025] text-white/45 hover:text-white"}`}>
                  {page}
                </button>
              ))}
              <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages} className="rounded-xl border border-white/[0.09] bg-white/[0.025] px-4 py-2 text-xs text-white/50 transition hover:border-fuchsia-300/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-20">→</button>
            </nav>
          )}
        </div>
      </div>
      {/* ========================================
          ADD / EDIT MODAL
      ======================================== */}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">

          <div className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-[28px] border border-white/15 bg-[#0b0b0d] shadow-2xl">

            {/* MODAL HEADER */}

            <div className="shrink-0 border-b border-white/10 bg-[#0b0b0d] px-7 py-6">
              <button
                type="button"
                onClick={closeModal}
                className="absolute right-6 top-6 h-9 w-9 rounded-full border border-white/10 text-white/40 hover:text-white"
              >
                ×
              </button>

              <div className="text-[10px] tracking-[0.35em] text-white/30">
                MY K-DRAMA JOURNAL
              </div>

              <h2 className="mt-2 text-2xl font-semibold">
                {editingDrama
                  ? "Edit Drama"
                  : "Add Drama"}
              </h2>

              {!editingDrama && (
                <p className="mt-2 text-sm text-white/35">
                  Cari drama dari TMDB lalu tambahkan ke journal.
                </p>
              )}
            </div>

            {/* MODAL BODY */}

            <div className="overflow-y-auto">

              <div className="space-y-6 p-7">

                {/* ==================================
                    TMDB SEARCH — ONLY ADD MODE
                ================================== */}

                {!editingDrama && (
                  <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">

                    <div className="mb-4">
                      <div className="text-xs font-medium text-white">
                        Search TMDB
                      </div>

                      <div className="mt-1 text-[11px] text-white/30">
                        Contoh: Moving, Twinkling Watermelon, Weak Hero
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        value={tmdbQuery}
                        onChange={(event) =>
                          setTmdbQuery(
                            event.target.value
                          )
                        }
                        onKeyDown={
                          handleTMDBKeyDown
                        }
                        placeholder="Cari judul drama..."
                        className="input"
                      />

                      <button
                        type="button"
                        onClick={searchTMDB}
                        disabled={
                          tmdbLoading
                        }
                        className="shrink-0 rounded-2xl bg-white px-6 text-sm font-medium text-black disabled:opacity-50"
                      >
                        {tmdbLoading
                          ? "..."
                          : "Search"}
                      </button>
                    </div>

                    <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                      <label className="flex cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          checked={tmdbYearEnabled}
                          onChange={(event) => {
                            const enabled = event.target.checked;
                            setTmdbYearEnabled(enabled);

                            if (!enabled) {
                              setTmdbYear("");
                            }
                          }}
                          className="h-4 w-4 accent-white"
                        />
                        <span className="text-xs text-white/60">
                          Filter berdasarkan tahun rilis
                        </span>
                      </label>

                      {tmdbYearEnabled && (
                        <input
                          type="number"
                          min="1900"
                          max={new Date().getFullYear()}
                          value={tmdbYear}
                          onChange={(event) =>
                            setTmdbYear(event.target.value)
                          }
                          onKeyDown={handleTMDBKeyDown}
                          placeholder="Contoh: 2009"
                          className="input mt-3"
                        />
                      )}
                    </div>

                    {tmdbError && (
                      <div className="mt-3 text-xs text-red-300">
                        {tmdbError}
                      </div>
                    )}

                    {tmdbResults.length > 0 && (
                      <div className="mt-5 space-y-2">
                        {tmdbResults.map(
                          (result) => {
                            const poster =
                              getPosterUrl(
                                result.poster_path
                              );

                            const isSelected =
                              selectedTMDB?.id ===
                              result.id;

                            return (
                              <button
                                key={result.id}
                                type="button"
                                onClick={() =>
                                  selectTMDBDrama(
                                    result
                                  )
                                }
                                className={`flex w-full gap-4 rounded-2xl border p-3 text-left transition ${
                                  isSelected
                                    ? "border-white/40 bg-white/10"
                                    : "border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]"
                                }`}
                              >
                                <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-white/5">
                                  {poster ? (
                                    <img
                                      src={
                                        poster
                                      }
                                      alt={
                                        result.title
                                      }
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full items-center justify-center text-[8px] text-white/20">
                                      NO POSTER
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1 py-1">
                                  <div className="truncate text-sm font-medium text-white">
                                    {
                                      result.title
                                    }
                                  </div>

                                  {result.korean_title && (
                                    <div className="mt-1 truncate text-xs text-white/35">
                                      {
                                        result.korean_title
                                      }
                                    </div>
                                  )}

                                  <div className="mt-3 flex gap-4 text-[10px] text-white/30">
                                    <span>
                                      TMDB #
                                      {
                                        result.id
                                      }
                                    </span>

                                    {result.release_date && (
                                      <span>
                                        {formatDate(
                                          result.release_date
                                        )}
                                      </span>
                                    )}

                                    {result.tmdb_rating !==
                                      null &&
                                      result.tmdb_rating !==
                                        undefined && (
                                        <span>
                                          ★{" "}
                                          {
                                            result.tmdb_rating
                                          }
                                        </span>
                                      )}
                                  </div>
                                </div>
                              </button>
                            );
                          }
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* ==================================
                    SELECTED TMDB PREVIEW
                ================================== */}

                {!editingDrama &&
                  selectedTMDB && (
                    <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">

                      <div className="mb-4 text-[10px] tracking-[0.25em] text-white/30">
                        SELECTED DRAMA
                      </div>

                      <div className="flex gap-5">
                        <div className="h-36 w-24 shrink-0 overflow-hidden rounded-2xl bg-white/5">
                          {getPosterUrl(
                            selectedTMDB.poster_path
                          ) ? (
                            <img
                              src={
                                getPosterUrl(
                                  selectedTMDB.poster_path
                                )!
                              }
                              alt={
                                selectedTMDB.title
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[9px] text-white/20">
                              NO POSTER
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-xl font-semibold">
                            {
                              selectedTMDB.title
                            }
                          </h3>

                          {selectedTMDB.korean_title && (
                            <div className="mt-1 text-sm text-white/40">
                              {
                                selectedTMDB.korean_title
                              }
                            </div>
                          )}

                          {selectedTMDB.overview && (
                            <p className="mt-4 line-clamp-4 text-xs leading-5 text-white/40">
                              {
                                selectedTMDB.overview
                              }
                            </p>
                          )}
                        </div>
                      </div>
                    </section>
                  )}

                {/* ==================================
                    JOURNAL FORM
                ================================== */}

                <section>
                  <div className="mb-5 text-[10px] tracking-[0.3em] text-white/30">
                    JOURNAL INFORMATION
                  </div>

                  <div className="space-y-6">

                    {/* TITLE */}

                    <div>
                      <label className="label">
                        Title *
                      </label>

                      <input
                        value={form.title}
                        onChange={(event) =>
                          updateForm(
                            "title",
                            event.target.value
                          )
                        }
                        placeholder="Twinkling Watermelon"
                        className="input"
                      />
                    </div>

                    {/* KOREAN / TMDB */}

                    <div className="grid gap-5 md:grid-cols-2">
                      <div>
                        <label className="label">
                          Korean Title
                        </label>

                        <input
                          value={
                            form.korean_title
                          }
                          onChange={(event) =>
                            updateForm(
                              "korean_title",
                              event.target.value
                            )
                          }
                          placeholder="반짝이는 워터멜론"
                          className="input"
                        />
                      </div>

                      <div>
                        <label className="label">
                          TMDB ID
                        </label>

                        <input
                          type="number"
                          value={
                            form.tmdb_id
                          }
                          onChange={(event) =>
                            updateForm(
                              "tmdb_id",
                              event.target.value
                            )
                          }
                          className="input"
                        />
                      </div>
                    </div>

                    {/* POSTER */}

                    <div>
                      <label className="label">
                        Poster
                      </label>

                      <input
                        value={
                          form.poster_path
                        }
                        onChange={(event) =>
                          updateForm(
                            "poster_path",
                            event.target.value
                          )
                        }
                        placeholder="Poster URL / TMDB path"
                        className="input"
                      />

                      {form.poster_path && (
                        <img
                          src={
                            getPosterUrl(
                              form.poster_path
                            ) ?? ""
                          }
                          alt="Poster preview"
                          className="mt-4 h-32 w-20 rounded-xl object-cover"
                        />
                      )}
                    </div>

                    {/* DATE / TOTAL */}

                    <div className="grid gap-5 md:grid-cols-2">
                      <div>
                        <label className="label">
                          Release Date
                        </label>

                        <input
                          type="date"
                          value={
                            form.release_date
                          }
                          onChange={(event) =>
                            updateForm(
                              "release_date",
                              event.target.value
                            )
                          }
                          className="input"
                        />
                      </div>

                      <div>
                        <label className="label">
                          Total Episodes
                        </label>

                        <input
                          type="number"
                          min="0"
                          value={
                            form.total_episodes
                          }
                          onChange={(event) =>
                            updateForm(
                              "total_episodes",
                              event.target.value
                            )
                          }
                          className="input"
                        />
                      </div>
                    </div>

                    {/* GENRES */}

                    <div>
                      <label className="label">
                        Genres
                      </label>

                      <input
                        value={form.genres}
                        onChange={(event) =>
                          updateForm(
                            "genres",
                            event.target.value
                          )
                        }
                        placeholder="Romance, Drama, Fantasy"
                        className="input"
                      />
                    </div>

                    {/* RATING / EPISODE */}

                    <div className="grid gap-5 md:grid-cols-2">
                      <div>
                        <label className="label">
                          TMDB Rating
                        </label>

                        <input
                          type="number"
                          min="0"
                          max="10"
                          step="0.1"
                          value={
                            form.tmdb_rating
                          }
                          onChange={(event) =>
                            updateForm(
                              "tmdb_rating",
                              event.target.value
                            )
                          }
                          className="input"
                        />
                      </div>

                      <div>
                        <label className="label">
                          Current Episode
                        </label>

                        <input
                          type="number"
                          min="0"
                          value={
                            form.current_episode
                          }
                          onChange={(event) =>
                            updateForm(
                              "current_episode",
                              event.target.value
                            )
                          }
                          className="input"
                        />
                      </div>
                    </div>

                    {/* STATUS */}

                    <div>
                      <label className="label">
                        Status
                      </label>

                      <select
                        value={form.status}
                        onChange={(event) =>
                          updateForm(
                            "status",
                            event.target.value
                          )
                        }
                        className="input"
                      >
                        {statusOptions.map(
                          (status) => (
                            <option
                              key={status}
                              value={status}
                            >
                              {status}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                </section>

                {/* ==================================
                    BUTTONS
                ================================== */}

                <div className="flex gap-3 border-t border-white/10 pt-6">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="flex-1 rounded-2xl border border-white/15 py-3 text-sm text-white/60 hover:text-white disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={
                      handleSaveDrama
                    }
                    disabled={
                      saving ||
                      (!editingDrama &&
                        !form.title.trim())
                    }
                    className="flex-1 rounded-2xl bg-white py-3 text-sm font-medium text-black disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingDrama
                      ? "Update Drama"
                      : "Add to Journal"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================
          DELETE MODAL
      ======================================== */}

      {deleteId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-5 backdrop-blur-md">
          <div className="w-full max-w-[420px] rounded-[28px] border border-white/15 bg-[#0b0b0d] p-7">
            <h2 className="text-lg font-semibold">
              Hapus drama?
            </h2>

            <p className="mt-3 text-sm leading-6 text-white/40">
              Drama ini akan dihapus dari
              journal. Tindakan ini tidak bisa
              dibatalkan.
            </p>

            <div className="mt-7 flex gap-3">
              <button
                type="button"
                onClick={() =>
                  setDeleteId(null)
                }
                className="flex-1 rounded-2xl border border-white/15 py-3 text-sm text-white/60"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={
                  handleDeleteDrama
                }
                className="flex-1 rounded-2xl bg-red-500 py-3 text-sm font-medium text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================
          GLOBAL STYLES
      ======================================== */}

      <style jsx global>{`
        .input {
          width: 100%;
          height: 48px;
          border-radius: 14px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.025);
          padding: 0 16px;
          color: white;
          font-size: 14px;
          outline: none;
        }

        .input:focus {
          border-color: rgba(255, 255, 255, 0.4);
        }

        .input::placeholder {
          color: rgba(255, 255, 255, 0.2);
        }

        .input option {
          background: #0b0b0d;
          color: white;
        }

        .label {
          display: block;
          margin-bottom: 8px;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.6);
        }
      `}</style>
    </main>
  );
}