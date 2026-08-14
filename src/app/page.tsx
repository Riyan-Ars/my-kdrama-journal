"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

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
  const [dramas, setDramas] = useState<Drama[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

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
   * FETCH DRAMAS
   * ========================================
   */

  async function fetchDramas() {
    setLoading(true);

    const { data, error } = await supabase
      .from("dramas")
      .select("*")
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
    fetchDramas();
  }, []);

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
      .sort((a, b) => b.id - a.id);
  }, [dramas, search, filter]);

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

    try {
      if (editingDrama) {
        const { data, error } =
          await supabase
            .from("dramas")
            .update(payload)
            .eq("id", editingDrama.id)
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
            .insert(payload)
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

    const { error } = await supabase
      .from("dramas")
      .update({
        current_episode: episode,
        status: newStatus,
      })
      .eq("id", drama.id);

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
    if (deleteId === null) return;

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
      .eq("id", targetId);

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

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto w-full max-w-[1200px] px-5 py-16">

        {/* ==================================
            HEADER
        ================================== */}

        <section className="mb-14">
          <div className="mb-3 text-[10px] tracking-[0.45em] text-white/35">
            MY K-DRAMA JOURNAL
          </div>

          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
            <div className="flex items-end gap-4">
              <span className="text-7xl font-semibold leading-none">
                {dramas.length}
              </span>

              <span className="pb-2 text-sm text-white/45">
                Drama ditonton
              </span>
            </div>

            <div className="flex gap-10 md:gap-14">
              <div>
                <div className="text-3xl font-semibold">
                  {completedCount}
                </div>

                <div className="mt-1 text-[10px] tracking-widest text-white/35">
                  COMPLETED
                </div>
              </div>

              <div>
                <div className="text-3xl font-semibold">
                  {watchingCount}
                </div>

                <div className="mt-1 text-[10px] tracking-widest text-white/35">
                  WATCHING
                </div>
              </div>

              <div>
                <div className="text-3xl font-semibold">
                  {averageRating}
                </div>

                <div className="mt-1 text-[10px] tracking-widest text-white/35">
                  AVG. RATING
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================
            SEARCH / FILTER
        ================================== */}

        <section className="mb-8 flex flex-col gap-4 md:flex-row">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari drama..."
            className="h-14 flex-1 rounded-2xl border border-white/20 bg-white/[0.02] px-5 text-sm outline-none placeholder:text-white/20 focus:border-white/40"
          />

          <div className="flex gap-2 rounded-2xl border border-white/15 p-1">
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
                className={`rounded-xl px-5 py-3 text-xs ${
                  filter === value
                    ? "bg-white text-black"
                    : "text-white/45 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="h-14 rounded-2xl bg-white px-7 text-sm font-medium text-black transition hover:bg-white/90"
          >
            + Add Drama
          </button>
        </section>

        <div className="mb-5 text-xs text-white/30">
          {filteredDramas.length} drama ditemukan
        </div>

        {/* ==================================
            DRAMA CARDS
        ================================== */}

        <section className="space-y-4">
          {loading ? (
            <div className="rounded-3xl border border-white/10 p-12 text-center text-sm text-white/30">
              Loading drama...
            </div>
          ) : filteredDramas.length === 0 ? (
            <div className="rounded-3xl border border-white/10 p-14 text-center">
              <div className="text-lg">
                Belum ada drama.
              </div>

              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 text-sm text-white/50 underline underline-offset-4 hover:text-white"
              >
                Tambahkan drama pertama
              </button>
            </div>
          ) : (
            paginatedDramas.map((drama) => {
              const total =
                Number(
                  drama.total_episodes
                ) || 0;

              const current =
                Number(
                  drama.current_episode
                ) || 0;

              const progress =
                total > 0
                  ? Math.min(
                      100,
                      Math.round(
                        (current / total) *
                          100
                      )
                    )
                  : 0;

              const poster =
                getPosterUrl(
                  drama.poster_path
                );

              const status =
                drama.status ??
                "PLAN TO WATCH";

              const genres =
                getGenres(
                  drama.genres
                );

              return (
                <article
                  key={drama.id}
                  className="group overflow-hidden rounded-[28px] border border-white/15 bg-white/[0.06] transition hover:border-white/30 hover:bg-white/[0.08]"
                >
                  <div className="flex min-h-[350px] flex-col md:flex-row">

                    {/* POSTER */}

                    <div className="h-[420px] w-full shrink-0 md:h-auto md:w-[240px]">
                      {poster ? (
                        <img
                          src={poster}
                          alt={drama.title}
                          className="h-full min-h-[350px] w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full min-h-[350px] items-center justify-center bg-white/5 text-xs text-white/20">
                          NO POSTER
                        </div>
                      )}
                    </div>

                    {/* CONTENT */}

                    <div className="flex min-w-0 flex-1 flex-col p-8">

                      <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row">
                        <button
                          type="button"
                          onClick={() =>
                            openEditModal(
                              drama
                            )
                          }
                          className="text-left"
                        >
                          <div className="mb-3 text-xs text-white/30">
                            #{inputNumberById.get(drama.id) ?? "-"}
                          </div>

                          <h2 className="text-3xl font-semibold">
                            {drama.title}
                          </h2>

                          {drama.korean_title && (
                            <div className="mt-2 text-sm text-white/40">
                              {
                                drama.korean_title
                              }
                            </div>
                          )}
                        </button>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-4 py-2 text-[11px] ${statusClass(
                              status
                            )}`}
                          >
                            {status}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              openEditModal(
                                drama
                              )
                            }
                            className="rounded-full border border-white/10 px-4 py-2 text-[11px] text-white/60 hover:border-white/30 hover:text-white"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteId(
                                drama.id
                              )
                            }
                            className="rounded-full border border-red-400/10 px-4 py-2 text-[11px] text-red-300/60 hover:border-red-400/30 hover:text-red-300"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">

                        {/* EPISODE */}

                        <div>
                          <div className="mb-2 text-[10px] tracking-[0.2em] text-white/30">
                            EPISODE
                          </div>

                          <div className="text-lg">
                            {current} /{" "}
                            {total || "-"}
                          </div>

                          <div className="mt-4 flex gap-2">
                            <button
                              type="button"
                              disabled={
                                current <= 0
                              }
                              onClick={() =>
                                updateEpisode(
                                  drama,
                                  current - 1
                                )
                              }
                              className="h-8 w-8 rounded-full border border-white/15 text-sm hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-20"
                            >
                              −
                            </button>

                            <button
                              type="button"
                              disabled={
                                total > 0 &&
                                current >=
                                  total
                              }
                              onClick={() =>
                                updateEpisode(
                                  drama,
                                  current + 1
                                )
                              }
                              className="h-8 w-8 rounded-full border border-white/15 text-sm hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-20"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* RATING */}

                        <div>
                          <div className="mb-2 text-[10px] tracking-[0.2em] text-white/30">
                            RATING
                          </div>

                          <div className="text-lg">
                            {drama.tmdb_rating ??
                              "-"}
                          </div>
                        </div>

                        {/* RELEASE */}

                        <div>
                          <div className="mb-2 text-[10px] tracking-[0.2em] text-white/30">
                            RELEASED
                          </div>

                          <div className="text-lg">
                            {formatDate(
                              drama.release_date
                            )}
                          </div>
                        </div>
                      </div>

                      {/* PROGRESS */}

                      <div className="mt-8">
                        <div className="mb-3 flex justify-between">
                          <span className="text-[10px] tracking-[0.2em] text-white/30">
                            PROGRESS
                          </span>

                          <span className="text-[10px] text-white/30">
                            {progress}%
                          </span>
                        </div>

                        <div className="h-1 rounded-full bg-white/10">
                          <div
                            className="h-1 rounded-full bg-white transition-all duration-300"
                            style={{
                              width: `${progress}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* GENRES */}

                      <div className="mt-auto pt-7 text-sm text-white/40">
                        {genres.length
                          ? genres.join(" · ")
                          : "No genres"}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {filteredDramas.length > ITEMS_PER_PAGE && (
          <nav
            aria-label="Pagination"
            className="mt-8 flex flex-wrap items-center justify-center gap-2"
          >
            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) => Math.max(1, page - 1))
              }
              disabled={currentPage === 1}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs text-white/60 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-20"
            >
              ← Sebelumnya
            </button>

            {Array.from({ length: totalPages }, (_, index) => index + 1).map(
              (page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`h-9 min-w-9 rounded-xl px-3 text-xs transition ${
                    currentPage === page
                      ? "bg-white text-black"
                      : "border border-white/10 text-white/50 hover:border-white/30 hover:text-white"
                  }`}
                >
                  {page}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) =>
                  Math.min(totalPages, page + 1)
                )
              }
              disabled={currentPage === totalPages}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs text-white/60 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-20"
            >
              Berikutnya →
            </button>
          </nav>
        )}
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