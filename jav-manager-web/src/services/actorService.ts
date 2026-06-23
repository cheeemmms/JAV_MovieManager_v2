import { useQuery } from "@tanstack/react-query"
import { fetchJson } from "./api"
import type { FilterResponse } from "@/types/filter"

export interface ActorViewModel {
  name: string
  dateofBirth: string
  height: string
  cup: string
  bust: string
  waist: string
  hips: string
  looks: string
  body: string
  sexAppeal: string
  overall: string
  lastUpdated: string
  favorite: boolean
  movieCount: number
}

export interface ActorStatsResponse {
  movieCount: number
  totalPlayCount: number
  totalDuration: number
  averageRating: number
  favoriteMovieCount: number
  lastPlayedAt: string | null
  monthlyPlayCount: number
}

export function useActors(search?: string) {
  return useQuery({
    queryKey: ["actors", search ?? ""],
    queryFn: () => {
      const params = search ? `?search=${encodeURIComponent(search)}` : ""
      return fetchJson<ActorViewModel[]>(`/actors${params}`)
    },
    staleTime: 60_000,
  })
}

export function useActorDetail(name: string) {
  return useQuery({
    queryKey: ["actors", "detail", name],
    queryFn: () => fetchJson<ActorViewModel>(`/actors/${encodeURIComponent(name)}`),
    enabled: !!name,
    staleTime: 60_000,
  })
}

export function useActorStats(name: string) {
  return useQuery({
    queryKey: ["actors", "stats", name],
    queryFn: () => fetchJson<ActorStatsResponse>(`/actors/${encodeURIComponent(name)}/stats`),
    enabled: !!name,
    staleTime: 60_000,
  })
}

export function useActorMovies(name: string, sortBy = "dateAdded", sortOrder = "desc") {
  return useQuery({
    queryKey: ["actors", "movies", name, sortBy, sortOrder],
    queryFn: () =>
      fetchJson<FilterResponse>("/movies/filter", {
        method: "POST",
        body: JSON.stringify({
          searchTerm: "",
          actors: [name],
          genres: [],
          tags: [],
          directors: [],
          studios: [],
          yearFrom: null,
          yearTo: null,
          heightFrom: null,
          heightTo: null,
          cups: [],
          ageFrom: null,
          ageTo: null,
          ratingFrom: null,
          playedMin: null,
          playedMax: null,
          favoriteOnly: false,
          isAndOperator: false,
          sortBy,
          sortOrder,
          page: 1,
          pageSize: 200,
        }),
      }),
    enabled: !!name,
    staleTime: 60_000,
  })
}
