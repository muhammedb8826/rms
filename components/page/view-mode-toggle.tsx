"use client"

import * as React from "react"
import { LayoutGridIcon, TableIcon } from "lucide-react"

import { useIsMobile } from "@/hooks/use-mobile"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type ViewMode = "table" | "grid"

export function ViewModeToggle({
  value,
  onChange,
  className,
}: {
  value: ViewMode
  onChange: (mode: ViewMode) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg border border-border bg-card p-0.5",
        className
      )}
    >
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className={cn(
          "h-8 gap-1.5 px-2.5",
          value === "table" && "bg-muted text-foreground"
        )}
        aria-label="Table view"
        onClick={() => onChange("table")}
        aria-pressed={value === "table"}
      >
        <TableIcon className="size-3.5" />
        <span className="hidden sm:inline">Table</span>
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className={cn(
          "h-8 gap-1.5 px-2.5",
          value === "grid" && "bg-muted text-foreground"
        )}
        aria-label="Card view"
        onClick={() => onChange("grid")}
        aria-pressed={value === "grid"}
      >
        <LayoutGridIcon className="size-3.5" />
        <span className="hidden sm:inline">Grid</span>
      </Button>
    </div>
  )
}

export function useViewMode(storageKey: string, fallback: ViewMode = "table") {
  const mobile = useIsMobile()
  const key = mobile ? storageKey + ".mobile" : storageKey
  const [modes, setModes] = React.useState<Record<string, ViewMode>>(() => {
    const saved: Record<string, ViewMode> = {}
    if (typeof window === "undefined") return saved
    try {
      for (const id of [storageKey, storageKey + ".mobile"]) {
        const stored = window.localStorage.getItem(id)
        if (stored === "table" || stored === "grid") saved[id] = stored
      }
    } catch {
      // Keep per-device defaults if browser storage is unavailable.
    }
    return saved
  })
  const mode = modes[key] ?? (mobile ? "grid" : fallback)

  const change = React.useCallback(
    (next: ViewMode) => {
      setModes((m) => ({ ...m, [key]: next }))
      try {
        window.localStorage.setItem(key, next)
      } catch {
        // ignore
      }
    },
    [key]
  )

  return [mode, change] as const
}
