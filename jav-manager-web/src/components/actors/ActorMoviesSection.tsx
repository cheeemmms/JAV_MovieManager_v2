import { ArrowUpDown } from "lucide-react"
import { MovieCard } from "@/components/movies/MovieCard"
import type { MovieViewModel } from "@/types/movie"

const SORT_OPTIONS = [
  { value: "dateAdded", label: "入库时间" },
  { value: "year", label: "年份" },
  { value: "rating", label: "评分" },
  { value: "playedCount", label: "播放次数" },
]

interface ActorMoviesSectionProps {
  movies: MovieViewModel[]
  loading: boolean
  sortBy: string
  onSortChange: (sortBy: string) => void
  onNavigateStart: () => void
}

export function ActorMoviesSection({ movies, loading, sortBy, onSortChange, onNavigateStart }: ActorMoviesSectionProps) {
  return (
    <div className="border-t pt-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">
          作品
          {movies.length > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">({movies.length})</span>
          )}
        </h2>
        <div className="flex items-center gap-1 text-xs">
          <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onSortChange(opt.value)}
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

      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {!loading && movies.length === 0 && (
        <p className="text-muted-foreground text-sm py-8 text-center">未找到影片</p>
      )}

      {!loading && movies.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {movies.map((movie, index) => (
            <MovieCard
              key={movie.imdbId}
              movie={movie}
              index={index}
              onNavigateStart={onNavigateStart}
            />
          ))}
        </div>
      )}
    </div>
  )
}
