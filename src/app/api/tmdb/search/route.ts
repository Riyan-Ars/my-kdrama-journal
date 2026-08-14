import { NextRequest, NextResponse } from "next/server";
import { searchTMDB } from "@/lib/tmdb";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const query = searchParams.get("query");
    const year = searchParams.get("year");

    if (!query) {
      return NextResponse.json(
        { error: "Query is required" },
        { status: 400 }
      );
    }

    // Ambil hasil dari TMDB
    const data = await searchTMDB(query);

    // Kalau tidak ada filter tahun, langsung kembalikan semua hasil
    if (!year) {
      return NextResponse.json(data);
    }

    const selectedYear = Number(year);

    // Validasi tahun
    if (
      !Number.isInteger(selectedYear) ||
      selectedYear < 1900 ||
      selectedYear > 2100
    ) {
      return NextResponse.json(
        { error: "Invalid year" },
        { status: 400 }
      );
    }

    // Filter berdasarkan tahun release_date
    const filteredData = Array.isArray(data)
      ? data.filter((item) => {
          if (!item.release_date) return false;

          const releaseYear = new Date(item.release_date).getFullYear();

          return releaseYear === selectedYear;
        })
      : [];

    return NextResponse.json(filteredData);
  } catch (error) {
    console.error("TMDB search error:", error);

    return NextResponse.json(
      { error: "Failed to search TMDB" },
      { status: 500 }
    );
  }
}