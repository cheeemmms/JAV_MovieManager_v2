import { forwardRef } from "react"

interface NativeVideoPlayerProps {
  videoUrl: string
  posterUrl?: string
  subtitleUrl?: string
  autoPlay?: boolean
  onFirstPlay?: () => void
  onTimeUpdate?: (currentTime: number, duration: number) => void
  onEnded?: () => void
  onError?: (error: string) => void
}

/**
 * System-native player for iOS / iPadOS.
 * Uses the platform <video> element so Safari provides native controls,
 * AirPlay, Picture-in-Picture and full codec support (incl. HEVC).
 */
export const NativeVideoPlayer = forwardRef<HTMLVideoElement, NativeVideoPlayerProps>(
  function NativeVideoPlayer(
    { videoUrl, posterUrl, subtitleUrl, autoPlay = false, onFirstPlay, onTimeUpdate, onEnded, onError },
    ref
  ) {
    return (
      <video
        ref={ref}
        className="h-full w-full bg-black object-contain"
        src={videoUrl}
        poster={posterUrl || undefined}
        controls
        playsInline
        preload="metadata"
        autoPlay={autoPlay}
        crossOrigin="anonymous"
        onPlay={() => onFirstPlay?.()}
        onTimeUpdate={(e) => {
          const v = e.currentTarget
          onTimeUpdate?.(v.currentTime, v.duration || 0)
        }}
        onEnded={() => onEnded?.()}
        onError={(e) => {
          const err = e.currentTarget.error
          onError?.(
            err
              ? `视频错误码 ${err.code}：${err.message || "播放失败"}`
              : "未知播放错误"
          )
        }}
      >
        {subtitleUrl && (
          <track kind="subtitles" src={subtitleUrl} label="字幕" srcLang="zh" default />
        )}
      </video>
    )
  }
)
