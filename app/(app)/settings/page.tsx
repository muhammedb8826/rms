"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  OrderFlowMode,
  RestaurantSettings,
  User,
  WaiterFloatSession,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export default function SettingsPage() {
  const { withAuth } = useApi()
  const [settings, setSettings] = React.useState<RestaurantSettings | null>(
    null
  )
  const [staff, setStaff] = React.useState<User[]>([])
  const [floats, setFloats] = React.useState<WaiterFloatSession[]>([])
  const [floatForm, setFloatForm] = React.useState({
    waiterId: "",
    openingFloat: "500",
    closingCash: "",
  })
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const [data, users, openFloats] = await withAuth(async (token) =>
        Promise.all([
          api.settings.get(token),
          api.users.list(token),
          api.waiterFloats.listOpen(token).catch(() => []),
        ])
      )
      setSettings({
        ...data,
        orderFlowMode: data.orderFlowMode ?? "standard",
      })
      const waiters = users.filter(
        (u) => u.isActive && (u.role === "waiter" || u.role === "cashier")
      )
      setStaff(waiters)
      setFloats(openFloats)
      if (!floatForm.waiterId && waiters[0]) {
        setFloatForm((f) => ({ ...f, waiterId: waiters[0].id }))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth, floatForm.waiterId])

  React.useEffect(() => {
    load()
  }, [load])

  async function save() {
    if (!settings) return
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.settings.update(token, {
          restaurantName: settings.restaurantName,
          currency: settings.currency,
          taxRatePercent: num(settings.taxRatePercent),
          serviceChargePercent: num(settings.serviceChargePercent),
          orderFlowMode: settings.orderFlowMode,
          receiptFooter: settings.receiptFooter,
        })
      )
      setSettings(updated)
      toast.success("Settings saved")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed")
    } finally {
      setBusy(false)
    }
  }

  async function openFloat() {
    if (!floatForm.waiterId) {
      toast.error("Select a waiter")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.waiterFloats.open(token, {
          waiterId: floatForm.waiterId,
          openingFloat: Number(floatForm.openingFloat) || 0,
        })
      )
      toast.success("Waiter float opened")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Open failed")
    } finally {
      setBusy(false)
    }
  }

  async function closeFloat(waiterId: string) {
    const amount = Number(floatForm.closingCash)
    if (!Number.isFinite(amount)) {
      toast.error("Enter closing cash for the float")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.waiterFloats.close(token, waiterId, { closingCash: amount })
      )
      toast.success("Float closed")
      setFloatForm((f) => ({ ...f, closingCash: "" }))
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Close failed")
    } finally {
      setBusy(false)
    }
  }

  if (!settings) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading settings…
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className="space-y-4 rounded-xl border p-4">
        <div className="space-y-2">
          <Label>Restaurant name</Label>
          <Input
            value={settings.restaurantName}
            onChange={(e) =>
              setSettings({ ...settings, restaurantName: e.target.value })
            }
          />
        </div>
        <div className="space-y-2">
          <Label>Currency</Label>
          <Input
            value={settings.currency}
            onChange={(e) =>
              setSettings({ ...settings, currency: e.target.value })
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label>Tax rate %</Label>
            <Input
              type="number"
              value={String(settings.taxRatePercent)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  taxRatePercent: e.target.value,
                })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Service charge %</Label>
            <Input
              type="number"
              value={String(settings.serviceChargePercent)}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  serviceChargePercent: e.target.value,
                })
              }
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Order flow</Label>
          <Select
            value={settings.orderFlowMode}
            onValueChange={(v) =>
              setSettings({
                ...settings,
                orderFlowMode: (v as OrderFlowMode) ?? "standard",
              })
            }
            items={[
              {
                value: "standard",
                label: "Standard — kitchen first, guest pays house",
              },
              {
                value: "waiter_float",
                label: "Waiter float — pay reception, then kitchen",
              },
            ]}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">
                Standard — kitchen first, guest pays house
              </SelectItem>
              <SelectItem value="waiter_float">
                Waiter float — pay reception, then kitchen
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {settings.orderFlowMode === "waiter_float"
              ? "Waiters get an opening float, pay tickets at reception (approval), then kitchen runs. Guest collection stays with the waiter."
              : "Classic flow: send to kitchen, serve, then take guest payment at the house."}
          </p>
        </div>

        <div className="space-y-2">
          <Label>Receipt footer</Label>
          <Input
            value={settings.receiptFooter ?? ""}
            onChange={(e) =>
              setSettings({
                ...settings,
                receiptFooter: e.target.value || null,
              })
            }
          />
        </div>
        <Button disabled={busy} onClick={save}>
          Save settings
        </Button>
      </div>

      {settings.orderFlowMode === "waiter_float" ? (
        <div className="space-y-4 rounded-xl border p-4">
          <div>
            <h2 className="text-sm font-medium text-[#082B60]">
              Waiter opening floats
            </h2>
            <p className="text-xs text-muted-foreground">
              Issue opening money when the restaurant opens. Close when the
              waiter settles.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_120px_auto]">
            <div className="space-y-2">
              <Label>Waiter</Label>
              <Select
                value={floatForm.waiterId || null}
                onValueChange={(v) =>
                  setFloatForm({ ...floatForm, waiterId: v ?? "" })
                }
                items={staff.map((u) => ({ value: u.id, label: u.name }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select waiter" />
                </SelectTrigger>
                <SelectContent>
                  {staff.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Opening</Label>
              <Input
                type="number"
                value={floatForm.openingFloat}
                onChange={(e) =>
                  setFloatForm({
                    ...floatForm,
                    openingFloat: e.target.value,
                  })
                }
              />
            </div>
            <div className="flex items-end">
              <Button disabled={busy} onClick={openFloat}>
                Open float
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Closing cash (for settle)</Label>
            <Input
              type="number"
              placeholder="Cash returned by waiter"
              value={floatForm.closingCash}
              onChange={(e) =>
                setFloatForm({ ...floatForm, closingCash: e.target.value })
              }
            />
          </div>

          <ul className="space-y-2 text-sm">
            {floats.map((f) => (
              <li
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d7e3f2] bg-[#F4F7FB] px-3 py-2"
              >
                <div>
                  <p className="font-medium">{f.waiter?.name ?? f.waiterId}</p>
                  <p className="text-xs text-muted-foreground">
                    Float {money(f.openingFloat)} · paid to house{" "}
                    {money(f.salesPaidToHouse)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => closeFloat(f.waiterId)}
                >
                  Close
                </Button>
              </li>
            ))}
            {floats.length === 0 ? (
              <li className="text-sm text-muted-foreground">
                No open waiter floats.
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
