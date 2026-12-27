import { useEffect } from "react"
import { toast } from "sonner"
import { getMediaUrl } from "@/services/api"
import { useSettings } from "@/services/settingsService"

export function usePreviewGeneration(imdbId: string | undefined) {
  const { data: settings } = useSettings()
  const previewUrl = getMediaUrl(`/stream/${encodeURIComponent(imdbId ?? "")}/preview.vtt`)
  const isTouchDevice = !window.matchMedia("(hover: hover)").matches

  useEffect(() => {
    const previewEnabled = !settings || settings.PreviewGenerationEnabled !== "false"
    const currentImdbId = imdbId
    if (!previewEnabled || !currentImdbId || isTouchDevice) return

    let toastId: string | number | undefined
    let pollTimer: ReturnType<typeof setInterval> | undefined
    let aborted = false
    let emptyResponses = 0

    const pollProgress = async () => {
      if (aborted) return
      try {
        const statusUrl = getMediaUrl(`/stream/${encodeURIComponent(currentImdbId)}/preview-status`)
        const res = await fetch(statusUrl)
        if (!res.ok || res.status === 204) {
          emptyResponses++
          // 若连续多次无进度（例如未安装 FFmpeg 或视频不存在），停止轮询避免后台空转
          if (emptyResponses >= 4 && pollTimer) {
            clearInterval(pollTimer)
            pollTimer = undefined
          }
          return
        }
        emptyResponses = 0
        const data = await res.json() as { status: string; progress: number; error?: string }

        if (data.status === "generating") {
          if (!toastId) {
            toastId = toast.loading(`正在生成预览缩略图... ${data.progress}%`)
          } else {
            toast.loading(`正在生成预览缩略图... ${data.progress}%`, { id: toastId })
          }
        } else if (data.status === "completed") {
          if (pollTimer) clearInterval(pollTimer)
          pollTimer = undefined
          if (toastId) toast.success("预览缩略图已生成", { id: toastId })
          else toast.success("预览缩略图已生成")
        } else if (data.status === "failed") {
          if (pollTimer) clearInterval(pollTimer)
          pollTimer = undefined
          if (toastId) toast.dismiss(toastId)
          toastId = undefined
        }
      } catch {
        // ignore
      }
    }

    const trigger = async () => {
      try {
        const res = await fetch(previewUrl)
        if (res.status === 204) {
          pollProgress()
          pollTimer = setInterval(pollProgress, 1500)
        }
      } catch {
        // ignore
      }
    }

    trigger()

    return () => {
      aborted = true
      if (pollTimer) clearInterval(pollTimer)
      if (toastId) toast.dismiss(toastId)
    }
  }, [previewUrl, settings, imdbId, isTouchDevice])
}
