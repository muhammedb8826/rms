"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { RestaurantTable, TableStatus } from "@/lib/api/types"
import { SquareMenuIcon } from "lucide-react"
import { hasRole, MANAGEMENT_ROLES } from "@/lib/permissions"
import { PageFrame, PageHeader, PageToolbar } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
  const { user } = useAuth()
  const router = useRouter()
  const canEdit = hasRole(user, MANAGEMENT_ROLES)
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [loading, setLoading] = React.useState(true)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [editMode, setEditMode] = React.useState(false)
  const [filter, setFilter] = React.useState("all")
  const [search, setSearch] = React.useState("")
  const visibleTables = tables.filter(
    (table) =>
      (filter === "all" || table.status === filter) &&
      table.name.toLowerCase().includes(search.trim().toLowerCase())
  )
  const [dragId, setDragId] = React.useState<string | null>(null)
  const [newTable, setNewTable] = React.useState({
    name: "",
    capacity: "4",
    floorSection: "1",
  })

  const load = React.useCallback(
    (signal?: AbortSignal) =>
      withAuth((token) => api.tables.floorPlan(token))
        .then((data) => {
          if (!signal?.aborted) setTables(data)
        })
        .catch((error) => {
          if (!signal?.aborted)
            toast.error(
              error instanceof Error ? error.message : "Failed to load floor"
            )
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false)
        }),
    [withAuth]
  )

  React.useEffect(() => {
    const controller = new AbortController()
    const refresh = () => load(controller.signal)
    void refresh()
    const id = setInterval(refresh, 8000)
    return () => {
      controller.abort()
      clearInterval(id)
    }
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

  async function createTable() {
    if (!newTable.name.trim()) {
      toast.error("Table name required")
      return
    }
    try {
      await withAuth((token) =>
        api.tables.create(token, {
          name: newTable.name.trim(),
          capacity: Number(newTable.capacity) || 4,
          floorX: 40 + tables.length * 20,
          floorY: 40 + tables.length * 10,
          floorWidth: 90,
          floorHeight: 90,
          floorSection: Number(newTable.floorSection) || 1,
        })
      )
      setNewTable({ name: "", capacity: "4", floorSection: "1" })
      toast.success("Table created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    }
  }

  async function persistPosition(table: RestaurantTable, x: number, y: number) {
    try {
      await withAuth((token) =>
        api.tables.updateFloorPlan(token, table.id, {
          floorX: Math.max(0, Math.round(x)),
          floorY: Math.max(0, Math.round(y)),
        })
      )
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Move failed")
    }
  }

  function onPointerDown(tableId: string, e: React.PointerEvent) {
    if (!editMode || !canEdit) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragId(tableId)
    setSelectedId(tableId)
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragId || !editMode) return
    const canvas = e.currentTarget as HTMLDivElement
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left - 45
    const y = e.clientY - rect.top - 45
    setTables((prev) =>
      prev.map((t) =>
        t.id === dragId
          ? { ...t, floorX: Math.max(0, x), floorY: Math.max(0, y) }
          : t
      )
    )
  }

  async function onPointerUp() {
    if (!dragId) return
    const table = tables.find((t) => t.id === dragId)
    setDragId(null)
    if (table) {
      await persistPosition(table, table.floorX, table.floorY)
    }
  }

  const maxX = Math.max(400, ...tables.map((t) => t.floorX + t.floorWidth + 40))
  const maxY = Math.max(
    320,
    ...tables.map((t) => t.floorY + t.floorHeight + 40)
  )

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Dining room"
        eyebrowIcon={<SquareMenuIcon className="size-3.5 text-[#FF7900]" />}
        title="Floor"
        description="Seat guests, update table status, and jump into POS."
      />
      {!editMode && (
        <PageToolbar
          search={{
            value: search,
            onChange: setSearch,
            placeholder: "Find a table",
          }}
          filters={
            <select
              aria-label="Table status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All tables</option>
              {Object.keys(STATUS_COLOR).map((s) => (
                <option value={s} key={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          }
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-4 lg:flex-row">
        <div
          className={
            "floor-map q-surface min-h-[420px] flex-1 overflow-auto bg-muted/30" +
            (editMode ? "" : " table-cards")
          }
        >
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Loading floor plan…
            </div>
          ) : tables.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="font-medium">No tables yet</p>
              <p className="text-sm text-muted-foreground">
                Use Add table to set up the floor.
              </p>
            </div>
          ) : !editMode && !visibleTables.length ? (
            <p className="p-4 text-center text-sm">
              No tables match these filters.
            </p>
          ) : (
            <div
              className="relative"
              style={{ width: maxX, height: maxY, minWidth: "100%" }}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
            >
              {(editMode ? tables : visibleTables).map((table) => (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => setSelectedId(table.id)}
                  onPointerDown={(e) => onPointerDown(table.id, e)}
                  className={`absolute flex flex-col items-center justify-center rounded-lg border-2 text-sm font-medium transition ${
                    STATUS_COLOR[table.status]
                  } ${selectedId === table.id ? "ring-2 ring-ring ring-offset-2" : ""} ${
                    editMode ? "cursor-move" : ""
                  }`}
                  style={{
                    left: table.floorX,
                    top: table.floorY,
                    width: table.floorWidth,
                    height: table.floorHeight,
                  }}
                >
                  <span>{table.name}</span>
                  <span className="text-xs capitalize md:hidden">
                    {table.status}
                  </span>
                  <span className="text-xs opacity-70">
                    {table.capacity} seats
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="q-surface w-full shrink-0 space-y-4 p-4 lg:w-80">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Table details</h2>
            {canEdit ? (
              <Button
                size="sm"
                variant={editMode ? "default" : "outline"}
                onClick={() => setEditMode((v) => !v)}
              >
                {editMode ? "Done editing" : "Edit layout"}
              </Button>
            ) : null}
          </div>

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
                  onValueChange={(v: string | null) => {
                    if (v) updateStatus(v as TableStatus)
                  }}
                  items={(
                    ["available", "occupied", "reserved", "dirty"] as const
                  ).map((s) => ({ value: s, label: s }))}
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
                  router.push(
                    `/pos?tableId=${selected.id}&tableName=${encodeURIComponent(selected.name)}`
                  )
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

          {canEdit ? (
            <div className="space-y-3 border-t pt-4">
              <h3 className="text-sm font-medium">Add table</h3>
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={newTable.name}
                  onChange={(e) =>
                    setNewTable({ ...newTable, name: e.target.value })
                  }
                  placeholder="T6"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <Label>Capacity</Label>
                  <Input
                    type="number"
                    value={newTable.capacity}
                    onChange={(e) =>
                      setNewTable({ ...newTable, capacity: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Section</Label>
                  <Input
                    type="number"
                    value={newTable.floorSection}
                    onChange={(e) =>
                      setNewTable({ ...newTable, floorSection: e.target.value })
                    }
                  />
                </div>
              </div>
              <Button
                className="w-full"
                variant="outline"
                onClick={createTable}
              >
                Create table
              </Button>
              {editMode ? (
                <p className="text-xs text-muted-foreground">
                  Drag tables to reposition, then release to save.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="border-t pt-4 text-xs text-muted-foreground">
            <Link href="/pos" className="underline-offset-2 hover:underline">
              Go to POS
            </Link>
          </div>
        </aside>
      </div>
    </PageFrame>
  )
}
