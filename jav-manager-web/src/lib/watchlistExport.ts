import * as XLSX from "xlsx"
import type { WatchlistFilter, WatchlistItem } from "@/types/stats"

export function formatDate(iso: string): string {
  if (!iso) return "—"
  return iso.slice(0, 10)
}

export function exportWatchlistToXlsx(items: WatchlistItem[], filter: WatchlistFilter) {
  if (items.length === 0) return
  const rows = items.map((item) => ({
    番号: item.imdbId,
    片名: item.title || "未知片名",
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
