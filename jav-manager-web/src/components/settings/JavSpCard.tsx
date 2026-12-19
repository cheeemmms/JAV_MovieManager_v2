import { useFormContext } from "react-hook-form"
import { toast } from "sonner"
import { Clapperboard, FolderOpen, Loader2, PlayCircle, Users, Wifi } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useRunJavSp, useJavSpProgress } from "@/services/settingsService"
import { CheckboxField } from "./CheckboxField"
import { SettingsInputField } from "./SettingsInputField"
import type { SettingsForm } from "./settingsSchema"

export function JavSpCard() {
  const { register, getValues } = useFormContext<SettingsForm>()
  const javspRunMutation = useRunJavSp()
  const javspProgress = useJavSpProgress()

  const handleRunJavSp = async () => {
    try {
      await javspRunMutation.mutateAsync()
      toast.success("JavSP 刮削已启动，可在下方查看进度")
    } catch {
      toast.error("启动失败：请确认已在上方开启 JavSP 且填写了有效目录")
    }
  }

  return (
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
          <CheckboxField name="javspEnabled" id="javspEnabled">
            启用 JavSP 刮削
          </CheckboxField>

          <SettingsInputField
            id="javspProxyPort"
            label="代理端口"
            icon={Wifi}
            placeholder="例如 7892（留空则直连）"
            hint="刮削站点通常需代理；留空则不使用代理。将经子进程环境变量注入。"
            {...register("javspProxyPort")}
          />

          <SettingsInputField
            id="javspScanDirectory"
            label="扫描目录"
            icon={FolderOpen}
            placeholder={getValues("movieDirectory") || "默认复用影片目录"}
            hint="留空则复用上方「影片目录」。JavSP v1 仅扫描首个目录。"
            {...register("javspScanDirectory")}
          />

          <SettingsInputField
            id="javspPythonPath"
            label="Python 解释器路径"
            icon={PlayCircle}
            placeholder="默认 Scraper/JavSP/.venv/Scripts/python.exe"
            hint="需 Python 3.10–3.12。留空使用内置 venv。"
            {...register("javspPythonPath")}
          />

          <SettingsInputField
            id="javspCrawlers"
            label="抓取器选择"
            icon={Users}
            placeholder="留空用默认；逗号分隔，如 javbus,javdb,javlib"
            hint="不填则使用内置默认抓取器组合。"
            {...register("javspCrawlers")}
          />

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
  )
}
