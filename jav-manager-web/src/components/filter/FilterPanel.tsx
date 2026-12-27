import { Heart, RotateCcw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { SavedFilters } from "./SavedFilters"
import { SortSection } from "./SortSection"
import { DimensionSection } from "./DimensionSection"
import { BodySection } from "./BodySection"
import { useFilterStore } from "@/stores/filterStore"

interface FilterPanelProps {
  onClose: () => void
}

export function FilterPanel({ onClose }: FilterPanelProps) {
  const { actors, genres, tags, directors, studios, favoriteOnly, setFilter, resetFilters } = useFilterStore()

  const handleReset = () => {
    resetFilters()
    onClose()
  }

  const totalSelected = actors.length + genres.length + tags.length + directors.length + studios.length + (favoriteOnly ? 1 : 0)

  return (
    <div className="flex flex-col min-h-0">
      <div className="border-b px-4 py-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">筛选</h2>
        <button onClick={onClose} className="rounded-md p-1 hover:bg-accent transition-colors">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        <div className="pb-3">
          <button
            type="button"
            aria-pressed={favoriteOnly}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors",
              favoriteOnly
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input hover:bg-accent hover:text-accent-foreground"
            )}
            onClick={() => setFilter("favoriteOnly", !favoriteOnly)}
          >
            <Heart className={cn("h-3.5 w-3.5", favoriteOnly && "fill-current")} />
            仅看收藏
          </button>
        </div>
        <Separator />
        <SortSection />
        <Separator />
        <DimensionSection />
        <Separator />
        <BodySection />
        <Separator />
        <SavedFilters className="py-2" />
      </div>

      <div className="border-t px-4 py-3 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {totalSelected > 0 ? `已应用 ${totalSelected} 项筛选` : "未设置筛选"}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            重置
          </Button>
          <Button size="sm" onClick={onClose}>应用</Button>
        </div>
      </div>
    </div>
  )
}
