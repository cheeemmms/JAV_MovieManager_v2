import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ExternalLink, Loader2, Plus, RefreshCw, Search, Square, Trash2, Upload, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useActors } from "@/services/actorService"
import { getMediaUrl } from "@/services/api"
import {
  useAddRecruitStar,
  useDeleteRecruitStar,
  useImportRecruitStars,
  useOpenRecruitUrls,
  useRecruitResults,
  useRecruitStars,
  useRecruitStatus,
  useStartRecruitScan,
  useStopRecruitScan,
  type RecruitRelease,
  type RecruitStar,
} from "@/services/toolboxService"

const BATCH_SIZE = 20

function defaultStartDate() {
  const d = new Date()
  d.setDate(d.getDate() - 30)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function StarRow({ star, onDelete }: { star: RecruitStar; onDelete: () => void }) {
  const [imgFailed, setImgFailed] = useState(false)
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card/60 p-2.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-sm font-semibold text-muted-foreground">
        {imgFailed ? (
          star.name.slice(0, 1)
        ) : (
          <img
            src={getMediaUrl(`/image/actor/${encodeURIComponent(star.name)}`)}
            alt={star.name}
            className="h-full w-full object-cover"
            onError={() => setImgFailed(true)}
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{star.name}</p>
        <p className="text-[11px] text-muted-foreground">JavBus: {star.javbusId}</p>
      </div>
      {star.inLibrary ? (
        <Link
          to={`/actor/${encodeURIComponent(star.name)}`}
          className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20"
        >
          在库 · {star.movieCount} 部
        </Link>
      ) : (
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
          未入库
        </span>
      )}
      <button
        type="button"
        onClick={onDelete}
        title="删除关注"
        className="shrink-0 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

function AddStarDialog({ onClose }: { onClose: () => void }) {
  const addMutation = useAddRecruitStar()
  const [mode, setMode] = useState<"library" | "manual">("library")
  const [search, setSearch] = useState("")
  const [name, setName] = useState("")
  const [javbusId, setJavbusId] = useState("")
  const { data: actors } = useActors(search.trim() || undefined)

  const filteredActors = useMemo(() => (actors ?? []).slice(0, 40), [actors])

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("请填写老师名称")
      return
    }
    if (!javbusId.trim()) {
      toast.error("请填写 JavBus UID")
      return
    }
    try {
      await addMutation.mutateAsync({ name: name.trim(), javbusId: javbusId.trim() })
      toast.success("已添加到关注名单")
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "添加失败")
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加关注老师</DialogTitle>
          <DialogDescription>
            从现有演员库选择，或手动填写名称与 JavBus UID；名称与演员库一致时会自动显示在库状态。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="flex rounded-full bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("library")}
              className={`flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "library" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              从演员库选择
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "manual" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              手动添加
            </button>
          </div>

          {mode === "library" && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="搜索演员库..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="max-h-48 overflow-y-auto rounded-xl border">
                {filteredActors.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">未找到演员，可切换到“手动添加”</p>
                ) : (
                  filteredActors.map((actor) => (
                    <button
                      key={actor.name}
                      type="button"
                      onClick={() => setName(actor.name)}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
                        name === actor.name ? "bg-primary/10 text-primary" : ""
                      }`}
                    >
                      <span className="truncate">{actor.name}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{actor.movieCount} 部</span>
                    </button>
                  ))
                )}
              </div>
              <Input placeholder="已选老师名称" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}

          {mode === "manual" && (
            <div className="space-y-2">
              <Input placeholder="老师名称（需与演员库名称一致才能联动）" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}

          <Input
            placeholder="JavBus UID（例如 121h，来自 javbus.com/star/121h）"
            value={javbusId}
            onChange={(e) => setJavbusId(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSubmit() }}
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>取消</Button>
            <Button onClick={handleSubmit} disabled={addMutation.isPending}>
              {addMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              添加
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const importMutation = useImportRecruitStars()
  const [content, setContent] = useState("")

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      setContent(await file.text())
    } catch {
      toast.error("读取文件失败")
    }
  }

  const handleImport = async () => {
    if (!content.trim()) {
      toast.error("请粘贴或选择名单文件")
      return
    }
    try {
      const res = await importMutation.mutateAsync({ content })
      toast.success(`导入完成：新增 ${res.added} 位，跳过 ${res.skipped} 位`)
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "导入失败")
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>导入关注名单</DialogTitle>
          <DialogDescription>
            支持 NewMovie 的 config.yaml 里的 stars 列表，或 javbus_stars.md 表格内容。按 JavBus UID 自动去重。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <input
            type="file"
            accept=".yaml,.yml,.md,.txt"
            className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-medium"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <textarea
            className="h-48 w-full rounded-xl border bg-background p-3 font-mono text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
            placeholder='例如：- { name: "高橋しょう子", id: "121h" }'
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>取消</Button>
            <Button onClick={handleImport} disabled={importMutation.isPending}>
              {importMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              导入
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function RecruitPanel() {
  const qc = useQueryClient()
  const { data: stars, isLoading: starsLoading, isError: starsError } = useRecruitStars()
  const { data: status } = useRecruitStatus()
  const { data: results } = useRecruitResults()
  const deleteMutation = useDeleteRecruitStar()
  const startMutation = useStartRecruitScan()
  const stopMutation = useStopRecruitScan()
  const openMutation = useOpenRecruitUrls()
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [startDate, setStartDate] = useState("")
  const [openedState, setOpenedState] = useState<{ scannedAt: string | null; count: number }>({
    scannedAt: null,
    count: 0,
  })

  const dateInitRef = useRef(false)
  useEffect(() => {
    if (dateInitRef.current || !status) return
    dateInitRef.current = true
    setStartDate(status.lastRunDate || defaultStartDate())
  }, [status])

  const prevStatusRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    const s = status?.progress.status
    if (prevStatusRef.current === "running" && s && s !== "running") {
      if (s === "done") {
        toast.success("检查更新完成")
        qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "results"] })
        qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "stars"] })
      } else if (s === "failed") {
        toast.error(status?.progress.error || "检查更新失败")
      }
    }
    prevStatusRef.current = s
  }, [status, qc])

  const running = status?.progress.status === "running"
  const progress = status?.progress ?? { status: "idle", current: 0, total: 0, currentStar: "", newCount: 0, error: "" }
  const starList = stars ?? []
  const inLibraryCount = starList.filter((s) => s.inLibrary).length
  const items = useMemo(() => results?.items ?? [], [results])
  const scannedAt = results?.scannedAt ?? null
  const openedCount = openedState.scannedAt === scannedAt ? openedState.count : 0
  const grouped = useMemo(() => {
    const map = new Map<string, RecruitRelease[]>()
    for (const item of items) {
      const list = map.get(item.starName) ?? []
      list.push(item)
      map.set(item.starName, list)
    }
    return Array.from(map.entries())
  }, [items])

  const handleStart = async () => {
    if (!startDate) {
      toast.error("请选择起始日期")
      return
    }
    try {
      await startMutation.mutateAsync(startDate)
      toast.success("已开始检查更新")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "启动检查失败")
    }
  }

  const handleStop = async () => {
    try {
      await stopMutation.mutateAsync()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "停止失败")
    }
  }

  const handleOpenBatch = async () => {
    const batch = items.slice(openedCount, openedCount + BATCH_SIZE)
    if (batch.length === 0) return
    try {
      const res = await openMutation.mutateAsync(batch.map((item) => item.url).filter(Boolean))
      setOpenedState({ scannedAt, count: openedCount + res.opened })
      if (res.opened === 0) toast.error("没有可打开的链接")
      else toast.success(`已在浏览器打开 ${res.opened} 个链接`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "打开浏览器失败")
    }
  }

  const handleDelete = async (star: RecruitStar) => {
    if (!window.confirm(`确定删除关注老师「${star.name}」吗？`)) return
    try {
      await deleteMutation.mutateAsync(star.id)
      toast.success("已删除")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "删除失败")
    }
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users className="h-4 w-4" />
                    关注老师
                  </CardTitle>
                  <CardDescription className="mt-1">
                    共 {starList.length} 位 · 在库 {inLibraryCount} 位
                  </CardDescription>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                    <Upload className="h-3.5 w-3.5" />
                    导入
                  </Button>
                  <Button size="sm" onClick={() => setAddOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    添加
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {starsLoading ? (
                <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  加载关注名单...
                </div>
              ) : starsError ? (
                <p className="py-6 text-sm text-destructive">关注名单加载失败</p>
              ) : starList.length === 0 ? (
                <div className="space-y-3 rounded-xl border border-dashed p-4 text-center">
                  <p className="text-sm text-muted-foreground">还没有关注老师</p>
                  <p className="text-xs text-muted-foreground">可从演员库选择，或导入现有 NewMovie 名单</p>
                  <div className="flex justify-center gap-2">
                    <Button size="sm" onClick={() => setAddOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      添加老师
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                      <Upload className="h-3.5 w-3.5" />
                      导入名单
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1">
                  {starList.map((star) => (
                    <StarRow key={star.id} star={star} onDelete={() => handleDelete(star)} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <RefreshCw className="h-4 w-4" />
                检查更新
              </CardTitle>
              <CardDescription>
                通过 JavBus 抓取关注老师的新作；上次检查：{status?.lastRunDate || "尚未检查"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="recruitStartDate" className="text-xs font-medium text-muted-foreground">起始日期</label>
                  <Input
                    id="recruitStartDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-44"
                    disabled={running}
                  />
                </div>
                <Button onClick={handleStart} disabled={running || startMutation.isPending || starList.length === 0}>
                  {running || startMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {running ? "检查中..." : "检查更新"}
                </Button>
                {running && (
                  <Button variant="outline" onClick={handleStop} disabled={stopMutation.isPending}>
                    <Square className="h-3.5 w-3.5" />
                    停止
                  </Button>
                )}
              </div>

              {running && (
                <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      正在检查 {progress.current} / {progress.total} 位老师
                    </span>
                    <span className="text-xs text-muted-foreground">{progress.currentStar}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              )}

              {status?.progress.status === "failed" && status.progress.error && (
                <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {status.progress.error}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">本轮新作</CardTitle>
                  <CardDescription className="mt-1">
                    共 {items.length} 部{results?.scannedAt ? ` · 检查于 ${results.scannedAt.replace("T", " ")}` : ""}
                  </CardDescription>
                </div>
                {items.length > 0 && openedCount < items.length && (
                  <Button size="sm" onClick={handleOpenBatch} disabled={openMutation.isPending}>
                    {openMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
                    {openedCount === 0
                      ? `在浏览器打开本轮新作`
                      : `打开下一批（剩余 ${items.length - openedCount}）`}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">暂无新作结果，点击“检查更新”开始扫描</p>
              ) : (
                <div className="max-h-[620px] space-y-5 overflow-y-auto pr-1">
                  {grouped.map(([starName, list]) => (
                    <div key={starName} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold">{starName}</h3>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-primary">{list.length}</span>
                      </div>
                      <div className="space-y-1.5">
                        {list.map((item) => (
                          <div key={`${item.starName}-${item.imdbId}-${item.url}`} className="flex items-start gap-2 rounded-lg border px-3 py-2">
                            <div className="min-w-0 flex-1">
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="line-clamp-2 text-sm font-medium hover:text-primary hover:underline"
                              >
                                {item.title || item.imdbId || "未知标题"}
                              </a>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                {item.imdbId && <span className="font-mono">{item.imdbId}</span>}
                                {item.releaseDate && <span>{item.releaseDate}</span>}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {addOpen && <AddStarDialog onClose={() => setAddOpen(false)} />}
      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}
    </>
  )
}
