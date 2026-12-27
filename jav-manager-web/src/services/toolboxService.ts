import { useCallback, useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { fetchJson } from "./api"
import { useShuffleStore } from "@/stores/shuffleStore"

export interface RecruitStar {
  id: number
  name: string
  javbusId: string
  inLibrary: boolean
  movieCount: number
}

export interface RecruitRelease {
  starName: string
  starId: string
  imdbId: string
  title: string
  releaseDate: string
  url: string
}

export interface RecruitProgress {
  status: string // idle | running | done | stopped | failed
  startedAt?: string | null
  finishedAt?: string | null
  current: number
  total: number
  currentStar: string
  newCount: number
  error: string
}

export interface RecruitStatus {
  lastRunDate: string | null
  progress: RecruitProgress
}

export interface RecruitResults {
  scannedAt: string | null
  items: RecruitRelease[]
}

export interface JavspSettings {
  proxyUrl: string
  timeoutSeconds: number
  retry: number
  sleepSeconds: number
  hardworking: boolean
  downloadImages: boolean
  highresCover: boolean
  writeNfo: boolean
  normalizeActressName: boolean
  normalCrawlers: string[]
  fc2Crawlers: string[]
  cidCrawlers: string[]
  scanDirectory: string
  libraryDirectory: string
}

export interface JavspLogEntry {
  seq: number
  time: string
  level: string
  message: string
}

export interface JavspResult {
  imdbId: string
  title: string
  status: string
  error: string
}

export interface JavspState {
  status: string
  directory: string
  force: boolean
  startedAt?: string | null
  finishedAt?: string | null
  total: number
  current: number
  currentLabel: string
  ok: number
  skipped: number
  failed: number
  error: string
  nextLogSeq: number
  logs: JavspLogEntry[]
  results: JavspResult[]
}

// ------------------------------------------------------------------ recruit

export function useRecruitStars() {
  return useQuery({
    queryKey: ["toolbox", "recruit", "stars"],
    queryFn: () => fetchJson<RecruitStar[]>("/toolbox/recruit/stars"),
    staleTime: 30_000,
  })
}

export function useAddRecruitStar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; javbusId: string }) =>
      fetchJson<RecruitStar>("/toolbox/recruit/stars", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "stars"] }),
  })
}

export function useDeleteRecruitStar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      fetchJson<{ success: boolean }>(`/toolbox/recruit/stars/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "stars"] }),
  })
}

export function useImportRecruitStars() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { content?: string; stars?: { name: string; javbusId: string }[] }) =>
      fetchJson<{ added: number; skipped: number; parsed: number }>("/toolbox/recruit/import", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "stars"] }),
  })
}

export function useRecruitStatus() {
  return useQuery({
    queryKey: ["toolbox", "recruit", "status"],
    queryFn: () => fetchJson<RecruitStatus>("/toolbox/recruit/status"),
    refetchInterval: (query) =>
      query.state.data?.progress.status === "running" ? 1000 : false,
  })
}

export function useRecruitResults() {
  return useQuery({
    queryKey: ["toolbox", "recruit", "results"],
    queryFn: () => fetchJson<RecruitResults>("/toolbox/recruit/results"),
    staleTime: 0,
  })
}

export function useStartRecruitScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (startDate: string) =>
      fetchJson<{ status: string }>("/toolbox/recruit/scan", {
        method: "POST",
        body: JSON.stringify({ startDate }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "status"] }),
  })
}

export function useStopRecruitScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => fetchJson<{ success: boolean }>("/toolbox/recruit/stop", { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["toolbox", "recruit", "status"] }),
  })
}

export function useOpenRecruitUrls() {
  return useMutation({
    mutationFn: (urls: string[]) =>
      fetchJson<{ opened: number }>("/toolbox/recruit/open", {
        method: "POST",
        body: JSON.stringify({ urls }),
      }),
  })
}

// ------------------------------------------------------------------ javsp

export function useJavspSettings() {
  return useQuery({
    queryKey: ["toolbox", "javsp", "settings"],
    queryFn: () => fetchJson<JavspSettings>("/toolbox/javsp/settings"),
    staleTime: 30_000,
  })
}

export function useSaveJavspSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (settings: JavspSettings) =>
      fetchJson<JavspSettings>("/toolbox/javsp/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      }),
    onSuccess: (data) => {
      qc.setQueryData(["toolbox", "javsp", "settings"], data)
      qc.invalidateQueries({ queryKey: ["toolbox", "javsp", "settings"] })
    },
  })
}

export function previewJavsp(directory: string) {
  return fetchJson<{ total: number; missingNfo: number }>("/toolbox/javsp/preview", {
    method: "POST",
    body: JSON.stringify({ directory }),
  })
}

export function runJavsp(directory: string, force: boolean) {
  return fetchJson<{ status: string }>("/toolbox/javsp/run", {
    method: "POST",
    body: JSON.stringify({ directory, force }),
  })
}

export function stopJavsp() {
  return fetchJson<{ success: boolean }>("/toolbox/javsp/stop", { method: "POST" })
}

export function useJavspRunner() {
  const qc = useQueryClient()
  const [state, setState] = useState<JavspState | null>(null)
  const [logs, setLogs] = useState<JavspLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const lastSeqRef = useRef(0)
  const prevStatusRef = useRef<string | null>(null)

  const poll = useCallback(async () => {
    const after = lastSeqRef.current
    const res = await fetchJson<JavspState>(`/toolbox/javsp/state?afterLog=${after}`)
    if (res.nextLogSeq < after) {
      // 服务端重启导致序号回退，重新拉取完整日志
      lastSeqRef.current = 0
    }
    if (res.logs.length > 0) {
      setLogs((prev) => [...prev, ...res.logs].slice(-3000))
    }
    lastSeqRef.current = res.nextLogSeq
    // 刮削完成并自动入库后，立即刷新前端片库/演员/筛选/统计缓存
    if (prevStatusRef.current === "running" && res.status === "done" && res.ok > 0) {
      useShuffleStore.getState().reset()
      void qc.invalidateQueries({ queryKey: ["movies"] })
      void qc.invalidateQueries({ queryKey: ["actors"] })
      void qc.invalidateQueries({ queryKey: ["genres"] })
      void qc.invalidateQueries({ queryKey: ["tags"] })
      void qc.invalidateQueries({ queryKey: ["directors"] })
      void qc.invalidateQueries({ queryKey: ["studios"] })
      void qc.invalidateQueries({ queryKey: ["stats"] })
    }
    prevStatusRef.current = res.status
    setState(res)
    setLoading(false)
  }, [qc])

  useEffect(() => {
    let active = true
    const tick = async () => {
      if (!active) return
      try {
        await poll()
      } catch {
        // ignore transient polling errors
      }
    }
    tick()
    const timer = setInterval(tick, 800)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [poll])

  const resetLogs = useCallback(() => {
    setLogs([])
  }, [])

  return { state, logs, loading, resetLogs, refresh: poll }
}
