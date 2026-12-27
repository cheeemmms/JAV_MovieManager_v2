import { useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useMovie, useToggleFavorite, useOpenFolder, useDeleteMovie } from "@/services/movieService"
import { useRepairSingleMovie } from "@/services/diagnosticsService"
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
  const deleteMovie = useDeleteMovie()
  const repairMovie = useRepairSingleMovie()
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  // 始终通过后端图片端点加载，确保封面/背景图在数据库路径为空或失效时可触发后端自愈
  const posterUrl = movie
    ? getMediaUrl(`/image/poster/${encodeURIComponent(movie.imdbId)}`)
    : ""
  const fanartUrl = movie
    ? getMediaUrl(`/image/fanart/${encodeURIComponent(movie.imdbId)}`)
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
    if (!imdbId) return
    openFolder.mutate(imdbId, {
      onError: (err) => {
        const msg = err instanceof Error ? err.message : "打开文件夹失败"
        toast.error(msg, {
          action: {
            label: "自动检修定位",
            onClick: () => {
              repairMovie.mutate(imdbId, {
                onSuccess: (res) => {
                  if (res.fixed) {
                    toast.success(res.message)
                    openFolder.mutate(imdbId)
                  } else {
                    toast.warning(res.message)
                  }
                },
                onError: () => toast.error("自动检修失败"),
              })
            },
          },
        })
      },
    })
  }

  const handleDeleteMovie = () => {
    if (!imdbId) return
    deleteMovie.mutate(imdbId, {
      onSuccess: () => {
        setDeleteDialogOpen(false)
        toast.success("影片已移入回收站并从片库移除")
        if (window.history.length > 1) navigate(-1)
        else navigate("/")
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : "删除影片失败")
      },
    })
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
    <>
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
          deletePending={deleteMovie.isPending}
          onBack={handleBack}
          onPlay={handlePlay}
          onToggleFavorite={handleToggleFavorite}
          onOpenFolder={handleOpenFolder}
          onDelete={() => setDeleteDialogOpen(true)}
          onFilterClick={handleFilterClick}
          onActorClick={(actor) => navigate(`/actor/${encodeURIComponent(actor)}`)}
        />
        {(fanartUrl || movie.plot) && (
          <MoviePlotSection fanartUrl={fanartUrl} plot={movie.plot} />
        )}
      </motion.div>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!deleteMovie.isPending) setDeleteDialogOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除影片</DialogTitle>
            <DialogDescription>
              确定要删除《{movie.title}》（{movie.imdbId}）吗？影片视频、NFO、封面、字幕和预览缓存等关联文件将移入 Windows 回收站并从片库中移除。文件可在回收站中恢复，但片库记录需要重新扫描后才能恢复。
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteMovie.isPending}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteMovie}
              disabled={deleteMovie.isPending}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {deleteMovie.isPending ? "删除中..." : "确认删除"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
