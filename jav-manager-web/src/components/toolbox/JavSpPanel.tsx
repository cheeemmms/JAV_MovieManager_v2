import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ClipboardCopy, Eraser, FolderSearch, Loader2, Play, Settings2, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useSettings } from "@/services/settingsService"
import {
  previewJavsp,
  runJavsp,
  stopJavsp,
  useJavspRunner,
  useJavspSettings,
  useSaveJavspSettings,
  type JavspLogEntry,
  type JavspSettings,
  type JavspState,
} from "@/services/toolboxService"

const NORMAL_CRAWLERS = [
  { value: "javbus", label: "javbus" },
  { value: "javdb", label: "javdb" },
  { value: "javlib", label: "javlib（需过 CF）" },
  { value: "mgstage", label: "mgstage" },
  { value: "prestige", label: "prestige" },
  { value: "jav321", label: "jav321" },
  { value: "avsox", label: "avsox" },
  { value: "avwiki", label: "avwiki" },
  { value: "airav", label: "airav（已失效）" },
]

const FC2_CRAWLERS = [
  { value: "fc2", label: "fc2" },
  { value: "javdb", label: "javdb" },
  { value: "avsox", label: "avsox" },
  { value: "javmenu", label: "javmenu" },
  { value: "fc2ppvdb", label: "fc2ppvdb" },
]

const CID_CRAWLERS = [{ value: "fanza", label: "fanza" }]

const STATUS_LABEL: Record<string, string> = {
  idle: "空闲",
  running: "运行中",
  done: "完成",
  stopped: "已停止",
  failed: "失败",
}

