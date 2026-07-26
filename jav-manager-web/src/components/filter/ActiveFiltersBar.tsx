import { X } from "lucide-react"
import { useFilterStore } from "@/stores/filterStore"

export function ActiveFiltersBar() {
  const {
    actors,
    genres,
    tags,
    directors,
    studios,
    cups,
    unknownOnly,
    setFilter,
  } = useFilterStore()

  const items: { key: string; label: string }[] = [
    ...actors.map((a) => ({ key: "actors", label: a })),
    ...genres.map((g) => ({ key: "genres", label: g })),
    ...tags.map((t) => ({ key: "tags", label: t })),
    ...directors.map((d) => ({ key: "directors", label: d })),
    ...studios.map((s) => ({ key: "studios", label: s })),
    ...cups.map((c) => ({ key: "cups", label: `${c} Cup` })),
    ...(unknownOnly ? [{ key: "unknownOnly", label: "未知信息" }] : []),
  ]

  if (items.length === 0) return null

  const handleRemove = (key: string, label: string) => {
    const store = useFilterStore.getState()
    const value = store[key as keyof typeof store]
    if (Array.isArray(value)) {
      setFilter(key, value.filter((v: string) => v !== label))
    } else {
      setFilter(key, false)
    }
  }

  return (
    <div className="border-b px-4 py-2 flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <span
          key={`${item.key}-${item.label}`}
          className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-primary"
        >
          {item.label}
          <button
            onClick={() => handleRemove(item.key, item.label)}
            className="rounded-full hover:bg-secondary transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  )
}
