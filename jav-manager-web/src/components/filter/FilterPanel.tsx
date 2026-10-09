import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown, RotateCcw, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Separator } from "@/components/ui/separator"
import { SavedFilters } from "./SavedFilters"
import { useFilterStore } from "@/stores/filterStore"
import { fetchJson } from "@/services/api"
import { cn } from "@/lib/utils"

interface FilterOptions {
  genres: string[]
  tags: string[]
  directors: string[]
  studios: string[]
}

async function fetchFilterOptions(): Promise<FilterOptions> {
  const [genres, tags, directors, studios] = await Promise.all([
    fetchJson<string[]>("/genres"),
    fetchJson<string[]>("/tags"),
    fetchJson<string[]>("/directors"),
    fetchJson<string[]>("/studios"),
  ])
  return { genres, tags, directors, studios }
}

const CUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"]

const SORT_OPTIONS = [
  { value: "dateAdded", label: "入库时间" },
  { value: "year", label: "年份" },
  { value: "title", label: "标题" },
  { value: "rating", label: "评分" },
  { value: "playcount", label: "播放次数" },
]

type DimTab = "genres" | "tags" | "directors" | "studios"

const DIM_TABS: { key: DimTab; label: string }[] = [
  { key: "genres", label: "类型" },
  { key: "tags", label: "标签" },
  { key: "directors", label: "导演" },
  { key: "studios", label: "片商" },
]

const MAX_VISIBLE_OPTIONS = 12

interface FilterPanelProps {
  onClose: () => void
}

function SectionHeader({
  label,
  expanded,
  onToggle,
  badge,
}: {
  label: string
  expanded: boolean
  onToggle: () => void
  badge?: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between py-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
    >
      <span className="flex items-center gap-2">
        {label}
        {badge && (
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-primary">
            {badge}
          </span>
        )}
      </span>
      <ChevronDown
        className={cn(
          "h-4 w-4 transition-transform",
          expanded && "rotate-180"
        )}
      />
    </button>
  )
}

export function FilterPanel({ onClose }: FilterPanelProps) {
  const {
    actors,
    genres,
    tags,
    directors,
    studios,
    heightFrom,
    heightTo,
    cups,
    ageFrom,
    ageTo,
    sortBy,
    sortOrder,
    setFilter,
    resetFilters,
  } = useFilterStore()

  const [sections, setSections] = useState({
    basic: true,
    body: false,
    sort: true,
  })

  const [dimTab, setDimTab] = useState<DimTab>("genres")
  const [showAllDim, setShowAllDim] = useState(false)

  const { data: options } = useQuery({
    queryKey: ["filterOptions"],
    queryFn: fetchFilterOptions,
    staleTime: 300_000,
  })

  const toggleSection = (key: keyof typeof sections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const dimOptions = {
    genres: options?.genres ?? [],
    tags: options?.tags ?? [],
    directors: options?.directors ?? [],
    studios: options?.studios ?? [],
  }

  const dimSelected = {
    genres,
    tags,
    directors,
    studios,
  }

  const activeOptions = Array.isArray(dimOptions[dimTab]) ? dimOptions[dimTab] : []
  const activeSelected = Array.isArray(dimSelected[dimTab]) ? dimSelected[dimTab] : []

  const visibleOptions = showAllDim
    ? activeOptions
    : activeOptions.slice(0, MAX_VISIBLE_OPTIONS)

  const handleDimSelect = (value: string) => {
    const current = [...activeSelected]
    if (current.includes(value)) {
      setFilter(dimTab, current.filter((v) => v !== value))
    } else {
      setFilter(dimTab, [...current, value])
    }
  }

  const handleApply = () => {
    onClose()
  }

  const handleReset = () => {
    resetFilters()
    onClose()
  }

  const totalSelected = actors.length + genres.length + tags.length + directors.length + studios.length

  return (
    <div className="flex flex-col min-h-0">
      <div className="border-b px-4 py-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">筛选</h2>
        <button
          onClick={onClose}
          className="rounded-md p-1 hover:bg-accent transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
          <SectionHeader
            label="排序"
            expanded={sections.sort}
            onToggle={() => toggleSection("sort")}
          />

          {sections.sort && (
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
                        setFilter(
                          "sortOrder",
                          sortOrder === "asc" ? "desc" : "asc"
                        )
                      } else {
                        setFilter("sortBy", opt.value)
                        setFilter("sortOrder", "desc")
                      }
                    }}
                  >
                    {opt.label}
                    {sortBy === opt.value &&
                      (sortOrder === "asc" ? " ↑" : " ↓")}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Separator />

          <SectionHeader
            label="基础"
            expanded={sections.basic}
            onToggle={() => toggleSection("basic")}
            badge={
              activeSelected.length > 0
                ? `${activeSelected.length}`
                : undefined
            }
          />

          {sections.basic && (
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
                      {count > 0 && (
                        <span className="ml-1 text-primary">({count})</span>
                      )}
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

          <Separator />

          <SectionHeader
            label="演员身材"
            expanded={sections.body}
            onToggle={() => toggleSection("body")}
          />

          {sections.body && (
            <div className="space-y-4 pb-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">
                    {heightFrom === null && heightTo === null
                      ? "身高：不限"
                      : `身高：${heightFrom ?? 140} – ${heightTo ?? 180} cm`}
                  </label>
                  {(heightFrom !== null || heightTo !== null) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilter("heightFrom", null)
                        setFilter("heightTo", null)
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      不限
                    </button>
                  )}
                </div>
                <Slider
                  min={140}
                  max={180}
                  step={1}
                  value={[heightFrom ?? 140, heightTo ?? 180]}
                  onValueChange={([from, to]) => {
                    setFilter("heightFrom", from)
                    setFilter("heightTo", to)
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">罩杯</label>
                <div className="flex flex-wrap gap-1.5">
                  {CUPS.map((cup) => {
                    const isSelected = cups.includes(cup)
                    return (
                      <button
                        key={cup}
                        type="button"
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input hover:bg-accent hover:text-accent-foreground"
                        )}
                        onClick={() => {
                          if (isSelected) {
                            setFilter(
                              "cups",
                              cups.filter((c) => c !== cup)
                            )
                          } else {
                            setFilter("cups", [...cups, cup])
                          }
                        }}
                      >
                        {cup}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">
                    {ageFrom === null && ageTo === null
                      ? "年龄：不限"
                      : `年龄：${ageFrom ?? 18} – ${ageTo ?? 60} 岁`}
                  </label>
                  {(ageFrom !== null || ageTo !== null) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilter("ageFrom", null)
                        setFilter("ageTo", null)
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      不限
                    </button>
                  )}
                </div>
                <Slider
                  min={18}
                  max={60}
                  step={1}
                  value={[ageFrom ?? 18, ageTo ?? 60]}
                  onValueChange={([from, to]) => {
                    setFilter("ageFrom", from)
                    setFilter("ageTo", to)
                  }}
                />
              </div>
            </div>
          )}

          <Separator />
          <SavedFilters className="py-2" />
        </div>

        <div className="border-t px-4 py-3 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {totalSelected > 0
              ? `已应用 ${totalSelected} 项筛选`
              : "未设置筛选"}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" />
              重置
            </Button>
            <Button size="sm" onClick={handleApply}>
              应用
            </Button>
          </div>
        </div>
    </div>
  )
}
