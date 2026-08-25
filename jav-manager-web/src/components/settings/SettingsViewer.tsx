import { useEffect, useState, useRef } from "react"
import { useForm, Controller } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ScanLine, Save, Loader2, AlertTriangle, RefreshCw, Copy, X, Shield, Wifi, Globe, Key, Trash2, FolderOpen, Image, Calendar, Users, RotateCcw, PlayCircle, Download, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useSettings, useSaveSettings, useTriggerScan, useSyncActorAvatars, type ActorAvatarSyncResult } from "@/services/settingsService"
import {
  getAuthStatus,
  setPasswordViaSettings,
  getNetworkInfo,
  getSessions,
  revokeSession,
  revokeAllSessions,
} from "@/services/authService"

const settingsSchema = z.object({
  movieDirectory: z.string().min(1, "Movie directory is required"),
  actorPhotoDirectory: z.string().optional(),
  dateRange: z.number().min(-1),
  scrapeActorInfo: z.boolean(),
  forceUpdate: z.boolean(),
  previewGenerationEnabled: z.boolean(),
  scanNoMetadataMovies: z.boolean(),
})

type SettingsForm = z.infer<typeof settingsSchema>

export function SettingsViewer() {
  const { data: settings, isLoading, isError, error, refetch } = useSettings()
  const saveMutation = useSaveSettings()
  const scanMutation = useTriggerScan()
  const avatarSyncMutation = useSyncActorAvatars()
  const [avatarSyncResult, setAvatarSyncResult] = useState<ActorAvatarSyncResult | null>(null)
  const [loadingTimedOut, setLoadingTimedOut] = useState(false)
  const loadingStartRef = useRef(0)
  const hasInitRef = useRef(false)

  const {
    register,
    handleSubmit,
    reset,
    control,
    getValues,
    formState: { errors, isDirty },
  } = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      movieDirectory: "",
      actorPhotoDirectory: "",
      dateRange: -1,
      scrapeActorInfo: false,
      forceUpdate: false,
      previewGenerationEnabled: true,
      scanNoMetadataMovies: true,
    },
  })

  useEffect(() => {
    if (isLoading) {
      loadingStartRef.current = Date.now()
    }
  }, [isLoading])

  useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setLoadingTimedOut(true), 8000)
    return () => clearTimeout(timer)
  }, [isLoading])

  useEffect(() => {
    if (settings && !hasInitRef.current) {
      hasInitRef.current = true
      reset({
        movieDirectory: settings.MovieDirectory || "",
        actorPhotoDirectory: settings.ActorPhotoDirectory || "",
        dateRange: Number(settings.ScanDateRange) || -1,
        scrapeActorInfo: settings.ScanScrapeActorInfo === "true",
        forceUpdate: settings.ScanForceUpdate === "true",
        previewGenerationEnabled: settings.PreviewGenerationEnabled !== "false",
        scanNoMetadataMovies: settings.ScanNoMetadataMovies !== "false",
      })
    }
  }, [settings, reset])

  const onSubmit = async (data: SettingsForm) => {
    try {
      await saveMutation.mutateAsync({
        MovieDirectory: data.movieDirectory,
        ActorPhotoDirectory: data.actorPhotoDirectory || "",
        ScanDateRange: String(data.dateRange),
        ScanScrapeActorInfo: String(data.scrapeActorInfo),
        ScanForceUpdate: String(data.forceUpdate),
        PreviewGenerationEnabled: String(data.previewGenerationEnabled),
        ScanNoMetadataMovies: String(data.scanNoMetadataMovies),
      })
      reset(data)
      toast.success("Settings saved successfully")
    } catch {
      toast.error("Failed to save settings")
    }
  }

  const handleScan = async () => {
    const data = getValues()
    try {
      const result = await scanMutation.mutateAsync({
        directory: data.movieDirectory,
        dateRange: data.dateRange,
        scrapeActorInfo: data.scrapeActorInfo,
        forceUpdate: data.forceUpdate,
      })
      toast.success(`Scan complete: ${result.scanned} movies found (${result.total} total)`)
    } catch {
      toast.error("Scan failed. Check the directory path and try again.")
    }
  }

  const handleSyncAvatars = async () => {
    try {
      const result = await avatarSyncMutation.mutateAsync()
      setAvatarSyncResult(result)
      if (result.error) {
        toast.error(`Avatar sync failed: ${result.error}`)
      } else {
        toast.success(
          `Avatars updated — added ${result.downloaded}, unchanged ${result.unchanged}, removed ${result.deleted}, not matched ${result.notMatched}` +
          (result.errors > 0 ? ` (${result.errors} errors)` : "")
        )
      }
    } catch {
      toast.error("Avatar sync failed. Check the Actor Photo Directory and network connection.")
    }
  }

  if (isLoading && !loadingTimedOut) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (isLoading && loadingTimedOut) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <AlertTriangle className="h-8 w-8 text-amber-500" />
          <p className="text-muted-foreground">Loading is taking longer than expected</p>
          <Button variant="outline" onClick={() => { setLoadingTimedOut(false); refetch(); }}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <p className="text-muted-foreground">
            {error instanceof Error ? error.message : "Failed to load settings"}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-8">
        <span className="text-eyebrow">Configuration</span>
        <h1 className="mt-1 text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure your movie library and scanning options
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5" />
                Movie Library
              </CardTitle>
              <CardDescription>
                Configure your movie and actor photo directories
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-3">
                  <label htmlFor="movieDirectory" className="text-sm font-medium flex items-center gap-2">
                    <FolderOpen className="h-4 w-4" />
                    Movie Directory
                  </label>
                  <Input
                    id="movieDirectory"
                    placeholder="e.g. D:\Movies\JAV"
                    className="h-11"
                    {...register("movieDirectory")}
                  />
                  {errors.movieDirectory && (
                    <p className="text-sm text-destructive">{errors.movieDirectory.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    The root directory containing your movie folders with .nfo metadata files
                  </p>
                </div>

                <div className="space-y-3">
                  <label htmlFor="actorPhotoDirectory" className="text-sm font-medium flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    Actor Photo Directory
                  </label>
                  <Input
                    id="actorPhotoDirectory"
                    placeholder="e.g. D:\Photos\Actors"
                    className="h-11"
                    {...register("actorPhotoDirectory")}
                  />
                  <p className="text-xs text-muted-foreground">
                    Directory containing actor photos named as ActorName.jpg
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    <h3 className="text-sm font-semibold">Auto-maintain Actor Photos</h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Download missing avatars and remove photos for actors no longer in your
                    library, from the community gfriends repository. For local use only.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSyncAvatars}
                    disabled={avatarSyncMutation.isPending}
                    className="flex items-center gap-2"
                  >
                    {avatarSyncMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Updating…
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        Update Avatars
                      </>
                    )}
                  </Button>
                  {avatarSyncResult && !avatarSyncResult.error && (
                    <p className="text-xs text-muted-foreground">
                      Added {avatarSyncResult.downloaded} · Unchanged {avatarSyncResult.unchanged} ·
                      Removed {avatarSyncResult.deleted} · Not matched {avatarSyncResult.notMatched}
                      {avatarSyncResult.errors > 0 && ` · Errors ${avatarSyncResult.errors}`}
                      {avatarSyncResult.notMatchedList.length > 0 && (
                        <>
                          <br />
                          <span className="inline-flex items-center gap-1">
                            <Info className="h-3 w-3" />
                            Not matched: {avatarSyncResult.notMatchedList.slice(0, 10).join(", ")}
                            {avatarSyncResult.notMatchedList.length > 10 && "…"}
                          </span>
                        </>
                      )}
                    </p>
                  )}
                </div>

                <Separator />

                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Scan Options
                    </h3>

                    <div className="space-y-3">
                      <div className="space-y-2">
                        <label htmlFor="dateRange" className="text-sm font-medium">
                          Date Range Filter
                        </label>
                        <Controller
                          name="dateRange"
                          control={control}
                          render={({ field }) => (
                            <select
                              id="dateRange"
                              className="flex h-11 w-full rounded-full border border-input bg-background px-4 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              value={field.value}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            >
                              <option value={-1}>All time</option>
                              <option value={1}>Today</option>
                              <option value={7}>Last 7 days</option>
                              <option value={30}>Last 30 days</option>
                              <option value={90}>Last 90 days</option>
                            </select>
                          )}
                        />
                        <p className="text-xs text-muted-foreground">
                          Only scan movie files modified within this time range
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-2">
                          <Controller
                            name="scrapeActorInfo"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                id="scrapeActorInfo"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            )}
                          />
                          <label htmlFor="scrapeActorInfo" className="text-sm font-medium cursor-pointer">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              Scrape actor info
                            </span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <Controller
                            name="forceUpdate"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                id="forceUpdate"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            )}
                          />
                          <label htmlFor="forceUpdate" className="text-sm font-medium cursor-pointer">
                            <span className="flex items-center gap-1">
                              <RotateCcw className="h-3 w-3" />
                              Force update
                            </span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <Controller
                            name="scanNoMetadataMovies"
                            control={control}
                            render={({ field }) => (
                              <Checkbox
                                id="scanNoMetadataMovies"
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            )}
                          />
                          <label htmlFor="scanNoMetadataMovies" className="text-sm font-medium cursor-pointer">
                            <span className="flex items-center gap-1">
                              <FolderOpen className="h-3 w-3" />
                              扫描无 NFO 影片（含 FC2）
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <PlayCircle className="h-4 w-4" />
                      Playback
                    </h3>
                    <div className="flex items-center gap-2">
                      <Controller
                        name="previewGenerationEnabled"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            id="previewGenerationEnabled"
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        )}
                      />
                      <label htmlFor="previewGenerationEnabled" className="text-sm font-medium cursor-pointer">
                        Generate timeline preview thumbnails
                      </label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Automatically generate hover preview thumbnails when playing a video.
                      Disable to reduce CPU usage on slower machines.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-4">
                  <Button
                    type="button"
                    variant="default"
                    onClick={handleScan}
                    disabled={scanMutation.isPending}
                    className="flex items-center gap-2"
                  >
                    {scanMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Scanning...
                      </>
                    ) : (
                      <>
                        <ScanLine className="h-4 w-4" />
                        Start Scan
                      </>
                    )}
                  </Button>

                  <Button
                    type="submit"
                    variant="outline"
                    disabled={saveMutation.isPending || !isDirty}
                    className="flex items-center gap-2"
                  >
                    {saveMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Settings
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                Remote Access
              </CardTitle>
              <CardDescription>
                Access your library from other devices
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RemoteAccessPanel />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function RemoteAccessPanel() {
  const qc = useQueryClient()
  const { data: authStatus, isLoading: authLoading } = useQuery({
    queryKey: ["auth", "status"],
    queryFn: getAuthStatus,
    refetchInterval: 30_000,
  })
  const { data: networkInfo, isLoading: networkLoading } = useQuery({
    queryKey: ["settings", "network-info"],
    queryFn: getNetworkInfo,
    refetchInterval: 60_000,
  })
  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["settings", "sessions"],
    queryFn: getSessions,
    refetchInterval: 10_000,
  })

  const [password, setPassword] = useState("")
  const [passwordConfirm, setPasswordConfirm] = useState("")
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [, setCopiedIp] = useState("")

  const handleSetPassword = async () => {
    if (password.length < 4) {
      toast.error("Password must be at least 4 characters")
      return
    }
    if (password !== passwordConfirm) {
      toast.error("Passwords do not match")
      return
    }
    setPasswordSaving(true)
    try {
      await setPasswordViaSettings(password)
      toast.success("Password updated. All sessions revoked.")
      setPassword("")
      setPasswordConfirm("")
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to set password")
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleRevokeSession = async (id: number) => {
    try {
      await revokeSession(id)
      toast.success("Session revoked")
      qc.invalidateQueries({ queryKey: ["settings", "sessions"] })
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch {
      toast.error("Failed to revoke session")
    }
  }

  const handleRevokeAll = async () => {
    try {
      await revokeAllSessions()
      toast.success("All sessions revoked")
      qc.invalidateQueries({ queryKey: ["settings", "sessions"] })
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch {
      toast.error("Failed to revoke sessions")
    }
  }

  const handleCopyIp = (ip: string) => {
    navigator.clipboard.writeText(ip)
    setCopiedIp(ip)
    toast.success("IP copied to clipboard")
    setTimeout(() => setCopiedIp(""), 2000)
  }

  if (authLoading || networkLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading remote access info...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Key className="h-4 w-4" />
          Access Password
        </h3>
        <p className="text-xs text-muted-foreground">
          {authStatus?.hasPassword
            ? "Password is set. Change it below (will revoke all sessions)."
            : "No password set. Set one to enable remote access."}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Input
            type="password"
            placeholder="Password (min 4 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={passwordSaving}
            className="h-10"
          />
          <Input
            type="password"
            placeholder="Confirm password"
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            disabled={passwordSaving}
            className="h-10"
          />
        </div>
        <Button
          variant="default"
          size="sm"
          onClick={handleSetPassword}
          disabled={passwordSaving || !password || !passwordConfirm}
          className="w-full sm:w-auto"
        >
          {passwordSaving ? (
            <><Loader2 className="mr-2 h-3 w-3 animate-spin" />Saving...</>
          ) : (
            <>{authStatus?.hasPassword ? "Update Password" : "Set Password"}</>
          )}
        </Button>
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Wifi className="h-4 w-4" />
          Network Information
        </h3>
        {networkInfo?.localIPs && networkInfo.localIPs.length > 0 ? (
          <div className="space-y-2">
            {networkInfo.localIPs.map((ip) => (
              <div key={ip} className="flex items-center gap-2 text-sm">
                <code className="rounded bg-muted px-2 py-1 text-xs font-mono flex-1 truncate">
                  https://{ip}:{networkInfo.port}
                </code>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() => handleCopyIp(`https://${ip}:${networkInfo.port}`)}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Open these URLs on your phone browser. Accept the certificate warning on first visit.
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            No active network interfaces detected. Check your network connection.
          </p>
        )}
      </div>

      {networkInfo?.portForwardingDetected && (
        <>
          <Separator />
          <div className="rounded-[var(--radius)] border border-destructive/50 bg-destructive/10 p-4 flex items-start gap-3">
            <Globe className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-destructive">
                Public Internet Exposure Detected
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Port {networkInfo.port} appears reachable from the public internet.
                This is a security risk. Check your router port forwarding settings.
              </p>
            </div>
          </div>
        </>
      )}

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Shield className="h-4 w-4" />
          Active Sessions
          {authStatus?.activeSessions != null && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
              {authStatus.activeSessions}
            </span>
          )}
        </h3>

        {sessionsLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading sessions...
          </div>
        ) : sessions && sessions.length > 0 ? (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-full border px-3 py-2"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-medium truncate">{s.deviceType}</p>
                  <p className="text-xs text-muted-foreground">
                    Last active: {new Date(s.lastActiveAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Expires: {new Date(s.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive shrink-0 ml-2"
                  onClick={() => handleRevokeSession(s.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="text-destructive w-full sm:w-auto"
              onClick={handleRevokeAll}
            >
              <Trash2 className="mr-2 h-3 w-3" />
              Revoke All Sessions
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No active sessions</p>
        )}
      </div>

      <Separator />

      <div className="rounded-[var(--radius)] border bg-muted/30 p-4">
        <p className="text-xs text-muted-foreground">
          <strong>Certificate Warning:</strong> The browser will show a security warning
          because the HTTPS certificate is self-signed. On your phone, tap
          "Advanced" then "Proceed" to continue. This is safe on your home network.
        </p>
      </div>
    </div>
  )
}