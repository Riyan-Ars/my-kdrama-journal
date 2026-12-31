"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import {
  getAvatarUrl,
  getDisplayUsername,
  resizeAvatarToBlob,
} from "../lib/auth";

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
  favorite_rank?: number | null;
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

function getPaginationItems(
  current: number,
  total: number
): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const items: (number | "...")[] = [1];

  if (current > 3) {
    items.push("...");
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let page = start; page <= end; page++) {
    items.push(page);
  }

  if (current < total - 2) {
    items.push("...");
  }

  items.push(total);

  return items;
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
   * TOP 3 FAVORITE PICKER
   * ========================================
   */
  const [pickingRank, setPickingRank] = useState<number | null>(null);
  const [favSearch, setFavSearch] = useState("");
  const [favSaving, setFavSaving] = useState(false);

  /*
   * ========================================
   * PROFILE PHOTO (AVATAR) UPLOAD
   * ========================================
   */
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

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

  async function handleAvatarChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar (JPG, PNG, WebP, dll).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Ukuran gambar maksimal 5 MB.");
      return;
    }

    setAvatarUploading(true);

    try {
      const resizedBlob = await resizeAvatarToBlob(file, 256);
      const filePath = `${user.id}/avatar.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, resizedBlob, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { data: updatedUserData, error: updateError } =
        await supabase.auth.updateUser({
          data: { avatar_url: publicUrl },
        });

      if (updateError) throw updateError;

      if (updatedUserData.user) {
        setUser(updatedUserData.user);
      }
    } catch (error: any) {
      console.error("Avatar upload error:", error);
      alert(
        `Gagal mengunggah foto profil:\n${
          error?.message ?? "Pastikan migrasi 004_avatars.sql sudah dijalankan."
        }`
      );
    } finally {
      setAvatarUploading(false);
    }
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
   * TOP 3 FAVORITE DRAMAS
   * ========================================
   */

  const topDramasByRank = useMemo(() => {
    const map = new Map<number, Drama>();
    dramas.forEach((drama) => {
      const rank = Number(drama.favorite_rank);
      if (rank >= 1 && rank <= 3) {
        map.set(rank, drama);
      }
    });
    return map;
  }, [dramas]);

  const favCandidates = useMemo(() => {
    const keyword = favSearch.trim().toLowerCase();
    return [...dramas]
      .filter((drama) => {
        if (!keyword) return true;
        return (
          drama.title.toLowerCase().includes(keyword) ||
          (drama.korean_title ?? "").toLowerCase().includes(keyword)
        );
      })
      .sort((a, b) => Number(b.tmdb_rating ?? -1) - Number(a.tmdb_rating ?? -1));
  }, [dramas, favSearch]);

  async function assignFavoriteRank(rank: number, drama: Drama | null) {
    if (!user || favSaving) return;

    setFavSaving(true);
    const previous = dramas;

    // Optimistic update
    setDramas((current) =>
      current.map((item) => {
        if (drama && item.id === drama.id) {
          return { ...item, favorite_rank: rank };
        }
        if (Number(item.favorite_rank) === rank) {
          return { ...item, favorite_rank: null };
        }
        return item;
      })
    );

    try {
      // Clear previous holder of this rank first (avoids unique constraint conflict)
      const currentHolder = previous.find(
        (item) => Number(item.favorite_rank) === rank
      );

      if (currentHolder && (!drama || currentHolder.id !== drama.id)) {
        const { error: clearErr } = await supabase
          .from("dramas")
          .update({ favorite_rank: null })
          .eq("id", currentHolder.id)
          .eq("user_id", user.id);

        if (clearErr) throw clearErr;
      }

      if (drama) {
        const { error: setErr } = await supabase
          .from("dramas")
          .update({ favorite_rank: rank })
          .eq("id", drama.id)
          .eq("user_id", user.id);

        if (setErr) throw setErr;
      }

      setPickingRank(null);
      setFavSearch("");
    } catch (error: any) {
      console.error("Update top drama error:", error);
      setDramas(previous);
      alert(
        `Gagal menyimpan Top ${rank}:\n${
          error?.message ?? "Pastikan migrasi 003_top_dramas.sql sudah dijalankan."
        }`
      );
    } finally {
      setFavSaving(false);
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
  const avatarInitial = (displayName[0] || "U").toUpperCase();
  const avatarUrl = getAvatarUrl(user);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#07040c] text-white">
      {/* Hidden shared file input for profile photo upload */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarChange}
        className="hidden"
      />
      {/* CINEMATIC BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_6%,rgba(217,70,239,0.2),transparent_32%),radial-gradient(circle_at_15%_82%,rgba(124,58,237,0.16),transparent_32%),radial-gradient(circle_at_50%_45%,rgba(244,114,182,0.05),transparent_40%),linear-gradient(135deg,#05030a_0%,#0b0614_50%,#05030a_100%)]" />
        <div className="absolute -right-32 top-0 h-[540px] w-[540px] rounded-full bg-fuchsia-500/12 blur-[150px]" />
        <div className="absolute -left-32 bottom-0 h-[440px] w-[440px] rounded-full bg-violet-600/12 blur-[140px]" />
      </div>

      {/* MOBILE STICKY HEADER */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07040c]/80 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-fuchsia-300/25 bg-fuchsia-400/10 shadow-[0_0_20px_rgba(244,114,182,0.18)]">
              <img
                src="/logo.png"
                alt="My K-Drama Journal"
                className="h-full w-full object-contain p-1"
              />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[9px] font-semibold tracking-[0.26em] text-white/40">
                MY K-DRAMA
              </div>
              <div className="truncate text-sm font-semibold leading-tight text-fuchsia-300">
                JOURNAL
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={avatarUploading}
              title="Ganti foto profil"
              aria-label="Ganti foto profil"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-fuchsia-400/30 to-violet-500/30 text-xs font-semibold text-fuchsia-100 ring-1 ring-fuchsia-300/30 transition hover:ring-fuchsia-300/60 disabled:opacity-50"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                avatarInitial
              )}
              {avatarUploading && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-[10px]">
                  …
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-white/65 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200"
            >
              Keluar
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="rounded-xl bg-gradient-to-r from-fuchsia-300 to-pink-400 px-3.5 py-2 text-[11px] font-semibold text-black shadow-[0_0_20px_rgba(244,114,182,0.28)] transition active:scale-95"
            >
              + Add
            </button>
          </div>
        </div>

        <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            ["DASHBOARD", "Home"],
            ["DRAMAS", "Dramas"],
            ["CALENDAR", "Terbaru Rilis"],
            ["RATING", "Top Rated"],
            ["STATS", "Stats"],
          ].map(([key, label]) => (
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
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-medium transition ${
                activeNav === key
                  ? "bg-fuchsia-400/20 text-fuchsia-200 ring-1 ring-fuchsia-300/30"
                  : "bg-white/[0.04] text-white/45 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => router.push("/leaderboard")}
            className="shrink-0 rounded-full bg-amber-400/15 px-3.5 py-1.5 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/25 transition hover:bg-amber-400/25"
          >
            🏆 Rank
          </button>
        </nav>
      </header>

      <div className="mx-auto flex min-h-screen w-full max-w-[1540px]">
        {/* SIDEBAR (DESKTOP) */}
        <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 border-r border-white/[0.07] bg-black/20 px-6 py-8 backdrop-blur-sm lg:flex lg:flex-col">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-fuchsia-300/25 bg-fuchsia-400/10 shadow-[0_0_32px_rgba(244,114,182,0.18)]">
                <img
                  src="/logo.png"
                  alt="My K-Drama Journal"
                  className="h-full w-full object-contain p-1"
                />
              </div>
              <div>
                <div className="text-[12px] font-bold tracking-[0.14em] text-white/90">MY K-DRAMA</div>
                <div className="text-[18px] font-semibold leading-tight text-fuchsia-300">JOURNAL</div>
              </div>
            </div>
            <p className="mt-4 text-[10px] tracking-[0.18em] text-white/30">记录每一部心动的瞬间 ✦</p>
          </div>

          <nav className="mt-10 space-y-1.5">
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
                    ? "border border-fuchsia-400/25 bg-gradient-to-r from-fuchsia-500/20 via-fuchsia-500/10 to-transparent font-medium text-fuchsia-100 shadow-[0_0_28px_rgba(244,114,182,0.1)]"
                    : "border border-transparent text-white/45 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-white"
                }`}
              >
                <span className="mr-3 w-4 text-center text-base leading-none">{icon}</span>
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => router.push("/leaderboard")}
              className="flex w-full items-center rounded-2xl border border-amber-300/20 bg-amber-400/[0.07] px-4 py-3 text-left text-sm font-medium text-amber-200 transition hover:border-amber-300/40 hover:bg-amber-400/[0.12]"
            >
              <span className="mr-3 w-4 text-center text-base leading-none">🏆</span>
              Leaderboard
            </button>
          </nav>

          <div className="mt-auto space-y-3">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-3.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarUploading}
                  title="Klik untuk ganti foto profil"
                  aria-label="Ganti foto profil"
                  className="group/avatar relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-fuchsia-400/30 to-violet-500/30 text-sm font-semibold text-fuchsia-100 ring-1 ring-fuchsia-300/25 transition hover:ring-fuchsia-300/60 disabled:opacity-50"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    avatarInitial
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[10px] opacity-0 transition group-hover/avatar:opacity-100">
                    {avatarUploading ? "…" : "📷"}
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-white/30">
                    Akun
                  </div>
                  <div className="truncate text-sm font-medium text-white">
                    {displayName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="shrink-0 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-white/60 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200"
                >
                  Keluar
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-white/[0.07] bg-white/[0.025] p-4">
              <div className="text-2xl leading-none text-fuchsia-300">“</div>
              <p className="mt-1.5 text-xs leading-5 text-white/50">Every drama leaves a story, every story stays with us.</p>
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <div className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-7 md:px-10 lg:px-12 lg:py-9">
          {/* HERO */}
          <section id="dashboard" className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-gradient-to-br from-white/[0.05] via-white/[0.02] to-fuchsia-500/[0.04] px-5 py-6 shadow-[0_20px_70px_rgba(0,0,0,0.35)] sm:px-8 sm:py-9 lg:px-10">
            <div className="pointer-events-none absolute inset-y-0 right-0 w-[68%] bg-[radial-gradient(ellipse_at_68%_45%,rgba(217,70,239,0.28),transparent_65%)]" />

            {/* NAMSAN TOWER (N SEOUL TOWER) SILHOUETTE */}
            <svg
              aria-hidden="true"
              viewBox="0 0 420 220"
              preserveAspectRatio="xMaxYMax slice"
              className="pointer-events-none absolute bottom-0 right-0 h-full w-[68%] opacity-75 sm:w-[56%] lg:w-[48%]"
            >
              <defs>
                <linearGradient id="namsanTowerGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f9a8d4" stopOpacity="0.9" />
                  <stop offset="35%" stopColor="#c084fc" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#2e1065" stopOpacity="0.25" />
                </linearGradient>
                <linearGradient id="namsanHillGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#581c87" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#0b0614" stopOpacity="0.95" />
                </linearGradient>
                <radialGradient id="namsanDeckGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#f472b6" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="namsanFade" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0b0614" stopOpacity="1" />
                  <stop offset="28%" stopColor="#0b0614" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Soft stars */}
              <circle cx="150" cy="36" r="1.1" fill="#f5d0fe" opacity="0.6" />
              <circle cx="195" cy="22" r="1.4" fill="#fdf4ff" opacity="0.7" />
              <circle cx="242" cy="48" r="1" fill="#f9a8d4" opacity="0.55" />
              <circle cx="356" cy="32" r="1.3" fill="#fdf4ff" opacity="0.65" />
              <circle cx="390" cy="58" r="1" fill="#e9d5ff" opacity="0.5" />
              <circle cx="122" cy="70" r="0.9" fill="#e9d5ff" opacity="0.45" />

              {/* Crescent moon */}
              <path
                d="M342 36a14 14 0 1 0 15 19a11 11 0 1 1-15-19z"
                fill="#fae8ff"
                opacity="0.32"
              />

              {/* Observation deck pink aura */}
              <circle cx="288" cy="86" r="34" fill="url(#namsanDeckGlow)" opacity="0.55" />

              {/* Far hill */}
              <path
                d="M40 220 Q135 162 230 182 Q315 196 420 155 L420 220 Z"
                fill="#3b0764"
                opacity="0.35"
              />

              {/* N Seoul Tower */}
              <g fill="url(#namsanTowerGrad)">
                {/* Top beacon tip */}
                <circle cx="288" cy="18" r="2.2" fill="#f9a8d4" />
                {/* Antenna spire */}
                <rect x="287" y="20" width="2" height="36" rx="1" />
                <rect x="284.5" y="42" width="7" height="3" rx="1" />
                <rect x="282" y="54" width="12" height="4" rx="1.5" />
                {/* Upper observation cone */}
                <polygon points="279,60 297,60 301,72 275,72" />
                {/* Main observation deck */}
                <rect x="268" y="72" width="40" height="10" rx="3" />
                <rect x="272" y="82" width="32" height="6" rx="1.5" />
                {/* Deck glowing windows */}
                <rect x="273" y="75" width="5" height="3" rx="0.8" fill="#fdf2f8" opacity="0.75" />
                <rect x="281" y="75" width="6" height="3" rx="0.8" fill="#fdf2f8" opacity="0.9" />
                <rect x="290" y="75" width="6" height="3" rx="0.8" fill="#fdf2f8" opacity="0.8" />
                <rect x="299" y="75" width="4" height="3" rx="0.8" fill="#fdf2f8" opacity="0.65" />
                {/* Lower tapered deck collar */}
                <polygon points="274,88 302,88 296,95 280,95" />
                {/* Tower shaft */}
                <polygon points="282.5,95 293.5,95 295,168 281,168" />
                {/* Base pavilion */}
                <rect x="264" y="160" width="48" height="14" rx="2.5" />
                <rect x="256" y="168" width="64" height="10" rx="2" />
              </g>

              {/* Namsan mountain foreground hill */}
              <path
                d="M0 220 Q110 176 205 190 Q288 158 360 178 Q392 186 420 172 L420 220 Z"
                fill="url(#namsanHillGrad)"
              />

              {/* Distant Seoul skyline silhouettes */}
              <g fill="#1e1b4b" opacity="0.65">
                <rect x="115" y="192" width="12" height="28" rx="1" />
                <rect x="131" y="184" width="16" height="36" rx="1" />
                <rect x="151" y="196" width="10" height="24" rx="1" />
                <rect x="172" y="188" width="14" height="32" rx="1" />
                <rect x="330" y="186" width="14" height="34" rx="1" />
                <rect x="348" y="193" width="11" height="27" rx="1" />
                <rect x="372" y="182" width="16" height="38" rx="1" />
                <rect x="392" y="190" width="12" height="30" rx="1" />
              </g>

              {/* Tiny glowing city lights */}
              <g fill="#f9a8d4" opacity="0.45">
                <circle cx="136" cy="192" r="0.9" />
                <circle cx="141" cy="198" r="0.8" />
                <circle cx="178" cy="196" r="0.9" />
                <circle cx="336" cy="194" r="0.9" />
                <circle cx="379" cy="190" r="1" />
                <circle cx="383" cy="198" r="0.8" />
                <circle cx="397" cy="198" r="0.8" />
              </g>

              {/* Left soft fade so text stays super readable */}
              <rect x="0" y="0" width="420" height="220" fill="url(#namsanFade)" />
            </svg>
            <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="max-w-xl">
                <p className="text-[10px] font-semibold tracking-[0.35em] text-fuchsia-300/80">MY K-DRAMA JOURNAL</p>
                <h1 className="mt-2.5 text-2xl font-semibold tracking-tight sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
                  Welcome back, <span className="bg-gradient-to-r from-fuchsia-300 to-pink-300 bg-clip-text text-transparent">{displayName}</span>! <span className="text-fuchsia-300">♡</span>
                </h1>
                <p className="mt-2.5 max-w-md text-xs leading-6 text-white/50 sm:text-sm">
                  Track your K-Drama journey and cherish every unforgettable story.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-emerald-200">
                    ✓ {completedCount} selesai
                  </span>
                  <span className="rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-1 text-amber-200">
                    ▶ {watchingCount} sedang ditonton
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={openAddModal}
                className="hidden h-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-r from-fuchsia-300 to-pink-400 px-6 text-sm font-semibold text-black shadow-[0_0_32px_rgba(244,114,182,0.28)] transition hover:scale-[1.02] hover:shadow-[0_0_42px_rgba(244,114,182,0.4)] md:inline-flex"
              >
                + Add Drama <span className="ml-1.5">✦</span>
              </button>
            </div>
          </section>

          {/* STATS */}
          <section id="stats" className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-4 lg:grid-cols-4">
            {[
              { label: "Total Dramas", value: dramas.length, icon: "▣", tone: "fuchsia" },
              { label: "Completed", value: completedCount, icon: "✓", tone: "emerald" },
              { label: "Watching", value: watchingCount, icon: "▶", tone: "amber" },
              { label: "Average Rating", value: averageRating, icon: "☆", tone: "violet" },
            ].map((stat) => (
              <div key={stat.label} className="group relative overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4 backdrop-blur-sm transition duration-300 hover:-translate-y-0.5 hover:border-fuchsia-300/25 hover:bg-white/[0.045] sm:p-5">
                <div className={`pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl opacity-0 transition group-hover:opacity-100 ${stat.tone === "emerald" ? "bg-emerald-400/25" : stat.tone === "amber" ? "bg-amber-400/25" : stat.tone === "violet" ? "bg-violet-400/25" : "bg-fuchsia-400/25"}`} />
                <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-2xl border text-sm sm:mb-4 sm:h-10 sm:w-10 ${stat.tone === "emerald" ? "border-emerald-300/25 bg-emerald-400/10 text-emerald-300" : stat.tone === "amber" ? "border-amber-300/25 bg-amber-400/10 text-amber-300" : stat.tone === "violet" ? "border-violet-300/25 bg-violet-400/10 text-violet-300" : "border-fuchsia-300/25 bg-fuchsia-400/10 text-fuchsia-300"}`}>
                  {stat.icon}
                </div>
                <div className="text-2xl font-semibold tracking-tight sm:text-3xl">{stat.value}</div>
                <div className="mt-1 text-[10px] tracking-[0.14em] uppercase text-white/40">{stat.label}</div>
              </div>
            ))}
          </section>

          {/* TOP 3 FAVORITE DRAMAS */}
          <section className="mt-5 rounded-[26px] border border-white/[0.08] bg-white/[0.025] p-4 backdrop-blur-sm sm:p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white sm:text-base">
                  Top 3 Drama Favoritku{" "}
                  <span className="text-amber-300">★</span>
                </h2>
                <p className="text-[11px] text-white/40">
                  Pilih 3 drama terbaikmu — posternya juga tampil di Leaderboard.
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push("/leaderboard")}
                className="rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-400/20"
              >
                🏆 Lihat Leaderboard
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {[1, 2, 3].map((rank) => {
                const fav = topDramasByRank.get(rank);
                const poster = getPosterUrl(fav?.poster_path);

                return (
                  <div
                    key={rank}
                    className={`group relative overflow-hidden rounded-2xl border transition ${
                      fav
                        ? "border-white/[0.1] bg-[#120b1b] hover:border-amber-300/35"
                        : "border-dashed border-white/15 bg-white/[0.02] hover:border-fuchsia-300/35"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPickingRank(rank);
                        setFavSearch("");
                      }}
                      className="flex w-full items-center gap-2.5 p-2 text-left sm:gap-3.5 sm:p-3"
                    >
                      <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-xl bg-white/[0.04] sm:h-20 sm:w-14">
                        {poster ? (
                          <img
                            src={poster}
                            alt={fav?.title ?? `Top ${rank}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-sm text-white/25">
                            +
                          </div>
                        )}
                        <span
                          className={`absolute left-1 top-1 rounded-md px-1.5 py-0.5 text-[8px] font-bold ${
                            rank === 1
                              ? "bg-amber-400 text-black"
                              : rank === 2
                              ? "bg-slate-200 text-black"
                              : "bg-orange-300 text-black"
                          }`}
                        >
                          #{rank}
                        </span>
                      </div>

                      <div className="hidden min-w-0 flex-1 sm:block">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
                          Top #{rank}
                        </div>
                        <div className="mt-0.5 truncate text-sm font-semibold text-white">
                          {fav ? fav.title : "Pilih drama"}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-white/35">
                          {fav
                            ? fav.korean_title || `★ ${fav.tmdb_rating ?? "-"}`
                            : "Klik untuk memilih"}
                        </div>
                      </div>
                    </button>

                    {fav && (
                      <button
                        type="button"
                        onClick={() => assignFavoriteRank(rank, null)}
                        title={`Hapus dari Top #${rank}`}
                        aria-label={`Hapus ${fav.title} dari Top #${rank}`}
                        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-white/50 opacity-80 transition hover:bg-red-500/80 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        ×
                      </button>
                    )}

                    <div className="truncate px-2 pb-2 text-center text-[10px] font-medium text-white/75 sm:hidden">
                      {fav ? fav.title : `Top #${rank}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SEARCH / FILTER */}
          <section className="mt-5 flex flex-col gap-3 sm:mt-6 xl:flex-row">
            <div className="relative min-w-0 flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base text-white/30">⌕</span>
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari judul drama atau judul Korea..."
                className="h-12 w-full rounded-2xl border border-white/[0.10] bg-white/[0.03] pl-11 pr-10 text-sm text-white outline-none placeholder:text-white/30 transition focus:border-fuchsia-400/55 focus:bg-fuchsia-400/[0.03] focus:shadow-[0_0_25px_rgba(244,114,182,0.1)] sm:h-14"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCurrentPage(1);
                  }}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-white/40 transition hover:bg-white/10 hover:text-white"
                >
                  ×
                </button>
              )}
            </div>

            <div className="flex shrink-0 overflow-x-auto rounded-2xl border border-white/[0.09] bg-white/[0.03] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                  className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-medium transition sm:px-5 sm:py-3 ${filter === value ? "bg-gradient-to-r from-fuchsia-300 to-pink-400 font-semibold text-black shadow-[0_0_22px_rgba(244,114,182,0.22)]" : "text-white/50 hover:text-white"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 sm:mt-6">
            <div className="text-xs text-white/45 sm:text-sm">
              <span className="font-semibold text-fuchsia-300">{filteredDramas.length}</span> drama ditemukan
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sortMode" className="text-[11px] text-white/35">
                Urutkan:
              </label>
              <select
                id="sortMode"
                value={sortMode}
                onChange={(event) => {
                  setSortMode(event.target.value);
                  setCurrentPage(1);
                }}
                className="cursor-pointer rounded-xl border border-white/[0.09] bg-[#120b1b] px-3 py-2 text-xs text-white/75 outline-none transition hover:border-fuchsia-300/30 focus:border-fuchsia-400/50"
              >
                <option value="RECENT">Terbaru ditambahkan</option>
                <option value="RATING">Rating tertinggi</option>
                <option value="RELEASE">Rilis terbaru</option>
              </select>
            </div>
          </div>

          {/* DRAMA GRID */}
          <section id="dramas" className="mt-4 scroll-mt-24">
            {loading ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="overflow-hidden rounded-3xl border border-white/[0.07] bg-white/[0.025]">
                    <div className="aspect-[2/3] animate-pulse bg-white/[0.05]" />
                    <div className="space-y-2.5 p-3.5 sm:p-4">
                      <div className="h-4 w-3/4 animate-pulse rounded-lg bg-white/[0.06]" />
                      <div className="h-3 w-1/2 animate-pulse rounded-lg bg-white/[0.04]" />
                      <div className="h-1.5 w-full animate-pulse rounded-full bg-white/[0.05]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredDramas.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 text-xl text-fuchsia-300">
                  ♡
                </div>
                <div className="text-base font-medium text-white sm:text-lg">
                  {search ? "Drama tidak ditemukan" : "Belum ada drama"}
                </div>
                <p className="mt-1 text-xs text-white/40 sm:text-sm">
                  {search
                    ? "Coba kata kunci lain atau ubah filter status."
                    : "Mulai catat K-Drama favorit kamu sekarang."}
                </p>
                {!search && (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="mt-5 rounded-2xl bg-gradient-to-r from-fuchsia-300 to-pink-400 px-5 py-2.5 text-xs font-semibold text-black shadow-[0_0_24px_rgba(244,114,182,0.22)] transition hover:brightness-105"
                  >
                    + Tambahkan drama pertama
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 2xl:grid-cols-4">
                {paginatedDramas.map((drama) => {
                  const total = Number(drama.total_episodes) || 0;
                  const current = Number(drama.current_episode) || 0;
                  const progress = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
                  const poster = getPosterUrl(drama.poster_path);
                  const status = drama.status ?? "WATCHING";
                  const genres = getGenres(drama.genres);
                  const number = inputNumberById.get(drama.id) ?? "-";

                  return (
                    <article
                      key={drama.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#120b1b]/85 shadow-[0_14px_40px_rgba(0,0,0,0.3)] transition duration-300 hover:-translate-y-1 hover:border-fuchsia-300/30 hover:shadow-[0_22px_60px_rgba(217,70,239,0.12)] sm:rounded-3xl"
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(drama)}
                        className="relative aspect-[2/3] w-full overflow-hidden bg-white/[0.03] text-left"
                      >
                        {poster ? (
                          <img
                            src={poster}
                            alt={drama.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[10px] tracking-widest text-white/25">
                            NO POSTER
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#120b1b] via-transparent to-black/20" />
                        <div className="absolute left-2.5 top-2.5 rounded-lg border border-fuchsia-300/25 bg-[#160b21]/80 px-2 py-0.5 text-[10px] font-semibold text-fuchsia-200 backdrop-blur-md sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px]">
                          #{number}
                        </div>
                        <div
                          className={`absolute right-2.5 top-2.5 rounded-full border px-2 py-0.5 text-[8px] font-bold tracking-wider backdrop-blur-md sm:right-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[9px] ${
                            status === "COMPLETED"
                              ? "border-emerald-300/35 bg-emerald-500/20 text-emerald-200"
                              : "border-amber-300/35 bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {status === "COMPLETED" ? "DONE" : "WATCHING"}
                        </div>
                        {drama.tmdb_rating !== null && drama.tmdb_rating !== undefined && (
                          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-full border border-white/10 bg-black/60 px-2 py-0.5 text-[10px] font-medium text-amber-300 backdrop-blur-md sm:bottom-3 sm:left-3">
                            <span>★</span>
                            <span>{drama.tmdb_rating}</span>
                          </div>
                        )}
                      </button>

                      <div className="flex flex-1 flex-col p-3 sm:p-4">
                        <div className="flex items-start justify-between gap-2">
                          <button type="button" onClick={() => openEditModal(drama)} className="min-w-0 flex-1 text-left">
                            <h2 className="truncate text-sm font-semibold text-white sm:text-base">{drama.title}</h2>
                            {drama.korean_title && (
                              <div className="mt-0.5 truncate text-[11px] text-white/35 sm:text-xs">{drama.korean_title}</div>
                            )}
                          </button>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(drama)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs text-white/40 transition hover:bg-white/[0.08] hover:text-white"
                              title="Edit"
                              aria-label={`Edit ${drama.title}`}
                            >
                              ✎
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteId(drama.id)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-sm text-red-300/50 transition hover:bg-red-500/15 hover:text-red-300"
                              title="Delete"
                              aria-label={`Hapus ${drama.title}`}
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        <div className="mt-2.5 hidden text-[11px] text-white/40 sm:block">
                          ▣ {formatDate(drama.release_date)}
                        </div>

                        <div className="mt-3">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] text-white/40">
                            <span>PROGRESS</span>
                            <span className="font-medium text-fuchsia-200">{progress}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 shadow-[0_0_10px_rgba(244,114,182,0.45)] transition-all duration-300"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="inline-flex items-center overflow-hidden rounded-full border border-white/[0.12] bg-white/[0.03]">
                            <button
                              type="button"
                              disabled={current <= 0}
                              onClick={() => updateEpisode(drama, current - 1)}
                              className="flex h-7 w-7 items-center justify-center text-xs text-white/60 transition hover:bg-fuchsia-400/15 hover:text-white disabled:opacity-25"
                              aria-label="Kurangi episode"
                            >
                              −
                            </button>
                            <span className="min-w-[42px] px-1.5 text-center text-[10px] font-medium text-white/80 sm:text-[11px]">
                              {current}/{total || "-"}
                            </span>
                            <button
                              type="button"
                              disabled={total > 0 && current >= total}
                              onClick={() => updateEpisode(drama, current + 1)}
                              className="flex h-7 w-7 items-center justify-center text-xs text-white/60 transition hover:bg-fuchsia-400/15 hover:text-white disabled:opacity-25"
                              aria-label="Tambah episode"
                            >
                              +
                            </button>
                          </div>

                          <div className="hidden flex-wrap justify-end gap-1 sm:flex">
                            {genres.slice(0, 2).map((genre) => (
                              <span key={genre} className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[9px] text-white/45">
                                {genre}
                              </span>
                            ))}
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
            <nav aria-label="Pagination" className="mt-8 flex flex-col items-center gap-3">
              <div className="inline-flex max-w-full items-center gap-1 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-1.5 backdrop-blur-md sm:gap-1.5 sm:p-2">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage((page) => Math.max(1, page - 1));
                    document.getElementById("dramas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  disabled={currentPage === 1}
                  aria-label="Halaman sebelumnya"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-xs text-white/60 transition hover:border-fuchsia-300/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 sm:w-auto sm:px-3.5"
                >
                  <span>←</span>
                  <span className="ml-1.5 hidden sm:inline">Prev</span>
                </button>

                <div className="flex items-center gap-1">
                  {getPaginationItems(currentPage, totalPages).map((item, index) =>
                    item === "..." ? (
                      <span
                        key={`dots-${index}`}
                        className="flex h-9 w-6 select-none items-center justify-center text-xs text-white/30 sm:w-8"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          setCurrentPage(item);
                          document.getElementById("dramas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        aria-current={currentPage === item ? "page" : undefined}
                        className={`h-9 min-w-9 rounded-xl px-2.5 text-xs transition ${
                          currentPage === item
                            ? "bg-gradient-to-r from-fuchsia-300 to-pink-400 font-semibold text-black shadow-[0_0_20px_rgba(244,114,182,0.28)]"
                            : "text-white/50 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage((page) => Math.min(totalPages, page + 1));
                    document.getElementById("dramas")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  disabled={currentPage === totalPages}
                  aria-label="Halaman berikutnya"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-xs text-white/60 transition hover:border-fuchsia-300/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 sm:w-auto sm:px-3.5"
                >
                  <span className="mr-1.5 hidden sm:inline">Next</span>
                  <span>→</span>
                </button>
              </div>

              <div className="text-[11px] text-white/35">
                Halaman <span className="font-medium text-fuchsia-200">{currentPage}</span> dari {totalPages}
              </div>
            </nav>
          )}
        </div>
      </div>
      {/* ========================================
          ADD / EDIT MODAL
      ======================================== */}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-4">

          <div className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-[28px] border border-white/[0.12] bg-[#110a1a] shadow-[0_25px_90px_rgba(0,0,0,0.65)]">

            {/* MODAL HEADER */}

            <div className="relative shrink-0 border-b border-white/[0.09] bg-[#110a1a] px-5 py-5 pr-16 sm:px-7 sm:py-6">
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup modal"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-lg text-white/50 transition hover:border-fuchsia-300/30 hover:text-white sm:right-6 sm:top-5"
              >
                ×
              </button>

              <div className="text-[10px] font-semibold tracking-[0.35em] text-fuchsia-300/70">
                MY K-DRAMA JOURNAL
              </div>

              <h2 className="mt-1.5 text-xl font-semibold sm:text-2xl">
                {editingDrama
                  ? "Edit Drama"
                  : "Add Drama"}
              </h2>

              {!editingDrama && (
                <p className="mt-1.5 text-xs text-white/40 sm:text-sm">
                  Cari drama dari TMDB lalu tambahkan ke journal.
                </p>
              )}
            </div>

            {/* MODAL BODY */}

            <div className="overflow-y-auto">

              <div className="space-y-6 p-5 sm:p-7">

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
                        className="shrink-0 rounded-2xl bg-gradient-to-r from-fuchsia-300 to-pink-400 px-5 text-sm font-semibold text-black shadow-[0_0_20px_rgba(244,114,182,0.2)] transition hover:brightness-105 disabled:opacity-50 sm:px-6"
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
                    className="flex-1 rounded-2xl border border-white/12 bg-white/[0.03] py-3 text-sm font-medium text-white/65 transition hover:border-white/25 hover:text-white disabled:opacity-50"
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
                    className="flex-1 rounded-2xl bg-gradient-to-r from-fuchsia-300 to-pink-400 py-3 text-sm font-semibold text-black shadow-[0_0_24px_rgba(244,114,182,0.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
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
          TOP 3 DRAMA PICKER MODAL
      ======================================== */}

      {pickingRank !== null && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="flex max-h-[82vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[28px] border border-white/[0.12] bg-[#110a1a] shadow-[0_25px_90px_rgba(0,0,0,0.65)]">
            <div className="relative shrink-0 border-b border-white/[0.08] px-5 py-4 pr-14 sm:px-6">
              <button
                type="button"
                onClick={() => {
                  if (favSaving) return;
                  setPickingRank(null);
                  setFavSearch("");
                }}
                aria-label="Tutup"
                className="absolute right-4 top-3.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-base text-white/50 transition hover:text-white"
              >
                ×
              </button>
              <div className="text-[10px] font-semibold tracking-[0.3em] text-amber-300/80">
                TOP 3 FAVORIT
              </div>
              <h2 className="mt-1 text-lg font-semibold text-white">
                Pilih Drama #{pickingRank}
              </h2>
            </div>

            <div className="shrink-0 border-b border-white/[0.06] px-5 py-3 sm:px-6">
              <input
                value={favSearch}
                onChange={(event) => setFavSearch(event.target.value)}
                placeholder="Cari dari daftar drama kamu..."
                className="input h-11"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {favCandidates.length === 0 ? (
                <div className="py-10 text-center text-xs text-white/40">
                  Tidak ada drama yang cocok.
                </div>
              ) : (
                <div className="space-y-2">
                  {favCandidates.map((drama) => {
                    const poster = getPosterUrl(drama.poster_path);
                    const existingRank = Number(drama.favorite_rank) || 0;
                    const isCurrent = existingRank === pickingRank;

                    return (
                      <button
                        key={drama.id}
                        type="button"
                        disabled={favSaving}
                        onClick={() => assignFavoriteRank(pickingRank, drama)}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                          isCurrent
                            ? "border-amber-300/45 bg-amber-400/10"
                            : "border-white/[0.07] bg-white/[0.025] hover:border-fuchsia-300/35 hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-white/5">
                          {poster ? (
                            <img
                              src={poster}
                              alt={drama.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[8px] text-white/25">
                              N/A
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-white">
                            {drama.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-white/40">
                            <span className="text-amber-300">
                              ★ {drama.tmdb_rating ?? "-"}
                            </span>
                            <span>{drama.status ?? "WATCHING"}</span>
                          </div>
                        </div>
                        {existingRank > 0 && (
                          <span className="shrink-0 rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-amber-200">
                            #{existingRank}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================
          DELETE MODAL
      ======================================== */}

      {deleteId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-5 backdrop-blur-md">
          <div className="w-full max-w-[420px] rounded-[28px] border border-white/[0.12] bg-[#110a1a] p-6 shadow-[0_25px_90px_rgba(0,0,0,0.65)] sm:p-7">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-red-400/25 bg-red-500/10 text-lg text-red-300">
              ×
            </div>
            <h2 className="text-lg font-semibold text-white">
              Hapus drama?
            </h2>

            <p className="mt-2 text-sm leading-6 text-white/45">
              Drama ini akan dihapus dari
              journal kamu. Tindakan ini tidak bisa
              dibatalkan.
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() =>
                  setDeleteId(null)
                }
                className="flex-1 rounded-2xl border border-white/12 bg-white/[0.03] py-3 text-sm font-medium text-white/65 transition hover:border-white/25 hover:text-white"
              >
                Batal
              </button>

              <button
                type="button"
                onClick={
                  handleDeleteDrama
                }
                className="flex-1 rounded-2xl bg-red-500 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(239,68,68,0.25)] transition hover:bg-red-400"
              >
                Hapus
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
          border: 1px solid rgba(255, 255, 255, 0.11);
          background: rgba(255, 255, 255, 0.035);
          padding: 0 16px;
          color: white;
          font-size: 14px;
          outline: none;
          transition: border-color 150ms ease, background-color 150ms ease, box-shadow 150ms ease;
        }

        .input:hover {
          border-color: rgba(255, 255, 255, 0.22);
        }

        .input:focus {
          border-color: rgba(244, 114, 182, 0.55);
          background: rgba(244, 114, 182, 0.03);
          box-shadow: 0 0 0 3px rgba(244, 114, 182, 0.1);
        }

        .input::placeholder {
          color: rgba(255, 255, 255, 0.24);
        }

        .input option {
          background: #120b1b;
          color: white;
        }

        .label {
          display: block;
          margin-bottom: 8px;
          font-size: 12px;
          font-weight: 500;
          color: rgba(255, 255, 255, 0.65);
        }
      `}</style>
    </main>
  );
}