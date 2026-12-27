import { useRef, useCallback, useEffect } from "react"
import { fetchJson } from "@/services/api"

const SAVE_INTERVAL = 30000

export function usePlaybackRecording(movieId: string, getProgress?: () => number) {
  const historyIdRef = useRef<number | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimeRef = useRef<number>(0)
  const movieIdRef = useRef(movieId)
  const getProgressRef = useRef(getProgress)

  useEffect(() => {
    movieIdRef.current = movieId
  }, [movieId])

  useEffect(() => {
    getProgressRef.current = getProgress
  }, [getProgress])

  const saveProgress = useCallback(async (percentage: number) => {
    if (!historyIdRef.current) return
    const now = Date.now()
    const duration = Math.floor((now - startTimeRef.current) / 1000)
    const clamped = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0))
    try {
      await fetchJson(`/history/${historyIdRef.current}`, {
        method: "PATCH",
        body: JSON.stringify({ duration, percentage: clamped }),
      })
    } catch {
      // Recording is non-critical
    }
  }, [])

  const startRecording = useCallback(async () => {
    if (!movieIdRef.current) return
    if (historyIdRef.current) return
    startTimeRef.current = Date.now()
    try {
      const initialPct = getProgressRef.current ? getProgressRef.current() : 0
      const data = await fetchJson<{ id: number }>("/history", {
        method: "POST",
        body: JSON.stringify({ movieId: movieIdRef.current, duration: 0, percentage: initialPct }),
      })
      historyIdRef.current = data.id

      intervalRef.current = setInterval(() => {
        const currentPct = getProgressRef.current ? getProgressRef.current() : 0
        void saveProgress(currentPct)
      }, SAVE_INTERVAL)
    } catch {
      // Recording is non-critical
    }
  }, [saveProgress])

  const endRecording = useCallback(async (percentage: number) => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    await saveProgress(percentage)
    historyIdRef.current = null
  }, [saveProgress])

  useEffect(() => {
    const flushOnHide = () => {
      if (historyIdRef.current) {
        const currentPct = getProgressRef.current ? getProgressRef.current() : 0
        void saveProgress(currentPct)
      }
    }
    window.addEventListener("pagehide", flushOnHide)
    return () => {
      window.removeEventListener("pagehide", flushOnHide)
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      if (historyIdRef.current) {
        const currentPct = getProgressRef.current ? getProgressRef.current() : 0
        void saveProgress(currentPct)
        historyIdRef.current = null
      }
    }
  }, [saveProgress])

  return { startRecording, endRecording }
}
