"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Reservation, RestaurantTable } from "@/lib/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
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
    try {
      const [rows, floor] = await withAuth(async (token) =>
        Promise.all([
          api.reservations.list(token),
          api.tables.list(token),
        ])
      )
      setReservations(rows)
      setTables(floor)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

  async function createReservation() {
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
    <div className="grid flex-1 gap-6 p-4 lg:grid-cols-[320px_1fr] lg:p-6">
      <aside className="space-y-3 rounded-xl border p-4">
        <h2 className="text-sm font-medium">New reservation</h2>
        <div className="space-y-2">
          <Label>Guest name</Label>
          <Input
            value={form.guestName}
            onChange={(e) => setForm({ ...form, guestName: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input
            value={form.guestPhone}
            onChange={(e) => setForm({ ...form, guestPhone: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Party size</Label>
          <Input
            type="number"
            value={form.partySize}
            onChange={(e) => setForm({ ...form, partySize: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Date & time</Label>
          <Input
            type="datetime-local"
            value={form.reservedAt}
            onChange={(e) => setForm({ ...form, reservedAt: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Table (optional)</Label>
          <Select
            value={form.tableId || null}
            onValueChange={(v) => setForm({ ...form, tableId: v ?? "" })}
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
        </div>
        <div className="space-y-2">
          <Label>Notes</Label>
          <Input
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        <Button disabled={busy} onClick={createReservation} className="w-full">
          Book table
        </Button>
      </aside>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Upcoming reservations</h2>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead>When</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reservations.map((r) => (
                <TableRow key={r.id}>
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
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="space-x-2 text-right">
                    {r.status === "booked" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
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
              {reservations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    No reservations yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}
