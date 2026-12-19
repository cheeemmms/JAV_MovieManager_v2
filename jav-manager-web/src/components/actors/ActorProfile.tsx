import { Heart, Star, Film, Play, Clock, Calendar, Flame, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getMediaUrl } from "@/services/api"
import { calcAge } from "@/lib/actorUtils"
import type { ActorStatsResponse, ActorViewModel } from "@/types/actor"

const SCORE_KEYS: { key: string; label: string }[] = [
  { key: "looks", label: "颜值" },
  { key: "body", label: "身材" },
  { key: "sexAppeal", label: "魅力" },
  { key: "overall", label: "综合" },
]

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours > 0 && minutes > 0) return `${hours} 小时 ${minutes} 分钟`
  if (hours > 0) return `${hours} 小时`
  return `${minutes} 分钟`
}

function relativeTime(dateStr: string | null): string {
  if (!dateStr) return "从未观看"
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return "今天"
  if (diffDays === 1) return "昨天"
  if (diffDays < 30) return `${diffDays} 天前`
  const diffMonths = Math.floor(diffDays / 30)
  if (diffMonths < 12) return `${diffMonths} 个月前`
  return `${Math.floor(diffMonths / 12)} 年前`
}

interface ActorProfileProps {
  actor: ActorViewModel
  stats?: ActorStatsResponse
  onFilterClick: () => void
}

export function ActorProfile({ actor, stats, onFilterClick }: ActorProfileProps) {
  const scoreValue = (key: string) => parseFloat(actor[key as keyof ActorViewModel] as string || "0")
  const scores = SCORE_KEYS.map((sk) => scoreValue(sk.key)).filter((s) => s > 0)
  const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null

  const statItems: { key: string; icon: LucideIcon; className?: string; text: string }[] = [
    { key: "movies", icon: Film, text: stats ? `${stats.movieCount} 部作品` : `${actor.movieCount} 部作品` },
  ]
  if (stats && stats.totalPlayCount > 0) statItems.push({ key: "plays", icon: Play, text: `${stats.totalPlayCount} 次播放` })
  if (stats && stats.totalDuration > 0) statItems.push({ key: "duration", icon: Clock, text: formatDuration(stats.totalDuration) })
  if (stats && stats.averageRating > 0) statItems.push({ key: "rating", icon: Star, className: "text-[var(--brand-500)]", text: `${stats.averageRating}` })
  if (stats && stats.favoriteMovieCount > 0) statItems.push({ key: "favorites", icon: Heart, className: "text-destructive", text: `${stats.favoriteMovieCount} 部收藏` })
  if (stats && stats.lastPlayedAt) statItems.push({ key: "lastPlayed", icon: Calendar, text: relativeTime(stats.lastPlayedAt) })
  if (stats && stats.monthlyPlayCount > 0) statItems.push({ key: "monthly", icon: Flame, text: `${stats.monthlyPlayCount} 次/月` })

  return (
    <div className="flex flex-col md:flex-row gap-5 md:gap-6 mb-8">
      <div className="shrink-0 flex md:block justify-center">
        <img
          src={getMediaUrl(`/image/actor/${encodeURIComponent(actor.name)}`)}
          alt={actor.name}
          className="w-28 h-40 md:w-32 md:h-44 rounded-[var(--radius)] object-cover bg-muted shadow-md"
          onError={(e) => {
            (e.target as HTMLImageElement).src = ""
            ;(e.target as HTMLImageElement).className = "w-28 h-40 md:w-32 md:h-44 rounded-[var(--radius)] bg-muted shadow-md flex items-center justify-center text-muted-foreground text-sm"
          }}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl md:text-2xl font-bold truncate">{actor.name}</h1>
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={onFilterClick}
            title="按该演员筛选影片"
          >
            <Film className="h-5 w-5" />
          </Button>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {actor.dateofBirth && (
            <span>
              出生：{actor.dateofBirth}
              {calcAge(actor.dateofBirth) != null && ` (${calcAge(actor.dateofBirth)} 岁)`}
            </span>
          )}
          {actor.height && <span>{actor.height}</span>}
          {actor.cup && <span>{actor.cup}</span>}
        </div>

        {(actor.bust || actor.waist || actor.hips) && (
          <p className="mt-1 text-sm text-muted-foreground">
            {actor.bust && `胸围：${actor.bust}`}
            {actor.waist && ` · 腰围：${actor.waist}`}
            {actor.hips && ` · 臀围：${actor.hips}`}
          </p>
        )}

        {scores.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {SCORE_KEYS.map((sk) => {
              const val = scoreValue(sk.key)
              if (val <= 0) return null
              return (
                <div key={sk.key} className="text-center">
                  <div className="text-xs text-muted-foreground">{sk.label}</div>
                  <div className="text-lg font-bold text-[var(--brand-500)]">{val}</div>
                </div>
              )
            })}
            {avgScore != null && (
              <div className="text-center">
                <div className="text-xs text-muted-foreground">均分</div>
                <div className="text-lg font-bold text-[var(--brand-500)]">{avgScore.toFixed(1)}</div>
              </div>
            )}
          </div>
        )}

        {actor.lastUpdated && (
          <p className="mt-2 text-xs text-muted-foreground">更新于：{actor.lastUpdated}</p>
        )}

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
          {statItems.map(({ key, icon: Icon, className, text }) => (
            <span key={key} className="inline-flex items-center gap-1">
              <Icon className={className ? `h-3.5 w-3.5 ${className}` : "h-3.5 w-3.5"} />
              {text}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
