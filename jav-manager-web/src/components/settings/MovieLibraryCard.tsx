import { useState } from "react"
import { Controller, useFormContext } from "react-hook-form"
import { toast } from "sonner"
import { ScanLine, Save, Loader2, Calendar, FolderOpen, Image, PlayCircle, RotateCcw, Users, Download, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useSaveSettings, useTriggerScan, useSyncActorAvatars, type ActorAvatarSyncResult } from "@/services/settingsService"
import { CheckboxField } from "./CheckboxField"
import { SettingsInputField } from "./SettingsInputField"
import { formToPayload, type SettingsForm } from "./settingsSchema"

export function MovieLibraryCard() {
  const { register, control, getValues, handleSubmit, reset, formState: { isDirty, errors } } = useFormContext<SettingsForm>()
  const saveMutation = useSaveSettings()
  const scanMutation = useTriggerScan()
  const avatarSyncMutation = useSyncActorAvatars()
  const [avatarSyncResult, setAvatarSyncResult] = useState<ActorAvatarSyncResult | null>(null)

  const cleanPath = (raw: string) =>
    raw
      .split("|")
      .map((s) => s.trim().replace(/^["']+|["']+$/g, ""))
      .filter(Boolean)
      .join("|")

  const onSubmit = async (data: SettingsForm) => {
    const cleaned: SettingsForm = {
      ...data,
      movieDirectory: cleanPath(data.movieDirectory),
      actorPhotoDirectory: cleanPath(data.actorPhotoDirectory ?? ""),
    }
    try {
      await saveMutation.mutateAsync(formToPayload(cleaned))
      reset(cleaned)
      toast.success("设置已保存")
    } catch {
      toast.error("设置保存失败")
    }
  }

  const handleScan = async () => {
    const raw = getValues()
    const cleanedDir = cleanPath(raw.movieDirectory)
    if (!cleanedDir) {
      toast.error("请先填写影片目录路径")
      return
    }
    const cleaned: SettingsForm = {
      ...raw,
      movieDirectory: cleanedDir,
      actorPhotoDirectory: cleanPath(raw.actorPhotoDirectory ?? ""),
    }
    try {
      // 扫描前自动保存目录与扫描选项，避免页面未点“保存设置”导致后端读取旧配置
      if (isDirty || cleaned.movieDirectory !== raw.movieDirectory) {
        await saveMutation.mutateAsync(formToPayload(cleaned))
        reset(cleaned)
      }
      const result = await scanMutation.mutateAsync({
        directory: cleaned.movieDirectory,
        dateRange: cleaned.dateRange,
        scrapeActorInfo: cleaned.scrapeActorInfo,
        forceUpdate: cleaned.forceUpdate,
        scanNoMetadataMovies: cleaned.scanNoMetadataMovies,
      })
      const detail = `扫描完成：新增 ${result.added} 部，更新 ${result.updated} 部（库内共 ${result.total} 部）`
      if (result.warnings && result.warnings.length > 0) {
        toast.warning(`${detail}；注意：${result.warnings[0]}`)
      } else {
        toast.success(detail)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "扫描失败，请检查目录路径后重试")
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5" />
          影片库
        </CardTitle>
        <CardDescription>配置影片目录与演员照片目录</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <SettingsInputField
            id="movieDirectory"
            label="影片目录"
            icon={FolderOpen}
            placeholder="例如 D:\Movies\JAV"
            error={errors.movieDirectory?.message}
            hint="包含影片文件夹的根目录（支持用 | 分隔多个目录，自动清理复制路径自带的引号）"
            {...register("movieDirectory")}
          />

          <SettingsInputField
            id="actorPhotoDirectory"
            label="演员照片目录"
            icon={Image}
            placeholder="例如 D:\Photos\Actors"
            hint="存放以「演员名.jpg」命名的演员照片的目录"
            {...register("actorPhotoDirectory")}
          />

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
                  <label htmlFor="dateRange" className="text-sm font-medium">时间范围筛选</label>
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
                  <p className="text-xs text-muted-foreground">仅扫描该时间范围内修改过的影片文件</p>
                </div>

                <div className="flex flex-wrap gap-4">
                  <CheckboxField name="scrapeActorInfo" id="scrapeActorInfo">
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      刮削演员信息
                    </span>
                  </CheckboxField>
                  <CheckboxField name="forceUpdate" id="forceUpdate">
                    <span className="flex items-center gap-1">
                      <RotateCcw className="h-3 w-3" />
                      强制更新
                    </span>
                  </CheckboxField>
                  <CheckboxField name="scanNoMetadataMovies" id="scanNoMetadataMovies">
                    <span className="flex items-center gap-1">
                      <FolderOpen className="h-3 w-3" />
                      扫描无 NFO 影片（含 FC2）
                    </span>
                  </CheckboxField>
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <PlayCircle className="h-4 w-4" />
                播放
              </h3>
              <CheckboxField name="previewGenerationEnabled" id="previewGenerationEnabled">
                生成进度条预览缩略图
              </CheckboxField>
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
  )
}
