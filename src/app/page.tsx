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
  status: "PLAN TO WATCH",
};

const statusOptions = [
  "PLAN TO WATCH",
  "WATCHING",
  "COMPLETED",
  "ON HOLD",
  "DROPPED",
];

function getPosterUrl(path: string | null) {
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

  const [showModal, setShowModal] = useState(false);
  const [editingDrama, setEditingDrama] =
    useState<Drama | null>(null);

  const [form, setForm] = useState<DramaForm>(emptyForm);

  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(
    null
  );

  /* ========================================
     FETCH DRAMAS
  ======================================== */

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

  /* ========================================
     FILTER
  ======================================== */

  const filteredDramas = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return dramas.filter((drama) => {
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
        (drama.status ?? "PLAN TO WATCH") === filter;

      return matchesSearch && matchesFilter;
    });
  }, [dramas, search, filter]);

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

  /* ========================================
     FORM
  ======================================== */

  function updateForm(
    field: keyof DramaForm,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function openAddModal() {
    setEditingDrama(null);
    setForm(emptyForm);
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
      status: drama.status ?? "PLAN TO WATCH",
    });

    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;

    setShowModal(false);
    setEditingDrama(null);
    setForm(emptyForm);
  }

  /* ========================================
     SAVE / UPDATE
  ======================================== */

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

    /*
      STATUS + EPISODE LOGIC
    */

    let finalEpisode = currentEpisode;
    let finalStatus = form.status;

    // Kalau COMPLETED dipilih,
    // otomatis episode menjadi total.
    if (
      form.status === "COMPLETED" &&
      totalEpisodes > 0
    ) {
      finalEpisode = totalEpisodes;
      finalStatus = "COMPLETED";
    }

    // Kalau episode sudah mencapai total,
    // otomatis COMPLETED.
    if (
      totalEpisodes > 0 &&
      currentEpisode >= totalEpisodes
    ) {
      finalEpisode = totalEpisodes;
      finalStatus = "COMPLETED";
    }

    // Kalau episode > 0 tapi belum selesai,
    // otomatis WATCHING.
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
        const { data, error } = await supabase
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

        /*
          UPDATE UI LANGSUNG
        */

        setDramas((current) =>
          current.map((item) =>
            item.id === editingDrama.id
              ? (data as Drama)
              : item
          )
        );
      } else {
        const { data, error } = await supabase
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

  /* ========================================
     EPISODE + / -
     OPTIMISTIC UPDATE
  ======================================== */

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
      drama.status ?? "PLAN TO WATCH";

    /*
      STATUS OTOMATIS
    */

    if (
      total > 0 &&
      episode >= total
    ) {
      episode = total;
      newStatus = "COMPLETED";
    } else if (episode > 0) {
      newStatus = "WATCHING";
    } else {
      newStatus = "PLAN TO WATCH";
    }

    /*
      SIMPAN DATA LAMA
      UNTUK ROLLBACK JIKA ERROR
    */

    const oldEpisode =
      drama.current_episode ?? 0;

    const oldStatus =
      drama.status ?? "PLAN TO WATCH";

    /*
      LANGSUNG UPDATE UI
      TANPA FETCH / REFRESH
    */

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

    /*
      SIMPAN KE SUPABASE
    */

    const { error } = await supabase
      .from("dramas")
      .update({
        current_episode: episode,
        status: newStatus,
      })
      .eq("id", drama.id);

    /*
      JIKA GAGAL,
      ROLLBACK UI
    */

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

  /* ========================================
     DELETE
  ======================================== */

  async function handleDeleteDrama() {
    if (deleteId === null) return;

    const targetId = deleteId;

    /*
      Hapus langsung dari UI
    */

    const previousDramas = dramas;

    setDramas((current) =>
      current.filter(
        (drama) => drama.id !== targetId
      )
    );

    setDeleteId(null);

    /*
      Hapus dari Supabase
    */

    const { error } = await supabase
      .from("dramas")
      .delete()
      .eq("id", targetId);

    if (error) {
      console.error(
        "Delete drama error:",
        error
      );

      // rollback
      setDramas(previousDramas);

      alert(
        `Gagal menghapus drama:\n${error.message}`
      );
    }
  }

  /* ========================================
     RENDER
  ======================================== */

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto w-full max-w-[1200px] px-5 py-16">

        {/* HEADER */}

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

            <div className="flex gap-14">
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

        {/* SEARCH */}

        <section className="mb-8 flex flex-col gap-4 md:flex-row">
          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Cari drama..."
            className="h-14 flex-1 rounded-2xl border border-white/20 bg-white/[0.02] px-5 text-sm outline-none placeholder:text-white/20 focus:border-white/40"
          />

          <div className="flex gap-2 rounded-2xl border border-white/15 p-1">
            {[
              ["ALL", "All"],
              ["WATCHING", "Watching"],
              ["COMPLETED", "Completed"],
            ].map(
              ([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    setFilter(value)
                  }
                  className={`rounded-xl px-5 py-3 text-xs ${
                    filter === value
                      ? "bg-white text-black"
                      : "text-white/45 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="h-14 rounded-2xl bg-white px-7 text-sm font-medium text-black hover:bg-white/90"
          >
            + Add Drama
          </button>
        </section>

        <div className="mb-5 text-xs text-white/30">
          {filteredDramas.length} drama ditemukan
        </div>

        {/* CARDS */}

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
            filteredDramas.map(
              (drama) => {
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
                          (current /
                            total) *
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
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      openEditModal(
                        drama
                      )
                    }
                    onKeyDown={(
                      event
                    ) => {
                      if (
                        event.key ===
                          "Enter" ||
                        event.key ===
                          " "
                      ) {
                        event.preventDefault();

                        openEditModal(
                          drama
                        );
                      }
                    }}
                    className="group cursor-pointer overflow-hidden rounded-[28px] border border-white/15 bg-white/[0.06] transition hover:border-white/30 hover:bg-white/[0.08] focus:outline-none focus:ring-1 focus:ring-white/40"
                  >
                    <div className="flex min-h-[350px]">

                      {/* POSTER */}

                      <div className="w-[240px] shrink-0">
                        {poster ? (
                          <img
                            src={
                              poster
                            }
                            alt={
                              drama.title
                            }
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

                        {/* TITLE */}

                        <div className="mb-8 flex items-start justify-between gap-5">
                          <div>
                            <div className="mb-3 text-xs text-white/30">
                              #{drama.id}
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
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`rounded-full border px-4 py-2 text-[11px] ${statusClass(
                                status
                              )}`}
                            >
                              {status}
                            </span>

                            <button
                              type="button"
                              onClick={(
                                event
                              ) => {
                                event.stopPropagation();

                                openEditModal(
                                  drama
                                );
                              }}
                              className="rounded-full border border-white/10 px-4 py-2 text-[11px] text-white/60 hover:border-white/30 hover:text-white"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={(
                                event
                              ) => {
                                event.stopPropagation();

                                setDeleteId(
                                  drama.id
                                );
                              }}
                              className="rounded-full border border-red-400/10 px-4 py-2 text-[11px] text-red-300/60 hover:border-red-400/30 hover:text-red-300"
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {/* STATS */}

                        <div className="grid grid-cols-3 gap-8">

                          {/* EPISODE */}

                          <div>
                            <div className="mb-2 text-[10px] tracking-[0.2em] text-white/30">
                              EPISODE
                            </div>

                            <div className="text-lg">
                              {current} /{" "}
                              {total ||
                                "-"}
                            </div>

                            <div className="mt-4 flex gap-2">

                              <button
                                type="button"
                                disabled={
                                  current <=
                                  0
                                }
                                onClick={(
                                  event
                                ) => {
                                  event.stopPropagation();

                                  updateEpisode(
                                    drama,
                                    current -
                                      1
                                  );
                                }}
                                className="h-8 w-8 rounded-full border border-white/15 text-sm transition hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-20"
                              >
                                −
                              </button>

                              <button
                                type="button"
                                disabled={
                                  total >
                                    0 &&
                                  current >=
                                    total
                                }
                                onClick={(
                                  event
                                ) => {
                                  event.stopPropagation();

                                  updateEpisode(
                                    drama,
                                    current +
                                      1
                                  );
                                }}
                                className="h-8 w-8 rounded-full border border-white/15 text-sm transition hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-20"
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
                            ? genres.join(
                                " · "
                              )
                            : "No genres"}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              }
            )
          )}
        </section>
      </div>

      {/* ========================================
          ADD / EDIT MODAL
      ======================================== */}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5 backdrop-blur-md">
          <div className="max-h-[90vh] w-full max-w-[700px] overflow-y-auto rounded-[28px] border border-white/15 bg-[#0b0b0d]">

            <div className="sticky top-0 z-10 border-b border-white/10 bg-[#0b0b0d] px-7 py-6">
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
            </div>

            <div className="space-y-6 p-7">

              {/* TITLE */}

              <div>
                <label className="label">
                  Title *
                </label>

                <input
                  value={form.title}
                  onChange={(e) =>
                    updateForm(
                      "title",
                      e.target.value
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
                    onChange={(e) =>
                      updateForm(
                        "korean_title",
                        e.target.value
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
                    onChange={(e) =>
                      updateForm(
                        "tmdb_id",
                        e.target.value
                      )
                    }
                    className="input"
                  />
                </div>
              </div>

              {/* POSTER */}

              <div>
                <label className="label">
                  Poster URL / Path
                </label>

                <input
                  value={
                    form.poster_path
                  }
                  onChange={(e) =>
                    updateForm(
                      "poster_path",
                      e.target.value
                    )
                  }
                  placeholder="https://..."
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
                    onChange={(e) =>
                      updateForm(
                        "release_date",
                        e.target.value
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
                    onChange={(e) =>
                      updateForm(
                        "total_episodes",
                        e.target.value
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
                  onChange={(e) =>
                    updateForm(
                      "genres",
                      e.target.value
                    )
                  }
                  placeholder="Romance, Drama, Fantasy"
                  className="input"
                />
              </div>

              {/* RATING / CURRENT EPISODE */}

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
                    onChange={(e) =>
                      updateForm(
                        "tmdb_rating",
                        e.target.value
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
                    onChange={(e) =>
                      updateForm(
                        "current_episode",
                        e.target.value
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
                  onChange={(e) =>
                    updateForm(
                      "status",
                      e.target.value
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

              {/* BUTTONS */}

              <div className="flex gap-3 border-t border-white/10 pt-6">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="flex-1 rounded-2xl border border-white/15 py-3 text-sm text-white/60 hover:text-white"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={
                    handleSaveDrama
                  }
                  disabled={saving}
                  className="flex-1 rounded-2xl bg-white py-3 text-sm font-medium text-black disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingDrama
                    ? "Update Drama"
                    : "Save Drama"}
                </button>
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