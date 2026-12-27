import { useParams } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, Heart, AlertTriangle, Wrench, Loader2 } from "lucide-react"
import { ArtPlayerWrapper } from "./ArtPlayerWrapper"
import { NativeVideoPlayer } from "./NativeVideoPlayer"
import { MovieCard } from "@/components/movies/MovieCard"
import { useMovie } from "@/services/movieService"
import { getMediaUrl } from "@/services/api"
import { useMoviePlayback } from "./useMoviePlayback"
import { useSameActorMovies } from "./useSameActorMovies"
import { usePreviewGeneration } from "./usePreviewGeneration"

export function VideoPlayer() {
  const { imdbId } = useParams<{ imdbId: string }>()
  const { data: movie, isLoading, isError } = useMovie(imdbId ?? "")
  const {
    nativeVideoRef,
    isIosDevice,
    showResumePrompt,
    hevcWarning,
    videoError,
    videoMissing,
    repairingVideo,
    streamReloadKey,
    setVideoError,
    handleVideoError,
    handleRepairVideo,
    handleReady,
    handleResume,
    handleStartFromBeginning,
    handleTimeUpdate,
    handleNativeFirstPlay,
    handleEnded,
    handleBack,
    handleToggleFavorite,
  } = useMoviePlayback(imdbId, movie)

  const primaryActor = movie?.actors?.[0] ?? null
  const { data: sameActorMovies } = useSameActorMovies(primaryActor, imdbId)
  usePreviewGeneration(imdbId)

  const encodedId = encodeURIComponent(imdbId ?? "")
  const streamUrl = getMediaUrl(
    streamReloadKey > 0 ? `/stream/${encodedId}?r=${streamReloadKey}` : `/stream/${encodedId}`
  )
  const subtitleUrl = getMediaUrl(`/stream/${encodedId}/subtitle`)
  const posterUrl = imdbId ? getMediaUrl(`/image/poster/${encodedId}`) : ""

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
        <p className="text-white text-lg font-medium">未找到该影片</p>
        <p className="text-white/50 text-sm">无法加载请求的影片</p>
        <button
          onClick={handleBack}
          className="mt-2 rounded-full bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20 transition-colors"
        >
          返回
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
              onEnded={handleEnded}
              onError={handleVideoError}
            />
          )}
        </div>

        <button
          onClick={handleBack}
          className="absolute top-3 left-3 z-30 rounded-full bg-black/50 p-1.5 text-white/80 hover:bg-black/70 hover:text-white transition-colors"
          aria-label="返回"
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
                <p className="text-lg font-semibold">从 {Math.round(movie.progress)}% 继续播放？</p>
                <p className="mt-2 text-sm text-muted-foreground">该影片有保存的观看进度</p>
                <div className="mt-5 flex gap-3 justify-end">
                  <button onClick={handleStartFromBeginning} className="rounded-full border px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors">从头播放</button>
                  <button onClick={handleResume} className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">继续播放</button>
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
                <span>检测到 H.265/HEVC 编码，移动端浏览器可能不支持。请在电脑端或使用支持 HEVC 的播放器。</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {videoError && videoMissing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
            >
              <div className="w-full max-w-md rounded-2xl border border-destructive/40 bg-card/95 p-6 text-card-foreground shadow-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-destructive/15 p-2 text-destructive shrink-0">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold">找不到视频文件位置</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{videoError}</p>
                  </div>
                </div>
                {movie.movieLocation && (
                  <div className="rounded-lg bg-muted/60 px-3 py-2 font-mono text-[11px] text-muted-foreground break-all">
                    记录路径：{movie.movieLocation}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setVideoError("")}
                    className="rounded-full border px-4 py-2 text-xs font-medium hover:bg-accent transition-colors"
                  >
                    忽略
                  </button>
                  <button
                    type="button"
                    disabled={repairingVideo}
                    onClick={() => void handleRepairVideo()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
                  >
                    {repairingVideo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wrench className="h-3.5 w-3.5" />
                    )}
                    {repairingVideo ? "正在定位并修复..." : "一键自动检修并定位视频"}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {videoError && !videoMissing && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-16 left-4 right-4 z-[120]"
            >
              <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-black/85 px-4 py-2.5 text-sm text-red-200 backdrop-blur max-w-lg shadow-xl">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                <span className="break-all flex-1">{videoError}</span>
                <button onClick={() => setVideoError("")} className="ml-2 text-xs text-red-300 hover:text-red-100 shrink-0">忽略</button>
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
              {movie.runtime > 0 && ` · ${Math.floor(movie.runtime / 60)} 小时 ${movie.runtime % 60} 分钟`}
              {movie.director && ` · ${movie.director}`}
            </p>
            {movie.actors.length > 0 && (
              <p className="mt-1 text-xs text-white/30 truncate">{movie.actors.slice(0, 5).join(", ")}</p>
            )}
          </div>
          <button
            onClick={handleToggleFavorite}
            className="shrink-0 rounded-full p-2 hover:bg-white/10 transition-colors"
            aria-label={movie.favorite ? "取消收藏" : "加入收藏"}
          >
            <Heart className={`h-6 w-6 transition-colors ${movie.favorite ? "fill-destructive text-destructive" : "text-white/70 hover:text-red-400"}`} />
          </button>
        </div>
      </div>

      {sameActorMovies && sameActorMovies.length > 0 && (
        <div className="px-4 pb-6">
          <p className="mb-2 text-sm font-semibold text-white/60">{primaryActor} 的更多作品</p>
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
