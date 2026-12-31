import { useRef, useCallback, useEffect } from "react"
import { fetchJson } from "@/services/api"

export function usePlaybackRecording(movieId: string) {
  const historyIdRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)
  const movieIdRef = useRef(movieId)
  const mountedRef = useRef(true)
  const startingRef = useRef(false)
  const endedDuringStartRef = useRef(false)
  const pendingEndDurationRef = useRef<number | null>(null)

  useEffect(() => {
    movieIdRef.current = movieId
  }, [movieId])

  const currentDuration = useCallback(() => {
    return Math.floor((Date.now() - startTimeRef.current) / 1000)
  }, [])

  const patchHistory = useCallback(async (historyId: number, duration: number) => {
    try {
      await fetchJson(`/history/${historyId}`, {
        method: "PATCH",
        body: JSON.stringify({ duration: Math.max(0, duration), percentage: 0 }),
      })
    } catch {
      // Recording is non-critical
    }
  }, [])

  const startRecording = useCallback(async () => {
    if (!movieIdRef.current || historyIdRef.current || startingRef.current) return
    startingRef.current = true
    endedDuringStartRef.current = false
    pendingEndDurationRef.current = null
    startTimeRef.current = Date.now()
    try {
      const data = await fetchJson<{ id: number }>("/history", {
        method: "POST",
        body: JSON.stringify({
          movieId: movieIdRef.current,
          duration: 0,
          percentage: 0,
        }),
      })
      if (!mountedRef.current) {
        await patchHistory(data.id, currentDuration())
        return
      }
      if (endedDuringStartRef.current || historyIdRef.current) {
        const finalDuration = pendingEndDurationRef.current ?? currentDuration()
        await patchHistory(data.id, finalDuration)
        return
      }
      historyIdRef.current = data.id
    } catch {
      // Recording is non-critical
    } finally {
      startingRef.current = false
      endedDuringStartRef.current = false
      pendingEndDurationRef.current = null
    }
  }, [patchHistory, currentDuration])

  const endRecording = useCallback(async () => {
    const duration = currentDuration()
    if (historyIdRef.current) {
      const historyId = historyIdRef.current
      historyIdRef.current = null
      await patchHistory(historyId, duration)
      return
    }
    if (startingRef.current) {
      endedDuringStartRef.current = true
      pendingEndDurationRef.current = duration
    }
  }, [patchHistory, currentDuration])

  useEffect(() => {
    mountedRef.current = true
    const flushOnHide = () => {
      if (historyIdRef.current) {
        void patchHistory(historyIdRef.current, currentDuration())
      }
    }
    window.addEventListener("pagehide", flushOnHide)
    return () => {
      mountedRef.current = false
      window.removeEventListener("pagehide", flushOnHide)
      if (historyIdRef.current) {
        const historyId = historyIdRef.current
        historyIdRef.current = null
        void patchHistory(historyId, currentDuration())
      }
    }
  }, [patchHistory, currentDuration])

  return { startRecording, endRecording }
}
