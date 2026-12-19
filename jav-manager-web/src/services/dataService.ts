import { fetchJson } from "./api"

export interface BackupPlaybackHistory {
  movieId: string
  startedAt: string
  endedAt?: string | null
  duration: number
  percentage: number
  createdAt: string
}

export interface BackupWatchedMovie {
  imdbId: string
  title: string
  actors: string
  playCount: number
  totalDurationSec: number
  firstWatchedAt: string
  lastWatchedAt: string
}

export interface BackupFollowedStar {
  name: string
  javbusId: string
  createdAt: string
}

export interface BackupJavspSettings {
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

export interface BackupPayload {
  format: "jav-manager-backup"
  schemaVersion: number
  exportedAt: string
  stats: {
    playbackHistories: BackupPlaybackHistory[]
    watchedMovies: BackupWatchedMovie[]
  }
  toolbox: {
    recruit: {
      lastRunDate?: string | null
      stars: BackupFollowedStar[]
    }
    javsp?: BackupJavspSettings | null
  }
  settings: Record<string, string>
}

export interface BackupImportResult {
  historyAdded: number
  historySkippedDuplicate: number
  historySkippedMissingMovie: number
  watchedAdded: number
  watchedUpdated: number
  starsAdded: number
  starsSkipped: number
  settingsUpdated: number
  javspImported: boolean
}

export function exportBackup() {
  return fetchJson<BackupPayload>("/data/export")
}

export function importBackup(payload: BackupPayload) {
  return fetchJson<BackupImportResult>("/data/import", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}
