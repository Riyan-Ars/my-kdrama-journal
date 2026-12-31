"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

const STATUS_OPTIONS = [
  
  {
    value: "WATCHING",
    label: "WATCHING",
  },
  {
    value: "COMPLETED",
    label: "COMPLETED",
  },
];

export default function AddDramaPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [form, setForm] = useState({
    title: "",
    korean_title: "",
    tmdb_id: "",
    poster_path: "",
    release_date: "",
    total_episodes: "",
    genres: "",
    tmdb_rating: "",
    current_episode: "0",
    status: "WATCHING",
  });

  const [saving, setSaving] = useState(false);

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

    return () => {
      active = false;
    };
  }, [router]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!form.title.trim()) {
      alert("Title wajib diisi.");
      return;
    }

    if (!user) {
      router.replace("/login");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.from("dramas").insert({
        user_id: user.id,
        title: form.title.trim(),

        korean_title: form.korean_title.trim() || null,

        tmdb_id: form.tmdb_id
          ? Number(form.tmdb_id)
          : null,

        poster_path: form.poster_path.trim() || null,

        release_date: form.release_date || null,

        total_episodes: form.total_episodes
          ? Number(form.total_episodes)
          : null,

        genres: form.genres
          ? form.genres
              .split(",")
              .map((genre) => genre.trim())
              .filter(Boolean)
          : [],

        tmdb_rating: form.tmdb_rating
          ? Number(form.tmdb_rating)
          : null,

        current_episode: form.current_episode
          ? Number(form.current_episode)
          : 0,

        // PENTING:
        // Database menggunakan PLAN_TO_WATCH,
        // bukan "PLAN TO WATCH"
        status: form.status,
      });

      if (error) {
        console.error("Supabase insert error:", error);

        alert(`Gagal menyimpan drama:\n${error.message}`);

        return;
      }

      alert("Drama berhasil ditambahkan!");

      router.push("/");
      router.refresh();
    } catch (error) {
      console.error(error);

      alert("Terjadi kesalahan saat menyimpan drama.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="text-sm text-zinc-400">Memeriksa sesi...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-10">
          <p className="mb-2 text-xs uppercase tracking-[0.3em] text-zinc-500">
            My K-Drama Journal
          </p>

          <h1 className="text-4xl font-bold">
            Add Drama
          </h1>

          <p className="mt-2 text-zinc-400">
            Tambahkan drama baru ke journal kamu.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl border border-zinc-800 bg-zinc-950 p-8"
        >
          {/* TITLE */}
          <div>
            <label
              htmlFor="title"
              className="mb-2 block text-sm text-zinc-300"
            >
              Title *
            </label>

            <input
              id="title"
              name="title"
              type="text"
              value={form.title}
              onChange={handleChange}
              placeholder="Twinkling Watermelon"
              required
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none transition focus:border-white"
            />
          </div>

          {/* KOREAN TITLE + TMDB ID */}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label
                htmlFor="korean_title"
                className="mb-2 block text-sm text-zinc-300"
              >
                Korean Title
              </label>

              <input
                id="korean_title"
                name="korean_title"
                type="text"
                value={form.korean_title}
                onChange={handleChange}
                placeholder="반짝이는 워터멜론"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
              />
            </div>

            <div>
              <label
                htmlFor="tmdb_id"
                className="mb-2 block text-sm text-zinc-300"
              >
                TMDB ID
              </label>

              <input
                id="tmdb_id"
                name="tmdb_id"
                type="number"
                value={form.tmdb_id}
                onChange={handleChange}
                placeholder="123456"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
              />
            </div>
          </div>

          {/* POSTER */}
          <div>
            <label
              htmlFor="poster_path"
              className="mb-2 block text-sm text-zinc-300"
            >
              Poster URL / Path
            </label>

            <input
              id="poster_path"
              name="poster_path"
              type="text"
              value={form.poster_path}
              onChange={handleChange}
              placeholder="https://..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
            />
          </div>

          {/* RELEASE DATE + EPISODES */}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label
                htmlFor="release_date"
                className="mb-2 block text-sm text-zinc-300"
              >
                Release Date
              </label>

              <input
                id="release_date"
                name="release_date"
                type="date"
                value={form.release_date}
                onChange={handleChange}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
              />
            </div>

            <div>
              <label
                htmlFor="total_episodes"
                className="mb-2 block text-sm text-zinc-300"
              >
                Total Episodes
              </label>

              <input
                id="total_episodes"
                name="total_episodes"
                type="number"
                min="0"
                value={form.total_episodes}
                onChange={handleChange}
                placeholder="16"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
              />
            </div>
          </div>

          {/* GENRES */}
          <div>
            <label
              htmlFor="genres"
              className="mb-2 block text-sm text-zinc-300"
            >
              Genres
            </label>

            <input
              id="genres"
              name="genres"
              type="text"
              value={form.genres}
              onChange={handleChange}
              placeholder="Romance, Drama, Fantasy"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
            />

            <p className="mt-2 text-xs text-zinc-500">
              Pisahkan genre menggunakan koma.
            </p>
          </div>

          {/* RATING + CURRENT EPISODE */}
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label
                htmlFor="tmdb_rating"
                className="mb-2 block text-sm text-zinc-300"
              >
                TMDB Rating
              </label>

              <input
                id="tmdb_rating"
                name="tmdb_rating"
                type="number"
                min="0"
                max="10"
                step="0.1"
                value={form.tmdb_rating}
                onChange={handleChange}
                placeholder="8.2"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
              />
            </div>

            <div>
              <label
                htmlFor="current_episode"
                className="mb-2 block text-sm text-zinc-300"
              >
                Current Episode
              </label>

              <input
                id="current_episode"
                name="current_episode"
                type="number"
                min="0"
                value={form.current_episode}
                onChange={handleChange}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
              />
            </div>
          </div>

          {/* STATUS */}
          <div>
            <label
              htmlFor="status"
              className="mb-2 block text-sm text-zinc-300"
            >
              Status
            </label>

            <select
              id="status"
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-white outline-none focus:border-white"
            >
              {STATUS_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* BUTTONS */}
          <div className="flex gap-4 border-t border-zinc-800 pt-6">
            <button
              type="button"
              onClick={() => router.push("/")}
              disabled={saving}
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-3 font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl bg-white px-6 py-3 font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Drama"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}