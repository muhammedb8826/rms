"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { RestaurantTable, TableStatus } from "@/lib/api/types"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const STATUS_COLOR: Record<TableStatus, string> = {
  available: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  occupied: "bg-amber-500/15 text-amber-800 border-amber-500/30",
  reserved: "bg-sky-500/15 text-sky-800 border-sky-500/30",
  dirty: "bg-rose-500/15 text-rose-800 border-rose-500/30",
}

export default function FloorPage() {
  const { withAuth } = useApi()
  const router = useRouter()
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [loading, setLoading] = React.useState(true)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((token) => api.tables.floorPlan(token))
      setTables(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load floor")
    } finally {
      setLoading(false)
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
    const id = setInterval(load, 8000)
    return () => clearInterval(id)
  }, [load])

  const selected = tables.find((t) => t.id === selectedId) ?? null

  async function updateStatus(status: TableStatus) {
    if (!selected) return
    try {
      await withAuth((token) =>
        api.tables.updateStatus(token, selected.id, status)
      )
      toast.success(`${selected.name} → ${status}`)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed")
    }
  }

  const maxX = Math.max(400, ...tables.map((t) => t.floorX + t.floorWidth + 40))
  const maxY = Math.max(320, ...tables.map((t) => t.floorY + t.floorHeight + 40))

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 lg:flex-row lg:p-6">
      <div className="min-h-[420px] flex-1 overflow-auto rounded-xl border bg-muted/30">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Loading floor plan…
          </div>
        ) : tables.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <p className="font-medium">No tables yet</p>
            <p className="text-sm text-muted-foreground">
              Create tables via the API, then refresh.
            </p>
          </div>
        ) : (
          <div
            className="relative"
            style={{ width: maxX, height: maxY, minWidth: "100%" }}
          >
            {tables.map((table) => (
              <button
                key={table.id}
                type="button"
                onClick={() => setSelectedId(table.id)}
                className={`absolute flex flex-col items-center justify-center rounded-lg border-2 text-sm font-medium transition ${
                  STATUS_COLOR[table.status]
                } ${selectedId === table.id ? "ring-2 ring-ring ring-offset-2" : ""}`}
                style={{
                  left: table.floorX,
                  top: table.floorY,
                  width: table.floorWidth,
                  height: table.floorHeight,
                }}
              >
                <span>{table.name}</span>
                <span className="text-xs opacity-70">{table.capacity} seats</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <aside className="w-full shrink-0 space-y-4 rounded-xl border p-4 lg:w-72">
        <h2 className="text-sm font-medium">Table details</h2>
        {selected ? (
          <>
            <div className="space-y-1">
              <p className="text-lg font-semibold">{selected.name}</p>
              <Badge variant="outline" className="capitalize">
                {selected.status}
              </Badge>
              <p className="text-sm text-muted-foreground">
                Capacity {selected.capacity} · Section {selected.floorSection}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Set status
              </p>
              <Select
                value={selected.status}
                onValueChange={(v) => {
                  if (v) updateStatus(v as TableStatus)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    ["available", "occupied", "reserved", "dirty"] as const
                  ).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              className="w-full"
              onClick={() =>
                router.push(`/pos?tableId=${selected.id}&tableName=${encodeURIComponent(selected.name)}`)
              }
            >
              Open POS for {selected.name}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Select a table on the floor plan.
          </p>
        )}

        <div className="border-t pt-4 text-xs text-muted-foreground">
          Legend:{" "}
          <Link href="/pos" className="underline-offset-2 hover:underline">
            go to POS
          </Link>
        </div>
      </aside>
    </div>
  )
}
