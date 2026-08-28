import { useParams, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, Play, Heart, Star, Clock, Calendar, Film, User, Building2, Tag, Hash, FolderOpen } from "lucide-react"
import { toast } from "sonner"
import { BlurhashImage } from "./BlurhashImage"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { useMovie, useToggleFavorite, useOpenFolder } from "@/services/movieService"
import { useFilterStore } from "@/stores/filterStore"
import { getMediaUrl } from "@/services/api"

export function MovieDetail() {
  const { imdbId } = useParams<{ imdbId: string }>()
  const navigate = useNavigate()
  const { data: movie, isLoading, isError } = useMovie(imdbId || "")
  const toggleFavorite = useToggleFavorite()
  const openFolder = useOpenFolder()

  // 无 NFO 影片虽无 posterFileLocation，但后端会懒加载视频首帧作为封面，故仍需请求
  const posterUrl = movie && (movie.posterFileLocation || !movie.hasNfo)
    ? getMediaUrl(`/image/poster/${movie.imdbId}`)
    : ""

  const fanartUrl = movie?.fanArtLocation
    ? getMediaUrl(`/image/fanart/${movie.imdbId}`)
    : ""

  const handlePlay = () => {
    if (imdbId) navigate(`/play/${imdbId}`)
  }

  const handleBack = () => {
    // POP 返回来源页（网格/演员页），触发其滚动恢复；直接打开链接时回退到主页
    if (window.history.length > 1) navigate(-1)
    else navigate("/")
  }

  const handleToggleFavorite = () => {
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
  }

  const handleFilterClick = (key: string, value: string) => {
    useFilterStore.getState().setFilter(key, [value])
    navigate("/")
  }

  const handleOpenFolder = () => {
    if (imdbId) openFolder.mutate(imdbId)
  }

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-background flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isError || !movie) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col items-center justify-center gap-4">
        <p className="text-lg font-medium">Movie not found</p>
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Library
        </Button>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 bg-background overflow-y-scroll snap-y snap-mandatory"
    >
      <section className="relative min-h-screen snap-start flex flex-col">
        {fanartUrl && (
          <div className="absolute inset-0 overflow-hidden">
            <img
              src={fanartUrl}
              alt=""
              className="w-full h-full object-cover opacity-30 blur-[40px] saturate-[1.2]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-background/10 via-background/80 to-background" />
          </div>
        )}

        <div className="relative flex-1">
          <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-4 md:py-6">
            <button
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-eyebrow mb-4 md:mb-6 px-2 py-2 -ml-2 hover:text-foreground transition-colors active:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>

            <div className="flex flex-col md:flex-row gap-6 md:gap-8">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="shrink-0 w-40 md:w-64 mx-auto md:mx-0"
              >
                <BlurhashImage
                  src={posterUrl}
                  alt={movie.title}
                  className="w-full aspect-[2/3] rounded-[var(--radius)] shadow-md hover:shadow-xl transition-shadow duration-300"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
                className="flex-1 min-w-0"
              >
                <p className="text-xs font-mono tracking-[0.15em] text-[var(--brand-500)] font-semibold uppercase flex items-center gap-2">
                  {movie.imdbId}
                  {!movie.hasNfo && (
                    <span className="rounded-full bg-amber-500/15 text-amber-500 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal">
                      未知信息
                    </span>
                  )}
                </p>
                <h1 className="mt-2 text-2xl md:text-3xl font-bold tracking-tight leading-tight">
                  {/* 无 NFO 影片若文件名里带手写描述（手动番号片），标题仍然可信 */}
                  {movie.hasNfo || (movie.title && movie.title !== movie.imdbId)
                    ? movie.title
                    : "未知影片"}
                </h1>

                <div className="mt-5 flex items-center gap-2">
                  <Button className="rounded-full flex-1 md:flex-none" size="lg" onClick={handlePlay}>
                    <Play className="mr-2 h-4 w-4 fill-current" />
                    Play
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="rounded-full"
                    onClick={handleToggleFavorite}
                    disabled={toggleFavorite.isPending}
                  >
                    <Heart
                      className={`h-5 w-5 transition-colors ${
                        movie.favorite
                          ? "fill-destructive text-destructive"
                          : "text-muted-foreground"
                      }`}
                    />
                  </Button>
                    <Button
                    variant="outline"
                    size="icon"
                    className="rounded-full"
                    onClick={handleOpenFolder}
                    disabled={openFolder.isPending}
                    title="Open in File Explorer"
                  >
                    <FolderOpen className="h-5 w-5" />
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-3 md:gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                  {movie.year > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {movie.year}
                    </span>
                  )}
                  {movie.runtime > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m
                    </span>
                  )}
                  {movie.rating > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-[#ff9500]">
                      <Star className="h-3.5 w-3.5 fill-[#ff9500]" />
                      {movie.rating.toFixed(1)}
                    </span>
                  )}
                  {movie.playedCount > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5" />
                      {movie.playedCount} plays
                    </span>
                  )}
                </div>

                {movie.progress > 0 && movie.progress < 100 && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-sm text-muted-foreground mb-1">
                      <span>Progress</span>
                      <span>{Math.round(movie.progress)}%</span>
                    </div>
                    <div className="h-1 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${movie.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <Separator className="my-4 md:my-5" />

                <div className="flex flex-wrap gap-x-4 md:gap-x-6 gap-y-2.5 md:gap-y-3 text-sm">
                  {movie.director && (
                    <div className="flex items-center gap-2">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Director</span>
                      <span
                        className="font-medium cursor-pointer hover:text-primary transition-colors"
                        onClick={() => handleFilterClick("directors", movie.director!)}
                      >
                        {movie.director}
                      </span>
                    </div>
                  )}
                  {movie.studio && (
                    <div className="flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Studio</span>
                      <span
                        className="font-medium cursor-pointer hover:text-primary transition-colors"
                        onClick={() => handleFilterClick("studios", movie.studio!)}
                      >
                        {movie.studio}
                      </span>
                    </div>
                  )}
                  {movie.dateAdded && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Added</span>
                      <span className="font-medium">{movie.dateAdded}</span>
                    </div>
                  )}
                  {movie.releaseDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Released</span>
                      <span className="font-medium">{movie.releaseDate}</span>
                    </div>
                  )}
                  {movie.lastPlayedAt && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground">Last Played</span>
                      <span className="font-medium">{new Date(movie.lastPlayedAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {!movie.hasNfo && (
                  <div className="mt-4 rounded-[var(--radius)] border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                    尚未扫描到 NFO 元数据，封面为视频首帧截取。可在文件管理器中补充 .nfo / 封面后重新扫描以完善信息。
                  </div>
                )}

                {(movie.actors.length > 0 || movie.genres.length > 0 || movie.tags.length > 0) && (
                  <>
                    <Separator className="my-4 md:my-6" />

                    {movie.actors.length > 0 && (
                      <div className="mb-3 md:mb-4">
                        <h3 className="text-eyebrow mb-2">
                          Actors
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {movie.actors.map((actor) => (
                            <span
                              key={actor}
                              className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium cursor-pointer hover:ring-2 hover:ring-primary transition-shadow"
                              onClick={() => navigate(`/actor/${encodeURIComponent(actor)}`)}
                            >
                              {actor}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col md:flex-row gap-6 md:gap-8">
                      {movie.genres.length > 0 && (
                        <div>
                          <h3 className="text-eyebrow mb-2 flex items-center gap-1">
                            <Hash className="h-3.5 w-3.5" />
                            Genres
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            {movie.genres.map((genre) => (
                              <span
                                key={genre}
                                className="inline-flex items-center rounded-full bg-accent/50 px-2.5 py-0.5 text-xs font-medium text-foreground/80 cursor-pointer hover:bg-accent hover:text-foreground hover:-translate-y-0.5 transition-all"
                                onClick={() => handleFilterClick("genres", genre)}
                              >
                                {genre}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {movie.tags.length > 0 && (
                        <div>
                          <h3 className="text-eyebrow mb-2 flex items-center gap-1">
                            <Tag className="h-3.5 w-3.5" />
                            Tags
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            {movie.tags.map((tag) => (
                              <span
                                key={tag}
                                className="inline-flex items-center rounded-full bg-accent/50 px-2.5 py-0.5 text-xs font-medium text-foreground/80 cursor-pointer hover:bg-accent hover:text-foreground hover:-translate-y-0.5 transition-all"
                                onClick={() => handleFilterClick("tags", tag)}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {(fanartUrl || movie.plot) && (
        <section className="snap-start min-h-screen flex flex-col items-center justify-center bg-background px-4 md:px-6">
          {fanartUrl && (
            <motion.img
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5 }}
              src={fanartUrl}
              alt=""
              className="max-w-4xl w-full rounded-[var(--radius)] shadow-2xl"
            />
          )}

          {movie.plot && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="mt-8 max-w-2xl w-full"
            >
              <div className="rounded-[var(--radius)] bg-card/70 backdrop-blur-2xl backdrop-saturate-[1.5] border border-border/50 p-5 md:p-8 shadow-lg">
                <h3 className="text-eyebrow mb-3">
                  Synopsis
                </h3>
                <p className="text-sm leading-relaxed text-foreground/85">
                  {movie.plot}
                </p>
              </div>
            </motion.div>
          )}
        </section>
      )}
    </motion.div>
  )
}
