"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Ingredient, PurchaseOrder } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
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

export default function InventoryPage() {
  const { withAuth } = useApi()
  const [ingredients, setIngredients] = React.useState<Ingredient[]>([])
  const [lowStock, setLowStock] = React.useState<Ingredient[]>([])
  const [pos, setPos] = React.useState<PurchaseOrder[]>([])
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

  const load = React.useCallback(async () => {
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
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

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
    <div className="flex flex-col gap-8 p-4 lg:p-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">
            Low stock alerts{" "}
            <Badge variant="outline">{lowStock.length}</Badge>
          </h2>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={buildFromLowStock}
          >
            Draft PO from low stock
          </Button>
        </div>
        {lowStock.length === 0 ? (
          <p className="text-sm text-muted-foreground">All stock levels OK.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lowStock.map((item) => (
              <li key={item.id} className="rounded-lg border p-3 text-sm">
                <p className="font-medium">{item.name}</p>
                <p className="text-muted-foreground">
                  {num(item.quantityOnHand)} {item.unit} on hand · threshold{" "}
                  {num(item.reorderThreshold)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Ingredients</h2>
        <form
          onSubmit={createIngredient}
          className="grid gap-2 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1">
            <Label>Name</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>Unit</Label>
            <Input
              required
              value={form.unit}
              onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>On hand</Label>
            <Input
              type="number"
              step="0.001"
              value={form.quantityOnHand}
              onChange={(e) =>
                setForm((f) => ({ ...f, quantityOnHand: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Unit cost</Label>
            <Input
              type="number"
              step="0.01"
              value={form.unitCost}
              onChange={(e) =>
                setForm((f) => ({ ...f, unitCost: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Reorder at</Label>
            <Input
              type="number"
              value={form.reorderThreshold}
              onChange={(e) =>
                setForm((f) => ({ ...f, reorderThreshold: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Reorder qty</Label>
            <Input
              type="number"
              value={form.reorderQuantity}
              onChange={(e) =>
                setForm((f) => ({ ...f, reorderQuantity: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Supplier</Label>
            <Input
              value={form.supplierName}
              onChange={(e) =>
                setForm((f) => ({ ...f, supplierName: e.target.value }))
              }
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={busy} className="w-full">
              Add ingredient
            </Button>
          </div>
        </form>

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>On hand</TableHead>
                <TableHead>Cost</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">Adjust</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ingredients.map((item) => (
                <TableRow key={item.id}>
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
                      size="xs"
                      variant="outline"
                      onClick={() => adjust(item.id, -1)}
                    >
                      −1
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => adjust(item.id, 1)}
                    >
                      +1
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {ingredients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    No ingredients yet
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Purchase orders</h2>
        <div className="space-y-3">
          {pos.map((po) => (
            <div key={po.id} className="rounded-xl border p-4">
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
                    <Button size="sm" onClick={() => sendPo(po.id)}>
                      Send
                    </Button>
                  ) : null}
                  {po.status === "sent" ? (
                    <Button size="sm" onClick={() => receivePo(po.id)}>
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
          {pos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No purchase orders.</p>
          ) : null}
        </div>
      </section>
    </div>
  )
}
