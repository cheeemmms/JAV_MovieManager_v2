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
