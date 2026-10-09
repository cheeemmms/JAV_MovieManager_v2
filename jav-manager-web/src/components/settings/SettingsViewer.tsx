import { useEffect, useState, useRef } from "react"
import { useForm, Controller } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ScanLine, Save, Loader2, AlertTriangle, RefreshCw, Copy, X, Shield, Wifi, Globe, Key, Trash2, FolderOpen, Image, Calendar, Clapperboard, Users, RotateCcw, PlayCircle, Download, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useSettings, useSaveSettings, useTriggerScan, useSyncActorAvatars, useRunJavSp, useJavSpProgress, type ActorAvatarSyncResult } from "@/services/settingsService"
import {
  getAuthStatus,
  setPasswordViaSettings,
  getNetworkInfo,
  getSessions,
  revokeSession,
  revokeAllSessions,
} from "@/services/authService"

const settingsSchema = z.object({
  movieDirectory: z.string().min(1, "请填写影片目录"),
  actorPhotoDirectory: z.string().optional(),
  dateRange: z.number().min(-1),
  scrapeActorInfo: z.boolean(),
  forceUpdate: z.boolean(),
  previewGenerationEnabled: z.boolean(),
  scanNoMetadataMovies: z.boolean(),
  javspEnabled: z.boolean(),
  javspProxyPort: z.string().optional(),
  javspScanDirectory: z.string().optional(),
  javspPythonPath: z.string().optional(),
  javspCrawlers: z.string().optional(),
})

type SettingsForm = z.infer<typeof settingsSchema>