function CrawlerPicker({
  title,
  options,
  selected,
  onChange,
}: {
  title: string
  options: { value: string; label: string }[]
  selected: string[]
  onChange: (values: string[]) => void
}) {
  const toggle = (value: string) => {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = selected.includes(opt.value)
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function JavspRunPanel({
  initialDirectory,
  settings,
  libraryDirectory,
  state,
  logs,
  resetLogs,
  refresh,
}: {
  initialDirectory: string
  settings: JavspSettings
  libraryDirectory: string
  state: JavspState | null
  logs: JavspLogEntry[]
  resetLogs: () => void
  refresh: () => Promise<void>
}) {
  const [directory, setDirectory] = useState(initialDirectory)
  const saveSettingsMutation = useSaveJavspSettings()
  const [force, setForce] = useState(false)
  const [preview, setPreview] = useState<{ total: number; missingNfo: number } | null>(null)
  const [previewError, setPreviewError] = useState("")
  const [previewing, setPreviewing] = useState(false)
  const [starting, setStarting] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [autoScroll, setAutoScroll] = useState(true)
  const logRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (autoScroll && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [logs, autoScroll])

  const running = state?.status === "running"
  const percent = state && state.total > 0 ? Math.round((state.current / state.total) * 100) : 0

  const persistScanDirectory = async (value: string) => {
    const trimmed = value.trim()
    if (trimmed === (settings.scanDirectory || "").trim()) return
    try {
      await saveSettingsMutation.mutateAsync({ ...settings, scanDirectory: trimmed })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存扫描目录失败")
    }
  }

  const handlePreview = async () => {
    if (!directory.trim()) {
      toast.error("请填写扫描目录")
      return
    }
    await persistScanDirectory(directory)
    setPreviewing(true)
    setPreview(null)
    setPreviewError("")
    try {
      setPreview(await previewJavsp(directory.trim()))
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "目录验证失败")
    } finally {
      setPreviewing(false)
    }
  }

  const handleRun = async () => {
    if (!directory.trim()) {
      toast.error("请填写扫描目录")
      return
    }
    await persistScanDirectory(directory)
    setStarting(true)
    try {
      await runJavsp(directory.trim(), force)
      resetLogs()
      await refresh()
      toast.success("已开始刮削")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "启动失败")
    } finally {
      setStarting(false)
    }
  }

  const handleStop = async () => {
    setStopping(true)
    try {
      await stopJavsp()
      await refresh()
      toast.success("已发送停止请求")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "停止失败")
    } finally {
      setStopping(false)
    }
  }

  const handleCopyLogs = async () => {
    if (logs.length === 0) return
    try {
      await navigator.clipboard.writeText(
        logs.map((l) => `[${l.time}] ${l.level.toUpperCase()} ${l.message}`).join("\n")
      )
      toast.success("日志已复制")
    } catch {
      toast.error("复制失败")
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">指定目录刮削</CardTitle>
          <CardDescription>
            扫描目录下的视频并刮削元数据；完成后移动到落盘目录并自动入库（按设置写入 NFO/图片）。使用内置引擎，无需手动配置 Python。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[260px] flex-1 space-y-1.5">
              <label htmlFor="javspDirectory" className="text-xs font-medium text-muted-foreground">扫描目录</label>
              <Input
                id="javspDirectory"
                placeholder="填写待刮削文件所在目录"
                value={directory}
                onChange={(e) => { setDirectory(e.target.value); setPreview(null); setPreviewError("") }}
                onBlur={() => { void persistScanDirectory(directory) }}
                disabled={running}
              />
            </div>
            <Button variant="outline" onClick={handlePreview} disabled={running || previewing}>
              {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderSearch className="h-4 w-4" />}
              验证目录
            </Button>
            <Button onClick={handleRun} disabled={running || starting}>
              {starting || running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {running ? "刮削中..." : "开始刮削"}
            </Button>
            {running && (
              <Button variant="outline" onClick={handleStop} disabled={stopping}>
                <Square className="h-3.5 w-3.5" />
                停止
              </Button>
            )}
          </div>

          {preview && (
            <p className="rounded-xl border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              目录验证：发现 <span className="font-semibold text-foreground">{preview.total}</span> 个视频，
              其中 <span className="font-semibold text-foreground">{preview.missingNfo}</span> 个缺少 NFO。
            </p>
          )}
          {previewError && (
            <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {previewError}
            </p>
          )}
          {libraryDirectory && (
            <p className="text-xs text-muted-foreground">
              刮削完成后移动到落盘目录：<span className="font-mono">{libraryDirectory}</span>，并自动入库。
            </p>
          )}

          <label className="flex w-fit items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--primary)]"
              checked={force}
              onChange={(e) => setForce(e.target.checked)}
              disabled={running}
            />
            覆盖已有 NFO（重新刮削）
          </label>

          {state && state.status !== "idle" && (
            <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2">
                  {running && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                  状态：{STATUS_LABEL[state.status] ?? state.status}
                  {state.total > 0 && (
                    <span className="text-muted-foreground">· {state.current} / {state.total}</span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground">
                  成功 {state.ok} · 跳过 {state.skipped} · 失败 {state.failed}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
              </div>
              {state.currentLabel && running && (
                <p className="text-xs text-muted-foreground">当前：{state.currentLabel}</p>
              )}
              {state.error && <p className="text-xs text-destructive">{state.error}</p>}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">日志输出</CardTitle>
              <CardDescription className="mt-1">引擎实时日志（{logs.length} 行）</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-[var(--primary)]"
                  checked={autoScroll}
                  onChange={(e) => setAutoScroll(e.target.checked)}
                />
                自动滚动
              </label>
              <Button size="sm" variant="outline" onClick={handleCopyLogs} disabled={logs.length === 0}>
                <ClipboardCopy className="h-3.5 w-3.5" />
                复制日志
              </Button>
              <Button size="sm" variant="outline" onClick={resetLogs} disabled={logs.length === 0}>
                <Eraser className="h-3.5 w-3.5" />
                清空视图
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div
            ref={logRef}
            className="h-72 overflow-y-auto rounded-xl bg-[#0b0b0c] p-3 font-mono text-xs leading-relaxed text-white/80"
          >
            {logs.length === 0 ? (
              <p className="text-white/30">暂无日志</p>
            ) : (
              logs.map((line) => (
                <div key={line.seq} className="whitespace-pre-wrap break-all">
                  <span className="text-white/30">[{line.time}]</span>{" "}
                  <span
                    className={
                      line.level === "error"
                        ? "text-red-400"
                        : line.level === "warn"
                          ? "text-amber-300"
                          : line.level === "success"
                            ? "text-emerald-400"
                            : line.level === "debug"
                              ? "text-white/35"
                              : "text-white/75"
                    }
                  >
                    {line.level.toUpperCase()}
                  </span>{" "}
                  <span className={line.level === "debug" ? "text-white/40" : ""}>{line.message}</span>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">结果列表</CardTitle>
          <CardDescription>共 {state?.results.length ?? 0} 条</CardDescription>
        </CardHeader>
        <CardContent>
          {!state || state.results.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">暂无刮削结果</p>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-xl border">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 bg-muted/80 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">番号</th>
                    <th className="px-3 py-2 font-medium">标题</th>
                    <th className="px-3 py-2 font-medium">状态</th>
                    <th className="px-3 py-2 font-medium">说明</th>
                  </tr>
                </thead>
                <tbody>
                  {state.results.map((r, i) => (
                    <tr key={`${r.imdbId}-${i}`} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{r.imdbId}</td>
                      <td className="max-w-[360px] truncate px-3 py-2 text-xs" title={r.title}>{r.title || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs">
                        <span
                          className={
                            r.status === "ok"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : r.status === "skipped"
                                ? "text-muted-foreground"
                                : "text-destructive"
                          }
                        >
                          {r.status === "ok" ? "成功" : r.status === "skipped" ? "跳过" : "失败"}
                        </span>
                      </td>
                      <td className="max-w-[280px] truncate px-3 py-2 text-xs text-muted-foreground" title={r.error}>
                        {r.error || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}

function JavspSettingsForm({ initial, movieDirectory }: { initial: JavspSettings; movieDirectory: string }) {
  const [form, setForm] = useState<JavspSettings>({
    ...initial,
    libraryDirectory: initial.libraryDirectory || movieDirectory,
  })
  const saveMutation = useSaveJavspSettings()

  const updateForm = <K extends keyof JavspSettings>(key: K, value: JavspSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSaveSettings = async () => {
    try {
      await saveMutation.mutateAsync(form)
      toast.success("JavSP 设置已保存")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存失败")
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">网络</CardTitle>
          <CardDescription>抓取站点通常需要代理；支持 http / socks5 地址</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="javspProxyUrl" className="text-sm font-medium">代理地址</label>
            <Input
              id="javspProxyUrl"
              placeholder="例如 http://127.0.0.1:7897（留空直连）"
              value={form.proxyUrl}
              onChange={(e) => updateForm("proxyUrl", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">超时（秒）</label>
              <Input
                type="number"
                min={1}
                max={120}
                value={form.timeoutSeconds}
                onChange={(e) => updateForm("timeoutSeconds", Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">重试次数</label>
              <Input
                type="number"
                min={0}
                max={10}
                value={form.retry}
                onChange={(e) => updateForm("retry", Number(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">间隔（秒）</label>
              <Input
                type="number"
                min={0}
                max={60}
                value={form.sleepSeconds}
                onChange={(e) => updateForm("sleepSeconds", Number(e.target.value) || 0)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">目录与刮削行为</CardTitle>
          <CardDescription>扫描目录、落盘目录与刮削策略</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="javspScanDir" className="text-sm font-medium">扫描目录</label>
            <Input
              id="javspScanDir"
              placeholder="待刮削文件所在目录（默认留空）"
              value={form.scanDirectory}
              onChange={(e) => updateForm("scanDirectory", e.target.value)}
            />
            <p className="text-xs text-muted-foreground">下载/待整理文件的目录；在运行页填写后也会自动保存。</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="javspLibraryDir" className="text-sm font-medium">落盘目录</label>
            <Input
              id="javspLibraryDir"
              placeholder="默认使用设置页的影片目录"
              value={form.libraryDirectory}
              onChange={(e) => updateForm("libraryDirectory", e.target.value)}
            />
            <p className="text-xs text-muted-foreground">刮削完成后移动到此目录并自动入库；默认跟随设置页的影片目录。</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={form.hardworking}
                onChange={(e) => updateForm("hardworking", e.target.checked)}
              />
              更努力地抓取（更全但更慢）
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={form.downloadImages}
                onChange={(e) => updateForm("downloadImages", e.target.checked)}
              />
              下载封面/背景图
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={form.highresCover}
                onChange={(e) => updateForm("highresCover", e.target.checked)}
              />
              优先高清封面
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={form.writeNfo}
                onChange={(e) => updateForm("writeNfo", e.target.checked)}
              />
              写入 NFO 文件
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--primary)]"
                checked={form.normalizeActressName}
                onChange={(e) => updateForm("normalizeActressName", e.target.checked)}
              />
              统一女优艺名
            </label>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">抓取源</CardTitle>
          <CardDescription>点击选择或取消抓取站点；至少保留一个</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <CrawlerPicker
            title="普通影片（normal）"
            options={NORMAL_CRAWLERS}
            selected={form.normalCrawlers}
            onChange={(v) => updateForm("normalCrawlers", v)}
          />
          <Separator />
          <CrawlerPicker
            title="FC2（fc2）"
            options={FC2_CRAWLERS}
            selected={form.fc2Crawlers}
            onChange={(v) => updateForm("fc2Crawlers", v)}
          />
          <Separator />
          <CrawlerPicker
            title="CID（cid）"
            options={CID_CRAWLERS}
            selected={form.cidCrawlers}
            onChange={(v) => updateForm("cidCrawlers", v)}
          />
          <div className="flex justify-end pt-2">
            <Button onClick={handleSaveSettings} disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              保存 JavSP 设置
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function JavSpPanel() {
  const [tab, setTab] = useState<"run" | "settings">("run")
  const { data: settings, isLoading, isError } = useJavspSettings()
  const { data: appSettings, isError: appSettingsError } = useSettings()
  const { state, logs, resetLogs, refresh } = useJavspRunner()

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-full bg-muted p-1">
        <button
          type="button"
          onClick={() => setTab("run")}
          className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === "run" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Play className="h-3.5 w-3.5" />
          运行
        </button>
        <button
          type="button"
          onClick={() => setTab("settings")}
          className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            tab === "settings" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Settings2 className="h-3.5 w-3.5" />
          设置
        </button>
      </div>

      {isLoading || (!settings && !isError) || (!appSettings && !appSettingsError) ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          加载 JavSP 配置...
        </div>
      ) : isError || !settings ? (
        <p className="py-10 text-sm text-destructive">JavSP 设置加载失败</p>
      ) : tab === "run" ? (
        <JavspRunPanel
          initialDirectory={settings.scanDirectory || ""}
          settings={settings}
          libraryDirectory={settings.libraryDirectory || appSettings?.MovieDirectory || ""}
          state={state}
          logs={logs}
          resetLogs={resetLogs}
          refresh={refresh}
        />
      ) : (
        <JavspSettingsForm initial={settings} movieDirectory={appSettings?.MovieDirectory || ""} />
      )}
    </div>
  )
}
