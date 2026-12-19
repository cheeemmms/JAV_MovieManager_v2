import { useQuery } from "@tanstack/react-query"
import { fetchJson } from "@/services/api"

export interface FilterOptions {
  genres: string[]
  tags: string[]
  directors: string[]
  studios: string[]
}

export function useFilterOptions() {
  return useQuery({
    queryKey: ["filterOptions"],
    queryFn: async (): Promise<FilterOptions> => {
      const [genres, tags, directors, studios] = await Promise.all([
        fetchJson<string[]>("/genres"),
        fetchJson<string[]>("/tags"),
        fetchJson<string[]>("/directors"),
        fetchJson<string[]>("/studios"),
      ])
      return { genres, tags, directors, studios }
    },
    staleTime: 300_000,
  })
}