export function SettingsViewer() {
  const { data: settings, isLoading, isError, error, refetch } = useSettings()
  const saveMutation = useSaveSettings()
  const scanMutation = useTriggerScan()
  const avatarSyncMutation = useSyncActorAvatars()
  const javspRunMutation = useRunJavSp()
  const javspProgress = useJavSpProgress()
  const [avatarSyncResult, setAvatarSyncResult] = useState<ActorAvatarSyncResult | null>(null)
  const [loadingTimedOut, setLoadingTimedOut] = useState(false)
  const loadingStartRef = useRef(0)
  const hasInitRef = useRef(false)

  const {
    register,
    handleSubmit,
    reset,
    control,
    getValues,
    formState: { errors, isDirty },
  } = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      movieDirectory: "",
      actorPhotoDirectory: "",
      dateRange: -1,
      scrapeActorInfo: false,
      forceUpdate: false,
      previewGenerationEnabled: true,
      scanNoMetadataMovies: true,
      javspEnabled: false,
      javspProxyPort: "",
      javspScanDirectory: "",
      javspPythonPath: "",
      javspCrawlers: "",
    },
  })

  useEffect(() => {
    if (isLoading) {
      loadingStartRef.current = Date.now()
    }
  }, [isLoading])

  useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setLoadingTimedOut(true), 8000)
    return () => clearTimeout(timer)
  }, [isLoading])

  useEffect(() => {
    if (settings && !hasInitRef.current) {
      hasInitRef.current = true
      reset({
        movieDirectory: settings.MovieDirectory || "",
        actorPhotoDirectory: settings.ActorPhotoDirectory || "",
        dateRange: Number(settings.ScanDateRange) || -1,
        scrapeActorInfo: settings.ScanScrapeActorInfo === "true",
        forceUpdate: settings.ScanForceUpdate === "true",
        previewGenerationEnabled: settings.PreviewGenerationEnabled !== "false",
        scanNoMetadataMovies: settings.ScanNoMetadataMovies !== "false",
        javspEnabled: settings["JavSP:Enabled"] === "true",
        javspProxyPort: settings["JavSP:ProxyPort"] || "",
        javspScanDirectory: settings["JavSP:ScanDirectory"] || "",
        javspPythonPath: settings["JavSP:PythonPath"] || "",
        javspCrawlers: settings["JavSP:CrawlerSelection"] || "",
      })
    }
  }, [settings, reset])

  const onSubmit = async (data: SettingsForm) => {
    try {
      await saveMutation.mutateAsync({
        MovieDirectory: data.movieDirectory,
        ActorPhotoDirectory: data.actorPhotoDirectory || "",
        ScanDateRange: String(data.dateRange),
        ScanScrapeActorInfo: String(data.scrapeActorInfo),
        ScanForceUpdate: String(data.forceUpdate),
        PreviewGenerationEnabled: String(data.previewGenerationEnabled),
        ScanNoMetadataMovies: String(data.scanNoMetadataMovies),
        "JavSP:Enabled": String(data.javspEnabled),
        "JavSP:ProxyPort": data.javspProxyPort || "",
        "JavSP:ScanDirectory": data.javspScanDirectory || "",
        "JavSP:PythonPath": data.javspPythonPath || "",
        "JavSP:CrawlerSelection": data.javspCrawlers || "",
      })
      reset(data)
      toast.success("设置已保存")
    } catch {
      toast.error("设置保存失败")
    }
  }

  const handleScan = async () => {
    const data = getValues()
    try {
      const result = await scanMutation.mutateAsync({
        directory: data.movieDirectory,
        dateRange: data.dateRange,
        scrapeActorInfo: data.scrapeActorInfo,
        forceUpdate: data.forceUpdate,
      })
      toast.success(`扫描完成：发现 ${result.scanned} 部（共 ${result.total} 部）`)
    } catch {
      toast.error("扫描失败，请检查目录路径后重试")
    }
  }

  const handleSyncAvatars = async () => {
    try {
      const result = await avatarSyncMutation.mutateAsync()
      setAvatarSyncResult(result)
      if (result.error) {
        toast.error(`头像同步失败：${result.error}`)
      } else {
        toast.success(
          `头像已更新 — 新增 ${result.downloaded}，未变化 ${result.unchanged}，移除 ${result.deleted}，未匹配 ${result.notMatched}` +
          (result.errors > 0 ? `（${result.errors} 个错误）` : "")
        )
      }
    } catch {
      toast.error("头像同步失败，请检查演员照片目录与网络连接")
    }
  }

  const handleRunJavSp = async () => {
    try {
      await javspRunMutation.mutateAsync()
      toast.success("JavSP 刮削已启动，可在下方查看进度")
    } catch {
      toast.error("启动失败：请确认已在上方开启 JavSP 且填写了有效目录")
    }
  }

  if (isLoading && !loadingTimedOut) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (isLoading && loadingTimedOut) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <AlertTriangle className="h-8 w-8 text-amber-500" />
          <p className="text-muted-foreground">加载时间比预期长</p>
          <Button variant="outline" onClick={() => { setLoadingTimedOut(false); refetch(); }}>
            <RefreshCw className="mr-2 h-4 w-4" />
            重试
          </Button>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <p className="text-muted-foreground">
            {error instanceof Error ? error.message : "设置加载失败"}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            重试
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-8">
        <span className="text-eyebrow">配置</span>
        <h1 className="mt-1 text-2xl font-bold">设置</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          配置影片库与扫描选项
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5" />
                影片库
              </CardTitle>
              <CardDescription>
                配置影片目录与演员照片目录
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-3">
                  <label htmlFor="movieDirectory" className="text-sm font-medium flex items-center gap-2">
                    <FolderOpen className="h-4 w-4" />
                    影片目录
                  </label>
                  <Input
                    id="movieDirectory"
                    placeholder="例如 D:\Movies\JAV"
                    className="h-11"
                    {...register("movieDirectory")}
                  />
                  {errors.movieDirectory && (
                    <p className="text-sm text-destructive">{errors.movieDirectory.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    包含 .nfo 元数据影片文件夹的根目录
                  </p>
                </div>

                <div className="space-y-3">
                  <label htmlFor="actorPhotoDirectory" className="text-sm font-medium flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    演员照片目录
                  </label>
                  <Input
                    id="actorPhotoDirectory"
                    placeholder="例如 D:\Photos\Actors"
                    className="h-11"
                    {...register("actorPhotoDirectory")}
                  />
                  <p className="text-xs text-muted-foreground">
                    存放以「演员名.jpg」命名的演员照片的目录
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    <h3 className="text-sm font-semibold">自动维护演员头像</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    从社区 gfriends 仓库下载缺失的头像，并清理已不在片库中的演员照片。仅供本地使用。
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSyncAvatars}
                    disabled={avatarSyncMutation.isPending}
                    className="flex items-center gap-2"
                  >
                    {avatarSyncMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        更新中…
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        更新头像
                      </>
                    )}
                  </Button>
                  {avatarSyncResult && !avatarSyncResult.error && (
                    <p className="text-xs text-muted-foreground">
                      新增 {avatarSyncResult.downloaded} · 未变化 {avatarSyncResult.unchanged} ·
                      移除 {avatarSyncResult.deleted} · 未匹配 {avatarSyncResult.notMatched}
                      {avatarSyncResult.errors > 0 && ` · 错误 ${avatarSyncResult.errors}`}
                      {avatarSyncResult.notMatchedList.length > 0 && (
                        <>
                          <br />
                          <span className="inline-flex items-center gap-1">
                            <Info className="h-3 w-3" />
                            未匹配：{avatarSyncResult.notMatchedList.slice(0, 10).join("、")}
                            {avatarSyncResult.notMatchedList.length > 10 && "…"}
                          </span>
                        </>
                      )}
                    </p>
                  )}
                </div>

                <Separator />

                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      扫描选项
                    </h3>

                    <div className="space-y-3">
                      <div className="space-y-2">
                        <label htmlFor="dateRange" className="text-sm font-medium">
                          时间范围筛选
                        </label>
                        <Controller
                          name="dateRange"
                          control={control}
                          render={({ field }) => (
                            <select
                              id="dateRange"
                              className="flex h-11 w-full rounded-full border border-input bg-background px-4 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              value={field.value}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            >
                              <option value={-1}>全部时间</option>
                              <option value={1}>今天</option>
                              <option value={7}>近 7 天</option>
                              <option value={30}>近 30 天</option>
                              <option value={90}>近 90 天</option>
                            </select>
                          )}
                        />
                        <p className="text-xs text-muted-foreground">
                          仅扫描该时间范围内修改过的影片文件
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-2">
                          <Controller
                            name="scrapeActorInfo"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                id="scrapeActorInfo"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            )}
                          />
                          <label htmlFor="scrapeActorInfo" className="text-sm font-medium cursor-pointer">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              刮削演员信息
                            </span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <Controller
                            name="forceUpdate"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                id="forceUpdate"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            )}
                          />
                          <label htmlFor="forceUpdate" className="text-sm font-medium cursor-pointer">
                            <span className="flex items-center gap-1">
                              <RotateCcw className="h-3 w-3" />
                              强制更新
                            </span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <Controller
                            name="scanNoMetadataMovies"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                id="scanNoMetadataMovies"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            )}
                          />
                          <label htmlFor="scanNoMetadataMovies" className="text-sm font-medium cursor-pointer">
                            <span className="flex items-center gap-1">
                              <FolderOpen className="h-3 w-3" />
                              扫描无 NFO 影片（含 FC2）
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <PlayCircle className="h-4 w-4" />
                      播放
                    </h3>
                    <div className="flex items-center gap-2">
                      <Controller
                        name="previewGenerationEnabled"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            id="previewGenerationEnabled"
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        )}
                      />
                      <label htmlFor="previewGenerationEnabled" className="text-sm font-medium cursor-pointer">
                        生成进度条预览缩略图
                      </label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      播放视频时自动生成悬停预览缩略图。
                      配置较低的机器可关闭以降低 CPU 占用。
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-4">
                  <Button
                    type="button"
                    variant="default"
                    onClick={handleScan}
                    disabled={scanMutation.isPending}
                    className="flex items-center gap-2"
                  >
                    {scanMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        扫描中...
                      </>
                    ) : (
                      <>
                        <ScanLine className="h-4 w-4" />
                        开始扫描
                      </>
                    )}
                  </Button>

                  <Button
                    type="submit"
                    variant="outline"
                    disabled={saveMutation.isPending || !isDirty}
                    className="flex items-center gap-2"
                  >
                    {saveMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        保存中...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        保存设置
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clapperboard className="h-5 w-5" />
                JavSP 刮削
              </CardTitle>
              <CardDescription>
                使用内置的开源刮削器补全影片元数据（标题 / 剧情 / 类型 / 封面）
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-5">
                <div className="flex items-center gap-2">
                  <Controller
                    name="javspEnabled"
                    control={control}
                    render={({ field }) => (
                      <Checkbox
                        id="javspEnabled"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                  <label htmlFor="javspEnabled" className="text-sm font-medium cursor-pointer">
                    启用 JavSP 刮削
                  </label>
                </div>

                <div className="space-y-3">
                  <label htmlFor="javspProxyPort" className="text-sm font-medium flex items-center gap-2">
                    <Wifi className="h-4 w-4" />
                    代理端口
                  </label>
                  <Input
                    id="javspProxyPort"
                    placeholder="例如 7892（留空则直连）"
                    className="h-11"
                    {...register("javspProxyPort")}
                  />
                  <p className="text-xs text-muted-foreground">
                    刮削站点通常需代理；留空则不使用代理。将经子进程环境变量注入。
                  </p>
                </div>

                <div className="space-y-3">
                  <label htmlFor="javspScanDirectory" className="text-sm font-medium flex items-center gap-2">
                    <FolderOpen className="h-4 w-4" />
                    扫描目录
                  </label>
                  <Input
                    id="javspScanDirectory"
                    placeholder={getValues("movieDirectory") || "默认复用影片目录"}
                    className="h-11"
                    {...register("javspScanDirectory")}
                  />
                  <p className="text-xs text-muted-foreground">
                    留空则复用上方「影片目录」。JavSP v1 仅扫描首个目录。
                  </p>
                </div>

                <div className="space-y-3">
                  <label htmlFor="javspPythonPath" className="text-sm font-medium flex items-center gap-2">
                    <PlayCircle className="h-4 w-4" />
                    Python 解释器路径
                  </label>
                  <Input
                    id="javspPythonPath"
                    placeholder="默认 Scraper/JavSP/.venv/Scripts/python.exe"
                    className="h-11"
                    {...register("javspPythonPath")}
                  />
                  <p className="text-xs text-muted-foreground">
                    需 Python 3.10–3.12。留空使用内置 venv。
                  </p>
                </div>

                <div className="space-y-3">
                  <label htmlFor="javspCrawlers" className="text-sm font-medium flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    抓取器选择
                  </label>
                  <Input
                    id="javspCrawlers"
                    placeholder="留空用默认；逗号分隔，如 javbus,javdb,javlib"
                    className="h-11"
                    {...register("javspCrawlers")}
                  />
                  <p className="text-xs text-muted-foreground">
                    不填则使用内置默认抓取器组合。
                  </p>
                </div>

                <Separator />

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="default"
                    onClick={handleRunJavSp}
                    disabled={javspRunMutation.isPending || javspProgress.data?.status === "running"}
                    className="flex items-center gap-2"
                  >
                    {javspRunMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        启动中…
                      </>
                    ) : javspProgress.data?.status === "running" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        刮削中…
                      </>
                    ) : (
                      <>
                        <Clapperboard className="h-4 w-4" />
                        运行刮削
                      </>
                    )}
                  </Button>

                  {javspProgress.data && javspProgress.data.status !== "idle" && (
                    <span className="text-xs text-muted-foreground">
                      状态：
                      {javspProgress.data.status === "running"
                        ? "进行中"
                        : javspProgress.data.status === "done"
                          ? "完成"
                          : javspProgress.data.status === "failed"
                            ? "失败"
                            : javspProgress.data.status}
                      {(javspProgress.data.status === "done" || javspProgress.data.status === "failed") && (
                        <>
                          {" · "}成功 {javspProgress.data.ok} · 跳过 {javspProgress.data.skipped} · 失败 {javspProgress.data.failed} / 共 {javspProgress.data.total}
                        </>
                      )}
                      {javspProgress.data.error ? <> · {javspProgress.data.error}</> : null}
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                远程访问
              </CardTitle>
              <CardDescription>
                从其他设备访问片库
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RemoteAccessPanel />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function RemoteAccessPanel() {
  const qc = useQueryClient()
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["auth", "status"],
    queryFn: getAuthStatus,
    refetchInterval: 30_000,
  })
  const { data: networkInfo, isLoading: networkLoading } = useQuery({
    queryKey: ["settings", "network-info"],
    queryFn: getNetworkInfo,
    refetchInterval: 60_000,
  })
  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["settings", "sessions"],
    queryFn: getSessions,
    refetchInterval: 10_000,
  })

  const [password, setPassword] = useState("")
  const [passwordConfirm, setPasswordConfirm] = useState("")
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [, setCopiedIp] = useState("")

  const handleSetPassword = async () => {
    if (password.length < 4) {
      toast.error("密码至少 4 位")
      return
    }
    if (password !== passwordConfirm) {
      toast.error("两次输入的密码不一致")
      return
    }
    setPasswordSaving(true)
    try {
      await setPasswordViaSettings(password)
      toast.success("密码已更新，所有会话已注销")
      setPassword("")
      setPasswordConfirm("")
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "密码设置失败")
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleRevokeSession = async (id: number) => {
    try {
      await revokeSession(id)
      toast.success("会话已注销")
      qc.invalidateQueries({ queryKey: ["settings", "sessions"] })
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch {
      toast.error("会话注销失败")
    }
  }

  const handleRevokeAll = async () => {
    try {
      await revokeAllSessions()
      toast.success("所有会话已注销")
      qc.invalidateQueries({ queryKey: ["settings", "sessions"] })
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch {
      toast.error("会话注销失败")
    }
  }

  const handleCopyIp = (ip: string) => {
    navigator.clipboard.writeText(ip)
    setCopiedIp(ip)
    toast.success("地址已复制到剪贴板")
    setTimeout(() => setCopiedIp(""), 2000)
  }

  if (authLoading || networkLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        正在加载远程访问信息...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Key className="h-4 w-4" />
          访问密码
        </h3>
        <p className="text-xs text-muted-foreground">
          {authStatus?.hasPassword
            ? "已设置密码，可在下方修改（将注销所有会话）。"
            : "尚未设置密码，设置一个即可启用远程访问。"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Input
            type="password"
            placeholder="密码（至少 4 位）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={passwordSaving}
            className="h-10"
          />
          <Input
            type="password"
            placeholder="确认密码"
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            disabled={passwordSaving}
            className="h-10"
          />
        </div>
        <Button
          variant="default"
          size="sm"
          onClick={handleSetPassword}
          disabled={passwordSaving || !password || !passwordConfirm}
          className="w-full sm:w-auto"
        >
          {passwordSaving ? (
            <><Loader2 className="mr-2 h-3 w-3 animate-spin" />保存中...</>
          ) : (
            <>{authStatus?.hasPassword ? "修改密码" : "设置密码"}</>
          )}
        </Button>
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Wifi className="h-4 w-4" />
          网络信息
        </h3>
        {networkInfo?.localIPs && networkInfo.localIPs.length > 0 ? (
          <div className="space-y-2">
            {networkInfo.localIPs.map((ip) => (
              <div key={ip} className="flex items-center gap-2 text-sm">
                <code className="rounded bg-muted px-2 py-1 text-xs font-mono flex-1 truncate">
                  https://{ip}:{networkInfo.port}
                </code>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() => handleCopyIp(`https://${ip}:${networkInfo.port}`)}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              在手机浏览器中打开这些地址，首次访问时请接受证书警告。
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            未检测到活动的网络接口，请检查网络连接。
          </p>
        )}
      </div>

      {networkInfo?.portForwardingDetected && (
        <>
          <Separator />
          <div className="rounded-[var(--radius)] border border-destructive/50 bg-destructive/10 p-4 flex items-start gap-3">
            <Globe className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-destructive">
                检测到公网暴露
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                端口 {networkInfo.port} 似乎可从公网访问，存在安全风险。
                请检查路由器的端口转发设置。
              </p>
            </div>
          </div>
        </>
      )}

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Shield className="h-4 w-4" />
          活动会话
          {authStatus?.activeSessions != null && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
              {authStatus.activeSessions}
            </span>
          )}
        </h3>

        {sessionsLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载会话...
          </div>
        ) : sessions && sessions.length > 0 ? (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-full border px-3 py-2"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-medium truncate">{s.deviceType}</p>
                  <p className="text-xs text-muted-foreground">
                    最近活动：{new Date(s.lastActiveAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    过期时间：{new Date(s.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive shrink-0 ml-2"
                  onClick={() => handleRevokeSession(s.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="text-destructive w-full sm:w-auto"
              onClick={handleRevokeAll}
            >
              <Trash2 className="mr-2 h-3 w-3" />
              注销所有会话
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">暂无活动会话</p>
        )}
      </div>

      <Separator />

      <div className="rounded-[var(--radius)] border bg-muted/30 p-4">
        <p className="text-xs text-muted-foreground">
          <strong>证书警告：</strong>由于 HTTPS 证书为自签名，浏览器会显示安全警告。
          在手机上点击「高级」后选择「继续」即可。
          在家庭网络环境下这是安全的。
        </p>
      </div>
    </div>
  )
}