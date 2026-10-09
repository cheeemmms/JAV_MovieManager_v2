import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { fetchJson } from "./api"

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => fetchJson<Record<string, string>>("/settings"),
  })
}

export function useSaveSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (settings: Record<string, string>) =>
      fetchJson<Record<string, string>>("/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] })
    },
  })
}

export function useTriggerScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      directory: string
      dateRange: number
      scrapeActorInfo: boolean
      forceUpdate: boolean
    }) =>
      fetchJson<{ scanned: number; total: number }>("/movies/scan", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["movies"] })
      qc.invalidateQueries({ queryKey: ["settings"] })
    },
  })
}

export function useGetSetting(key: string) {
  return useQuery({
    queryKey: ["settings", key],
    queryFn: () => fetchJson<string>(`/settings/${key}`),
    enabled: !!key,
  })
}

export interface ActorAvatarSyncResult {
  totalActors: number
  downloaded: number
  updated: number
  unchanged: number
  notMatched: number
  deleted: number
  errors: number
  notMatchedList: string[]
  error: string | null
  elapsedSeconds: number
}

export function useSyncActorAvatars() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      fetchJson<ActorAvatarSyncResult>("/actors/sync-avatars", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] })
    },
  })
}

export function useRunJavSp() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      fetchJson<{ status: string }>("/scraper/javsp/run", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] })
    },
  })
}

export interface JavSpProgress {
  status: string // idle | running | done | failed
  startedAt?: string | null
  finishedAt?: string | null
  total: number
  ok: number
  skipped: number
  failed: number
  error?: string | null
  lastOutput?: string | null
}

export function useJavSpProgress() {
  return useQuery({
    queryKey: ["javsp", "progress"],
    queryFn: () => fetchJson<JavSpProgress>("/scraper/javsp/progress"),
    refetchInterval: (query) =>
      query.state.data?.status === "running" ? 1500 : false,
  })
}
