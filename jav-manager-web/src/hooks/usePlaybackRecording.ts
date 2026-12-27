import { useRef, useCallback, useEffect } from "react"
import { fetchJson } from "@/services/api"

const SAVE_INTERVAL = 30000

export function usePlaybackRecording(movieId: string, getProgress?: () => number) {
  const historyIdRef = useRef<number | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimeRef = useRef<number>(0)
  const movieIdRef = useRef(movieId)
  const getProgressRef = useRef(getProgress)
  const mountedRef = useRef(true)
  const startingRef = useRef(false)
  const endedDuringStartRef = useRef(false)
  const pendingEndPercentageRef = useRef<number | null>(null)

  useEffect(() => {
    movieIdRef.current = movieId
  }, [movieId])

  useEffect(() => {
    getProgressRef.current = getProgress
  }, [getProgress])

  const readProgress = useCallback(() => {
    const value = getProgressRef.current ? getProgressRef.current() : 0
    return Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  }, [])

  const patchHistory = useCallback(async (historyId: number, percentage: number) => {
    const duration = Math.floor((Date.now() - startTimeRef.current) / 1000)
    const clamped = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0))
    try {
      await fetchJson(`/history/${historyId}`, {
        method: "PATCH",
        body: JSON.stringify({ duration, percentage: clamped }),
      })
    } catch {
      // Recording is non-critical
    }
  }, [])

  const saveProgress = useCallback(async (percentage: number) => {
    if (!historyIdRef.current) return
    await patchHistory(historyIdRef.current, percentage)
  }, [patchHistory])

  const startRecording = useCallback(async () => {
    if (!movieIdRef.current || historyIdRef.current || startingRef.current) return
    startingRef.current = true
    endedDuringStartRef.current = false
    pendingEndPercentageRef.current = null
    startTimeRef.current = Date.now()
    try {
      const data = await fetchJson<{ id: number }>("/history", {
        method: "POST",
        body: JSON.stringify({
          movieId: movieIdRef.current,
          duration: 0,
          percentage: readProgress(),
        }),
      })
      if (!mountedRef.current) {
        await patchHistory(data.id, readProgress())
        return
      }
      if (endedDuringStartRef.current || historyIdRef.current) {
        const finalPct = pendingEndPercentageRef.current ?? readProgress()
        await patchHistory(data.id, finalPct)
        return
      }
      historyIdRef.current = data.id
      intervalRef.current = setInterval(() => {
        void saveProgress(readProgress())
      }, SAVE_INTERVAL)
    } catch {
      // Recording is non-critical
    } finally {
      startingRef.current = false
      endedDuringStartRef.current = false
      pendingEndPercentageRef.current = null
    }
  }, [patchHistory, readProgress, saveProgress])

  const endRecording = useCallback(async (percentage: number) => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    if (historyIdRef.current) {
      const historyId = historyIdRef.current
      historyIdRef.current = null
      await patchHistory(historyId, percentage)
      return
    }
    if (startingRef.current) {
      endedDuringStartRef.current = true
      pendingEndPercentageRef.current = percentage
    }
  }, [patchHistory])

  useEffect(() => {
    mountedRef.current = true
    const flushOnHide = () => {
      if (historyIdRef.current) {
        void saveProgress(readProgress())
      }
    }
    window.addEventListener("pagehide", flushOnHide)
    return () => {
      mountedRef.current = false
      window.removeEventListener("pagehide", flushOnHide)
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      if (historyIdRef.current) {
        const historyId = historyIdRef.current
        historyIdRef.current = null
        void patchHistory(historyId, readProgress())
      }
    }
  }, [patchHistory, readProgress, saveProgress])

  return { startRecording, endRecording }
}
