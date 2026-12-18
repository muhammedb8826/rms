"use client"

import * as React from "react"
import { Building2, CalendarDays, CheckCircle2, Plus, Users } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Reservation, RestaurantTable } from "@/lib/api/types"
import {
  DesignHeading,
  DesignMetrics,
  DesignStatus,
} from "@/components/design-ui"
import { Field } from "@/components/page"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export default function ReservationsPage() {
  const { withAuth } = useApi()
  const [reservations, setReservations] = React.useState<Reservation[]>([])
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [search, setSearch] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    guestName: "",
    guestPhone: "",
    partySize: "2",
    reservedAt: "",
    tableId: "",
    notes: "",
  })
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [rows, floor] = await withAuth(async (token) =>
        Promise.all([api.reservations.list(token), api.tables.list(token)])
      )
      setReservations(rows)
      setTables(floor)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return reservations.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false
      if (!q) return true
      return (
        r.guestName.toLowerCase().includes(q) ||
        (r.guestPhone ?? "").toLowerCase().includes(q) ||
        (r.table?.name ?? "").toLowerCase().includes(q)
      )
    })
  }, [reservations, search, statusFilter])

  async function createReservation(e: React.FormEvent) {
    e.preventDefault()
    if (!form.guestName || !form.reservedAt) {
      toast.error("Guest name and time are required")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.reservations.create(token, {
          guestName: form.guestName,
          guestPhone: form.guestPhone || undefined,
          partySize: Number(form.partySize) || 2,
          reservedAt: new Date(form.reservedAt).toISOString(),
          tableId: form.tableId || undefined,
          notes: form.notes || undefined,
        })
      )
      setForm({
        guestName: "",
        guestPhone: "",
        partySize: "2",
        reservedAt: "",
        tableId: "",
        notes: "",
      })
      setCreateOpen(false)
      toast.success("Reservation booked")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function seat(id: string) {
    try {
      await withAuth((token) => api.reservations.seat(token, id))
      toast.success("Guests seated")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Seat failed")
    }
  }

  async function cancel(id: string) {
    try {
      await withAuth((token) => api.reservations.cancel(token, id))
      toast.success("Reservation cancelled")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Cancel failed")
    }
  }

  const confirmed = reservations.filter((r) => r.status === "booked").length
  const guests = reservations.reduce((sum, r) => sum + r.partySize, 0)

  return (
    <div className="design-page">
      <DesignHeading
        title="Reservations"
        description="Manage table bookings and guest arrival."
        actions={
          <button
            type="button"
            className="overview-link design-primary"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={16} />
            New reservation
          </button>
        }
      />
      <DesignMetrics
        items={[
          { label: "Bookings", value: reservations.length, icon: CalendarDays },
          { label: "Confirmed", value: confirmed, icon: CheckCircle2 },
          { label: "Guests", value: guests, icon: Users },
          { label: "Tables", value: tables.length, icon: Building2 },
        ]}
      />
      <section className="design-panel">
        <header className="design-toolbar">
          <label className="design-search">
            <input
              type="search"
              placeholder="Search bookings"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {["booked", "seated", "cancelled", "completed", "no_show"].map(
              (status) => (
                <option key={status} value={status}>
                  {status.replace("_", " ")}
                </option>
              )
            )}
          </select>
        </header>
        {loading ? (
          <p className="design-empty">Loading reservations…</p>
        ) : (
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Reference",
                    "Guest",
                    "Date & time",
                    "Guests",
                    "Table",
                    "Status",
                    "",
                  ].map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Reference">
                      <b>{r.id.slice(0, 8).toUpperCase()}</b>
                    </td>
                    <td data-label="Guest">
                      <b>{r.guestName}</b>
                      <div className="text-xs text-muted-foreground">
                        {r.guestPhone || "No phone"}
                      </div>
                    </td>
                    <td data-label="Date & time">
                      {new Date(r.reservedAt).toLocaleString()}
                    </td>
                    <td data-label="Guests">{r.partySize}</td>
                    <td data-label="Table">{r.table?.name || "Unassigned"}</td>
                    <td data-label="Status">
                      <DesignStatus value={r.status.replace("_", " ")} />
                    </td>
                    <td>
                      <div className="flex gap-2">
                        {r.status === "booked" && (
                          <>
                            <Button size="sm" onClick={() => seat(r.id)}>
                              Seat
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => cancel(r.id)}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <p className="design-empty">No reservations match these filters.</p>
            )}
          </div>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={createReservation}>
            <DialogHeader>
              <DialogTitle>New reservation</DialogTitle>
              <DialogDescription>
                Capture party details and optional table assignment.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4">
              <Field label="Guest name">
                <Input
                  autoFocus
                  value={form.guestName}
                  onChange={(e) =>
                    setForm({ ...form, guestName: e.target.value })
                  }
                />
              </Field>
              <Field label="Phone">
                <Input
                  value={form.guestPhone}
                  onChange={(e) =>
                    setForm({ ...form, guestPhone: e.target.value })
                  }
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Party size">
                  <Input
                    type="number"
                    min={1}
                    value={form.partySize}
                    onChange={(e) =>
                      setForm({ ...form, partySize: e.target.value })
                    }
                  />
                </Field>
                <Field label="Date & time">
                  <Input
                    type="datetime-local"
                    value={form.reservedAt}
                    onChange={(e) =>
                      setForm({ ...form, reservedAt: e.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Table (optional)">
                <Select
                  value={form.tableId || null}
                  onValueChange={(v: string | null) =>
                    setForm({ ...form, tableId: v ?? "" })
                  }
                  items={tables.map((t) => ({
                    value: t.id,
                    label: `${t.name} · ${t.capacity} seats`,
                  }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Any / assign later" />
                  </SelectTrigger>
                  <SelectContent>
                    {tables.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} · {t.capacity} seats
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Notes">
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Occasion, allergies…"
                />
              </Field>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy} className="design-primary">
                Confirm booking
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
