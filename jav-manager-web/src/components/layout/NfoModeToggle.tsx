import { useFilterStore } from "@/stores/filterStore"
import { cn } from "@/lib/utils"
import type { NfoMode } from "@/types/filter"

// 库别切换：全部 / 骑兵（有 NFO 元数据）/ 步兵（无 NFO，仅影片文件）。
// 样式与 Dashboard 片单页的三档筛选器保持一致。
const NFO_MODES: { key: NfoMode; label: string; hint: string }[] = [
  { key: "all", label: "全部", hint: "全部影片" },
  { key: "withNfo", label: "骑兵", hint: "已刮削归类、带元数据与封面的影片" },
  { key: "noNfo", label: "步兵", hint: "无 NFO 的影片（FC2、国产步兵片）" },
]

interface NfoModeToggleProps {
  className?: string
  pillClassName?: string
}

export function NfoModeToggle({ className, pillClassName }: NfoModeToggleProps) {
  const nfoMode = useFilterStore((s) => s.nfoMode)
  const setFilter = useFilterStore((s) => s.setFilter)

  return (
    <div className={cn("flex items-center gap-1 rounded-full bg-muted p-1", className)}>
      {NFO_MODES.map((mode) => (
        <button
          key={mode.key}
          type="button"
          title={mode.hint}
          onClick={() => setFilter("nfoMode", mode.key)}
          className={cn(
            "rounded-full px-3 py-1 text-sm font-medium whitespace-nowrap transition-colors",
            pillClassName,
            nfoMode === mode.key
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {mode.label}
        </button>
      ))}
    </div>
  )
}
