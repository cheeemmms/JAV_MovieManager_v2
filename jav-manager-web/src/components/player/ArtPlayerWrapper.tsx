import { useEffect, useRef, useState } from "react"
import Artplayer from "artplayer"
import type { Option } from "artplayer"
import { API_BASE } from "@/lib/constants"

interface ArtPlayerWrapperProps {
  imdbId: string
  videoUrl: string
  posterUrl?: string
  subtitleUrl?: string
  autoplay?: boolean
  onTimeUpdate?: (currentTime: number, duration: number) => void
  onPlay?: () => void
  onPause?: () => void
  onEnded?: () => void
  onReady?: (art: Artplayer) => void
  onError?: (error: string) => void
}

interface ThumbConfig {
  url: string
  number: number
  width: number
  height: number
  column: number
}

export function ArtPlayerWrapper({
  imdbId,
  videoUrl,
  posterUrl,
  subtitleUrl,
  autoplay = false,
  onTimeUpdate,
  onPlay,
  onPause,
  onEnded,
  onReady,
  onError,
}: ArtPlayerWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const artRef = useRef<Artplayer | null>(null)
  const callbacksRef = useRef({ onTimeUpdate, onPlay, onPause, onEnded, onReady, onError })
  const [thumbConfig, setThumbConfig] = useState<ThumbConfig | null>(null)

  useEffect(() => {
    callbacksRef.current = { onTimeUpdate, onPlay, onPause, onEnded, onReady, onError }
  })

  useEffect(() => {
    setThumbConfig(null)
    if (!imdbId) return

    const token = (() => {
      try { return localStorage.getItem("jav-manager-auth-token") } catch { return null }
    })()
    const tokenParam = token ? `?token=${encodeURIComponent(token)}` : ""
    const infoUrl = `${API_BASE}/stream/${imdbId}/preview-info${tokenParam}`

    const controller = new AbortController()
    fetch(infoUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) return null
        return res.json() as Promise<{ number: number; width: number; height: number; column: number }>
      })
      .then((data) => {
        if (!data || controller.signal.aborted) return
        setThumbConfig({
          url: `${API_BASE}/stream/${imdbId}/preview.jpg${tokenParam}`,
          number: data.number,
          width: data.width,
          height: data.height,
          column: data.column,
        })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [imdbId])

  useEffect(() => {
    if (!containerRef.current) return

    // 根据设备类型设置不同的快进/快退步长
    // PC端：5秒，移动端：2秒
    const isMobile = !window.matchMedia("(hover: hover)").matches
    Artplayer.SEEK_STEP = isMobile ? 2 : 5

    const option: Option = {
      container: containerRef.current,
      url: videoUrl,
      poster: posterUrl,
      autoplay,
      pip: false,
      screenshot: false,
      setting: false,
      hotkey: true,
      fullscreen: true,
      fullscreenWeb: true,
      playbackRate: true,
      aspectRatio: false,
      flip: false,
      autoSize: true,
      autoMini: false,
      miniProgressBar: false,
      backdrop: false,
      mutex: true,
      playsInline: true,
      contextmenu: [],
    }

    if (subtitleUrl) {
      option.subtitle = {
        url: subtitleUrl,
        type: "vtt",
      }
    }

    if (thumbConfig) {
      option.thumbnails = {
        url: thumbConfig.url,
        number: thumbConfig.number,
        width: thumbConfig.width,
        height: thumbConfig.height,
        column: thumbConfig.column,
      }
    }

    const art = new Artplayer(option, () => {
      callbacksRef.current.onReady?.(art)
    })

    artRef.current = art

    const handleTimeUpdate = () => {
      callbacksRef.current.onTimeUpdate?.(art.currentTime, art.duration)
    }
    const handlePlay = () => callbacksRef.current.onPlay?.()
    const handlePause = () => callbacksRef.current.onPause?.()
    const handleEnded = () => callbacksRef.current.onEnded?.()
    const handleError = (error: Error) => {
      const msg = error ? `Video error: ${error.message}` : "Video failed to load"
      callbacksRef.current.onError?.(msg)
    }

    art.on("video:timeupdate", handleTimeUpdate)
    art.on("video:play", handlePlay)
    art.on("video:pause", handlePause)
    art.on("video:ended", handleEnded)
    art.on("video:error", handleError)

    return () => {
      try {
        art.destroy(false)
      } catch {
        // ignore
      }
      artRef.current = null
    }
  }, [videoUrl, posterUrl, subtitleUrl, thumbConfig, autoplay])

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
    />
  )
}
