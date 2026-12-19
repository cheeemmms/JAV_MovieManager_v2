import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command"
import { fetchJson } from "@/services/api"

interface SearchResult {
  imdbId: string
  title: string
  director: string
  year: number
}

async function searchMovies(query: string): Promise<SearchResult[]> {
  const term = query.trim()
  if (!term) return []
  try {
    return await fetchJson<SearchResult[]>("/movies/search", {
      method: "POST",
      body: JSON.stringify({ searchTerm: term, page: 1, pageSize: 20 }),
    })
  } catch {
    return []
  }
}

interface SearchBarProps {
  externalOpen?: boolean
  onExternalOpenChange?: (open: boolean) => void
}

export function SearchBar({ externalOpen, onExternalOpenChange }: SearchBarProps = {}) {
  const [internalOpen, setInternalOpen] = useState(false)
  const [query, setQuery] = useState("")
  const navigate = useNavigate()

  const open = externalOpen !== undefined ? externalOpen : internalOpen
  const setOpen = onExternalOpenChange ?? setInternalOpen

  const trimmed = query.trim()
  const { data: results = [] } = useQuery({
    queryKey: ["movies", "search", trimmed],
    queryFn: () => searchMovies(trimmed),
    enabled: trimmed.length >= 1,
    staleTime: 30_000,
  })

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey) {
        const target = e.target as HTMLElement
        if (
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable
        )
          return
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [setOpen])

  const handleSelect = useCallback(
    (imdbId: string) => {
      setOpen(false)
      setQuery("")
      navigate(`/movie/${imdbId}`)
    },
    [navigate, setOpen]
  )

  return (
    <CommandDialog open={open} onOpenChange={setOpen} shouldFilter={false}>
      <CommandInput
        placeholder="按标题或番号搜索影片..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>未找到结果</CommandEmpty>
        {results.length > 0 && (
          <CommandGroup heading="影片">
            {results.map((movie) => (
              <CommandItem
                key={movie.imdbId}
                value={`${movie.imdbId} ${movie.title}`}
                onSelect={() => handleSelect(movie.imdbId)}
                className="flex flex-col items-start"
              >
                <span className="font-medium">{movie.imdbId}</span>
                <span className="text-sm text-muted-foreground">{movie.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  )
}
