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
    favoriteOnly,
    setFilter,
  } = useFilterStore()

  const items: { key: string; label: string; value: string }[] = [
    ...(favoriteOnly ? [{ key: "favoriteOnly", label: "已收藏", value: "" }] : []),
    ...actors.map((a) => ({ key: "actors", label: a, value: a })),
    ...genres.map((g) => ({ key: "genres", label: g, value: g })),
    ...tags.map((t) => ({ key: "tags", label: t, value: t })),
    ...directors.map((d) => ({ key: "directors", label: d, value: d })),
    ...studios.map((s) => ({ key: "studios", label: s, value: s })),
    ...cups.map((c) => ({ key: "cups", label: `${c} 罩杯`, value: c })),
  ]

  if (items.length === 0) return null

  const handleRemove = (key: string, value: string) => {
    const store = useFilterStore.getState()
    const arr = store[key as keyof typeof store]
    if (Array.isArray(arr)) {
      setFilter(key, arr.filter((v: string) => v !== value))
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
            onClick={() => handleRemove(item.key, item.value)}
            className="rounded-full hover:bg-secondary transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  )
}
