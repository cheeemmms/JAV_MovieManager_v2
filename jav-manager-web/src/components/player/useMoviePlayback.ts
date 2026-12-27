import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import type Artplayer from "artplayer"
import type { Movie } from "@/types/movie"
import { useToggleFavorite } from "@/services/movieService"
import { useRepairSingleMovie } from "@/services/diagnosticsService"
import { fetchJson } from "@/services/api"
import { usePlayerStore } from "@/stores/playerStore"
import { usePlaybackRecording } from "@/hooks/usePlaybackRecording"
import { isIOS } from "@/lib/utils"

export function useMoviePlayback(imdbId: string | undefined, movie: Movie | undefined) {
  const navigate = useNavigate()
  const toggleFavorite = useToggleFavorite()
  const repairMovie = useRepairSingleMovie()
  const setCurrent = usePlayerStore((s) => s.setCurrent)
  const art = useRef<Artplayer | null>(null)
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null)
  const isIosDevice = useMemo(() => isIOS(), [])
  const hasStartedRecordingRef = useRef(false)
  const [dismissedFor, setDismissedFor] = useState<string | null>(null)
  const [hevcWarning, setHevcWarning] = useState(false)
  const [videoError, setVideoError] = useState("")
  const [videoMissing, setVideoMissing] = useState(false)
  const [streamReloadKey, setStreamReloadKey] = useState(0)
  const progressRef = useRef(0)
  const hasCheckedHevcRef = useRef(false)
  const { startRecording, endRecording } = usePlaybackRecording(
    imdbId ?? "",
    () => progressRef.current
  )

  useEffect(() => {
    if (imdbId) setCurrent(imdbId)
    hasStartedRecordingRef.current = false
    return () => setCurrent(null)
  }, [imdbId, setCurrent])

  const showResumePrompt = dismissedFor !== imdbId && movie != null && movie.progress > 0 && movie.progress < 95

  const checkHEVCSupport = useCallback(() => {
    if (hasCheckedHevcRef.current) return
    hasCheckedHevcRef.current = true
    const video = document.createElement("video")
    const supported = video.canPlayType('video/mp4; codecs="hvc1.1.6.L153.b0"') !== ""
      || video.canPlayType('video/mp4; codecs="hev1.1.6.L153.b0"') !== ""
    if (!supported) setHevcWarning(true)
  }, [])

  const handleVideoError = useCallback((error: string) => {
    // 先探测 /stream/{imdbId}/info，精确区分“视频文件不存在/路径失效(404)”与“H.265/HEVC 编码不支持”
    if (imdbId) {
      fetchJson<{ filePath: string }>(`/stream/${encodeURIComponent(imdbId)}/info`)
        .then(() => {
          setVideoMissing(false)
          if (error.includes("code 4") || error.includes("错误码 4") || error.includes("EXTERNAL_RENDERER") || error.includes("SRC_NOT_SUPPORTED")) {
            setVideoError("视频文件存在，但当前浏览器不支持其编码格式（可能为 H.265/HEVC）。请更换支持 HEVC 的浏览器或在桌面端播放。")
          } else {
            setVideoError(error)
          }
        })
        .catch(() => {
          setVideoMissing(true)
          setVideoError("找不到视频文件位置（可能已被移动、重命名或更换盘符），请点击下方「一键自动检修」重新定位。")
        })
      return
    }
    setVideoError(error)
  }, [imdbId])

  const handleRepairVideo = useCallback(async () => {
    if (!imdbId) return
    try {
      const res = await repairMovie.mutateAsync(imdbId)
      if (res.fixed) {
        setVideoMissing(false)
        setVideoError("")
        setStreamReloadKey((k) => k + 1)
        toast.success(res.message)
      } else {
        toast.warning(res.message)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "自动检修失败")
    }
  }, [imdbId, repairMovie])

  const handleReady = useCallback((player: Artplayer) => {
    art.current = player
    setVideoError("")
    setVideoMissing(false)
    checkHEVCSupport()
    startRecording()
  }, [checkHEVCSupport, startRecording])

  const handleResume = useCallback(() => {
    if (isIosDevice) {
      const video = nativeVideoRef.current
      if (video && movie) {
        video.currentTime = (movie.progress / 100) * (video.duration || 0)
        video.play().catch(() => { /* user gesture required state already satisfied */ })
      }
    } else if (art.current && movie) {
      const seekTime = (movie.progress / 100) * art.current.duration
      art.current.seek = seekTime
      art.current.play()
    }
    setDismissedFor(imdbId ?? null)
  }, [movie, imdbId, isIosDevice])

  const handleStartFromBeginning = useCallback(() => {
    setDismissedFor(imdbId ?? null)
  }, [imdbId])

  const handleTimeUpdate = useCallback((currentTime: number, duration: number) => {
    progressRef.current = duration > 0 ? (currentTime / duration) * 100 : 0
  }, [])

  const handleNativeFirstPlay = useCallback(() => {
    if (!hasStartedRecordingRef.current) {
      hasStartedRecordingRef.current = true
      setVideoError("")
      setVideoMissing(false)
      startRecording()
    }
  }, [startRecording])

  const handleEnded = useCallback(() => {
    endRecording(100)
  }, [endRecording])

  const handleBack = useCallback(() => {
    endRecording(progressRef.current)
    // POP 返回详情页，保持 网格→详情→播放 的完整后退链；直接打开时回退到详情页
    if (window.history.length > 1) navigate(-1)
    else navigate(`/movie/${imdbId}`)
  }, [navigate, endRecording, imdbId])

  const handleToggleFavorite = useCallback(() => {
    if (!imdbId) return
    toggleFavorite.mutate(imdbId, {
      onSuccess: (data) => {
        toast.success(data.favorite ? "已加入收藏" : "已取消收藏")
      },
      onError: () => {
        toast.error("收藏状态更新失败")
      },
    })
  }, [imdbId, toggleFavorite])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!art.current) return
      const target = e.target as HTMLElement
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return

      switch (e.key) {
        case " ":
          e.preventDefault()
          art.current.toggle()
          break
        case "ArrowLeft":
          e.preventDefault()
          art.current.seek = Math.max(0, art.current.currentTime - 10)
          break
        case "ArrowRight":
          e.preventDefault()
          art.current.seek = art.current.currentTime + 10
          break
        case "f":
        case "F":
          e.preventDefault()
          art.current.fullscreen = true
          break
        case "Escape":
          handleBack()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleBack])

  return {
    nativeVideoRef,
    isIosDevice,
    showResumePrompt,
    hevcWarning,
    videoError,
    videoMissing,
    repairingVideo: repairMovie.isPending,
    streamReloadKey,
    setVideoError,
    handleVideoError,
    handleRepairVideo,
    handleReady,
    handleResume,
    handleStartFromBeginning,
    handleTimeUpdate,
    handleNativeFirstPlay,
    handleEnded,
    handleBack,
    handleToggleFavorite,
  }
}
