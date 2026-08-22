import { useQuery } from "@tanstack/react-query"
import { fetchJson } from "./api"
import type { StatsResponse, WatchlistFilter, WatchlistItem } from "@/types/stats"

export function useDashboardStats() {
  return useQuery({
    queryKey: ["stats", "dashboard"],
    queryFn: () => fetchJson<StatsResponse>("/stats/dashboard"),
    staleTime: 120_000,
  })
}

export function useWatchlist(filter: WatchlistFilter) {
  return useQuery({
    queryKey: ["stats", "watchlist", filter],
    queryFn: () => fetchJson<WatchlistItem[]>(`/stats/watchlist?filter=${filter}`),
    staleTime: 60_000,
  })
}
