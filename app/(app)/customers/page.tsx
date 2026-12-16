"use client"

import * as React from "react"
import { ContactIcon, PlusIcon, UsersIcon } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Customer } from "@/lib/api/types"
import {
  EmptyState,
  Field,
  ListShell,
  PageFrame,
  PageHeader,
  PageToolbar,
  ViewModeToggle,
  useViewMode,
} from "@/components/page"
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
  const [query, setQuery] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    name: "",
    phone: "",
    email: "",
    notes: "",
  })
  const [busy, setBusy] = React.useState(false)
  const [viewMode, setViewMode] = useViewMode("rms.customers.view", "table")

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const data = await withAuth((token) =>
        api.customers.list(token, query || undefined)
      )
      setCustomers(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [withAuth, query])

  React.useEffect(() => {
    load()
  }, [load])

  React.useEffect(() => {
    const id = window.setTimeout(() => setQuery(search.trim()), 250)
    return () => window.clearTimeout(id)
  }, [search])

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault()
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
      setCreateOpen(false)
      toast.success("Customer created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Guest CRM"
        eyebrowIcon={<ContactIcon className="size-3.5 text-[#FF7900]" />}
        title="Customers"
        description="Keep guest contacts handy for reservations, POS, and follow-ups."
        actions={
          <Button
            className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
            onClick={() => setCreateOpen(true)}
          >
            <PlusIcon className="size-4" />
            Add customer
          </Button>
        }
      />

      <PageToolbar
        search={{
          value: search,
          onChange: setSearch,
          placeholder: "Search name, phone, or email",
        }}
        actions={<ViewModeToggle value={viewMode} onChange={setViewMode} />}
      />

      <ListShell
        title="Guest directory"
        subtitle={
          loading
            ? "Loading…"
            : `${customers.length} guest${customers.length === 1 ? "" : "s"}`
        }
      >
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-muted-foreground">
            Loading customers…
          </div>
        ) : customers.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<UsersIcon className="size-5" />}
              title="No customers yet"
              description="Add regulars so the floor and POS can find them quickly."
              action={
                <Button
                  className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                  onClick={() => setCreateOpen(true)}
                >
                  Add first customer
                </Button>
              }
            />
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {customers.map((c) => (
              <article
                key={c.id}
                className="q-interactive rounded-xl border border-border bg-card p-4"
              >
                <p className="font-semibold text-foreground">{c.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {c.phone ?? "No phone"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {c.email ?? "No email"}
                </p>
                {c.notes ? (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                    {c.notes}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id} className="hover:bg-muted/40">
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.phone ?? "—"}</TableCell>
                    <TableCell>{c.email ?? "—"}</TableCell>
                    <TableCell className="max-w-[280px] truncate text-muted-foreground">
                      {c.notes ?? "—"}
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
          <form onSubmit={createCustomer}>
            <DialogHeader>
              <DialogTitle>Add customer</DialogTitle>
              <DialogDescription>
                Capture guest details for bookings and service.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4">
              <Field label="Name">
                <Input
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Guest name"
                />
              </Field>
              <Field label="Phone">
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Optional"
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Optional"
                />
              </Field>
              <Field label="Notes">
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Preferences, allergies…"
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
                Save customer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}
