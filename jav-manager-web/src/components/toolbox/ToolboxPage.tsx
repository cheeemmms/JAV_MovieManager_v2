import { useState } from "react"
import { Clapperboard, UsersRound } from "lucide-react"
import { RecruitPanel } from "./RecruitPanel"
import { JavSpPanel } from "./JavSpPanel"

type Tool = "recruit" | "javsp"

export function ToolboxPage() {
  const [tool, setTool] = useState<Tool>("recruit")

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 md:px-6 md:py-8">
      <div className="mb-6">
        <span className="text-eyebrow">工具</span>
        <h1 className="mt-1 text-2xl font-bold">工具箱</h1>
        <p className="mt-1 text-sm text-muted-foreground">关注老师的新作更新与元数据刮削</p>
      </div>

      <div className="mb-6 inline-flex max-w-full overflow-x-auto rounded-full bg-muted p-1">
        <button
          type="button"
          onClick={() => setTool("recruit")}
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tool === "recruit"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <UsersRound className="h-4 w-4" />
          关注与更新
        </button>
        <button
          type="button"
          onClick={() => setTool("javsp")}
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tool === "javsp"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Clapperboard className="h-4 w-4" />
          JavSP 刮削
        </button>
      </div>

      {tool === "recruit" ? <RecruitPanel /> : <JavSpPanel />}
    </div>
  )
}
