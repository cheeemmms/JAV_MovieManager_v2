import { useQuery } from "@tanstack/react-query"
import { fetchJson } from "./api"
import { filterMovies } from "./filterApi"
import { createFilterRequest } from "@/lib/filterRequest"
import type { ActorStatsResponse, ActorViewModel } from "@/types/actor"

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
      filterMovies(createFilterRequest({
        actors: [name],
        sortBy,
        sortOrder,
        pageSize: 200,
      })),
    enabled: !!name,
    staleTime: 60_000,
  })
}
