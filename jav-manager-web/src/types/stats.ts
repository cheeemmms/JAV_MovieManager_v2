export interface TopItem {
  name: string
  count: number
}

export interface TrendItem {
  date: string
  count: number
}

export interface HeatmapItem {
  month: string
  year: number
  count: number
}

export interface DailyPlayItem {
  date: string
  count: number
}

export interface WatchlistActor {
  name: string
  inLibrary: boolean
}

export interface WatchlistItem {
  imdbId: string
  title: string
  actors: WatchlistActor[]
  playCount: number
  totalDurationSec: number
  firstWatchedAt: string
  lastWatchedAt: string
  inLibrary: boolean
}

export type WatchlistFilter = "all" | "inLibrary" | "deleted"

export interface StatsResponse {
  totalMovies: number
  totalActors: number
  totalGenres: number
  totalPlayTime: number
  totalPlays: number
  averageRating: number
  topMovies: TopItem[]
  topActors: TopItem[]
  topGenres: TopItem[]
  topStudios: TopItem[]
  trend: TrendItem[]
  heatmap: HeatmapItem[]
  dailyPlays: DailyPlayItem[]
}
