import { useDashboardStats } from "@/services/statsService"
import { StatCards } from "./StatCards"
import { TopChart } from "./TopChart"
import { TrendChart } from "./TrendChart"
import { Heatmap } from "./Heatmap"
import { WatchlistSection } from "./WatchlistSection"

export function Dashboard() {
  const { data: stats, isLoading, isError } = useDashboardStats()

  if (isLoading) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
        <div className="mb-6"><span className="text-eyebrow">Overview</span><h1 className="mt-1 text-2xl font-bold">Dashboard</h1></div>
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-[var(--radius)] bg-muted" />
            ))}
          </div>
          <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
            <div className="h-[360px] animate-pulse rounded-[var(--radius)] bg-muted" />
            <div className="h-[320px] animate-pulse rounded-[var(--radius)] bg-muted" />
          </div>
          <div className="h-[240px] animate-pulse rounded-[var(--radius)] bg-muted" />
        </div>
      </div>
    )
  }

  if (isError || !stats) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
        <div className="mb-6"><span className="text-eyebrow">Overview</span><h1 className="mt-1 text-2xl font-bold">Dashboard</h1></div>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-lg font-medium text-destructive">Failed to load statistics</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Make sure the API server is running
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
      <div className="mb-6"><span className="text-eyebrow">Overview</span><h1 className="mt-1 text-2xl font-bold">Dashboard</h1></div>
      <div className="space-y-4 md:space-y-6">
        <StatCards stats={stats} />
        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <TopChart stats={stats} />
          </div>
          <div className="min-w-0 space-y-6">
            <TrendChart stats={stats} />
            <Heatmap stats={stats} />
          </div>
        </div>
        <WatchlistSection />
      </div>
    </div>
  )
}
