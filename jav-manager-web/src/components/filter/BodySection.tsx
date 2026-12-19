import { useState } from "react"
import { Slider } from "@/components/ui/slider"
import { useFilterStore } from "@/stores/filterStore"
import { cn } from "@/lib/utils"
import { SectionHeader } from "./SectionHeader"

const CUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"]

export function BodySection() {
  const { heightFrom, heightTo, cups, ageFrom, ageTo, setFilter } = useFilterStore()
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <SectionHeader label="演员身材" expanded={expanded} onToggle={() => setExpanded((v) => !v)} />
      {expanded && (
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
                      setFilter("cups", isSelected ? cups.filter((c) => c !== cup) : [...cups, cup])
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
    </>
  )
}
