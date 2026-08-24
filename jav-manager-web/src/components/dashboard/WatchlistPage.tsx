import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, ArrowDown, ArrowUp, ArrowUpDown, History, Download } from "lucide-react"
import * as XLSX from "xlsx"
import { useWatchlist } from "@/services/statsService"
import type { WatchlistFilter } from "@/types/stats"

const filterLabels: Record<WatchlistFilter, string> = {
  all: "All",
  inLibrary: "In Library",
  deleted: "Removed",
}

type SortKey = "playCount" | "totalDurationSec"
type SortDir = "asc" | "desc"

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

export function WatchlistPage() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<WatchlistFilter>("all")
  const [sortKey, setSortKey] = useState<SortKey | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>("desc")
  const { data: items, isLoading, isError } = useWatchlist(filter)

  const sorted = useMemo(() => {
    if (!items) return []
    if (!sortKey) return items
    const dir = sortDir === "asc" ? 1 : -1
    return [...items].sort((a, b) => (a[sortKey] - b[sortKey]) * dir)
  }, [items, sortKey, sortDir])

  const toggleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key)
      setSortDir("desc")
    } else if (sortDir === "desc") {
      setSortDir("asc")
    } else {
      // 第三次点击：取消排序，恢复默认（最后观看倒序）
      setSortKey(null)
    }
  }

  // 导出当前筛选 + 排序后的视图为 .xlsx（仅前端，无需额外请求）
  const handleExport = () => {
    if (sorted.length === 0) return
    const rows = sorted.map((item) => ({
      番号: item.imdbId,
      片名: item.title || "Unknown title",
      演员: item.actors.map((a) => a.name).join(", "),
      播放次数: item.playCount,
      累计时长_分钟: Math.round(item.totalDurationSec / 60),
      首次观看: formatDate(item.firstWatchedAt),
      最后观看: formatDate(item.lastWatchedAt),
      状态: item.inLibrary ? "在库" : "已删",
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "观影片单")
    const stamp = new Date().toISOString().slice(0, 10)
    XLSX.writeFile(wb, `WatchedMovies_${filter}_${stamp}.xlsx`)
  }

  const SortableTh = ({ label, k, className = "" }: { label: string; k: SortKey; className?: string }) => (
    <th
      onClick={() => toggleSort(k)}
      className={`cursor-pointer select-none whitespace-nowrap border border-border bg-muted/70 px-3 py-2 text-left text-xs font-semibold hover:bg-muted ${className}`}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {sortKey !== k ? (
          <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
        ) : sortDir === "desc" ? (
          <ArrowDown className="h-3 w-3 text-primary" />
        ) : (
          <ArrowUp className="h-3 w-3 text-primary" />
        )}
      </span>
    </th>
  )

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-6 md:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <span className="text-eyebrow">Archive</span>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold">
              <History className="h-5 w-5 text-muted-foreground" />
              Watched Movies
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            disabled={sorted.length === 0 || isLoading}
            className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm font-medium shadow-sm transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            title="导出当前视图为 .xlsx"
          >
            <Download className="h-4 w-4" />
            Export
          </button>
          <div className="flex items-center gap-1 rounded-full bg-muted p-1">
            {(Object.keys(filterLabels) as WatchlistFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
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
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-[var(--radius)] bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <p className="py-16 text-center text-sm text-destructive">Failed to load watchlist</p>
      ) : sorted.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {filter === "all" ? "No watched movies yet" : `No ${filterLabels[filter].toLowerCase()} movies`}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius)] border bg-card shadow-md">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-10 border border-border bg-muted/70 px-3 py-2 text-center text-xs font-semibold text-muted-foreground">#</th>
                <th className="whitespace-nowrap border border-border bg-muted/70 px-3 py-2 text-left text-xs font-semibold">Code</th>
                <th className="border border-border bg-muted/70 px-3 py-2 text-left text-xs font-semibold">Title</th>
                <th className="border border-border bg-muted/70 px-3 py-2 text-left text-xs font-semibold">Actors</th>
                <SortableTh label="Plays" k="playCount" />
                <SortableTh label="Watch Time" k="totalDurationSec" />
                <th className="whitespace-nowrap border border-border bg-muted/70 px-3 py-2 text-left text-xs font-semibold">First Watched</th>
                <th className="whitespace-nowrap border border-border bg-muted/70 px-3 py-2 text-left text-xs font-semibold">Last Watched</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((item, idx) => (
                <tr key={item.imdbId} className={idx % 2 === 1 ? "bg-muted/30" : ""}>
                  <td className="border border-border px-3 py-2 text-center text-xs text-muted-foreground">{idx + 1}</td>
                  <td className="whitespace-nowrap border border-border px-3 py-2">
                    <div className="flex items-center gap-2">
                      {item.inLibrary ? (
                        <button
                          onClick={() => navigate(`/movie/${item.imdbId}`)}
                          className="font-mono text-xs text-primary hover:underline"
                        >
                          {item.imdbId}
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-muted-foreground">{item.imdbId}</span>
                      )}
                      {!item.inLibrary && (
                        <span className="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                          Removed
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="max-w-[320px] truncate border border-border px-3 py-2" title={item.title}>
                    {item.title || "Unknown title"}
                  </td>
                  <td className="max-w-[240px] truncate border border-border px-3 py-2 text-xs text-muted-foreground">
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
                  </td>
                  <td className="whitespace-nowrap border border-border px-3 py-2 text-right font-semibold">{item.playCount}</td>
                  <td className="whitespace-nowrap border border-border px-3 py-2 text-right">{formatDuration(item.totalDurationSec)}</td>
                  <td className="whitespace-nowrap border border-border px-3 py-2 text-xs text-muted-foreground">{formatDate(item.firstWatchedAt)}</td>
                  <td className="whitespace-nowrap border border-border px-3 py-2 text-xs text-muted-foreground">{formatDate(item.lastWatchedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
