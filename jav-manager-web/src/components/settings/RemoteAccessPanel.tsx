import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Copy, Globe, Key, Loader2, Shield, Trash2, Wifi, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  getAuthStatus,
  getNetworkInfo,
  getSessions,
  revokeAllSessions,
  revokeSession,
  setPasswordViaSettings,
} from "@/services/authService"

export function RemoteAccessPanel() {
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

  const handleSetPassword = async () => {
    if (password.length < 4) {
      toast.error("密码至少 4 位")
      return
    }
    if (password !== passwordConfirm) {
      toast.error("两次输入的密码不一致")
      return
    }
    setPasswordSaving(true)
    try {
      await setPasswordViaSettings(password)
      toast.success("密码已更新，所有会话已注销")
      setPassword("")
      setPasswordConfirm("")
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "密码设置失败")
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleRevokeSession = async (id: number) => {
    try {
      await revokeSession(id)
      toast.success("会话已注销")
      qc.invalidateQueries({ queryKey: ["settings", "sessions"] })
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch {
      toast.error("会话注销失败")
    }
  }

  const handleRevokeAll = async () => {
    try {
      await revokeAllSessions()
      toast.success("所有会话已注销")
      qc.invalidateQueries({ queryKey: ["settings", "sessions"] })
      qc.invalidateQueries({ queryKey: ["auth", "status"] })
    } catch {
      toast.error("会话注销失败")
    }
  }

  const handleCopyIp = (ip: string) => {
    navigator.clipboard.writeText(ip)
    toast.success("地址已复制到剪贴板")
  }

  if (authLoading || networkLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        正在加载远程访问信息...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Key className="h-4 w-4" />
          访问密码
        </h3>
        <p className="text-xs text-muted-foreground">
          {authStatus?.hasPassword
            ? "已设置密码，可在下方修改（将注销所有会话）。"
            : "尚未设置密码，设置一个即可启用远程访问。"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Input
            type="password"
            placeholder="密码（至少 4 位）"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={passwordSaving}
            className="h-10"
          />
          <Input
            type="password"
            placeholder="确认密码"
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
            <><Loader2 className="mr-2 h-3 w-3 animate-spin" />保存中...</>
          ) : (
            <>{authStatus?.hasPassword ? "修改密码" : "设置密码"}</>
          )}
        </Button>
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Wifi className="h-4 w-4" />
          网络信息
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
              在手机浏览器中打开这些地址，首次访问时请接受证书警告。
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            未检测到活动的网络接口，请检查网络连接。
          </p>
        )}
      </div>

      {networkInfo?.portForwardingDetected && (
        <>
          <Separator />
          <div className="rounded-[var(--radius)] border border-destructive/50 bg-destructive/10 p-4 flex items-start gap-3">
            <Globe className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-destructive">检测到公网暴露</p>
              <p className="text-xs text-muted-foreground mt-1">
                端口 {networkInfo.port} 似乎可从公网访问，存在安全风险。
                请检查路由器的端口转发设置。
              </p>
            </div>
          </div>
        </>
      )}

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Shield className="h-4 w-4" />
          活动会话
          {authStatus?.activeSessions != null && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
              {authStatus.activeSessions}
            </span>
          )}
        </h3>

        {sessionsLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在加载会话...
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
                    最近活动：{new Date(s.lastActiveAt).toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    过期时间：{new Date(s.expiresAt).toLocaleDateString()}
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
              注销所有会话
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">暂无活动会话</p>
        )}
      </div>

      <Separator />

      <div className="rounded-[var(--radius)] border bg-muted/30 p-4">
        <p className="text-xs text-muted-foreground">
          <strong>证书警告：</strong>由于 HTTPS 证书为自签名，浏览器会显示安全警告。
          在手机上点击「高级」后选择「继续」即可。
          在家庭网络环境下这是安全的。
        </p>
      </div>
    </div>
  )
}
