import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { History } from "lucide-react"
import { useWatchlist } from "@/services/statsService"
import type { WatchlistFilter, WatchlistItem } from "@/types/stats"

const filterLabels: Record<WatchlistFilter, string> = {
  all: "All",
  inLibrary: "In Library",
  deleted: "Removed",
}

function formatDuration(totalSec: number): string {
  if (totalSec <= 0) return "—"
  const h = Math.floor(totalSec / 3600)
  const m = Math.round((totalSec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function formatDate(iso: string): string {
  if (!iso) return "—"
  return iso.slice(0, 10)
}

function WatchlistRow({ item }: { item: WatchlistItem }) {
  const navigate = useNavigate()

  return (
    <div className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 transition-colors">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {item.inLibrary ? (
            <button
              onClick={() => navigate(`/movie/${item.imdbId}`)}
              className="shrink-0 font-mono text-xs text-primary hover:underline"
            >
              {item.imdbId}
            </button>
          ) : (
            <span className="shrink-0 font-mono text-xs text-muted-foreground">{item.imdbId}</span>
          )}
          {!item.inLibrary && (
            <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
              Removed
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm font-medium">{item.title || "Unknown title"}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {item.actors.length > 0
            ? item.actors.map((a, i) => (
                <span key={a.name}>
                  {i > 0 && ", "}
                  {a.inLibrary ? (
                    <button
                      onClick={() => navigate(`/actor/${encodeURIComponent(a.name)}`)}
                      className="text-primary/80 hover:underline"
                    >
                      {a.name}
                    </button>
                  ) : (
                    <span>{a.name}</span>
                  )}
                </span>
              ))
            : "—"}
        </p>
      </div>
      <div className="shrink-0 text-right text-xs text-muted-foreground">
        <p>
          <span className="font-semibold text-foreground">{item.playCount}</span> plays
        </p>
        <p className="mt-0.5">{formatDuration(item.totalDurationSec)} watched</p>
        <p className="mt-0.5">
          {formatDate(item.firstWatchedAt)} → {formatDate(item.lastWatchedAt)}
        </p>
      </div>
    </div>
  )
}

export function WatchlistSection() {
  const [filter, setFilter] = useState<WatchlistFilter>("all")
  const { data: items, isLoading, isError } = useWatchlist(filter)

  return (
    <div className="rounded-[var(--radius)] border bg-card p-4 text-card-foreground shadow-md">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-eyebrow">Watched Movies</h3>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-muted p-1">
          {(Object.keys(filterLabels) as WatchlistFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filter === f
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {filterLabels[f]}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-[var(--radius)] bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <p className="py-8 text-center text-sm text-destructive">Failed to load watchlist</p>
      ) : !items || items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {filter === "all" ? "No watched movies yet" : `No ${filterLabels[filter].toLowerCase()} movies`}
        </p>
      ) : (
        <div className="max-h-[480px] divide-y divide-border overflow-y-auto">
          {items.map((item) => (
            <WatchlistRow key={item.imdbId} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}
