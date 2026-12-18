"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Armchair,
  CalendarDays,
  CheckCircle2,
  Plus,
  Users,
} from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Order, RestaurantTable, TableStatus } from "@/lib/api/types"
import { hasRole, MANAGEMENT_ROLES } from "@/lib/permissions"
import { money } from "@/lib/format"
import {
  DesignHeading,
  DesignMetrics,
  DesignStatus,
} from "@/components/design-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

function tileTone(status: TableStatus) {
  if (status === "available") return "ok"
  if (status === "occupied") return "warn"
  if (status === "dirty") return "bad"
  return "info"
}

function sectionLabel(section: number) {
  return "Section " + section
}

export default function FloorPage() {
  const { withAuth } = useApi()
  const { user } = useAuth()
  const router = useRouter()
  const canEdit = hasRole(user, MANAGEMENT_ROLES)
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [orders, setOrders] = React.useState<Order[]>([])
  const [loading, setLoading] = React.useState(true)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [editMode, setEditMode] = React.useState(false)
  const [filter, setFilter] = React.useState("all")
  const [search, setSearch] = React.useState("")
  const [floor, setFloor] = React.useState("All")
  const [dragId, setDragId] = React.useState<string | null>(null)
  const [newTable, setNewTable] = React.useState({
    name: "",
    capacity: "4",
    floorSection: "1",
  })

  const load = React.useCallback(
    (signal?: AbortSignal) =>
      withAuth((token) =>
        Promise.all([api.tables.floorPlan(token), api.orders.list(token)])
      )
        .then(([data, list]) => {
          if (!signal?.aborted) {
            setTables(data)
            setOrders(list)
          }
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

  const floors = [
    "All",
    ...new Set(tables.map((table) => sectionLabel(table.floorSection))),
  ]
  const visibleTables = tables.filter(
    (table) =>
      (floor === "All" || sectionLabel(table.floorSection) === floor) &&
      (filter === "all" || table.status === filter) &&
      table.name.toLowerCase().includes(search.trim().toLowerCase())
  )
  const selected = tables.find((t) => t.id === selectedId) ?? null
  const selectedOrders = selected
    ? orders.filter(
        (order) =>
          order.tableId === selected.id &&
          !["completed", "cancelled"].includes(order.status)
      )
    : []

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
    if (table) await persistPosition(table, table.floorX, table.floorY)
  }

  const maxX = Math.max(400, ...tables.map((t) => t.floorX + t.floorWidth + 40))
  const maxY = Math.max(
    320,
    ...tables.map((t) => t.floorY + t.floorHeight + 40)
  )

  return (
    <div className="design-page">
      <DesignHeading
        title="Tables & floors"
        description="View availability and open table-specific orders."
        actions={
          canEdit ? (
            <button
              type="button"
              className="overview-link design-primary"
              onClick={() => setEditMode((v) => !v)}
            >
              <Plus size={16} />
              {editMode ? "Done editing" : "Edit layout"}
            </button>
          ) : null
        }
      />
      <DesignMetrics
        items={[
          { label: "Total tables", value: tables.length, icon: Armchair },
          {
            label: "Available",
            value: tables.filter((t) => t.status === "available").length,
            icon: CheckCircle2,
          },
          {
            label: "Occupied",
            value: tables.filter((t) => t.status === "occupied").length,
            icon: Users,
          },
          {
            label: "Reserved",
            value: tables.filter((t) => t.status === "reserved").length,
            icon: CalendarDays,
          },
        ]}
      />

      <div className="design-cols-2">
        <section className="design-panel">
          <header>
            <h2>Floor plan</h2>
          </header>
          <div className="design-toolbar">
            <label className="design-search">
              <input
                type="search"
                placeholder="Find a table"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Table status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All tables</option>
              {["available", "occupied", "reserved", "dirty"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="design-pillrow">
            {floors.map((zone) => (
              <button
                key={zone}
                type="button"
                className={"design-chip" + (floor === zone ? " active" : "")}
                onClick={() => setFloor(zone)}
              >
                {zone}
              </button>
            ))}
          </div>
          {loading ? (
            <p className="design-empty">Loading floor plan…</p>
          ) : editMode ? (
            <div className="overflow-auto p-4">
              <div
                className="relative"
                style={{ width: maxX, height: maxY, minWidth: "100%" }}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
              >
                {tables.map((table) => (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => setSelectedId(table.id)}
                    onPointerDown={(e) => onPointerDown(table.id, e)}
                    className={
                      "absolute flex flex-col items-center justify-center rounded-lg border-2 text-sm font-medium table-tile " +
                      tileTone(table.status) +
                      (selectedId === table.id ? " selected" : "")
                    }
                    style={{
                      left: table.floorX,
                      top: table.floorY,
                      width: table.floorWidth,
                      height: table.floorHeight,
                      minHeight: 0,
                    }}
                  >
                    <span>{table.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="floor-grid p-4">
              {visibleTables.map((table) => (
                <button
                  key={table.id}
                  type="button"
                  className={
                    "table-tile " +
                    tileTone(table.status) +
                    (selectedId === table.id ? " selected" : "")
                  }
                  onClick={() => setSelectedId(table.id)}
                >
                  <Armchair size={28} />
                  <b>{table.name}</b>
                  <span className="text-xs">
                    {table.capacity} seats · {sectionLabel(table.floorSection)}
                  </span>
                  <DesignStatus value={table.status} />
                </button>
              ))}
              {!visibleTables.length && (
                <p className="design-empty">No tables match these filters.</p>
              )}
            </div>
          )}
        </section>

        <section className="design-panel">
          <header>
            <h2>Table details</h2>
          </header>
          <div className="p-5 space-y-4">
            {selected ? (
              <>
                <div>
                  <p className="text-lg font-semibold">{selected.name}</p>
                  <DesignStatus value={selected.status} />
                  <p className="mt-2 text-sm text-muted-foreground">
                    Capacity {selected.capacity} ·{" "}
                    {sectionLabel(selected.floorSection)}
                  </p>
                </div>
                <div className="space-y-2">
                  {selectedOrders.map((order) => (
                    <button
                      key={order.id}
                      type="button"
                      className="design-queue-item"
                      onClick={() => router.push("/orders")}
                    >
                      <div className="flex justify-between">
                        <b>{order.orderNumber}</b>
                        <span>{money(order.total)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {order.server?.name || "Waiter"}
                      </p>
                    </button>
                  ))}
                </div>
                <select
                  className="w-full rounded-lg border bg-background px-3 py-2"
                  value={selected.status}
                  onChange={(e) => updateStatus(e.target.value as TableStatus)}
                >
                  {(["available", "occupied", "reserved", "dirty"] as const).map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
                <Button
                  className="w-full design-primary"
                  onClick={() =>
                    router.push(
                      `/pos?tableId=${selected.id}&tableName=${encodeURIComponent(selected.name)}`
                    )
                  }
                >
                  Start order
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
                        setNewTable({
                          ...newTable,
                          floorSection: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <Button className="w-full" variant="outline" onClick={createTable}>
                  Create table
                </Button>
              </div>
            ) : null}
            <Link href="/pos" className="text-sm underline">
              Go to POS
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
