"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Customer } from "@/lib/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function CustomersPage() {
  const { withAuth } = useApi()
  const [customers, setCustomers] = React.useState<Customer[]>([])
  const [search, setSearch] = React.useState("")
  const [form, setForm] = React.useState({
    name: "",
    phone: "",
    email: "",
    notes: "",
  })
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((token) =>
        api.customers.list(token, search || undefined)
      )
      setCustomers(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth, search])

  React.useEffect(() => {
    load()
  }, [load])

  async function createCustomer() {
    if (!form.name.trim()) {
      toast.error("Name is required")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.customers.create(token, {
          name: form.name.trim(),
          phone: form.phone || undefined,
          email: form.email || undefined,
          notes: form.notes || undefined,
        })
      )
      setForm({ name: "", phone: "", email: "", notes: "" })
      toast.success("Customer created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid flex-1 gap-6 p-4 lg:grid-cols-[320px_1fr] lg:p-6">
      <aside className="space-y-3 rounded-xl border p-4">
        <h2 className="text-sm font-medium">New customer</h2>
        <div className="space-y-2">
          <Label>Name</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Phone</Label>
          <Input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <Input
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Notes</Label>
          <Input
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        <Button disabled={busy} onClick={createCustomer} className="w-full">
          Add customer
        </Button>
      </aside>

      <section className="space-y-3">
        <div className="flex gap-2">
          <Input
            placeholder="Search name, phone, email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button variant="outline" onClick={load}>
            Search
          </Button>
        </div>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.phone ?? "—"}</TableCell>
                  <TableCell>{c.email ?? "—"}</TableCell>
                  <TableCell className="max-w-[240px] truncate">
                    {c.notes ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
              {customers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground">
                    No customers found.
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
