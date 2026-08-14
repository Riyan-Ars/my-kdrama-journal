"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type SearchResult = {
  id: number;
  title: string;
  korean_title: string;
  poster_path: string;
  release_date: string;
  total_episodes: number;
  tmdb_rating: number;
  overview: string;
  genres: string[];
};

const demoDramas: SearchResult[] = [
  {
    id: 209972,
    title: "Queen of Tears",
    korean_title: "눈물의 여왕",
    poster_path:
      "/3x8GHyMTMsuXVX8pZ1OhUUHgOBx.jpg",
    release_date: "2024-03-09",
    total_episodes: 16,
    tmdb_rating: 8.3,
    overview:
      "A story about a married couple facing a crisis in their relationship.",
    genres: ["Romance", "Drama", "Comedy"],
  },
  {
    id: 230923,
    title: "Lovely Runner",
    korean_title: "선재 업고 튀어",
    poster_path:
      "/9gEp7Rs43Fi3eEEBsIMc8xGewNp.jpg",
    release_date: "2024-04-08",
    total_episodes: 16,
    tmdb_rating: 8.6,
    overview:
      "A woman travels back in time to change the fate of the celebrity she loves.",
    genres: ["Romance", "Drama", "Fantasy"],
  },
];

function posterUrl(path: string) {
  if (path.startsWith("http")) return path;

  return `https://image.tmdb.org/t/p/w342${path}`;
}

