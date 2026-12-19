import { Link, useNavigate } from "react-router-dom"
import { Search, SlidersHorizontal, Sun, Moon, Monitor, Shuffle, AlignJustify } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useThemeStore, type Theme } from "@/stores/themeStore"
import { useFilterStore } from "@/stores/filterStore"
import { useShuffleStore } from "@/stores/shuffleStore"
import { NfoModeToggle } from "./NfoModeToggle"
import { useLayout } from "./AppLayout"

const themeIcons: Record<Theme, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
}

const themeLabels: Record<Theme, string> = {
  light: "浅色",
  dark: "深色",
  system: "跟随系统",
}

export function Navbar() {
  const { openFilter, openSearch } = useLayout()
  const { theme, setTheme } = useThemeStore()
  const navigate = useNavigate()
  const ThemeIcon = themeIcons[theme]

  const handleShuffle = async () => {
    const { init, next, loading } = useShuffleStore.getState()
    if (loading) return
    if (useShuffleStore.getState().ids.length === 0) {
      await init()
    }
    const id = next()
    if (id) {
      navigate(`/movie/${id}`)
    }
  }

  return (
    <nav className="sticky top-0 z-40 border-b bg-[var(--sidebar)]/70 backdrop-blur-2xl backdrop-saturate-[1.8]">
      <div className="flex h-[44px] items-center px-4">
        <Link
          to="/"
          className="mr-6 font-bold text-lg shrink-0"
          onClick={() => useFilterStore.getState().resetFilters()}
        >
          JAV MANAGER
        </Link>
        <div className="hidden md:flex items-center gap-2">
          <Button variant="ghost" asChild>
            <Link to="/">影片</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/actors">演员</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/toolbox">工具箱</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/dashboard">统计</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/settings">设置</Link>
          </Button>
        </div>
        <div className="md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-[44px] w-[44px]">
                <AlignJustify className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => navigate("/")}>
                影片
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/actors")}>
                演员
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/toolbox")}>
                工具箱
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/dashboard")}>
                统计
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/settings")}>
                设置
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <NfoModeToggle className="hidden md:flex" />
          <Button
            variant="outline"
            size="sm"
            className="h-[44px] md:w-[200px] justify-start gap-2 text-muted-foreground"
            onClick={openSearch}
          >
            <Search className="h-4 w-4" />
            <span className="hidden md:inline">搜索影片...</span>
            <kbd className="hidden md:inline ml-auto rounded-full border bg-muted px-1.5 text-xs">/</kbd>
          </Button>
          <Button variant="ghost" size="icon" className="h-[44px] w-[44px]" title="随机播放" onClick={handleShuffle}>
            <Shuffle className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-[44px] w-[44px]" title="筛选" onClick={openFilter}>
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-[44px] w-[44px]">
                <ThemeIcon className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(Object.keys(themeLabels) as Theme[]).map((t) => {
                const Icon = themeIcons[t]
                return (
                  <DropdownMenuItem
                    key={t}
                    onClick={() => setTheme(t)}
                    className="gap-2"
                  >
                    <Icon className="h-4 w-4" />
                    <span>{themeLabels[t]}</span>
                    {theme === t && (
                      <span className="ml-auto text-xs text-muted-foreground">✓</span>
                    )}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="flex px-4 pb-2 md:hidden">
        <NfoModeToggle className="w-full" pillClassName="flex-1" />
      </div>
    </nav>
  )
}
