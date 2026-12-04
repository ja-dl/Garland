// Proxy used by the browser for infinite scroll. It adds the TMDB token on the
// server and returns only the fields the UI needs.
import type { NextRequest } from "next/server";
import { parseDiscoverFilters, parsePage, parseQuery } from "@/lib/filters";
import {
  MAX_PAGE,
  discoverMovies,
  searchMovies,
  type MoviePage,
  type MovieSummary,
  type Paged,
} from "@/lib/tmdb";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = parsePage(params);

  let data: Paged<MovieSummary>;
  try {
    switch (params.get("kind")) {
      case "search": {
        const query = parseQuery(params);
        if (!query) return Response.json({ error: "Missing q" }, { status: 400 });
        data = await searchMovies(query, page);
        break;
      }
      case "discover":
        data = await discoverMovies(parseDiscoverFilters(params), page);
        break;
      default:
        return Response.json({ error: "kind must be search or discover" }, { status: 400 });
    }
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Could not reach TMDB" }, { status: 502 });
  }

  const body: MoviePage = {
    page: data.page,
    totalPages: Math.min(data.total_pages, MAX_PAGE),
    results: data.results.map(slim),
  };
  return Response.json(body);
}

function slim(m: MovieSummary): MovieSummary {
  return {
    id: m.id,
    title: m.title,
    overview: "",
    poster_path: m.poster_path,
    backdrop_path: null,
    release_date: m.release_date,
    vote_average: m.vote_average,
    vote_count: m.vote_count,
  };
}
