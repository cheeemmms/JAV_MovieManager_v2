import type { FilterRequest } from "@/types/filter"

const DEFAULT_FILTER_REQUEST: FilterRequest = {
  searchTerm: "",
  actors: [],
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
  nfoMode: "all",
  isAndOperator: false,
  sortBy: "dateAdded",
  sortOrder: "desc",
  page: 1,
  pageSize: 50,
}

export function createFilterRequest(overrides: Partial<FilterRequest> = {}): FilterRequest {
  return { ...DEFAULT_FILTER_REQUEST, ...overrides }
}
