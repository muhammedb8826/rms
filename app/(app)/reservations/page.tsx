"use client"

import * as React from "react"
import { CalendarDaysIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Reservation, RestaurantTable } from "@/lib/api/types"
import {
  EmptyState,
  Field,
  ListShell,
  Metric,
  PageFrame,
  PageHeader,
  PageToolbar,
  ViewModeToggle,
  useViewMode,
} from "@/components/page"
import { Badge } from "@/components/ui/badge"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function ReservationsPage() {
  const { withAuth } = useApi()
  const [reservations, setReservations] = React.useState<Reservation[]>([])
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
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
  const [viewMode, setViewMode] = useViewMode("rms.reservations.view", "table")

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

  const bookedCount = reservations.filter((r) => r.status === "booked").length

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

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Front of house"
        eyebrowIcon={<CalendarDaysIcon className="size-3.5 text-[#FF7900]" />}
        title="Reservations"
        description="Book parties, assign tables, and seat guests from one board."
        actions={
          <Button
            className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
            onClick={() => setCreateOpen(true)}
          >
            <PlusIcon className="size-4" />
            Book table
          </Button>
        }
      />

      <div className="q-fade-in grid gap-3 sm:grid-cols-3">
        <Metric
          label="Total bookings"
          value={String(reservations.length)}
          hint="All statuses"
          tone="navy"
        />
        <Metric
          label="Awaiting seat"
          value={String(bookedCount)}
          hint="Booked now"
          tone="orange"
        />
        <Metric
          label="Tables"
          value={String(tables.length)}
          hint="On floor plan"
          tone="soft"
        />
      </div>

      <PageToolbar
        search={{
          value: search,
          onChange: setSearch,
          placeholder: "Search guest, phone, or table",
        }}
        filters={
          <Select
            value={statusFilter}
            onValueChange={(v: string | null) => setStatusFilter(v ?? "all")}
            items={[
              { value: "all", label: "All statuses" },
              { value: "booked", label: "Booked" },
              { value: "seated", label: "Seated" },
              { value: "cancelled", label: "Cancelled" },
              { value: "completed", label: "Completed" },
              { value: "no_show", label: "No show" },
            ]}
          >
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="booked">Booked</SelectItem>
              <SelectItem value="seated">Seated</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="no_show">No show</SelectItem>
            </SelectContent>
          </Select>
        }
        actions={<ViewModeToggle value={viewMode} onChange={setViewMode} />}
      />

      <ListShell
        title="Reservation board"
        subtitle={
          loading ? "Loading…" : `${filtered.length} shown`
        }
      >
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-muted-foreground">
            Loading reservations…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<CalendarDaysIcon className="size-5" />}
              title="No reservations"
              description="Book the next party or clear filters to see more."
              action={
                <Button
                  className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                  onClick={() => setCreateOpen(true)}
                >
                  Book table
                </Button>
              }
            />
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((r) => (
              <article
                key={r.id}
                className="q-interactive space-y-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.guestName}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.guestPhone ?? "No phone"}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {r.status.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {new Date(r.reservedAt).toLocaleString()}
                </p>
                <p className="text-sm">
                  Party {r.partySize}
                  {r.table?.name ? ` · ${r.table.name}` : ""}
                </p>
                {r.status === "booked" ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1 bg-[#082B60] text-white hover:bg-[#061B3B]"
                      onClick={() => seat(r.id)}
                    >
                      Seat
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => cancel(r.id)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Guest</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Table</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id} className="hover:bg-muted/40">
                    <TableCell className="font-medium">
                      {r.guestName}
                      {r.guestPhone ? (
                        <span className="block text-xs text-muted-foreground">
                          {r.guestPhone}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {new Date(r.reservedAt).toLocaleString()}
                    </TableCell>
                    <TableCell>{r.partySize}</TableCell>
                    <TableCell>{r.table?.name ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {r.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      {r.status === "booked" ? (
                        <>
                          <Button
                            size="sm"
                            className="bg-[#082B60] text-white hover:bg-[#061B3B]"
                            onClick={() => seat(r.id)}
                          >
                            Seat
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cancel(r.id)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </ListShell>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={createReservation}>
            <DialogHeader>
              <DialogTitle>Book a table</DialogTitle>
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
                  onValueChange={(v: string | null) => setForm({ ...form, tableId: v ?? "" })}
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
              <Button
                type="submit"
                disabled={busy}
                className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              >
                Confirm booking
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}
