"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { RestaurantSettings } from "@/lib/api/types"
import { num } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function SettingsPage() {
  const { withAuth } = useApi()
  const [settings, setSettings] = React.useState<RestaurantSettings | null>(
    null
  )
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((token) => api.settings.get(token))
      setSettings(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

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

  if (!settings) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading settings…
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4 lg:p-6">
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
    </div>
  )
}
