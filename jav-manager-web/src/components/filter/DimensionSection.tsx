import { useState } from "react"
import { useFilterStore } from "@/stores/filterStore"
import { cn } from "@/lib/utils"
import { SectionHeader } from "./SectionHeader"
import { useFilterOptions } from "./useFilterOptions"

type DimTab = "genres" | "tags" | "directors" | "studios"

const DIM_TABS: { key: DimTab; label: string }[] = [
  { key: "genres", label: "类型" },
  { key: "tags", label: "标签" },
  { key: "directors", label: "导演" },
  { key: "studios", label: "片商" },
]

const MAX_VISIBLE_OPTIONS = 12

export function DimensionSection() {
  const { genres, tags, directors, studios, setFilter } = useFilterStore()
  const [expanded, setExpanded] = useState(true)
  const [dimTab, setDimTab] = useState<DimTab>("genres")
  const [showAllDim, setShowAllDim] = useState(false)
  const { data: options } = useFilterOptions()

  const dimOptions: Record<DimTab, string[]> = {
    genres: options?.genres ?? [],
    tags: options?.tags ?? [],
    directors: options?.directors ?? [],
    studios: options?.studios ?? [],
  }
  const dimSelected: Record<DimTab, string[]> = { genres, tags, directors, studios }

  const activeOptions = dimOptions[dimTab]
  const activeSelected = dimSelected[dimTab]
  const visibleOptions = showAllDim ? activeOptions : activeOptions.slice(0, MAX_VISIBLE_OPTIONS)

  const handleDimSelect = (value: string) => {
    setFilter(
      dimTab,
      activeSelected.includes(value)
        ? activeSelected.filter((v) => v !== value)
        : [...activeSelected, value]
    )
  }

  return (
    <>
      <SectionHeader
        label="基础"
        expanded={expanded}
        onToggle={() => setExpanded((v) => !v)}
        badge={activeSelected.length > 0 ? `${activeSelected.length}` : undefined}
      />
      {expanded && (
        <div className="space-y-2 pb-3">
          <div className="flex rounded-lg bg-muted p-1">
            {DIM_TABS.map((t) => {
              const count = dimSelected[t.key].length
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setDimTab(t.key)}
                  className={cn(
                    "flex-1 rounded-full px-2 py-1.5 text-xs font-medium transition-colors",
                    dimTab === t.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                  {count > 0 && <span className="ml-1 text-primary">({count})</span>}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleOptions.map((opt) => {
              const isSelected = activeSelected.includes(opt)
              return (
                <button
                  key={opt}
                  type="button"
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input hover:bg-accent hover:text-accent-foreground"
                  )}
                  onClick={() => handleDimSelect(opt)}
                >
                  {opt}
                </button>
              )
            })}
            {activeOptions.length > MAX_VISIBLE_OPTIONS && !showAllDim && (
              <button
                type="button"
                className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => setShowAllDim(true)}
              >
                还有 {activeOptions.length - MAX_VISIBLE_OPTIONS} 项
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
