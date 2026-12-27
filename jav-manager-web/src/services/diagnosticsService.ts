import { useMutation, useQueryClient } from "@tanstack/react-query"
import { fetchJson } from "./api"
import { useShuffleStore } from "@/stores/shuffleStore"

export interface DiagnosticsSummary {
  totalMoviesInDb: number
  totalVideosOnDisk: number
  brokenVideoCount: number
  relocatableVideoCount: number
  unrecoverableVideoCount: number
  unindexedVideoCount: number
  staleNfoCount: number
  brokenImageCount: number
  orphanedMetadataCount: number
  progressMismatchCount: number
  issueCount: number
}

export interface DirectoryCheckItem {
  rawPath: string
  normalizedPath: string
  exists: boolean
  accessible: boolean
  videoCount: number
  hasPathNoise: boolean
  suggestedReplacementPath: string | null
  issue: string | null
}

export interface EnvironmentHealth {
  databaseOk: boolean
  databaseIntegrity: string
  ffmpegAvailable: boolean
  ffmpegPath: string | null
  pythonRuntimeAvailable: boolean
  actorPhotoDirectoryConfigured: boolean
  actorPhotoDirectoryExists: boolean
  javspLibraryDirValid: boolean
  javspLibraryIssue: string | null
}

export interface DiagnosticIssue {
  id: string
  category: string
  severity: "error" | "warning" | "info"
  title: string
  description: string
  count: number
  autoFixable: boolean
  samples: string[]
}

export interface BrokenMovieItem {
  imdbId: string
  title: string
  storedPath: string
  suggestedPath: string | null
  canRelocate: boolean
}

export interface UnindexedVideoItem {
  imdbId: string
  fileName: string
  filePath: string
  hasNfo: boolean
}

export interface BrokenImageItem {
  imdbId: string
  title: string
  missingPoster: boolean
  missingFanart: boolean
  canHeal: boolean
}

export interface DiagnosticsReport {
  checkedAt: string
  overallStatus: "healthy" | "warning" | "error"
  summary: DiagnosticsSummary
  directories: DirectoryCheckItem[]
  environment: EnvironmentHealth
  issues: DiagnosticIssue[]
  brokenMovies: BrokenMovieItem[]
  unindexedVideos: UnindexedVideoItem[]
  brokenImages: BrokenImageItem[]
}

export interface DiagnosticsRepairRequest {
  fixDirectoryConfig?: boolean
  relocateBrokenVideos?: boolean
  importNewVideos?: boolean
  syncNfoMetadata?: boolean
  healImages?: boolean
  cleanOrphanMetadata?: boolean
  removeUnrecoverableMovies?: boolean
}

export interface RepairActionLog {
  category: string
  status: "fixed" | "skipped" | "failed"
  title: string
  detail: string
}

export interface DiagnosticsRepairResult {
  repairedAt: string
  durationMs: number
  directoryConfigFixed: number
  videosRelocated: number
  newVideosImported: number
  metadataUpdated: number
  imagesHealed: number
  orphanEntitiesRemoved: number
  progressSynced: number
  unrecoverableMoviesRemoved: number
  totalFixed: number
  actions: RepairActionLog[]
  afterReport: DiagnosticsReport
}

export interface SingleMovieRepairResult {
  fixed: boolean
  imdbId: string
  movieLocation: string
  posterFileLocation: string
  fanArtLocation: string
  message: string
}

export function checkLibraryDiagnostics() {
  return fetchJson<DiagnosticsReport>("/diagnostics/check")
}

export function runLibraryRepair(request: DiagnosticsRepairRequest = {}) {
  return fetchJson<DiagnosticsRepairResult>("/diagnostics/repair", {
    method: "POST",
    body: JSON.stringify({
      fixDirectoryConfig: true,
      relocateBrokenVideos: true,
      importNewVideos: true,
      syncNfoMetadata: true,
      healImages: true,
      cleanOrphanMetadata: true,
      removeUnrecoverableMovies: false,
      ...request,
    }),
  })
}

export function repairSingleMovie(imdbId: string) {
  return fetchJson<SingleMovieRepairResult>(`/diagnostics/repair/${encodeURIComponent(imdbId)}`, {
    method: "POST",
  })
}

export function useInvalidateLibraryCaches() {
  const qc = useQueryClient()
  return async () => {
    useShuffleStore.getState().reset()
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["movies"] }),
      qc.invalidateQueries({ queryKey: ["actors"] }),
      qc.invalidateQueries({ queryKey: ["genres"] }),
      qc.invalidateQueries({ queryKey: ["tags"] }),
      qc.invalidateQueries({ queryKey: ["directors"] }),
      qc.invalidateQueries({ queryKey: ["studios"] }),
      qc.invalidateQueries({ queryKey: ["stats"] }),
      qc.invalidateQueries({ queryKey: ["settings"] }),
      qc.invalidateQueries({ queryKey: ["toolbox"] }),
    ])
  }
}

export function useRunDiagnosticsRepair() {
  const invalidateAll = useInvalidateLibraryCaches()
  return useMutation({
    mutationFn: (request?: DiagnosticsRepairRequest) => runLibraryRepair(request),
    onSuccess: async () => {
      await invalidateAll()
    },
  })
}

export function useRepairSingleMovie() {
  const invalidateAll = useInvalidateLibraryCaches()
  return useMutation({
    mutationFn: (imdbId: string) => repairSingleMovie(imdbId),
    onSuccess: async (res) => {
      if (res.fixed) {
        await invalidateAll()
      }
    },
  })
}
