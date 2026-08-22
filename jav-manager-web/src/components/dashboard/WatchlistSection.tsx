import { useNavigate } from "react-router-dom"
import { ChevronRight, History } from "lucide-react"
import { useWatchlist } from "@/services/statsService"

/**
 * Dashboard 入口卡：仅展示片单规模摘要，点击进入二级片单页。
 */
export function WatchlistSection() {
  const navigate = useNavigate()
  const { data: items } = useWatchlist("all")

  const total = items?.length ?? 0
  const inLibrary = items?.filter((i) => i.inLibrary).length ?? 0

  return (
    <button
      onClick={() => navigate("/dashboard/watchlist")}
      className="group flex w-full items-center gap-4 rounded-[var(--radius)] border bg-card p-4 text-left text-card-foreground shadow-md transition-colors hover:bg-accent/50"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
        <History className="h-5 w-5 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-eyebrow">Watched Movies</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {total > 0
            ? `${total} titles watched · ${inLibrary} in library · ${total - inLibrary} removed`
            : "Every movie you have ever played, kept forever"}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </button>
  )
}
