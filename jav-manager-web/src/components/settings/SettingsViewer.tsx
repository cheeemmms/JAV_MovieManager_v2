import { useEffect, useRef, useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertTriangle, Key, Loader2, RefreshCw, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useLayout } from "@/components/layout/AppLayout"
import { useSettings } from "@/services/settingsService"
import { DataBackupCard } from "./DataBackupCard"
import { MovieLibraryCard } from "./MovieLibraryCard"
import { RemoteAccessPanel } from "./RemoteAccessPanel"
import { defaultSettings, settingsSchema, settingsToForm, type SettingsForm } from "./settingsSchema"

export function SettingsViewer() {
  const { openDiagnostics } = useLayout()
  const { data: settings, isLoading, isError, error, refetch } = useSettings()
  const [loadingTimedOut, setLoadingTimedOut] = useState(false)
  const loadingStartRef = useRef(0)
  const hasInitRef = useRef(false)

  const form = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: defaultSettings,
  })
  const { reset } = form

  useEffect(() => {
    if (isLoading) loadingStartRef.current = Date.now()
  }, [isLoading])

  useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setLoadingTimedOut(true), 8000)
    return () => clearTimeout(timer)
  }, [isLoading])

  useEffect(() => {
    if (!settings) return
    if (!hasInitRef.current || !form.formState.isDirty) {
      hasInitRef.current = true
      reset(settingsToForm(settings))
    }
  }, [settings, reset, form.formState.isDirty])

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
          <p className="text-muted-foreground">加载时间比预期长</p>
          <Button variant="outline" onClick={() => { setLoadingTimedOut(false); refetch() }}>
            <RefreshCw className="mr-2 h-4 w-4" />
            重试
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
            {error instanceof Error ? error.message : "设置加载失败"}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            重试
          </Button>
        </div>
      </div>
    )
  }

  return (
    <FormProvider {...form}>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <span className="text-eyebrow">配置</span>
          <h1 className="mt-1 text-2xl font-bold">设置</h1>
          <p className="mt-1 text-sm text-muted-foreground">配置影片库与扫描选项</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <MovieLibraryCard />
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wrench className="h-5 w-5" />
                  自动检修与修复
                </CardTitle>
                <CardDescription>一键排查视频路径失效、新加视频漏扫与封面缺失</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  遇到网页打不开视频、提示找不到文件位置，或新放进文件夹的视频没有显示时，点击下方按钮即可自动定位并修复。
                </p>
                <Button type="button" variant="default" className="w-full gap-2" onClick={openDiagnostics}>
                  <Wrench className="h-4 w-4" />
                  打开自动检修向导
                </Button>
              </CardContent>
            </Card>
            <DataBackupCard />
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Key className="h-5 w-5" />
                  远程访问
                </CardTitle>
                <CardDescription>从其他设备访问片库</CardDescription>
              </CardHeader>
              <CardContent>
                <RemoteAccessPanel />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </FormProvider>
  )
}
