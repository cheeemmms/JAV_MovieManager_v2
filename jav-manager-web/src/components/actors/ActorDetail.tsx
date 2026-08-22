import { useEffect, useState } from "react"
import { useParams, useNavigate, useNavigationType } from "react-router-dom"
import { ArrowLeft, Heart, Star, Film, Play, Clock, Calendar, Flame, ArrowUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MovieCard } from "@/components/movies/MovieCard"
import { useActorDetail, useActorStats, useActorMovies } from "@/services/actorService"
import { useFilterStore } from "@/stores/filterStore"
import { getMediaUrl } from "@/services/api"
import { saveScrollPos, loadScrollPos, clearScrollPos } from "@/lib/scrollRestore"

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h`
  return `${minutes}m`
}

function relativeTime(dateStr: string | null): string {
  if (!dateStr) return "Never"
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return "Today"
  if (diffDays === 1) return "Yesterday"
  if (diffDays < 30) return `${diffDays} days ago`
  const diffMonths = Math.floor(diffDays / 30)
  if (diffMonths < 12) return `${diffMonths}mo ago`
  return `${Math.floor(diffMonths / 12)}y ago`
}

function calcAge(dateofBirth: string): number | null {
  if (!dateofBirth) return null
  const match = dateofBirth.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const birth = new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]))
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) {
    age--
  }
  return age
}

const SCORE_KEYS: { key: string; label: string }[] = [
  { key: "looks", label: "Looks" },
  { key: "body", label: "Body" },
  { key: "sexAppeal", label: "Sex" },
  { key: "overall", label: "Overall" },
]

const SORT_OPTIONS = [
  { value: "dateAdded", label: "Date Added" },
  { value: "year", label: "Year" },
  { value: "rating", label: "Rating" },
  { value: "playedCount", label: "Play Count" },
]

export function ActorDetail() {
  const { name } = useParams<{ name: string }>()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const [sortBy, setSortBy] = useState("dateAdded")

  const { data: actor, isLoading: actorLoading } = useActorDetail(name ?? "")
  const { data: stats } = useActorStats(name ?? "")
  const { data: moviesData, isLoading: moviesLoading } = useActorMovies(name ?? "", sortBy)

  // 从演员页点进影片再返回（POP）时，恢复本页离开前的滚动位置（一次性消费）
  const scrollKey = `jav-manager-actor-scroll:${name ?? ""}`
  useEffect(() => {
    if (navigationType !== "POP" || !moviesData) return
    const y = loadScrollPos(scrollKey)
    if (y != null) {
      requestAnimationFrame(() => window.scrollTo(0, y))
    }
    clearScrollPos(scrollKey)
  }, [navigationType, moviesData, scrollKey])

  if (actorLoading) {
    return (
      <div className="min-h-screen bg-background px-6 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-32 rounded bg-muted" />
          <div className="flex flex-col md:flex-row gap-6">
            <div className="h-40 w-28 rounded-lg bg-muted shrink-0" />
            <div className="flex-1 space-y-3">
              <div className="h-7 w-48 rounded bg-muted" />
              <div className="h-4 w-64 rounded bg-muted" />
              <div className="h-4 w-40 rounded bg-muted" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!actor) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <p className="text-lg font-medium">Actor not found</p>
          <Button variant="link" onClick={() => navigate("/actors")} className="mt-2">
            Back to Actors
          </Button>
        </div>
      </div>
    )
  }

  const scores = SCORE_KEYS
    .map((sk) => parseFloat(actor[sk.key as keyof typeof actor] as string || "0"))
    .filter((s) => s > 0)
  const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null

  const handleFilterClick = () => {
    useFilterStore.getState().setFilter("actors", [name!])
    window.scrollTo(0, 0)
    navigate("/")
  }

  const movies = moviesData?.items ?? []

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        <button
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/actors"))}
          className="inline-flex items-center gap-1.5 text-eyebrow hover:text-foreground mb-4 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex flex-col md:flex-row gap-5 md:gap-6 mb-8">
          <div className="shrink-0 flex md:block justify-center">
            <img
              src={getMediaUrl(`/image/actor/${encodeURIComponent(actor.name)}`)}
              alt={actor.name}
              className="w-28 h-40 md:w-32 md:h-44 rounded-[var(--radius)] object-cover bg-muted shadow-md"
              onError={(e) => {
                (e.target as HTMLImageElement).src = ""
                ;(e.target as HTMLImageElement).className = "w-28 h-40 md:w-32 md:h-44 rounded-[var(--radius)] bg-muted shadow-md flex items-center justify-center text-muted-foreground text-sm"
              }}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-xl md:text-2xl font-bold truncate">{actor.name}</h1>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                onClick={() => handleFilterClick()}
                title="Filter movies by this actor"
              >
                <Film className="h-5 w-5" />
              </Button>
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {actor.dateofBirth && (
                <span>
                  Born: {actor.dateofBirth}
                  {calcAge(actor.dateofBirth) != null && ` (${calcAge(actor.dateofBirth)}yo)`}
                </span>
              )}
              {actor.height && <span>{actor.height}</span>}
              {actor.cup && <span>{actor.cup}</span>}
            </div>

            {(actor.bust || actor.waist || actor.hips) && (
              <p className="mt-1 text-sm text-muted-foreground">
                {actor.bust && `Bust: ${actor.bust}`}
                {actor.waist && ` · Waist: ${actor.waist}`}
                {actor.hips && ` · Hips: ${actor.hips}`}
              </p>
            )}

            {scores.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-3">
                {SCORE_KEYS.map((sk) => {
                  const val = parseFloat(actor[sk.key as keyof typeof actor] as string || "0")
                  if (val <= 0) return null
                  return (
                    <div key={sk.key} className="text-center">
                      <div className="text-xs text-muted-foreground">{sk.label}</div>
                      <div className="text-lg font-bold text-[var(--brand-500)]">{val}</div>
                    </div>
                  )
                })}
                {avgScore != null && (
                  <div className="text-center">
                    <div className="text-xs text-muted-foreground">Avg</div>
                    <div className="text-lg font-bold text-[var(--brand-500)]">{avgScore.toFixed(1)}</div>
                  </div>
                )}
              </div>
            )}

            {actor.lastUpdated && (
              <p className="mt-2 text-xs text-muted-foreground">
                Updated: {actor.lastUpdated}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Film className="h-3.5 w-3.5" />
                {stats ? `${stats.movieCount} works` : `${actor.movieCount} works`}
              </span>
              {stats && stats.totalPlayCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Play className="h-3.5 w-3.5" />
                  {stats.totalPlayCount} plays
                </span>
              )}
              {stats && stats.totalDuration > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDuration(stats.totalDuration)}
                </span>
              )}
              {stats && stats.averageRating > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 text-[var(--brand-500)]" />
                  {stats.averageRating}
                </span>
              )}
              {stats && stats.favoriteMovieCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Heart className="h-3.5 w-3.5 text-destructive" />
                  {stats.favoriteMovieCount} favs
                </span>
              )}
              {stats && stats.lastPlayedAt && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {relativeTime(stats.lastPlayedAt)}
                </span>
              )}
              {stats && stats.monthlyPlayCount > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5" />
                  {stats.monthlyPlayCount}/mo
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="border-t pt-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">
              Movies
              {movies.length > 0 && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">({movies.length})</span>
              )}
            </h2>
            <div className="flex items-center gap-1 text-xs">
              <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setSortBy(opt.value)}
                  className={`px-2 py-1 rounded transition-colors ${
                    sortBy === opt.value
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {moviesLoading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          )}

          {!moviesLoading && movies.length === 0 && (
            <p className="text-muted-foreground text-sm py-8 text-center">No movies found</p>
          )}

          {!moviesLoading && movies.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {movies.map((movie, index) => (
                <MovieCard
                  key={movie.imdbId}
                  movie={movie}
                  index={index}
                  onNavigateStart={() => saveScrollPos(scrollKey, window.scrollY)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
