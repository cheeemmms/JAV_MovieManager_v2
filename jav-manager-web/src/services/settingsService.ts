import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { fetchJson } from "./api"
import { useShuffleStore } from "@/stores/shuffleStore"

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

export interface ScanResponse {
  scanned: number
  added: number
  updated: number
  removed: number
  total: number
  warnings?: string[]
  missingDirectories?: string[]
}

export function useTriggerScan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      directory: string
      dateRange: number
      scrapeActorInfo: boolean
      forceUpdate: boolean
      scanNoMetadataMovies?: boolean
    }) =>
      fetchJson<ScanResponse>("/movies/scan", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      useShuffleStore.getState().reset()
      qc.invalidateQueries({ queryKey: ["movies"] })
      qc.invalidateQueries({ queryKey: ["actors"] })
      qc.invalidateQueries({ queryKey: ["genres"] })
      qc.invalidateQueries({ queryKey: ["tags"] })
      qc.invalidateQueries({ queryKey: ["directors"] })
      qc.invalidateQueries({ queryKey: ["studios"] })
      qc.invalidateQueries({ queryKey: ["stats"] })
      qc.invalidateQueries({ queryKey: ["settings"] })
    },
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


