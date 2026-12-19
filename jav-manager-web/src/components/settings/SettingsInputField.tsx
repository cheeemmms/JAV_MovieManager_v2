import type { ComponentProps, ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { Input } from "@/components/ui/input"

interface SettingsInputFieldProps extends ComponentProps<typeof Input> {
  id: string
  label: string
  icon: LucideIcon
  hint?: ReactNode
  error?: string
}

export function SettingsInputField({ id, label, icon: Icon, hint, error, ...inputProps }: SettingsInputFieldProps) {
  return (
    <div className="space-y-3">
      <label htmlFor={id} className="text-sm font-medium flex items-center gap-2">
        <Icon className="h-4 w-4" />
        {label}
      </label>
      <Input id={id} className="h-11" {...inputProps} />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}
