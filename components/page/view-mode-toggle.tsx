"use client"

import * as React from "react"
import { LayoutGridIcon, TableIcon } from "lucide-react"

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
  const [mode, setMode] = React.useState<ViewMode>(fallback)

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey)
      if (stored === "table" || stored === "grid") setMode(stored)
    } catch {
      // ignore
    }
  }, [storageKey])

  const change = React.useCallback(
    (next: ViewMode) => {
      setMode(next)
      try {
        window.localStorage.setItem(storageKey, next)
      } catch {
        // ignore
      }
    },
    [storageKey]
  )

  return [mode, change] as const
}
