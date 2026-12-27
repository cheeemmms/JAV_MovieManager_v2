import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { VirtuosoGrid, type VirtuosoGridHandle } from "react-virtuoso"
import { useInfiniteQuery } from "@tanstack/react-query"
import { useNavigationType } from "react-router-dom"
import { Wrench } from "lucide-react"
import { MovieCard } from "./MovieCard"
import { Button } from "@/components/ui/button"
import { useLayout } from "@/components/layout/AppLayout"
import { useFilterStore } from "@/stores/filterStore"
import { filterMovies } from "@/services/filterApi"
import { saveScrollPos, loadScrollPos, clearScrollPos } from "@/lib/scrollRestore"

const PAGE_SIZE = 30
const SCROLL_STORAGE_KEY = "jav-manager-grid-scroll"

function fetchMovies(page: number, pageSize: number) {
  return filterMovies(useFilterStore.getState().buildApiRequest(page, pageSize))
}

/** sticky Navbar 高度（恢复时让目标行紧贴其下沿，而非被遮住） */
function getTopBarHeight(): number {
  return document.querySelector("nav")?.getBoundingClientRect().height ?? 44
}

export function MovieGrid() {
  const gridRef = useRef<VirtuosoGridHandle>(null)
  const observerRef = useRef<ResizeObserver | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const navigationType = useNavigationType()
  const { openDiagnostics } = useLayout()

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    if (node) {
      setContainerWidth(node.clientWidth)
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContainerWidth(entry.contentRect.width)
        }
      })
      observer.observe(node)
      observerRef.current = observer
    }
  }, [])

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect()
      observerRef.current = null
    }
  }, [])

  const itemsPerRow = useMemo(() => {
    if (containerWidth < 500) return 2
    if (containerWidth < 700) return 3
    if (containerWidth < 960) return 4
    if (containerWidth < 1200) return 5
    return 6
  }, [containerWidth])

  const filterKey = useFilterStore((s) =>
    JSON.stringify({
      searchTerm: s.searchTerm,
      actors: s.actors,
      genres: s.genres,
      tags: s.tags,
      directors: s.directors,
      studios: s.studios,
      yearFrom: s.yearFrom,
      yearTo: s.yearTo,
      cups: s.cups,
      heightFrom: s.heightFrom,
      heightTo: s.heightTo,
      ageFrom: s.ageFrom,
      ageTo: s.ageTo,
      ratingFrom: s.ratingFrom,
      playedMin: s.playedMin,
      playedMax: s.playedMax,
      favoriteOnly: s.favoriteOnly,
      nfoMode: s.nfoMode,
      isAndOperator: s.isAndOperator,
      sortBy: s.sortBy,
      sortOrder: s.sortOrder,
    })
  )

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useInfiniteQuery({
    queryKey: ["movies", "grid", filterKey],
    queryFn: ({ pageParam }) => fetchMovies(pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.page * lastPage.pageSize >= lastPage.totalCount) return undefined
      return lastPage.page + 1
    },
    staleTime: 30_000,
  })

  const movies = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data]
  )

  const rows = useMemo(() => {
    const result: (typeof movies)[] = []
    for (let i = 0; i < movies.length; i += itemsPerRow) {
      result.push(movies.slice(i, i + itemsPerRow))
    }
    return result
  }, [movies, itemsPerRow])

  // POP 返回：按被点击影片的全局序号定位其所在行，紧贴顶栏下沿。
  // 序号在首次渲染时一次性消费，之后由 state 保存，列数变化时仍可重算定位。
  const [savedMovieIndex] = useState<number | null>(() => {
    if (navigationType !== "POP") return null
    const saved = loadScrollPos(SCROLL_STORAGE_KEY)
    clearScrollPos(SCROLL_STORAGE_KEY)
    return saved ?? 0
  })

  // offset 为负的顶栏高度（Virtuoso 默认把行对齐到窗口最顶端，会被 sticky Navbar 遮住）
  const initialTopMostItemIndex = useMemo(() => {
    if (savedMovieIndex && savedMovieIndex > 0 && itemsPerRow > 0) {
      return {
        index: Math.floor(savedMovieIndex / itemsPerRow),
        align: "start" as const,
        offset: -getTopBarHeight(),
      }
    }
    return 0
  }, [itemsPerRow, savedMovieIndex])

  // PUSH 新进入时清除可能残留的旧值（如从详情页点筛选标签跳转过来）
  useEffect(() => {
    if (navigationType !== "POP") {
      clearScrollPos(SCROLL_STORAGE_KEY)
    }
  }, [navigationType])

  return (
    <div ref={containerRef} className="w-full max-w-[1920px] mx-auto px-4 py-4">
      {isLoading || containerWidth === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-[var(--radius)] bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-lg font-medium text-destructive">影片加载失败</p>
          <p className="mt-2 text-sm text-muted-foreground">
            请确认 API 服务已在 5000 端口运行
          </p>
        </div>
      ) : movies.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-lg font-medium text-muted-foreground">未找到影片</p>
          <p className="mt-2 text-sm text-muted-foreground">
            请扫描影片目录、调整筛选条件，或运行自动检修查找新加视频
          </p>
          <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={openDiagnostics}>
            <Wrench className="h-4 w-4" />
            运行自动检修
          </Button>
        </div>
      ) : (
      <VirtuosoGrid
        ref={gridRef}
        useWindowScroll
        totalCount={rows.length}
        data={rows}
        initialTopMostItemIndex={initialTopMostItemIndex}
        endReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage()
          }
        }}
        itemContent={(rowIndex, row) => {
          const rowStartIndex = rowIndex * itemsPerRow

          return (
            <div
              className="grid gap-3 pb-4"
              style={{
                gridTemplateColumns: `repeat(${itemsPerRow}, minmax(0, 1fr))`,
              }}
            >
              {row.map((movie, i) => (
                <MovieCard
                  key={movie.imdbId}
                  movie={movie}
                  index={i}
                  onNavigateStart={() => saveScrollPos(SCROLL_STORAGE_KEY, rowStartIndex + i)}
                />
              ))}
            </div>
          )
        }}
        components={{
          Footer: () =>
            isFetchingNextPage ? (
              <div className="flex justify-center py-4">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : null,
        }}
      />
      )}
    </div>
  )
}