export default function AddDramaPage() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SearchResult | null>(null);

  const [status, setStatus] = useState("WATCHING");
  const [currentEpisode, setCurrentEpisode] = useState(0);
  const [myRating, setMyRating] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const results =
    query.trim().length > 0
      ? demoDramas.filter((drama) =>
          drama.title
            .toLowerCase()
            .includes(query.toLowerCase())
        )
      : [];

  async function addDrama() {
    if (!selected) return;

    setSaving(true);
    setError("");

    try {
      // Cek duplicate berdasarkan TMDB ID
      const { data: existing, error: checkError } =
        await supabase
          .from("dramas")
          .select("id, title")
          .eq("tmdb_id", selected.id)
          .maybeSingle();

      if (checkError) {
        throw checkError;
      }

      if (existing) {
        setError(
          `"${existing.title}" sudah ada di journal kamu.`
        );
        setSaving(false);
        return;
      }

      const { error: insertError } = await supabase
        .from("dramas")
        .insert({
          tmdb_id: selected.id,
          title: selected.title,
          korean_title: selected.korean_title,
          poster_path: selected.poster_path,
          overview: selected.overview,
          release_date: selected.release_date,
          genres: selected.genres,
          total_episodes: selected.total_episodes,
          tmdb_rating: selected.tmdb_rating,
          status,
          current_episode: currentEpisode,
          my_rating:
            myRating.trim() === ""
              ? null
              : Number(myRating),
          notes: notes.trim() || null,
        });

      if (insertError) {
        throw insertError;
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menambahkan drama."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white">
      <div className="mx-auto max-w-5xl px-6 py-14">

        {/* HEADER */}

        <div className="mb-10 flex items-center justify-between">
          <div>
            <p className="text-xs tracking-[0.35em] text-zinc-600">
              MY K-DRAMA JOURNAL
            </p>

            <h1 className="mt-3 text-4xl font-semibold">
              Add Drama
            </h1>
          </div>

          <button
            onClick={() => router.push("/")}
            className="rounded-xl border border-zinc-800 px-4 py-2 text-sm text-zinc-500 transition hover:border-zinc-600 hover:text-white"
          >
            ← Back
          </button>
        </div>

        {/* SEARCH */}

        <div className="mb-8">
          <label className="mb-3 block text-sm text-zinc-500">
            Search drama
          </label>

          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
            placeholder="Contoh: Queen of Tears"
            className="h-14 w-full rounded-2xl border border-zinc-800 bg-zinc-950 px-5 text-sm outline-none placeholder:text-zinc-700 focus:border-zinc-600"
          />
        </div>

        {/* SEARCH RESULTS */}

        {results.length > 0 && !selected && (
          <div className="mb-10 space-y-3">

            <p className="text-xs text-zinc-600">
              Search results
            </p>

            {results.map((drama) => (
              <button
                key={drama.id}
                onClick={() => setSelected(drama)}
                className="flex w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 text-left transition hover:border-zinc-600"
              >
                <img
                  src={posterUrl(drama.poster_path)}
                  alt={drama.title}
                  className="h-32 w-22 object-cover"
                />

                <div className="p-5">
                  <h2 className="text-lg font-semibold">
                    {drama.title}
                  </h2>

                  <p className="mt-1 text-sm text-zinc-600">
                    {drama.korean_title}
                  </p>

                  <div className="mt-4 flex gap-4 text-xs text-zinc-500">
                    <span>
                      {drama.release_date.slice(0, 4)}
                    </span>

                    <span>
                      ⭐ {drama.tmdb_rating}
                    </span>

                    <span>
                      {drama.total_episodes} Episodes
                    </span>
                  </div>
                </div>
              </button>
            ))}

          </div>
        )}

        {/* SELECTED DRAMA */}

        {selected && (
          <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950">

            <div className="flex flex-col md:flex-row">

              {/* POSTER */}

              <div className="w-full md:w-64 shrink-0 bg-zinc-900">
                <img
                  src={posterUrl(selected.poster_path)}
                  alt={selected.title}
                  className="h-full min-h-[380px] w-full object-cover"
                />
              </div>

              {/* INFO */}

              <div className="flex-1 p-8">

                <div className="mb-8">
                  <p className="text-xs tracking-widest text-zinc-600">
                    SELECTED DRAMA
                  </p>

                  <h2 className="mt-3 text-3xl font-semibold">
                    {selected.title}
                  </h2>

                  <p className="mt-1 text-zinc-600">
                    {selected.korean_title}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {selected.genres.map((genre) => (
                      <span
                        key={genre}
                        className="rounded-full border border-zinc-800 px-3 py-1 text-xs text-zinc-500"
                      >
                        {genre}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="mb-8 text-sm leading-7 text-zinc-500">
                  {selected.overview}
                </p>

                <div className="mb-8 grid grid-cols-2 gap-6">

                  <div>
                    <p className="text-xs text-zinc-600">
                      TMDB Rating
                    </p>

                    <p className="mt-1 text-lg">
                      ⭐ {selected.tmdb_rating}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-600">
                      Episodes
                    </p>

                    <p className="mt-1 text-lg">
                      {selected.total_episodes}
                    </p>
                  </div>

                </div>

                {/* PERSONAL DATA */}

                <div className="border-t border-zinc-900 pt-7">

                  <p className="mb-5 text-xs tracking-widest text-zinc-600">
                    MY JOURNAL
                  </p>

                  <div className="grid gap-5 md:grid-cols-3">

                    <div>
                      <label className="text-xs text-zinc-600">
                        Status
                      </label>

                      <select
                        value={status}
                        onChange={(e) =>
                          setStatus(e.target.value)
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-zinc-800 bg-black px-3 text-sm outline-none"
                      >
                        <option value="WATCHING">
                          Watching
                        </option>

                        <option value="COMPLETED">
                          Completed
                        </option>

                        <option value="PLAN_TO_WATCH">
                          Plan to Watch
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-zinc-600">
                        Current Episode
                      </label>

                      <input
                        type="number"
                        min={0}
                        max={selected.total_episodes}
                        value={currentEpisode}
                        onChange={(e) =>
                          setCurrentEpisode(
                            Number(e.target.value)
                          )
                        }
                        className="mt-2 h-11 w-full rounded-xl border border-zinc-800 bg-black px-3 text-sm outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs text-zinc-600">
                        My Rating
                      </label>

                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.1}
                        value={myRating}
                        onChange={(e) =>
                          setMyRating(e.target.value)
                        }
                        placeholder="0 - 10"
                        className="mt-2 h-11 w-full rounded-xl border border-zinc-800 bg-black px-3 text-sm outline-none placeholder:text-zinc-700"
                      />
                    </div>

                  </div>

                  <div className="mt-5">
                    <label className="text-xs text-zinc-600">
                      Notes
                    </label>

                    <textarea
                      value={notes}
                      onChange={(e) =>
                        setNotes(e.target.value)
                      }
                      placeholder="Tambahkan catatan..."
                      rows={4}
                      className="mt-2 w-full resize-none rounded-xl border border-zinc-800 bg-black p-4 text-sm outline-none placeholder:text-zinc-700"
                    />
                  </div>

                  {error && (
                    <div className="mt-5 rounded-xl border border-red-900/50 bg-red-950/20 p-4 text-sm text-red-400">
                      {error}
                    </div>
                  )}

                  <button
                    onClick={addDrama}
                    disabled={saving}
                    className="mt-6 w-full rounded-xl bg-white py-4 text-sm font-medium text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving
                      ? "Adding..."
                      : "Add to Journal"}
                  </button>

                </div>

              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}