import { useEffect, useState } from "react"
import { useNavigate, useNavigationType } from "react-router-dom"
import { Search, Users, Film } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useActors } from "@/services/actorService"
import { getMediaUrl } from "@/services/api"
import { saveScrollPos, loadScrollPos, clearScrollPos } from "@/lib/scrollRestore"

const SCROLL_KEY = "jav-manager-actors-scroll"

function calcAge(dateofBirth: string): number | null {
  if (!dateofBirth) return null
  const match = dateofBirth.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const birth = new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]))
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) {
    age--
  }
  return age
}

function ActorListCard({
  name,
  movieCount,
  cup,
  dateofBirth,
  overall,
  onClick,
}: {
  name: string
  movieCount: number
  cup: string
  dateofBirth: string
  overall: string
  onClick: () => void
}) {
  const age = calcAge(dateofBirth)

  return (
    <div
      className="flex items-center gap-4 rounded-[var(--radius)] border bg-card p-4 text-card-foreground shadow-md hover:shadow-lg transition-all duration-180 hover:-translate-y-0.5 cursor-pointer active:scale-[0.98]"
      onClick={onClick}
    >
      <img
        src={getMediaUrl(`/image/actor/${encodeURIComponent(name)}`)}
        alt={name}
        className="h-14 w-14 rounded-full object-cover bg-muted shrink-0"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none"
        }}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold truncate">{name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
          {movieCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Film className="h-3.5 w-3.5" />
              {movieCount} movies
            </span>
          )}
          {cup && <span>{cup}</span>}
          {age != null && <span>{age}yo</span>}
        </div>
        {overall && (
          <div className="mt-1 flex items-center gap-1 text-sm">
            <span className="text-[var(--brand-500)] font-medium">{overall}</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function ActorGrid() {
  const [search, setSearch] = useState("")
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const { data: actors, isLoading, isError } = useActors(search)

  // POP 返回时恢复到离开前的滚动位置（一次性消费）
  useEffect(() => {
    if (navigationType !== "POP" || !actors?.length) return
    const y = loadScrollPos(SCROLL_KEY)
    if (y != null) {
      requestAnimationFrame(() => window.scrollTo(0, y))
    }
    clearScrollPos(SCROLL_KEY)
  }, [navigationType, actors])

  const handleActorClick = (name: string) => {
    saveScrollPos(SCROLL_KEY, window.scrollY)
    navigate(`/actor/${encodeURIComponent(name)}`)
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Actors</h1>
        <div className="relative w-48 sm:w-64">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search actors..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {isLoading && (
        <>
          <div className="hidden lg:grid lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
          <div className="lg:hidden space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-[88px] animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        </>
      )}

      {isError && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-lg font-medium text-destructive">Failed to load actors</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Make sure the API server is running
          </p>
        </div>
      )}

      {!isLoading && !isError && actors?.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Users className="mb-4 h-12 w-12 text-muted-foreground" />
          <p className="text-lg font-medium text-muted-foreground">No actors found</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {search ? "Try a different search term" : "Scan your movie directory to import actors"}
          </p>
        </div>
      )}

      {actors && actors.length > 0 && (
        <>
          <div className="hidden lg:grid lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {actors.map((actor) => {
              const age = calcAge(actor.dateofBirth)
              return (
                <div
                  key={actor.name}
                  className="rounded-[var(--radius)] border bg-card p-4 text-card-foreground shadow-md hover:shadow-lg transition-all duration-180 hover:-translate-y-0.5 cursor-pointer"
                  onClick={() => handleActorClick(actor.name)}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={getMediaUrl(`/image/actor/${encodeURIComponent(actor.name)}`)}
                      alt={actor.name}
                      className="h-12 w-12 rounded-full object-cover bg-muted shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none"
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold truncate">{actor.name}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                        {actor.movieCount > 0 && (
                          <span className="rounded bg-muted px-1.5 py-0.5">
                            {actor.movieCount} movies
                          </span>
                        )}
                        {actor.cup && (
                          <span className="rounded bg-muted px-1.5 py-0.5">
                            {actor.cup}
                          </span>
                        )}
                        {age != null && (
                          <span className="rounded bg-muted px-1.5 py-0.5">
                            {age}yo
                          </span>
                        )}
                      </div>
                      {actor.overall && (
                        <div className="mt-2 flex items-center gap-1 text-sm">
                          <span className="text-[var(--brand-500)] font-medium">
                            {actor.overall}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            )}
          </div>

          <div className="lg:hidden space-y-3">
            {actors.map((actor) => (
              <ActorListCard
                key={actor.name}
                name={actor.name}
                movieCount={actor.movieCount}
                cup={actor.cup}
                dateofBirth={actor.dateofBirth}
                overall={actor.overall}
                onClick={() => handleActorClick(actor.name)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
