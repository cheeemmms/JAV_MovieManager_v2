import { useEffect, useState } from "react"
import { useParams, useNavigate, useNavigationType } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useActorDetail, useActorStats, useActorMovies } from "@/services/actorService"
import { useFilterStore } from "@/stores/filterStore"
import { saveScrollPos, loadScrollPos, clearScrollPos } from "@/lib/scrollRestore"
import { ActorProfile } from "./ActorProfile"
import { ActorMoviesSection } from "./ActorMoviesSection"

export function ActorDetail() {
  const { name } = useParams<{ name: string }>()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const [sortBy, setSortBy] = useState("dateAdded")

  const { data: actor, isLoading: actorLoading } = useActorDetail(name ?? "")
  const { data: stats } = useActorStats(name ?? "")
  const { data: moviesData, isLoading: moviesLoading } = useActorMovies(name ?? "", sortBy)

  // 从演员页点进影片再返回（POP）时，恢复本页离开前的滚动位置（一次性消费）
  const scrollKey = `jav-manager-actor-scroll:${name ?? ""}`
  useEffect(() => {
    if (navigationType !== "POP" || !moviesData) return
    const y = loadScrollPos(scrollKey)
    if (y != null) {
      requestAnimationFrame(() => window.scrollTo(0, y))
    }
    clearScrollPos(scrollKey)
  }, [navigationType, moviesData, scrollKey])

  if (actorLoading) {
    return (
      <div className="min-h-screen bg-background px-6 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-32 rounded bg-muted" />
          <div className="flex flex-col md:flex-row gap-6">
            <div className="h-40 w-28 rounded-lg bg-muted shrink-0" />
            <div className="flex-1 space-y-3">
              <div className="h-7 w-48 rounded bg-muted" />
              <div className="h-4 w-64 rounded bg-muted" />
              <div className="h-4 w-40 rounded bg-muted" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!actor) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <p className="text-lg font-medium">未找到该演员</p>
          <Button variant="link" onClick={() => navigate("/actors")} className="mt-2">
            返回演员列表
          </Button>
        </div>
      </div>
    )
  }

  const handleFilterClick = () => {
    useFilterStore.getState().setFilter("actors", [name!])
    window.scrollTo(0, 0)
    navigate("/")
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        <button
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/actors"))}
          className="inline-flex items-center gap-1.5 text-eyebrow hover:text-foreground mb-4 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回
        </button>

        <ActorProfile actor={actor} stats={stats} onFilterClick={handleFilterClick} />

        <ActorMoviesSection
          movies={moviesData?.items ?? []}
          loading={moviesLoading}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onNavigateStart={() => saveScrollPos(scrollKey, window.scrollY)}
        />
      </div>
    </div>
  )
}
