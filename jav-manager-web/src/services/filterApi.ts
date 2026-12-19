import { fetchJson } from "./api"
import type { FilterRequest, FilterResponse } from "@/types/filter"

export function filterMovies(request: FilterRequest): Promise<FilterResponse> {
  return fetchJson<FilterResponse>("/movies/filter", {
    method: "POST",
    body: JSON.stringify(request),
  })
}
