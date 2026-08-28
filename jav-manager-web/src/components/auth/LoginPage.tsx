import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Lock, Loader2, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { login, isAuthenticated } from "@/services/authService"

export function LoginPage() {
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [lockUntil, setLockUntil] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated()) {
      navigate("/", { replace: true })
    }
  }, [navigate])

  const [lockSec, setLockSec] = useState(0)

  useEffect(() => {
    if (lockUntil <= 0) return
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000))
      setLockSec(remaining)
      if (remaining <= 0) {
        setLockUntil(0)
        setError("")
      }
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [lockUntil])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password || loading) return

    setLoading(true)
    setError("")

    try {
      await login(password)
      navigate("/", { replace: true })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "登录失败"
      if (msg.includes("Too many attempts")) {
        const match = msg.match(/retryAfter["']?\s*:\s*(\d+)/i)
        const seconds = match ? parseInt(match[1]) : 900
        setLockUntil(Date.now() + seconds * 1000)
        setError(`尝试次数过多，请 ${Math.ceil(seconds / 60)} 分钟后重试。`)
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md rounded-[calc(var(--radius)*1.5)]">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Lock className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-xl">JAV Manager</CardTitle>
          <CardDescription>
            请输入访问密码以继续
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Input
                type="password"
                placeholder="密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                disabled={loading || lockSec > 0}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-[var(--radius)] bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading || lockSec > 0 || !password}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  登录中...
                </>
              ) : lockSec > 0 ? (
                `已锁定（${lockSec} 秒）`
              ) : (
                "登录"
              )}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            仅限家庭网络访问
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
