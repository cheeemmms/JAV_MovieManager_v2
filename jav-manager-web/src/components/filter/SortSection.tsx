import { useState } from "react"
import { useFilterStore } from "@/stores/filterStore"
import { cn } from "@/lib/utils"
import { SectionHeader } from "./SectionHeader"

const SORT_OPTIONS = [
  { value: "dateAdded", label: "入库时间" },
  { value: "year", label: "年份" },
  { value: "title", label: "标题" },
  { value: "rating", label: "评分" },
  { value: "playcount", label: "播放次数" },
]

export function SortSection() {
  const { sortBy, sortOrder, setFilter } = useFilterStore()
  const [expanded, setExpanded] = useState(true)

  return (
    <>
      <SectionHeader label="排序" expanded={expanded} onToggle={() => setExpanded((v) => !v)} />
      {expanded && (
        <div className="space-y-1.5 pb-3">
          <div className="flex flex-wrap gap-1.5">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={cn(
                  "rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                  sortBy === opt.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input hover:bg-accent hover:text-accent-foreground"
                )}
                onClick={() => {
                  if (sortBy === opt.value) {
                    setFilter("sortOrder", sortOrder === "asc" ? "desc" : "asc")
                  } else {
                    setFilter("sortBy", opt.value)
                    setFilter("sortOrder", "desc")
                  }
                }}
              >
                {opt.label}
                {sortBy === opt.value && (sortOrder === "asc" ? " ↑" : " ↓")}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
