"use client"
import * as React from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import {
  Search,
  Plus,
  Download,
  RefreshCw,
  Building2,
  CheckCircle2,
  Clock,
  Files,
} from "lucide-react"
import { toast } from "sonner"
import { groups, records } from "@/lib/workspace.json"
import { apiRequest, apiRequestWithMeta } from "@/lib/api/client"
import { api } from "@/lib/api"
import { money } from "@/lib/format"
import type { Order } from "@/lib/api/types"
import { useApi } from "@/hooks/use-api"
import { useAuth } from "@/components/auth-provider"
import { DesignMetrics } from "@/components/design-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { MenuItemImage } from "@/components/menu-item-image"

type Fields = Record<string, string>
type Row = {
  id: string
  fields: Fields
  revision?: number
  image?: string | null
}
type Schema = {
  desc: string
  singular: string
  fields: string[]
  readonly?: boolean
}
const registry: Record<string, Schema> = records
const live = [
  "categories",
  "movements",
  "suppliers",
  "roles",
  "availability",
  "publishing",
  "digital-menu",
  "finance",
  "reports",
  "performance",
  "receipts",
  "live",
  "notifications",
  "sync",
  "cash-sessions",
]
const titles = new Map(
  groups.flatMap((g) => g.items.map(([id, label]) => [id, label] as const))
)
const endpoint = (id: string) => "/workspace/registers/" + id
const date = (v: string) => new Date(v).toLocaleString()
function exportRows(title: string, cols: string[], rows: Row[]) {
  const csv = [cols, ...rows.map((r) => cols.map((c) => r.fields[c] ?? ""))]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' + (/^[=+@-]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"'
        )
        .join(",")
    )
    .join("\r\n")
  const a = document.createElement("a")
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" })
  )
  a.download = title + ".csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function readRows(id: string, t: string): Promise<Row[]> {
  const row = (id: string, fields: Fields): Row => ({ id, fields })
  if (!live.includes(id)) return apiRequest<Row[]>(endpoint(id), { token: t })
  switch (id) {
    case "sync":
      return [
        row("connection", {
          Service: "Restaurant API",
          Restaurant: (await api.settings.get(t)).restaurantName,
          Status: "Connected",
          Checked: new Date().toLocaleString(),
        }),
      ]
    case "categories":
      return (await api.menu.categories(t)).map((c) =>
        row(c.id, {
          Name: c.name,
          Items: String(c.items?.length ?? 0),
          Position: String(c.sortOrder),
          Status: c.isActive ? "Active" : "Inactive",
        })
      )
    case "roles":
      return (await api.permissions.roles(t)).map((r) =>
        row(r.role, {
          Role: r.label || r.role,
          Permissions: r.permissions.join(", "),
        })
      )
    case "movements":
      return (await api.inventory.movements(t)).map((m) =>
        row(m.id, {
          Ingredient: m.ingredient?.name || m.ingredientId,
          Movement: m.type,
          Change: String(m.quantityDelta),
          Balance: String(m.quantityAfter),
          Time: date(m.createdAt),
        })
      )
    case "suppliers":
      return (await api.suppliers.list(t)).map((s) =>
        row(s.id, {
          Name: s.name,
          Contact: s.contactName || "",
          Phone: s.phone || "",
          Email: s.email || "",
          Status: s.isActive ? "Active" : "Inactive",
        })
      )
    case "cash-sessions":
      return (await api.cash.list(t)).map((s) =>
        row(s.id, {
          Register: s.openedBy?.name || s.openedById,
          Opened: date(s.openedAt),
          Opening: money(s.openingFloat),
          Closing: s.closingCash == null ? "-" : money(s.closingCash),
          Status: s.status,
        })
      )
    case "availability":
    case "publishing":
    case "digital-menu":
      return (await api.menu.categories(t)).flatMap((c) =>
        (c.items ?? [])
          .filter((i) => id !== "digital-menu" || i.isAvailable)
          .map((i) => ({
            ...row(i.id, {
              Item: i.name,
              Category: c.name,
              Station: i.prepStation,
              Price: money(i.price),
              Status: i.isAvailable ? "Available" : "Hidden",
            }),
            image: i.imageUrl,
          }))
      )
    case "notifications":
      return (await api.inventory.ingredients(t))
        .filter((i) => Number(i.quantityOnHand) <= Number(i.reorderThreshold))
        .map((i) =>
          row(i.id, {
            Alert: "Low stock",
            Item: i.name,
            Remaining: i.quantityOnHand + " " + i.unit,
            Threshold: String(i.reorderThreshold),
          })
        )
    case "finance":
    case "reports": {
      const d = await api.analytics.dashboard(t)
      return [
        row("totals", {
          Period: date(d.from) + " - " + date(d.to),
          Sales: money(d.dailyRevenue),
          Orders: String(d.completedOrders),
          "Average ticket": money(d.averageTicket),
          "Food cost": money(d.estimatedFoodCost),
          Profit: money(d.profit),
        }),
      ]
    }
    default: {
      const orders: Order[] = []
      for (let page = 1; ; page++) {
        const result = await apiRequestWithMeta<Order[]>("/orders", {
          token: t,
          query: { page, limit: 200 },
        })
        orders.push(...result.data)
        if (!result.meta?.hasNextPage || !result.data.length) break
      }
      if (id === "performance") {
        const employees = await api.users.list(t)
        return employees.map((e) => {
          const own = orders.filter(
            (o) => o.serverId === e.id && o.status !== "cancelled"
          )
          return row(e.id, {
            Employee: e.name,
            Orders: String(own.length),
            "Paid sales": money(
              own
                .filter((o) => o.paymentStatus === "paid")
                .reduce((n, o) => n + Number(o.total), 0)
            ),
          })
        })
      }
      return orders
        .filter((o) =>
          id === "receipts"
            ? o.paymentStatus === "paid"
            : !["completed", "cancelled"].includes(o.status)
        )
        .map((o) =>
          row(o.id, {
            Order: o.orderNumber,
            Table: o.table?.name || o.type,
            Items: o.items.map((i) => i.quantity + " x " + i.name).join(", "),
            Total: money(o.total),
            Payment: o.paymentStatus,
            Status: o.status,
            Created: date(o.createdAt),
          })
        )
    }
  }
}
export default function WorkspacePage() {
  const { module: id } = useParams<{ module: string }>()
  const { user } = useAuth()
  if (!user || !["owner", "manager"].includes(user.role))
    return <p className="p-6">Manager access required.</p>
  if (!titles.has(id) || (!live.includes(id) && !Object.hasOwn(registry, id)))
    return <p className="p-6">Page unavailable.</p>
  return <Register key={id} id={id} />
}
function Register({ id }: { id: string }) {
  const { withAuth } = useApi()
  const title = titles.get(id)!
  const schema = registry[id]
  const writable = schema && !schema.readonly && !live.includes(id)
  const [rows, setRows] = React.useState<Row[]>([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [filter, setFilter] = React.useState("")
  const [draft, setDraft] = React.useState<Row | null>(null)
  const [loading, setLoading] = React.useState(true)
  const refresh = React.useCallback(
    () =>
      withAuth((t) => readRows(id, t))
        .then((list) => {
          setRows(list)
          setError("")
        })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false)),
    [id, withAuth]
  )
  React.useEffect(() => {
    void refresh()
    if (!["live", "notifications"].includes(id)) return
    const timer = setInterval(refresh, 15000)
    return () => clearInterval(timer)
  }, [refresh, id])
  const columns = schema && !live.includes(id)
    ? schema.fields.map((f) => f.split("|")[0])
    : Object.keys(rows[0]?.fields ?? {})
  const statuses = [
    ...new Set(rows.map((r) => r.fields.Status).filter(Boolean)),
  ]
  const filtered = rows.filter(
    (r) =>
      (!filter || filter === r.fields.Status) &&
      Object.values(r.fields)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  async function mutate(action: (token: string) => Promise<unknown>) {
    setBusy(true)
    try {
      await withAuth(action)
      setDraft(null)
      await refresh()
      toast.success("Changes saved")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed")
    } finally {
      setBusy(false)
    }
  }
  function save(event: React.FormEvent) {
    event.preventDefault()
    if (!draft) return
    const fields = Object.fromEntries(
      new FormData(event.target as HTMLFormElement)
    )
    void mutate((token) =>
      apiRequest(endpoint(id) + (draft.id ? "/" + draft.id : ""), {
        method: draft.id ? "PATCH" : "POST",
        token,
        body: { fields, revision: draft.revision },
      })
    )
  }
  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>{title}</h1>
          <p>
            {schema?.desc ??
              (id === "digital-menu"
                ? "Available items on the restaurant menu."
                : "Restaurant activity and records.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!filtered.length}
            variant="outline"
            onClick={() => {
              exportRows(title, columns, filtered)
              void withAuth((token) =>
                apiRequest("/workspace/exports/" + id, {
                  token,
                  method: "POST",
                })
              ).catch(() => toast.error("Could not record export history"))
            }}
          >
            <Download />
            Export CSV
          </Button>
          {writable && (
            <Button
              className="design-primary"
              onClick={() => setDraft({ id: "", fields: {} })}
            >
              <Plus />
              Add {schema.singular}
            </Button>
          )}
          {["categories", "publishing", "availability"].includes(id) && (
            <Link href="/menu">Manage menu</Link>
          )}
          {id === "suppliers" && <Link href="/inventory">Inventory</Link>}
          {id === "cash-sessions" && <Link href="/cash-sessions">Open cash sessions</Link>}
          {id === "receipts" && <Link href="/receipts">Open receipts</Link>}
          {id === "roles" && <Link href="/staff">Manage staff access</Link>}
        </div>
      </div>
      <DesignMetrics
        items={[
          { label: "Total records", value: rows.length, icon: Files, hint: "All records" },
          {
            label: "Active / completed",
            value: rows.filter((r) =>
              Object.values(r.fields).some((x) =>
                /Active|Approved|Completed|Paid|Received|Enabled/i.test(x)
              )
            ).length,
            icon: CheckCircle2,
            hint: "Current records",
          },
          {
            label: "Pending",
            value: rows.filter((r) =>
              Object.values(r.fields).some((x) =>
                /Pending|Draft|Submitted|Unpaid/i.test(x)
              )
            ).length,
            icon: Clock,
            hint: "Review queue",
          },
          { label: "Branch", value: "Restaurant", icon: Building2, hint: "Workspace filter" },
        ]}
      />
      <div className="design-panel">
        <header>
          <label className="design-search">
            <Search size={17} />
            <input
              type="search"
              placeholder={"Search " + title.toLowerCase()}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {statuses.length > 0 && (
            <select
              aria-label="Status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          <Button onClick={refresh} variant="outline">
            <RefreshCw />
            Refresh
          </Button>
        </header>
        {writable && (
          <p className="register-note px-4 py-2">
            Manual register. Entries do not post to accounts, change stock or
            trigger external actions.
          </p>
        )}
        {error || loading || !filtered.length ? (
          <p className="p-8 text-center">
            {error ||
              (loading
                ? "Loading..."
                : rows.length
                  ? "No matches"
                  : "No records yet")}
          </p>
        ) : id === "digital-menu" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((r) => (
              <article key={r.id}>
                <MenuItemImage
                  className="aspect-video rounded-xl"
                  src={r.image}
                  alt={r.fields.Item}
                />
                <h3>
                  {r.fields.Item} &middot; {r.fields.Price}
                </h3>
              </article>
            ))}
          </div>
        ) : (
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  {(writable ||
                    ["publishing", "availability"].includes(id)) && (
                    <th>Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    {columns.map((c) => (
                      <td key={c} data-label={c}>
                        {r.fields[c] || "-"}
                      </td>
                    ))}
                    {writable && (
                      <td>
                        <div className="flex gap-2">
                          <Button variant="outline" onClick={() => setDraft(r)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={busy}
                            onClick={() => {
                              if (
                                confirm("Delete " + r.fields[columns[0]] + "?")
                              )
                                void mutate((token) =>
                                  apiRequest(endpoint(id) + "/" + r.id, {
                                    method: "DELETE",
                                    token,
                                    query: { revision: r.revision },
                                  })
                                )
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    )}
                    {["publishing", "availability"].includes(id) && (
                      <td>
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void mutate((t) =>
                              api.menu.updateItem(t, r.id, {
                                isAvailable: r.fields.Status !== "Available",
                              })
                            )
                          }
                        >
                          {r.fields.Status === "Available" ? "Hide" : "Publish"}
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer>
          <span>
            {filtered.length} of {rows.length} records
          </span>
        </footer>
      </div>
      <Dialog
        open={!!draft}
        onOpenChange={(open) => {
          if (!open && !busy) setDraft(null)
        }}
      >
        {draft && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {draft.id ? "Edit" : "Add"} {schema.singular}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={save} className="config-form">
              <div className="config-grid">
                {schema.fields.map((definition, i) => {
                  const [name, options] = definition.split("|")
                  return (
                    <label key={name}>
                      {name}
                      {options ? (
                        <select name={name} defaultValue={draft.fields[name]}>
                          {options.split(",").map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          maxLength={500}
                          required={!i}
                          name={name}
                          defaultValue={draft.fields[name]}
                        />
                      )}
                    </label>
                  )
                })}
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setDraft(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  Save
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
