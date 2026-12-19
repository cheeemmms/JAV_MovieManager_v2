import { z } from "zod"

export const settingsSchema = z.object({
  movieDirectory: z.string().min(1, "请填写影片目录"),
  actorPhotoDirectory: z.string().optional(),
  dateRange: z.number().min(-1),
  scrapeActorInfo: z.boolean(),
  forceUpdate: z.boolean(),
  previewGenerationEnabled: z.boolean(),
  scanNoMetadataMovies: z.boolean(),
  javspEnabled: z.boolean(),
  javspProxyPort: z.string().optional(),
  javspScanDirectory: z.string().optional(),
  javspPythonPath: z.string().optional(),
  javspCrawlers: z.string().optional(),
})

export type SettingsForm = z.infer<typeof settingsSchema>

export const defaultSettings: SettingsForm = {
  movieDirectory: "",
  actorPhotoDirectory: "",
  dateRange: -1,
  scrapeActorInfo: false,
  forceUpdate: false,
  previewGenerationEnabled: true,
  scanNoMetadataMovies: true,
  javspEnabled: false,
  javspProxyPort: "",
  javspScanDirectory: "",
  javspPythonPath: "",
  javspCrawlers: "",
}

export function settingsToForm(settings: Record<string, string>): SettingsForm {
  return {
    movieDirectory: settings.MovieDirectory || "",
    actorPhotoDirectory: settings.ActorPhotoDirectory || "",
    dateRange: Number(settings.ScanDateRange) || -1,
    scrapeActorInfo: settings.ScanScrapeActorInfo === "true",
    forceUpdate: settings.ScanForceUpdate === "true",
    previewGenerationEnabled: settings.PreviewGenerationEnabled !== "false",
    scanNoMetadataMovies: settings.ScanNoMetadataMovies !== "false",
    javspEnabled: settings["JavSP:Enabled"] === "true",
    javspProxyPort: settings["JavSP:ProxyPort"] || "",
    javspScanDirectory: settings["JavSP:ScanDirectory"] || "",
    javspPythonPath: settings["JavSP:PythonPath"] || "",
    javspCrawlers: settings["JavSP:CrawlerSelection"] || "",
  }
}

export function formToPayload(data: SettingsForm): Record<string, string> {
  return {
    MovieDirectory: data.movieDirectory,
    ActorPhotoDirectory: data.actorPhotoDirectory || "",
    ScanDateRange: String(data.dateRange),
    ScanScrapeActorInfo: String(data.scrapeActorInfo),
    ScanForceUpdate: String(data.forceUpdate),
    PreviewGenerationEnabled: String(data.previewGenerationEnabled),
    ScanNoMetadataMovies: String(data.scanNoMetadataMovies),
    "JavSP:Enabled": String(data.javspEnabled),
    "JavSP:ProxyPort": data.javspProxyPort || "",
    "JavSP:ScanDirectory": data.javspScanDirectory || "",
    "JavSP:PythonPath": data.javspPythonPath || "",
    "JavSP:CrawlerSelection": data.javspCrawlers || "",
  }
}
