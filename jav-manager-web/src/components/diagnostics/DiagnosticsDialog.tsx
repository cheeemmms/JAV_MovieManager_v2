import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FolderSearch,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import {
  checkLibraryDiagnostics,
  useRunDiagnosticsRepair,
  type DiagnosticsRepairResult,
  type DiagnosticsReport,
} from "@/services/diagnosticsService"

interface DiagnosticsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function StatusBadge({ status }: { status: DiagnosticsReport["overallStatus"] }) {
  if (status === "healthy") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" />
        状态健康
      </span>
    )
  }
  if (status === "warning") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-600 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5" />
        发现可修复问题
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-3 py-1 text-xs font-medium text-destructive">
      <AlertCircle className="h-3.5 w-3.5" />
      存在异常需要修复
    </span>
  )
}

function EnvChip({ ok, label, detail }: { ok: boolean; label: string; detail?: string | null }) {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs"
      title={detail ?? undefined}
    >
      <span className="text-muted-foreground">{label}</span>
      <span className={ok ? "font-medium text-emerald-600 dark:text-emerald-400" : "font-medium text-amber-600 dark:text-amber-400"}>
        {ok ? "正常" : "需注意"}
      </span>
    </div>
  )
}

export function DiagnosticsDialog({ open, onOpenChange }: DiagnosticsDialogProps) {
  const [report, setReport] = useState<DiagnosticsReport | null>(null)
  const [repairResult, setRepairResult] = useState<DiagnosticsRepairResult | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState("")
  const [removeUnrecoverable, setRemoveUnrecoverable] = useState(false)
  const [expandedSection, setExpandedSection] = useState<string | null>(null)

  const repairMutation = useRunDiagnosticsRepair()

  const runCheck = useCallback(async () => {
    setChecking(true)
    setError("")
    try {
      const data = await checkLibraryDiagnostics()
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "排查失败，请确认后端服务正在运行")
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const load = async () => {
      setChecking(true)
      setError("")
      setRepairResult(null)
      try {
        const data = await checkLibraryDiagnostics()
        if (!cancelled) setReport(data)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "排查失败，请确认后端服务正在运行")
        }
      } finally {
        if (!cancelled) setChecking(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [open])

  const handleRepair = async () => {
    setError("")
    try {
      const result = await repairMutation.mutateAsync({
        fixDirectoryConfig: true,
        relocateBrokenVideos: true,
        importNewVideos: true,
        syncNfoMetadata: true,
        healImages: true,
        cleanOrphanMetadata: true,
        removeUnrecoverableMovies: removeUnrecoverable,
      })
      setRepairResult(result)
      setReport(result.afterReport)
      if (result.totalFixed > 0) {
        toast.success(`自动检修完成，共修复 ${result.totalFixed} 项问题`)
      } else {
        toast.success("检修完成，未发现需要自动修改的数据")
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "自动修复失败"
      setError(msg)
      toast.error(msg)
    }
  }

  const toggleSection = (key: string) => {
    setExpandedSection((prev) => (prev === key ? null : key))
  }

  const busy = checking || repairMutation.isPending
  const hasFixableIssues =
    (report?.issues.some((i) => i.autoFixable) ?? false) ||
    (removeUnrecoverable && (report?.summary.unrecoverableVideoCount ?? 0) > 0)

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DialogContent className="max-w-2xl max-h-[86vh] flex flex-col overflow-hidden p-0">
        <div className="px-6 pt-6 pb-4 border-b">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <DialogTitle className="flex items-center gap-2 text-lg">
                <Wrench className="h-5 w-5 text-primary" />
                系统自动检修与修复
              </DialogTitle>
              {report && !checking && <StatusBadge status={report.overallStatus} />}
            </div>
            <DialogDescription>
              自动排查「找不到视频位置」「新加视频未入库」「封面失效」「目录/盘符变动」等常见问题并一键自愈。
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {checking && !report && (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <p className="text-sm">正在全面检查影片目录、视频文件位置与数据库状态...</p>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {repairResult && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <Sparkles className="h-4 w-4" />
                  本次自动检修结果（耗时 {(repairResult.durationMs / 1000).toFixed(2)}s）
                </div>
                <span className="text-xs text-emerald-700/80 dark:text-emerald-300/80">
                  共修复 {repairResult.totalFixed} 项
                </span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {repairResult.directoryConfigFixed > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">目录配置修正 {repairResult.directoryConfigFixed}</span>
                )}
                {repairResult.videosRelocated > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">重定位视频 {repairResult.videosRelocated}</span>
                )}
                {repairResult.newVideosImported > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">新视频入库 {repairResult.newVideosImported}</span>
                )}
                {repairResult.metadataUpdated > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">元数据同步 {repairResult.metadataUpdated}</span>
                )}
                {repairResult.imagesHealed > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">封面路径修复 {repairResult.imagesHealed}</span>
                )}
                {repairResult.progressSynced > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">观看进度对齐 {repairResult.progressSynced}</span>
                )}
                {repairResult.orphanEntitiesRemoved > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">孤儿标签清理 {repairResult.orphanEntitiesRemoved}</span>
                )}
                {repairResult.unrecoverableMoviesRemoved > 0 && (
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5">失效影片清理 {repairResult.unrecoverableMoviesRemoved}</span>
                )}
              </div>
              {repairResult.actions.length > 0 && (
                <div className="max-h-36 overflow-y-auto space-y-1 pt-1 text-xs">
                  {repairResult.actions.map((act, idx) => (
                    <div key={`${act.category}-${idx}`} className="flex items-start gap-2 text-foreground/85">
                      <span className="mt-0.5 shrink-0 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                        {act.status === "fixed" ? "✓" : act.status === "skipped" ? "•" : "!"}
                      </span>
                      <span className="min-w-0 break-all">
                        <strong>{act.title}</strong>：{act.detail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {report && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">库内影片 / 磁盘视频</p>
                  <p className="mt-1 text-lg font-bold">
                    {report.summary.totalMoviesInDb}
                    <span className="text-xs font-normal text-muted-foreground"> / {report.summary.totalVideosOnDisk}</span>
                  </p>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">视频路径失效</p>
                  <p className={`mt-1 text-lg font-bold ${report.summary.brokenVideoCount > 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {report.summary.brokenVideoCount}
                    {report.summary.relocatableVideoCount > 0 && (
                      <span className="ml-1 text-xs font-normal text-amber-600 dark:text-amber-400">
                        (可寻回 {report.summary.relocatableVideoCount})
                      </span>
                    )}
                  </p>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">未入库新视频</p>
                  <p className={`mt-1 text-lg font-bold ${report.summary.unindexedVideoCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {report.summary.unindexedVideoCount}
                  </p>
                </div>
                <div className="rounded-xl border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">封面/元数据待修</p>
                  <p className={`mt-1 text-lg font-bold ${(report.summary.brokenImageCount + report.summary.staleNfoCount) > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {report.summary.brokenImageCount + report.summary.staleNfoCount}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <FolderSearch className="h-3.5 w-3.5" />
                  诊断清单（{report.issues.length} 项）
                </h3>
                {report.issues.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    所有影片路径、新视频入库状态、封面图片与数据库完整性均正常。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.issues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`rounded-xl border p-3 text-sm ${
                          issue.severity === "error"
                            ? "border-destructive/30 bg-destructive/5"
                            : issue.severity === "warning"
                              ? "border-amber-500/30 bg-amber-500/5"
                              : "border-border bg-muted/20"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium flex items-center gap-1.5">
                              {issue.severity === "error" ? (
                                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                              )}
                              <span>{issue.title}</span>
                              {issue.count > 0 && (
                                <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-mono">
                                  {issue.count}
                                </span>
                              )}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">{issue.description}</p>
                          </div>
                          {issue.autoFixable && (
                            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                              可自动修复
                            </span>
                          )}
                        </div>
                        {issue.samples.length > 0 && (
                          <div className="mt-2 space-y-0.5 rounded-lg bg-background/60 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                            {issue.samples.slice(0, 5).map((s, idx) => (
                              <p key={idx} className="truncate" title={s}>{s}</p>
                            ))}
                            {issue.samples.length > 5 && (
                              <p className="text-[10px]">…等共 {issue.count} 项</p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {report.brokenMovies.length > 0 && (
                <div className="rounded-xl border">
                  <button
                    type="button"
                    onClick={() => toggleSection("broken")}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium hover:bg-muted/40"
                  >
                    <span>失效视频路径明细（{report.brokenMovies.length}）</span>
                    {expandedSection === "broken" ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  {expandedSection === "broken" && (
                    <div className="max-h-44 overflow-y-auto border-t divide-y text-xs">
                      {report.brokenMovies.map((item) => (
                        <div key={item.imdbId} className="px-3.5 py-2 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold">{item.imdbId}</span>
                            <span className={item.canRelocate ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}>
                              {item.canRelocate ? "已找到新位置" : "磁盘未找到"}
                            </span>
                          </div>
                          <p className="truncate text-muted-foreground" title={item.storedPath}>旧：{item.storedPath}</p>
                          {item.suggestedPath && (
                            <p className="truncate text-emerald-600 dark:text-emerald-400" title={item.suggestedPath}>
                              新：{item.suggestedPath}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {report.unindexedVideos.length > 0 && (
                <div className="rounded-xl border">
                  <button
                    type="button"
                    onClick={() => toggleSection("unindexed")}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium hover:bg-muted/40"
                  >
                    <span>待入库新视频明细（{report.unindexedVideos.length}）</span>
                    {expandedSection === "unindexed" ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  {expandedSection === "unindexed" && (
                    <div className="max-h-44 overflow-y-auto border-t divide-y text-xs">
                      {report.unindexedVideos.map((item) => (
                        <div key={`${item.imdbId}-${item.filePath}`} className="px-3.5 py-2 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold">{item.imdbId}</span>
                            <span className="text-muted-foreground">{item.hasNfo ? "含 NFO" : "无 NFO"}</span>
                          </div>
                          <p className="truncate text-muted-foreground" title={item.filePath}>{item.filePath}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <Separator />

              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <HardDrive className="h-3.5 w-3.5" />
                  目录与运行环境
                </h3>
                {report.directories.length > 0 && (
                  <div className="space-y-1.5">
                    {report.directories.map((d, i) => (
                      <div key={i} className="rounded-lg border bg-muted/20 px-3 py-2 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono truncate" title={d.normalizedPath || d.rawPath}>
                            {d.normalizedPath || d.rawPath}
                          </span>
                          <span className={d.exists && d.accessible ? "shrink-0 text-emerald-600 dark:text-emerald-400" : "shrink-0 text-destructive"}>
                            {d.exists && d.accessible ? `可用 · ${d.videoCount} 个视频` : "不可用"}
                          </span>
                        </div>
                        {d.issue && <p className="text-amber-600 dark:text-amber-400">{d.issue}</p>}
                        {d.suggestedReplacementPath && (
                          <p className="text-emerald-600 dark:text-emerald-400">
                            检测到盘符变更，可自动切换为：{d.suggestedReplacementPath}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <EnvChip ok={report.environment.databaseOk} label="SQLite 数据库" detail={report.environment.databaseIntegrity} />
                  <EnvChip ok={report.environment.ffmpegAvailable} label="FFmpeg 缩略图" detail={report.environment.ffmpegPath ?? "未检测到 FFmpeg"} />
                  <EnvChip ok={report.environment.pythonRuntimeAvailable} label="便携刮削引擎" />
                  <EnvChip
                    ok={!report.environment.actorPhotoDirectoryConfigured || report.environment.actorPhotoDirectoryExists}
                    label="演员头像目录"
                  />
                  <EnvChip
                    ok={report.environment.javspLibraryDirValid}
                    label="JavSP 落盘配置"
                    detail={report.environment.javspLibraryIssue}
                  />
                </div>
              </div>

              {report.summary.unrecoverableVideoCount > 0 && (
                <label className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                    checked={removeUnrecoverable}
                    onChange={(e) => setRemoveUnrecoverable(e.target.checked)}
                    disabled={busy}
                  />
                  <span>
                    <strong>清理无法找回的失效影片记录（{report.summary.unrecoverableVideoCount} 部）</strong>
                    <span className="block text-muted-foreground mt-0.5">
                      默认不勾选以防止移动硬盘未挂载时误删；仅在确认这些文件已从硬盘永久删除且所有片库目录正常挂载时勾选。观影片单快照会永久保留。
                    </span>
                  </span>
                </label>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-6 py-3.5">
          <Button type="button" variant="outline" size="sm" onClick={runCheck} disabled={busy}>
            {checking ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1.5 h-4 w-4" />}
            重新排查
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={busy}>
              关闭
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleRepair}
              disabled={busy || !report}
              variant={hasFixableIssues ? "default" : "secondary"}
            >
              {repairMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  自动检修修复中...
                </>
              ) : (
                <>
                  <Wrench className="mr-1.5 h-4 w-4" />
                  一键排查并修复
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
