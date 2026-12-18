"use client"

import * as React from "react"
import { AlertTriangleIcon, PackageIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Ingredient, PurchaseOrder } from "@/lib/api/types"
import { money, num } from "@/lib/format"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function InventoryPage() {
  const { withAuth } = useApi()
  const [ingredients, setIngredients] = React.useState<Ingredient[]>([])
  const [lowStock, setLowStock] = React.useState<Ingredient[]>([])
  const [pos, setPos] = React.useState<PurchaseOrder[]>([])
  const [search, setSearch] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    name: "",
    unit: "kg",
    quantityOnHand: "0",
    reorderThreshold: "5",
    reorderQuantity: "10",
    unitCost: "0",
    supplierName: "",
  })
  const [busy, setBusy] = React.useState(false)
  const [viewMode, setViewMode] = useViewMode("rms.inventory.view", "table")
  const [stockFilter, setStockFilter] = React.useState("all")

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [ings, alerts, purchaseOrders] = await withAuth(async (token) =>
        Promise.all([
          api.inventory.ingredients(token),
          api.inventory.lowStock(token),
          api.inventory.purchaseOrders(token),
        ])
      )
      setIngredients(ings)
      setLowStock(alerts)
      setPos(purchaseOrders)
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
    const lowIds = new Set(lowStock.map((i) => i.id))
    return ingredients.filter((item) => {
      if (stockFilter === "low" && !lowIds.has(item.id)) return false
      if (stockFilter === "ok" && lowIds.has(item.id)) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        (item.supplierName ?? "").toLowerCase().includes(q)
      )
    })
  }, [ingredients, search, stockFilter, lowStock])

  async function createIngredient(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await withAuth((token) =>
        api.inventory.createIngredient(token, {
          name: form.name,
          unit: form.unit,
          quantityOnHand: Number(form.quantityOnHand),
          reorderThreshold: Number(form.reorderThreshold),
          reorderQuantity: Number(form.reorderQuantity),
          unitCost: Number(form.unitCost),
          supplierName: form.supplierName || undefined,
        })
      )
      toast.success("Ingredient added")
      setForm({
        name: "",
        unit: "kg",
        quantityOnHand: "0",
        reorderThreshold: "5",
        reorderQuantity: "10",
        unitCost: "0",
        supplierName: "",
      })
      setCreateOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function adjust(id: string, delta: number) {
    try {
      await withAuth((token) =>
        api.inventory.adjustStock(token, id, { quantityDelta: delta })
      )
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Adjust failed")
    }
  }

  async function buildFromLowStock() {
    setBusy(true)
    try {
      const result = await withAuth((token) =>
        api.inventory.fromLowStock(token)
      )
      if ("created" in result && result.created === false) {
        toast.message(result.message)
      } else {
        toast.success("Draft PO created from low stock")
      }
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "PO failed")
    } finally {
      setBusy(false)
    }
  }

  async function sendPo(id: string) {
    try {
      await withAuth((token) => api.inventory.sendPo(token, id))
      toast.success("PO sent")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Send failed")
    }
  }

  async function receivePo(id: string) {
    try {
      await withAuth((token) => api.inventory.receivePo(token, id))
      toast.success("PO received — stock updated")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Receive failed")
    }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Back of house"
        eyebrowIcon={<PackageIcon className="size-3.5 text-[#FF7900]" />}
        title="Inventory"
        description="Track ingredients, reorder thresholds, and purchase orders."
        actions={
          <>
            <Button
              variant="outline"
              disabled={busy || lowStock.length === 0}
              onClick={buildFromLowStock}
            >
              Draft PO from low stock
            </Button>
            <Button
              className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
              onClick={() => setCreateOpen(true)}
            >
              <PlusIcon className="size-4" />
              Add ingredient
            </Button>
          </>
        }
      />

      <div className="q-fade-in grid gap-3 sm:grid-cols-3">
        <Metric
          label="Ingredients"
          value={String(ingredients.length)}
          hint="In pantry"
          tone="navy"
        />
        <Metric
          label="Low stock"
          value={String(lowStock.length)}
          hint="Need reorder"
          tone="orange"
        />
        <Metric
          label="Open POs"
          value={String(
            pos.filter((p) => p.status === "draft" || p.status === "sent")
              .length
          )}
          hint="Draft or sent"
          tone="soft"
        />
      </div>

      <ListShell
        title="Low stock alerts"
        subtitle={
          lowStock.length
            ? `${lowStock.length} item${lowStock.length === 1 ? "" : "s"} below threshold`
            : "All levels look healthy"
        }
      >
        {lowStock.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<AlertTriangleIcon className="size-5" />}
              title="All stock levels OK"
              description="When items hit their reorder point, they appear here."
            />
          </div>
        ) : (
          <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {lowStock.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-[#FF7900]/25 bg-[#FFF3E8]/60 p-3 text-sm dark:bg-[#2a1a0d]/40"
              >
                <p className="font-medium text-foreground">{item.name}</p>
                <p className="text-muted-foreground">
                  {num(item.quantityOnHand)} {item.unit} on hand · threshold{" "}
                  {num(item.reorderThreshold)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </ListShell>

      <PageToolbar
        search={{
          value: search,
          onChange: setSearch,
          placeholder: "Search ingredients or suppliers",
        }}
        filters={
          <select
            className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
          >
            <option value="all">All stock</option>
            <option value="low">Low stock</option>
            <option value="ok">Healthy</option>
          </select>
        }
        actions={<ViewModeToggle value={viewMode} onChange={setViewMode} />}
      />

      <span id="ingredients" />
      <ListShell
        title="Ingredients"
        subtitle={loading ? "Loading…" : `${filtered.length} shown`}
      >
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-muted-foreground">
            Loading inventory…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<PackageIcon className="size-5" />}
              title="No ingredients yet"
              description="Add pantry items so recipes and POs can use them."
              action={
                <Button
                  className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                  onClick={() => setCreateOpen(true)}
                >
                  Add ingredient
                </Button>
              }
            />
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="q-interactive space-y-2 rounded-xl border border-border bg-card p-4"
              >
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm text-muted-foreground">
                  {num(item.quantityOnHand)} {item.unit} · {money(item.unitCost)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.supplierName || "No supplier"}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => adjust(item.id, -1)}
                  >
                    −1
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => adjust(item.id, 1)}
                  >
                    +1
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>On hand</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead className="text-right">Adjust</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id} className="hover:bg-muted/40">
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      {num(item.quantityOnHand)} {item.unit}
                    </TableCell>
                    <TableCell>{money(item.unitCost)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.supplierName || "—"}
                    </TableCell>
                    <TableCell className="space-x-1 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => adjust(item.id, -1)}
                      >
                        −1
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => adjust(item.id, 1)}
                      >
                        +1
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </ListShell>

      <span id="purchases" />
      <ListShell
        title="Purchase orders"
        subtitle={`${pos.length} order${pos.length === 1 ? "" : "s"}`}
      >
        {pos.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No purchase orders"
              description="Draft a PO from low-stock alerts when the pantry runs thin."
            />
          </div>
        ) : (
          <div className="space-y-3 p-4">
            {pos.map((po) => (
              <div
                key={po.id}
                className="q-interactive rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {po.poNumber}{" "}
                      <Badge variant="outline" className="capitalize">
                        {po.status}
                      </Badge>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {po.supplierName} · {money(po.totalCost)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {po.status === "draft" ? (
                      <Button
                        size="sm"
                        className="bg-[#082B60] text-white hover:bg-[#061B3B]"
                        onClick={() => sendPo(po.id)}
                      >
                        Send
                      </Button>
                    ) : null}
                    {po.status === "sent" ? (
                      <Button
                        size="sm"
                        className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                        onClick={() => receivePo(po.id)}
                      >
                        Receive
                      </Button>
                    ) : null}
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  {po.items.map((line) => (
                    <li key={line.id}>
                      {line.ingredient?.name ?? line.ingredientId} ·{" "}
                      {num(line.quantity)} @ {money(line.unitCost)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </ListShell>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={createIngredient}>
            <DialogHeader>
              <DialogTitle>Add ingredient</DialogTitle>
              <DialogDescription>
                Set units, on-hand stock, and reorder points.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4 sm:grid-cols-2">
              <Field label="Name" className="sm:col-span-2">
                <Input
                  required
                  autoFocus
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                />
              </Field>
              <Field label="Unit">
                <Input
                  required
                  value={form.unit}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, unit: e.target.value }))
                  }
                />
              </Field>
              <Field label="On hand">
                <Input
                  type="number"
                  step="0.001"
                  value={form.quantityOnHand}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, quantityOnHand: e.target.value }))
                  }
                />
              </Field>
              <Field label="Unit cost">
                <Input
                  type="number"
                  step="0.01"
                  value={form.unitCost}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, unitCost: e.target.value }))
                  }
                />
              </Field>
              <Field label="Reorder at">
                <Input
                  type="number"
                  value={form.reorderThreshold}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      reorderThreshold: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Reorder qty">
                <Input
                  type="number"
                  value={form.reorderQuantity}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      reorderQuantity: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Supplier" className="sm:col-span-2">
                <Input
                  value={form.supplierName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, supplierName: e.target.value }))
                  }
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
                Save ingredient
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}
