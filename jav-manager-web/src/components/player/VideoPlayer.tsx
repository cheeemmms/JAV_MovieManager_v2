import { useState, useCallback, useRef, useEffect, useMemo } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, Heart, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import { ArtPlayerWrapper } from "./ArtPlayerWrapper"
import { NativeVideoPlayer } from "./NativeVideoPlayer"
import { MovieCard } from "@/components/movies/MovieCard"
import { useMovie, useToggleFavorite } from "@/services/movieService"
import { fetchJson, getMediaUrl } from "@/services/api"
import { useSettings } from "@/services/settingsService"
import { usePlayerStore } from "@/stores/playerStore"
import { usePlaybackRecording } from "@/hooks/usePlaybackRecording"
import { isIOS } from "@/lib/utils"
import type { MovieViewModel } from "@/types/movie"
import type Artplayer from "artplayer"

export function VideoPlayer() {
  const { imdbId } = useParams<{ imdbId: string }>()
  const navigate = useNavigate()
  const { data: movie, isLoading, isError } = useMovie(imdbId ?? "")
  const toggleFavorite = useToggleFavorite()
  const { setCurrent, setPlaying, setProgress } = usePlayerStore()
  const art = useRef<Artplayer | null>(null)
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null)
  const isIosDevice = useMemo(() => isIOS(), [])
  const hasStartedRecordingRef = useRef(false)
  const [dismissedFor, setDismissedFor] = useState<string | null>(null)
  const [hevcWarning, setHevcWarning] = useState(false)
  const [videoError, setVideoError] = useState("")
  const progressRef = useRef(0)
  const hasCheckedHevcRef = useRef(false)

  const primaryActor = movie?.actors?.[0] ?? null

  const { data: sameActorMovies } = useQuery({
    queryKey: ["movies", "sameActor", primaryActor, imdbId],
    queryFn: async () => {
      if (!primaryActor) return []
      try {
        const data = await fetchJson<{ items: MovieViewModel[] }>("/movies/filter", {
          method: "POST",
          body: JSON.stringify({
            searchTerm: "",
            actors: [primaryActor],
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
            isAndOperator: false,
            sortBy: "dateAdded",
            sortOrder: "desc",
            page: 1,
            pageSize: 50,
          }),
        })
        return data.items.filter((m) => m.imdbId !== imdbId)
      } catch {
        return []
      }
    },
    enabled: !!primaryActor && !!imdbId,
    staleTime: 60_000,
  })

  const streamUrl = getMediaUrl(`/stream/${imdbId}`)
  const subtitleUrl = getMediaUrl(`/stream/${imdbId}/subtitle`)
  const isTouchDevice = !window.matchMedia("(hover: hover)").matches
  const previewUrl = getMediaUrl(`/stream/${imdbId}/preview.vtt`)
  const posterUrl = movie?.posterFileLocation
    ? getMediaUrl(`/image/poster/${imdbId}`)
    : ""

  const { startRecording, endRecording } = usePlaybackRecording(imdbId ?? "")
  const { data: settings } = useSettings()

  useEffect(() => {
    if (imdbId) setCurrent(imdbId)
    hasStartedRecordingRef.current = false
    return () => {
      setCurrent(null)
      setPlaying(false)
      setProgress(0)
    }
  }, [imdbId, setCurrent, setPlaying, setProgress])

  useEffect(() => {
    const previewEnabled = !settings || settings.PreviewGenerationEnabled !== "false"
    const currentImdbId = imdbId
    if (!previewEnabled || !currentImdbId || isTouchDevice) return

    let toastId: string | number | undefined
    let pollTimer: ReturnType<typeof setInterval> | undefined
    let aborted = false

    const pollProgress = async () => {
      if (aborted) return
      try {
        const statusUrl = getMediaUrl(`/stream/${currentImdbId}/preview-status`)
        const res = await fetch(statusUrl)
        if (!res.ok) return
        const data = await res.json() as { status: string; progress: number; error?: string }

        if (data.status === "generating") {
          if (!toastId) {
            toastId = toast.loading(`Generating preview thumbnails... ${data.progress}%`)
          } else {
            toast.loading(`Generating preview thumbnails... ${data.progress}%`, { id: toastId })
          }
        } else if (data.status === "completed") {
          if (pollTimer) clearInterval(pollTimer)
          pollTimer = undefined
          if (toastId) {
            toast.success("Preview thumbnails generated", { id: toastId })
          } else {
            toast.success("Preview thumbnails generated")
          }
        } else if (data.status === "failed") {
          if (pollTimer) clearInterval(pollTimer)
          pollTimer = undefined
          if (toastId) toast.dismiss(toastId)
          toastId = undefined
        }
      } catch {
        // ignore
      }
    }

    const trigger = async () => {
      try {
        const res = await fetch(previewUrl)
        if (res.status === 204) {
          pollProgress()
          pollTimer = setInterval(pollProgress, 1500)
        }
      } catch {
        // ignore
      }
    }

    trigger()

    return () => {
      aborted = true
      if (pollTimer) clearInterval(pollTimer)
      if (toastId) toast.dismiss(toastId)
    }
  }, [previewUrl, settings, imdbId])

  const showResumePrompt = dismissedFor !== imdbId && movie != null && movie.progress > 0 && movie.progress < 95

  const checkHEVCSupport = useCallback(() => {
    if (hasCheckedHevcRef.current) return
    hasCheckedHevcRef.current = true
    const video = document.createElement("video")
    const supported = video.canPlayType('video/mp4; codecs="hvc1.1.6.L153.b0"') !== ""
      || video.canPlayType('video/mp4; codecs="hev1.1.6.L153.b0"') !== ""
    if (!supported) setHevcWarning(true)
  }, [])

  const handleVideoError = useCallback((error: string) => {
    if (error.includes("code 4") || error.includes("EXTERNAL_RENDERER") || error.includes("SRC_NOT_SUPPORTED")) {
      setVideoError("This video uses H.265/HEVC encoding, which is not supported on mobile browsers. Try playing on desktop, or use a media player app that supports HEVC.")
    } else {
      setVideoError(error)
    }
  }, [])

  const handleReady = useCallback((player: Artplayer) => {
    art.current = player
    setVideoError("")
    checkHEVCSupport()
    startRecording()
  }, [checkHEVCSupport, startRecording])

  const handleResume = useCallback(() => {
    if (isIosDevice) {
      const video = nativeVideoRef.current
      if (video && movie) {
        video.currentTime = (movie.progress / 100) * (video.duration || 0)
        video.play().catch(() => { /* user gesture required state already satisfied */ })
      }
    } else if (art.current && movie) {
      const seekTime = (movie.progress / 100) * art.current.duration
      art.current.seek = seekTime
      art.current.play()
    }
    setDismissedFor(imdbId ?? null)
  }, [movie, imdbId, isIosDevice])

  const handleStartFromBeginning = useCallback(() => {
    setDismissedFor(imdbId ?? null)
  }, [imdbId])

  const handleTimeUpdate = useCallback((currentTime: number, duration: number) => {
    const pct = duration > 0 ? (currentTime / duration) * 100 : 0
    progressRef.current = pct
    setProgress(pct)
  }, [setProgress])

  const handleNativeFirstPlay = useCallback(() => {
    if (!hasStartedRecordingRef.current) {
      hasStartedRecordingRef.current = true
      setVideoError("")
      startRecording()
    }
  }, [startRecording])

  const handlePlay = useCallback(() => setPlaying(true), [setPlaying])
  const handlePause = useCallback(() => setPlaying(false), [setPlaying])

  const handleEnded = useCallback(() => {
    setPlaying(false)
    setProgress(100)
    endRecording(100)
  }, [setPlaying, setProgress, endRecording])

  const handleBack = useCallback(() => {
    endRecording(progressRef.current)
    // POP 返回详情页，保持 网格→详情→播放 的完整后退链；直接打开时回退到详情页
    if (window.history.length > 1) navigate(-1)
    else navigate(`/movie/${imdbId}`)
  }, [navigate, endRecording, imdbId])

  const handleToggleFavorite = useCallback(() => {
    if (imdbId) {
      toggleFavorite.mutate(imdbId, {
        onSuccess: (data) => {
          toast.success(
            data.favorite ? "Added to favorites" : "Removed from favorites"
          )
        },
        onError: () => {
          toast.error("Failed to update favorites")
        },
      })
    }
  }, [imdbId, toggleFavorite])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!art.current) return
      const target = e.target as HTMLElement
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return

      switch (e.key) {
        case " ":
          e.preventDefault()
          art.current.toggle()
          break
        case "ArrowLeft":
          e.preventDefault()
          art.current.seek = Math.max(0, art.current.currentTime - 10)
          break
        case "ArrowRight":
          e.preventDefault()
          art.current.seek = art.current.currentTime + 10
          break
        case "f":
        case "F":
          e.preventDefault()
          art.current.fullscreen = true
          break
        case "Escape":
          handleBack()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleBack])

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-white/20 border-t-white" />
      </div>
    )
  }

  if (isError || !movie) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center gap-4">
        <p className="text-white text-lg font-medium">Movie not found</p>
        <p className="text-white/50 text-sm">The requested movie could not be loaded</p>
        <button
          onClick={handleBack}
          className="mt-2 rounded-full bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20 transition-colors"
        >
          Go Back
        </button>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 overflow-y-auto bg-black"
    >
      <div className="relative w-full h-[calc(100vh-70px)] max-sm:aspect-video max-sm:h-auto">
        <div className="absolute inset-0">
          {isIosDevice ? (
            <NativeVideoPlayer
              ref={nativeVideoRef}
              videoUrl={streamUrl}
              posterUrl={posterUrl}
              subtitleUrl={subtitleUrl}
              autoPlay={false}
              onFirstPlay={handleNativeFirstPlay}
              onTimeUpdate={handleTimeUpdate}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={handleEnded}
              onError={handleVideoError}
            />
          ) : (
            <ArtPlayerWrapper
              imdbId={imdbId ?? ""}
              videoUrl={streamUrl}
              posterUrl={posterUrl}
              subtitleUrl={subtitleUrl}
              autoplay={!showResumePrompt}
              onReady={handleReady}
              onTimeUpdate={handleTimeUpdate}
              onPlay={handlePlay}
              onPause={handlePause}
              onEnded={handleEnded}
              onError={handleVideoError}
            />
          )}
        </div>

        <button
          onClick={handleBack}
          className="absolute top-3 left-3 z-30 rounded-full bg-black/50 p-1.5 text-white/80 hover:bg-black/70 hover:text-white transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <AnimatePresence>
          {showResumePrompt && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/80"
            >
              <div className="rounded-[var(--radius)] border bg-card p-6 max-w-sm text-card-foreground shadow-lg">
                <p className="text-lg font-semibold">Resume from {Math.round(movie.progress)}%?</p>
                <p className="mt-2 text-sm text-muted-foreground">You have saved progress for this movie</p>
                <div className="mt-5 flex gap-3 justify-end">
                  <button onClick={handleStartFromBeginning} className="rounded-full border px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors">Start Over</button>
                  <button onClick={handleResume} className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">Resume</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {hevcWarning && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-4 left-4 right-4 z-30"
            >
              <div className="flex items-center gap-2 rounded-full border border-[#ff9500]/30 bg-[#ff9500]/10 px-4 py-2 text-sm text-[#ff9500]/80 backdrop-blur">
                <AlertTriangle className="h-4 w-4 text-[#ff9500] shrink-0" />
                <span>H.265/HEVC encoding detected. Mobile browsers may not support this format. Use desktop or a media player app.</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {videoError && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-4 left-4 right-4 z-30"
            >
              <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-red-200 backdrop-blur max-w-md">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                <span className="break-all">{videoError}</span>
                <button onClick={() => setVideoError("")} className="ml-2 text-red-300 hover:text-red-100 shrink-0">Dismiss</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="px-4 pt-3 pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-white leading-tight truncate">{movie.title}</h1>
            <p className="mt-1 text-xs text-white/50">
              {movie.imdbId}
              {movie.year > 0 && ` · ${movie.year}`}
              {movie.runtime > 0 && ` · ${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`}
              {movie.director && ` · ${movie.director}`}
            </p>
            {movie.actors.length > 0 && (
              <p className="mt-1 text-xs text-white/30 truncate">{movie.actors.slice(0, 5).join(", ")}</p>
            )}
          </div>
          <button
            onClick={handleToggleFavorite}
            className="shrink-0 rounded-full p-2 hover:bg-white/10 transition-colors"
            aria-label={movie.favorite ? "Remove from favorites" : "Add to favorites"}
          >
            <Heart className={`h-6 w-6 transition-colors ${movie.favorite ? "fill-destructive text-destructive" : "text-white/70 hover:text-red-400"}`} />
          </button>
        </div>
      </div>

      {sameActorMovies && sameActorMovies.length > 0 && (
        <div className="px-4 pb-6">
          <p className="mb-2 text-sm font-semibold text-white/60">More from {primaryActor}</p>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {sameActorMovies.slice(0, 20).map((m) => (
              <div key={m.imdbId} className="shrink-0 w-[140px]">
                <MovieCard movie={m} />
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  )
}
