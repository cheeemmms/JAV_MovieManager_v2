import { useRef, useState, type ChangeEvent } from "react"
import { useFormContext } from "react-hook-form"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Download, Loader2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { fetchJson } from "@/services/api"
import { exportBackup, importBackup, type BackupImportResult, type BackupPayload } from "@/services/dataService"
import { settingsToForm, type SettingsForm } from "./settingsSchema"

interface PendingImport {
  fileName: string
  payload: BackupPayload
}

function timestamp(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

function isBackupPayload(value: unknown): value is BackupPayload {
  if (!value || typeof value !== "object") return false
  const obj = value as Record<string, unknown>
  return obj.format === "jav-manager-backup" && typeof obj.schemaVersion === "number"
}

function summarize(result: BackupImportResult): string {
  const parts = [
    `观看明细 +${result.historyAdded}`,
    `片单 +${result.watchedAdded}/更新 ${result.watchedUpdated}`,
    `关注老师 +${result.starsAdded}`,
    `设置 ${result.settingsUpdated} 项`,
  ]
  if (result.historySkippedMissingMovie > 0) {
    parts.push(`跳过不在库的历史 ${result.historySkippedMissingMovie} 条`)
  }
  if (result.historySkippedDuplicate > 0) {
    parts.push(`跳过重复历史 ${result.historySkippedDuplicate} 条`)
  }
  if (result.javspImported) parts.push("JavSP 设置已恢复")
  return parts.join(" · ")
}

export function DataBackupCard() {
  const queryClient = useQueryClient()
  const { reset } = useFormContext<SettingsForm>()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      const data = await exportBackup()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `jav-manager-backup-${timestamp()}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success("备份已导出")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "导出失败")
    } finally {
      setExporting(false)
    }
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!isBackupPayload(parsed)) {
        toast.error("无效的备份文件")
        return
      }
      setPending({ fileName: file.name, payload: parsed })
      setDialogOpen(true)
    } catch {
      toast.error("无法解析备份文件")
    }
  }

  const handleConfirmImport = async () => {
    if (!pending) return
    setImporting(true)
    try {
      const result = await importBackup(pending.payload)
      setDialogOpen(false)
      setPending(null)
      await queryClient.invalidateQueries()
      const freshSettings = await queryClient.fetchQuery({
        queryKey: ["settings"],
        queryFn: () => fetchJson<Record<string, string>>("/settings"),
      })
      reset(settingsToForm(freshSettings))
      toast.success(`导入完成：${summarize(result)}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "导入失败")
    } finally {
      setImporting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          数据备份
        </CardTitle>
        <CardDescription>导出/导入统计观看记录、工具箱配置与整体设置</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          备份包含观看明细、观看片单、关注名单、JavSP 设置及整体设置（不含访问密码与会话）。
          导入时保留现有数据并合并；设置项与工具箱配置按备份覆盖。
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleExport}
            disabled={exporting || importing}
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            导出数据
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={exporting || importing}
          >
            <Upload className="h-4 w-4" />
            导入数据
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </CardContent>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (importing) return
          setDialogOpen(open)
          if (!open) setPending(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认导入数据</DialogTitle>
            <DialogDescription>
              将导入「{pending?.fileName}」中的观看记录、片单快照、工具箱配置与设置。
              现有数据会保留并合并，设置项与工具箱配置将被覆盖；不在库影片的观看明细会被跳过。
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDialogOpen(false)
                setPending(null)
              }}
              disabled={importing}
            >
              取消
            </Button>
            <Button type="button" onClick={handleConfirmImport} disabled={importing}>
              {importing && <Loader2 className="h-4 w-4 animate-spin" />}
              确认导入
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
