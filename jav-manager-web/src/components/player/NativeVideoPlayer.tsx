import { forwardRef } from "react"

interface NativeVideoPlayerProps {
  videoUrl: string
  posterUrl?: string
  subtitleUrl?: string
  autoPlay?: boolean
  onFirstPlay?: () => void
  onTimeUpdate?: (currentTime: number, duration: number) => void
  onPlay?: () => void
  onPause?: () => void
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
    { videoUrl, posterUrl, subtitleUrl, autoPlay = false, onFirstPlay, onTimeUpdate, onPlay, onPause, onEnded, onError },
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
        onPlay={(e) => {
          onFirstPlay?.()
          onPlay?.()
          // iOS blocks programmatic play() rejected promises silently;
          // guard against stale paused state after autoplay attempts.
          if (e.currentTarget.paused) onPause?.()
        }}
        onPause={() => onPause?.()}
        onTimeUpdate={(e) => {
          const v = e.currentTarget
          onTimeUpdate?.(v.currentTime, v.duration || 0)
        }}
        onEnded={() => onEnded?.()}
        onError={(e) => {
          const err = e.currentTarget.error
          onError?.(
            err
              ? `Video error code ${err.code}: ${err.message || "playback failed"}`
              : "Unknown playback error"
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
