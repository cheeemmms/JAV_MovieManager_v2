import { Link, useNavigate } from "react-router-dom"
import { Search, SlidersHorizontal, Sun, Moon, Monitor, Shuffle, AlignJustify, Wrench } from "lucide-react"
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
  const { openFilter, openSearch, openDiagnostics } = useLayout()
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
      <div className="flex h-[48px] items-center gap-1 px-3 lg:px-4 overflow-hidden">
        <Link
          to="/"
          className="mr-2 lg:mr-4 font-bold text-base lg:text-lg shrink-0 whitespace-nowrap"
          onClick={() => useFilterStore.getState().resetFilters()}
        >
          JAV MANAGER
        </Link>
        <div className="hidden md:flex items-center gap-0.5 lg:gap-1 shrink-0">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">影片</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/actors">演员</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/toolbox">工具箱</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/dashboard">统计</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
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
              <DropdownMenuItem onClick={openDiagnostics} className="gap-2">
                <Wrench className="h-4 w-4" />
                自动检修
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex-1 min-w-2" />
        <div className="flex items-center gap-1 shrink-0">
          <NfoModeToggle className="hidden lg:flex" />
          <Button
            variant="outline"
            size="sm"
            className="h-9 lg:w-[156px] xl:w-[190px] justify-start gap-2 text-muted-foreground shrink-0"
            onClick={openSearch}
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline truncate">搜索影片...</span>
            <kbd className="hidden xl:inline ml-auto rounded-full border bg-muted px-1.5 text-xs">/</kbd>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="hidden sm:inline-flex h-9 gap-1.5 px-2.5 text-muted-foreground hover:text-foreground shrink-0"
            title="自动排查并修复视频路径与新加视频问题"
            onClick={openDiagnostics}
          >
            <Wrench className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline whitespace-nowrap">自动检修</span>
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" title="随机播放" onClick={handleShuffle}>
            <Shuffle className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" title="筛选" onClick={openFilter}>
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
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
      <div className="flex px-3 pb-2 lg:hidden">
        <NfoModeToggle className="w-full" pillClassName="flex-1" />
      </div>
    </nav>
  )
}
