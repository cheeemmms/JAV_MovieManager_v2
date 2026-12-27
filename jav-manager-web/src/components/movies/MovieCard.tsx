import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { Heart, Star } from "lucide-react"
import Tilt from "react-parallax-tilt"
import { BlurhashImage } from "./BlurhashImage"
import { getMediaUrl } from "@/services/api"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import type { MovieViewModel } from "@/types/movie"

interface MovieCardProps {
  movie: MovieViewModel
  index?: number
  /** 跳转详情前触发（父页面用于记录滚动恢复位置） */
  onNavigateStart?: () => void
}

export function MovieCard({ movie, index = 0, onNavigateStart }: MovieCardProps) {
  const navigate = useNavigate()
  const isDesktop = useMediaQuery("(min-width: 768px)")

  // 始终请求后端海报端点，让 ImageController 的目录回退自愈与无 NFO 首帧懒加载均可生效
  const posterUrl = getMediaUrl(`/image/poster/${encodeURIComponent(movie.imdbId)}`)

  const handleClick = () => {
    onNavigateStart?.()
    navigate(`/movie/${movie.imdbId}`)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="group relative z-0 cursor-pointer"
      onClick={handleClick}
    >
      <Tilt
        tiltEnable={isDesktop}
        glareEnable={isDesktop}
        glareColor="rgba(255,255,255,0.15)"
        glareMaxOpacity={0.15}
        glarePosition="all"
        perspective={1000}
        tiltMaxAngleX={10}
        tiltMaxAngleY={10}
        transitionSpeed={400}
        gyroscope={true}
      >
        <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius)] bg-muted transition-transform duration-300 ease-out group-hover:scale-[1.03]">
          <BlurhashImage
            src={posterUrl}
            alt={movie.title}
            fallbackLabel={movie.title && movie.title !== movie.imdbId ? `${movie.imdbId}\n${movie.title}` : movie.imdbId}
            className="h-full w-full"
            zoomable={false}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent
            opacity-0 md:group-hover:opacity-100 transition-opacity duration-300" />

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
            translate-y-full md:group-hover:translate-y-0 transition-transform duration-300">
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
      </Tilt>
    </motion.div>
  )
}
