import { motion } from "framer-motion"
import { ArrowLeft, Play, Heart, Star, Clock, Calendar, Film, User, Building2, Tag, Hash, FolderOpen, Trash2, type LucideIcon } from "lucide-react"
import { BlurhashImage } from "./BlurhashImage"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import type { Movie } from "@/types/movie"

interface MovieHeroSectionProps {
  movie: Movie
  posterUrl: string
  fanartUrl: string
  favoritePending: boolean
  openFolderPending: boolean
  deletePending: boolean
  onBack: () => void
  onPlay: () => void
  onToggleFavorite: () => void
  onOpenFolder: () => void
  onDelete: () => void
  onFilterClick: (key: string, value: string) => void
  onActorClick: (actor: string) => void
}

export function MovieHeroSection({
  movie,
  posterUrl,
  fanartUrl,
  favoritePending,
  openFolderPending,
  deletePending,
  onBack,
  onPlay,
  onToggleFavorite,
  onOpenFolder,
  onDelete,
  onFilterClick,
  onActorClick,
}: MovieHeroSectionProps) {
  const metadata: { key: string; icon: LucideIcon; label: string; value: string; onClick?: () => void }[] = []
  if (movie.director) metadata.push({ key: "director", icon: User, label: "导演", value: movie.director, onClick: () => onFilterClick("directors", movie.director) })
  if (movie.studio) metadata.push({ key: "studio", icon: Building2, label: "片商", value: movie.studio, onClick: () => onFilterClick("studios", movie.studio) })
  if (movie.dateAdded) metadata.push({ key: "dateAdded", icon: Calendar, label: "入库时间", value: movie.dateAdded })
  if (movie.releaseDate) metadata.push({ key: "releaseDate", icon: Calendar, label: "发行日期", value: movie.releaseDate })
  if (movie.lastPlayedAt) metadata.push({ key: "lastPlayedAt", icon: Clock, label: "最近观看", value: new Date(movie.lastPlayedAt).toLocaleString() })

  return (
    <section className="relative min-h-screen snap-start flex flex-col">
      {fanartUrl && (
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={fanartUrl}
            alt=""
            onError={(e) => { e.currentTarget.style.display = "none" }}
            className="w-full h-full object-cover opacity-30 blur-[40px] saturate-[1.2]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/10 via-background/80 to-background" />
        </div>
      )}

      <div className="relative flex-1">
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-4 md:py-6">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-eyebrow mb-4 md:mb-6 px-2 py-2 -ml-2 hover:text-foreground transition-colors active:opacity-60"
          >
            <ArrowLeft className="h-4 w-4" />
            返回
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
                <Button className="rounded-full flex-1 md:flex-none" size="lg" onClick={onPlay}>
                  <Play className="mr-2 h-4 w-4 fill-current" />
                  播放
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full"
                  onClick={onToggleFavorite}
                  disabled={favoritePending}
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
                  onClick={onOpenFolder}
                  disabled={openFolderPending}
                  title="在文件管理器中打开"
                >
                  <FolderOpen className="h-5 w-5" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full text-destructive hover:text-destructive"
                  onClick={onDelete}
                  disabled={deletePending}
                  title="删除影片"
                >
                  <Trash2 className="h-5 w-5" />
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
                    {Math.floor(movie.runtime / 60)} 小时 {movie.runtime % 60} 分钟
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
                    {movie.playedCount} 次播放
                  </span>
                )}
              </div>

              {movie.progress > 0 && movie.progress < 100 && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-sm text-muted-foreground mb-1">
                    <span>观看进度</span>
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
                {metadata.map(({ key, icon: Icon, label, value, onClick }) => (
                  <div key={key} className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">{label}</span>
                    <span
                      className={onClick ? "font-medium cursor-pointer hover:text-primary transition-colors" : "font-medium"}
                      onClick={onClick}
                    >
                      {value}
                    </span>
                  </div>
                ))}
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
                      <h3 className="text-eyebrow mb-2">演员</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {movie.actors.map((actor) => (
                          <span
                            key={actor}
                            className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium cursor-pointer hover:ring-2 hover:ring-primary transition-shadow"
                            onClick={() => onActorClick(actor)}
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
                          类型
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {movie.genres.map((genre) => (
                            <span
                              key={genre}
                              className="inline-flex items-center rounded-full bg-accent/50 px-2.5 py-0.5 text-xs font-medium text-foreground/80 cursor-pointer hover:bg-accent hover:text-foreground hover:-translate-y-0.5 transition-all"
                              onClick={() => onFilterClick("genres", genre)}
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
                          标签
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {movie.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center rounded-full bg-accent/50 px-2.5 py-0.5 text-xs font-medium text-foreground/80 cursor-pointer hover:bg-accent hover:text-foreground hover:-translate-y-0.5 transition-all"
                              onClick={() => onFilterClick("tags", tag)}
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
  )
}
