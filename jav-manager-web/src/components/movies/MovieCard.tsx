import { useState, useRef, useCallback, useEffect } from "react"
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
}

const HOVER_DELAY = 200
const SCALE_FACTOR = 1.1

export function MovieCard({ movie, index = 0 }: MovieCardProps) {
  const navigate = useNavigate()
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const [isHovered, setIsHovered] = useState(false)
  const [scrollY, setScrollY] = useState(0)
  const [isScrolling, setIsScrolling] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const positionRef = useRef({ top: 0, left: 0, width: 0, height: 0 })
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const posterUrl = movie.posterFileLocation
    ? getMediaUrl(`/image/poster/${movie.imdbId}`)
    : ""

  const handleClick = () => {
    navigate(`/movie/${movie.imdbId}`)
  }

  const handleMouseEnter = useCallback(() => {
    if (isScrolling) return

    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect()
      positionRef.current = {
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height,
      }
    }

    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(true)
    }, HOVER_DELAY)
  }, [isScrolling])

  const handleMouseLeave = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
      hoverTimeoutRef.current = null
    }
    setIsHovered(false)
  }, [])

  useEffect(() => {
    let animationFrameId: number
    let lastScrollY = window.scrollY

    const handleScroll = () => {
      animationFrameId = requestAnimationFrame(() => {
        const currentScrollY = window.scrollY
        const scrollSpeed = Math.abs(currentScrollY - lastScrollY)
        lastScrollY = currentScrollY

        if (scrollSpeed > 5) {
          setIsScrolling(true)
          setIsHovered(false)
        }

        if (scrollTimeoutRef.current) {
          clearTimeout(scrollTimeoutRef.current)
        }
        scrollTimeoutRef.current = setTimeout(() => {
          setIsScrolling(false)
        }, 300)

        setScrollY(currentScrollY)
      })
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", handleScroll)
      cancelAnimationFrame(animationFrameId)
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!isHovered) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          setIsHovered(false)
        }
      },
      { threshold: 0, rootMargin: "-50px" }
    )

    if (cardRef.current) {
      observer.observe(cardRef.current)
    }

    return () => observer.disconnect()
  }, [isHovered])

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current)
      }
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  const currentPosition = {
    top: positionRef.current.top - scrollY,
    left: positionRef.current.left,
    width: positionRef.current.width,
    height: positionRef.current.height,
  }

  return (
    <>
      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.05 }}
        className="group relative z-0 cursor-pointer"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        style={{ 
          opacity: isHovered ? 0 : 1,
          pointerEvents: isHovered ? "none" : "auto",
          transition: "opacity 0.15s ease-out"
        }}
      >
        <Tilt
          tiltEnable={isDesktop}
          glareEnable={isDesktop}
          glareColor="rgba(255,255,255,0.15)"
          glareMaxOpacity={0.15}
          glarePosition="all"
          scale={SCALE_FACTOR}
          perspective={1000}
          tiltMaxAngleX={10}
          tiltMaxAngleY={10}
        >
          <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-muted">
            <BlurhashImage
              src={posterUrl}
              alt={movie.title}
              className="h-full w-full"
              zoomable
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
                <Heart className="h-5 w-5 fill-red-500 text-red-500 drop-shadow" />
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
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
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

      {isHovered && (
        <motion.div
          className="fixed z-[9999]"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.15 }}
          style={{
            top: currentPosition.top,
            left: currentPosition.left,
            width: currentPosition.width,
            height: currentPosition.height,
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={handleMouseLeave}
          onClick={handleClick}
        >
          <Tilt
            tiltEnable={isDesktop}
            glareEnable={isDesktop}
            glareColor="rgba(255,255,255,0.15)"
            glareMaxOpacity={0.15}
            glarePosition="all"
            scale={SCALE_FACTOR}
            perspective={1000}
            tiltMaxAngleX={10}
            tiltMaxAngleY={10}
          >
            <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-muted">
              <img
                src={posterUrl}
                alt={movie.title}
                className="h-full w-full object-cover"
                loading="eager"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent
                opacity-100 transition-opacity duration-300" />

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
                  <Heart className="h-5 w-5 fill-red-500 text-red-500 drop-shadow" />
                </div>
              )}

              <div className="absolute bottom-0 left-0 right-0 p-3
                translate-y-0 transition-transform duration-300">
                <p className="text-sm font-medium text-white line-clamp-2">
                  {movie.title}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs text-white/70">
                  <span>{movie.imdbId}</span>
                  {movie.year > 0 && <span>· {movie.year}</span>}
                  {movie.rating > 0 && (
                    <span className="flex items-center gap-0.5">
                      <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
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
      )}
    </>
  )
}
