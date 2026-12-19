import { useQuery } from "@tanstack/react-query"
import { filterMovies } from "@/services/filterApi"
import { createFilterRequest } from "@/lib/filterRequest"

export function useSameActorMovies(primaryActor: string | null, imdbId: string | undefined) {
  return useQuery({
    queryKey: ["movies", "sameActor", primaryActor, imdbId],
    queryFn: async () => {
      if (!primaryActor) return []
      try {
        const data = await filterMovies(createFilterRequest({
          actors: [primaryActor],
          pageSize: 50,
        }))
        return data.items.filter((m) => m.imdbId !== imdbId)
      } catch {
        return []
      }
    },
    enabled: !!primaryActor && !!imdbId,
    staleTime: 60_000,
  })
}
