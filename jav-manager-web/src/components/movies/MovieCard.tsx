import { useNavigate } from "react-router-dom"
import { Heart, Star } from "lucide-react"
import { BlurhashImage } from "./BlurhashImage"
import { getMediaUrl } from "@/services/api"
import type { MovieViewModel } from "@/types/movie"

interface MovieCardProps {
  movie: MovieViewModel
  index?: number
}

export function MovieCard({ movie }: MovieCardProps) {
  const navigate = useNavigate()

  const posterUrl = movie.posterFileLocation
    ? getMediaUrl(`/image/poster/${movie.imdbId}`)
    : ""

  const handleClick = () => {
    navigate(`/movie/${movie.imdbId}`)
  }

  return (
    <div
      className="group relative z-0 cursor-pointer overflow-hidden rounded-[var(--radius)] transition-transform duration-180 ease-out hover:-translate-y-0.5 hover:shadow-lg"
      onClick={handleClick}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius)] bg-muted">
        <BlurhashImage
          src={posterUrl}
          alt={movie.title}
          className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          zoomable={false}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent
          opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        {movie.progress > 0 && movie.progress < 100 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${movie.progress}%` }}
            />
          </div>
        )}

        {movie.favorite && (
          <div className="absolute top-2 right-2">
            <Heart className="h-5 w-5 fill-destructive text-destructive drop-shadow" />
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 p-3
          translate-y-full group-hover:translate-y-0 transition-transform duration-200">
          <p className="text-sm font-medium text-white line-clamp-2">
            {movie.title}
          </p>
          <div className="mt-1 flex items-center gap-2 text-xs text-white/70">
            <span>{movie.imdbId}</span>
            {movie.year > 0 && <span>· {movie.year}</span>}
            {movie.rating > 0 && (
              <span className="flex items-center gap-0.5">
                <Star className="h-3 w-3 fill-[#ff9500] text-[#ff9500]" />
                {movie.rating.toFixed(1)}
              </span>
            )}
          </div>
          {movie.actors.length > 0 && (
            <p className="mt-1 text-xs text-white/50 line-clamp-1">
              {movie.actors.slice(0, 3).join(", ")}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
