import { useParams, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useMovie, useToggleFavorite, useOpenFolder } from "@/services/movieService"
import { useFilterStore } from "@/stores/filterStore"
import { getMediaUrl } from "@/services/api"
import { MovieHeroSection } from "./MovieHeroSection"
import { MoviePlotSection } from "./MoviePlotSection"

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
    if (!imdbId) return
    toggleFavorite.mutate(imdbId, {
      onSuccess: (data) => {
        toast.success(data.favorite ? "已加入收藏" : "已取消收藏")
      },
      onError: () => {
        toast.error("收藏状态更新失败")
      },
    })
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
        <p className="text-lg font-medium">未找到该影片</p>
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回片库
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
      <MovieHeroSection
        movie={movie}
        posterUrl={posterUrl}
        fanartUrl={fanartUrl}
        favoritePending={toggleFavorite.isPending}
        openFolderPending={openFolder.isPending}
        onBack={handleBack}
        onPlay={handlePlay}
        onToggleFavorite={handleToggleFavorite}
        onOpenFolder={handleOpenFolder}
        onFilterClick={handleFilterClick}
        onActorClick={(actor) => navigate(`/actor/${encodeURIComponent(actor)}`)}
      />
      {(fanartUrl || movie.plot) && (
        <MoviePlotSection fanartUrl={fanartUrl} plot={movie.plot} />
      )}
    </motion.div>
  )
}
