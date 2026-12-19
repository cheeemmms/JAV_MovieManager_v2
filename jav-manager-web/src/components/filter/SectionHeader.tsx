import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface SectionHeaderProps {
  label: string
  expanded: boolean
  onToggle: () => void
  badge?: string
}

export function SectionHeader({ label, expanded, onToggle, badge }: SectionHeaderProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between py-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
    >
      <span className="flex items-center gap-2">
        {label}
        {badge && (
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-primary">
            {badge}
          </span>
        )}
      </span>
      <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
    </button>
  )
}
