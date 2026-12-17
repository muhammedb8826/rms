import { SearchIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function PageToolbar({
  search,
  filters,
  actions,
  status,
  className,
}: {
  search?: {
    value: string
    onChange: (value: string) => void
    placeholder?: string
  }
  filters?: React.ReactNode
  actions?: React.ReactNode
  status?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "page-tools q-surface flex flex-wrap flex-col gap-3 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4",
        className
      )}
    >
      {search ? (
        <div className="tool-search relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={search.placeholder ?? "Search"}
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            placeholder={search.placeholder ?? "Search…"}
            className="pl-9"
          />
        </div>
      ) : (
        <div className="min-w-0 flex-1" />
      )}
      {filters ? (
        <div className="tool-filters flex flex-wrap items-center gap-2">
          {filters}
        </div>
      ) : null}
      {status}
      {actions ? (
        <div className="tool-actions flex flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  )
}
