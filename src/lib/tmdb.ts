const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_ACCESS_TOKEN = process.env.TMDB_ACCESS_TOKEN;
const BASE_URL = "https://api.themoviedb.org/3";

export type SearchResult = {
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

function getFetchOptions() {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (TMDB_ACCESS_TOKEN) {
    headers["Authorization"] = `Bearer ${TMDB_ACCESS_TOKEN}`;
  }

  return { headers };
}

function buildUrl(path: string, params: Record<string, string> = {}) {
  const searchParams = new URLSearchParams(params);
  if (!TMDB_ACCESS_TOKEN && TMDB_API_KEY) {
    searchParams.append("api_key", TMDB_API_KEY);
  }
  return `${BASE_URL}${path}?${searchParams.toString()}`;
}

export async function searchTMDB(query: string): Promise<SearchResult[]> {
  if (!query) return [];

  try {
    const searchUrl = buildUrl("/search/tv", {
      query,
      include_adult: "false",
      language: "en-US",
    });

    const response = await fetch(searchUrl, getFetchOptions());
    if (!response.ok) {
      throw new Error(`TMDB API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const results = data.results || [];

    // Fetch details for the top 5 TV shows in parallel to get genre names and episode count
    const topResults = results.slice(0, 5);

    const detailedResults = await Promise.all(
      topResults.map(async (show: any): Promise<SearchResult | null> => {
        try {
          const detailsUrl = buildUrl(`/tv/${show.id}`, { language: "en-US" });
          const detailsResponse = await fetch(detailsUrl, getFetchOptions());
          if (!detailsResponse.ok) {
            return null;
          }
          const details = await detailsResponse.json();
          return {
            id: show.id,
            title: details.name || show.name || "",
            korean_title: details.original_name || show.original_name || "",
            poster_path: details.poster_path || show.poster_path || "",
            release_date: details.first_air_date || show.first_air_date || "",
            total_episodes: details.number_of_episodes || 0,
            tmdb_rating: Number((details.vote_average || show.vote_average || 0).toFixed(1)),
            overview: details.overview || show.overview || "",
            genres: (details.genres || []).map((g: any) => g.name),
          };
        } catch (err) {
          console.error(`Error fetching details for show ${show.id}:`, err);
          // Fallback to basic info if details fetch fails
          return {
            id: show.id,
            title: show.name || "",
            korean_title: show.original_name || "",
            poster_path: show.poster_path || "",
            release_date: show.first_air_date || "",
            total_episodes: 0,
            tmdb_rating: Number((show.vote_average || 0).toFixed(1)),
            overview: show.overview || "",
            genres: [],
          };
        }
      })
    );

    // Filter out nulls
    return detailedResults.filter((item): item is SearchResult => item !== null);
  } catch (error) {
    console.error("Error searching TMDB:", error);
    throw error;
  }
}
