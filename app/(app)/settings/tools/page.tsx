"use client"

import * as React from "react"
import {
  Building2,
  ChefHat,
  CreditCard,
  FileText,
  Plus,
  Printer,
  Receipt,
  Save,
  Settings2,
  Wallet,
} from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  PaymentMethodDef,
  RestaurantSettings,
  User,
  WaiterFloatSession,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

const defaults = (data: RestaurantSettings): RestaurantSettings => ({
  ...data,
  orderFlowMode: data.orderFlowMode ?? "standard",
  address: data.address ?? null,
  phone: data.phone ?? null,
  email: data.email ?? null,
  receiptHeader: data.receiptHeader ?? null,
  receiptFooter: data.receiptFooter ?? null,
  invoiceTitle: data.invoiceTitle ?? "Tax Invoice",
  invoiceNotes: data.invoiceNotes ?? null,
  kotHeader: data.kotHeader ?? "KITCHEN ORDER",
  kotFooter: data.kotFooter ?? null,
  printPaperWidthMm: Number(data.printPaperWidthMm ?? 80),
  printShowLogo: data.printShowLogo ?? true,
  printShowTaxBreakdown: data.printShowTaxBreakdown ?? true,
})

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
  const [tab, setTab] = React.useState("operations")
  React.useEffect(() => { const id=location.hash.slice(1); if(["flow","payments","print"].includes(id))setTab(id) },[])
  const [paymentMethods, setPaymentMethods] = React.useState<
    PaymentMethodDef[]
  >([])
  const [methodForm, setMethodForm] = React.useState({
    code: "",
    name: "",
    affectsCashDrawer: false,
    requiresReference: false,
  })

  const loadSettings = React.useCallback(async () => {
    try {
      const data = await withAuth((token) => api.settings.get(token))
      setSettings(defaults(data))
      setFloatForm(f=>({...f,openingFloat:String(data.preferences?.advance?.["Opening advance (ETB)"]??f.openingFloat)}))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

  const loadStaffAndFloats = React.useCallback(async () => {
    try {
      const [users, openFloats] = await withAuth(async (token) =>
        Promise.all([
          api.users.list(token),
          api.waiterFloats.listOpen(token).catch(() => []),
        ])
      )
      const waiters = users.filter(
        (u) => u.isActive && (u.role === "waiter" || u.role === "cashier")
      )
      setStaff(waiters)
      setFloats(openFloats)
      setFloatForm((f) =>
        f.waiterId || !waiters[0] ? f : { ...f, waiterId: waiters[0].id }
      )
    } catch {
      // floats are optional for standard mode
    }
  }, [withAuth])

  const loadPaymentMethods = React.useCallback(async () => {
    try {
      const methods = await withAuth((token) =>
        api.paymentMethods.listAll(token)
      )
      setPaymentMethods(methods)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load payment methods"
      )
    }
  }, [withAuth])

  React.useEffect(() => {
    loadSettings()
    loadStaffAndFloats()
    loadPaymentMethods()
  }, [loadSettings, loadStaffAndFloats, loadPaymentMethods])

  async function createPaymentMethod(e: React.FormEvent) {
    e.preventDefault()
    if (!methodForm.code.trim() || !methodForm.name.trim()) {
      toast.error("Code and name are required")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.paymentMethods.create(token, {
          code: methodForm.code.trim().toLowerCase(),
          name: methodForm.name.trim(),
          affectsCashDrawer: methodForm.affectsCashDrawer,
          requiresReference: methodForm.requiresReference,
        })
      )
      setMethodForm({
        code: "",
        name: "",
        affectsCashDrawer: false,
        requiresReference: false,
      })
      toast.success("Payment method added")
      await loadPaymentMethods()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not add method"
      )
    } finally {
      setBusy(false)
    }
  }

  async function togglePaymentMethod(method: PaymentMethodDef) {
    setBusy(true)
    try {
      await withAuth((token) =>
        api.paymentMethods.update(token, method.id, {
          isActive: !method.isActive,
        })
      )
      await loadPaymentMethods()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update method"
      )
    } finally {
      setBusy(false)
    }
  }

  async function patchPaymentMethod(
    method: PaymentMethodDef,
    patch: Partial<
      Pick<
        PaymentMethodDef,
        "affectsCashDrawer" | "requiresReference" | "name"
      >
    >
  ) {
    setBusy(true)
    try {
      await withAuth((token) =>
        api.paymentMethods.update(token, method.id, patch)
      )
      await loadPaymentMethods()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update method"
      )
    } finally {
      setBusy(false)
    }
  }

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
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          receiptHeader: settings.receiptHeader,
          receiptFooter: settings.receiptFooter,
          invoiceTitle: settings.invoiceTitle,
          invoiceNotes: settings.invoiceNotes,
          kotHeader: settings.kotHeader,
          kotFooter: settings.kotFooter,
          printPaperWidthMm: Number(settings.printPaperWidthMm) || 80,
          printShowLogo: settings.printShowLogo,
          printShowTaxBreakdown: settings.printShowTaxBreakdown,
        })
      )
      setSettings(defaults(updated))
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
      toast.success("Waiter advance issued")
      await loadStaffAndFloats()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Open failed")
    } finally {
      setBusy(false)
    }
  }

  async function closeFloat(waiterId: string) {
    const amount = Number(floatForm.closingCash)
    if (!Number.isFinite(amount)) {
      toast.error("Enter actual cash counted for the return")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.waiterFloats.close(token, waiterId, { closingCash: amount })
      )
      toast.success("Advance closed — return confirmed")
      setFloatForm((f) => ({ ...f, closingCash: "" }))
      await loadStaffAndFloats()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Close failed")
    } finally {
      setBusy(false)
    }
  }

  function patch<K extends keyof RestaurantSettings>(
    key: K,
    value: RestaurantSettings[K]
  ) {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  if (!settings) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading settings…
      </div>
    )
  }

  const paperWidth = String(settings.printPaperWidthMm || 80)

  return (
    <div className="settings-page page-frame relative flex flex-1 flex-col gap-5 overflow-auto p-4 lg:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_top,_rgba(255,121,0,0.12),_transparent_55%),radial-gradient(ellipse_at_80%_0%,_rgba(8,43,96,0.10),_transparent_45%)]"
      />

      <header className="q-slide-up relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#082B60]/10 bg-white/80 px-3 py-1 text-xs font-medium text-[#082B60] shadow-sm backdrop-blur">
            <Settings2 className="size-3.5 text-[#FF7900]" />
            Restaurant configuration
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-[#061B3B] sm:text-3xl">
            Settings
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Tune operations, waiter floats, and how receipts, invoices, and
            kitchen tickets print.
          </p>
        </div>
        <Button
          disabled={busy}
          onClick={save}
          className="q-press h-11 gap-2 bg-[#FF7900] px-5 text-white hover:bg-[#e56d00]"
        >
          <Save className="size-4" />
          Save changes
        </Button>
      </header>

      <Tabs
        value={tab}
        onValueChange={(v: string | null) => {
          if (v) setTab(v)
        }}
        className="q-fade-in relative gap-4"
      >
        <TabsList
          variant="line"
          className="h-auto w-full flex-wrap justify-start gap-1 border-b border-[#d7e3f2] bg-transparent p-0"
        >
          <TabsTrigger
            value="operations"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <Building2 className="size-4" />
            Operations
          </TabsTrigger>
          <TabsTrigger
            value="flow"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <Wallet className="size-4" />
            Order flow
          </TabsTrigger>
          <TabsTrigger
            value="payments"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <CreditCard className="size-4" />
            Payments
          </TabsTrigger>
          <TabsTrigger
            value="print"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <Printer className="size-4" />
            Print & invoice
          </TabsTrigger>
        </TabsList>

        <TabsContent value="operations" className="mt-1">
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="q-surface space-y-5 p-5 sm:p-6">
              <SectionTitle
                icon={<Building2 className="size-4" />}
                title="Business profile"
                subtitle="Shown on invoices, receipts, and staff screens."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Restaurant name" className="sm:col-span-2">
                  <Input
                    value={settings.restaurantName}
                    onChange={(e) => patch("restaurantName", e.target.value)}
                  />
                </Field>
                <Field label="Currency">
                  <Input
                    value={settings.currency}
                    onChange={(e) => patch("currency", e.target.value)}
                  />
                </Field>
                <Field label="Phone">
                  <Input
                    value={settings.phone ?? ""}
                    placeholder="+251…"
                    onChange={(e) => patch("phone", e.target.value || null)}
                  />
                </Field>
                <Field label="Email" className="sm:col-span-2">
                  <Input
                    type="email"
                    value={settings.email ?? ""}
                    placeholder="hello@restaurant.com"
                    onChange={(e) => patch("email", e.target.value || null)}
                  />
                </Field>
                <Field label="Address" className="sm:col-span-2">
                  <Textarea
                    value={settings.address ?? ""}
                    placeholder="Street, city"
                    onChange={(e) => patch("address", e.target.value || null)}
                  />
                </Field>
              </div>
            </section>

            <section className="q-surface space-y-5 p-5 sm:p-6">
              <SectionTitle
                icon={<Receipt className="size-4" />}
                title="Tax & charges"
                subtitle="Applied when orders are totaled."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tax rate %">
                  <Input
                    type="number"
                    value={String(settings.taxRatePercent)}
                    onChange={(e) => patch("taxRatePercent", e.target.value)}
                  />
                </Field>
                <Field label="Service charge %">
                  <Input
                    type="number"
                    value={String(settings.serviceChargePercent)}
                    onChange={(e) =>
                      patch("serviceChargePercent", e.target.value)
                    }
                  />
                </Field>
              </div>
              <div className="rounded-xl border border-[#082B60]/10 bg-[linear-gradient(135deg,#EFF5FC_0%,#FFF3E8_100%)] p-4">
                <p className="text-xs font-medium tracking-wide text-[#082B60]/70 uppercase">
                  Example on 1,000
                </p>
                <p className="mt-2 font-heading text-2xl font-semibold text-[#061B3B]">
                  {money(
                    1000 *
                      (1 +
                        num(settings.taxRatePercent) / 100 +
                        num(settings.serviceChargePercent) / 100)
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tax {num(settings.taxRatePercent)}% + service{" "}
                  {num(settings.serviceChargePercent)}%
                </p>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="flow" className="mt-1 space-y-4">
          <section className="q-surface space-y-5 p-5 sm:p-6">
            <SectionTitle
              icon={<Wallet className="size-4" />}
              title="Fulfillment pattern"
              subtitle="Choose how orders move from waiter to kitchen."
            />
            <div className="grid gap-3 md:grid-cols-2">
              <FlowCard
                active={settings.orderFlowMode === "standard"}
                title="Standard"
                description="Kitchen first, guest pays the house after service."
                onClick={() => patch("orderFlowMode", "standard")}
              />
              <FlowCard
                active={settings.orderFlowMode === "waiter_float"}
                title="Waiter float"
                description="Issue advance → settle from advance (kitchen) → serve → guest pays → end-of-shift return."
                onClick={() => patch("orderFlowMode", "waiter_float")}
              />
            </div>
          </section>

          {settings.orderFlowMode === "waiter_float" ? (
            <section className="q-surface space-y-5 p-5 sm:p-6">
              <SectionTitle
                icon={<Wallet className="size-4" />}
                title="Waiter advances"
                subtitle="Issue opening advance. Expected return = unused advance + guest cash collected. Full ledger lives on Waiter advances."
              />
              <div className="grid gap-3 lg:grid-cols-[1.2fr_140px_auto]">
                <Field label="Waiter">
                  <Select
                    value={floatForm.waiterId || null}
                    onValueChange={(v: string | null) =>
                      setFloatForm((f) => ({ ...f, waiterId: v ?? "" }))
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
                </Field>
                <Field label="Opening amount">
                  <Input
                    type="number"
                    value={floatForm.openingFloat}
                    onChange={(e) =>
                      setFloatForm((f) => ({
                        ...f,
                        openingFloat: e.target.value,
                      }))
                    }
                  />
                </Field>
                <div className="flex items-end">
                  <Button
                    disabled={busy}
                    onClick={openFloat}
                    className="h-9 w-full bg-[#082B60] text-white hover:bg-[#061B3B] lg:w-auto"
                  >
                    Issue advance
                  </Button>
                </div>
              </div>

              <Field label="Actual cash counted (end of shift)">
                <Input
                  type="number"
                  placeholder="Unused advance + guest cash collected"
                  value={floatForm.closingCash}
                  onChange={(e) =>
                    setFloatForm((f) => ({
                      ...f,
                      closingCash: e.target.value,
                    }))
                  }
                />
              </Field>

              <Separator />

              <ul className="space-y-2">
                {floats.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d7e3f2] bg-[#F4F7FB] px-4 py-3"
                  >
                    <div>
                      <p className="font-medium text-[#061B3B]">
                        {f.waiter?.name ?? f.waiterId}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Advance {money(f.openingFloat)} · settled{" "}
                        {money(f.settledToHouse)} · unused{" "}
                        {money(
                          f.unusedAdvance ??
                            Number(f.openingFloat) - Number(f.settledToHouse)
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Guest collected {money(f.customerCollected)} · expected
                        return{" "}
                        {money(
                          f.expectedReturn ??
                            Number(f.openingFloat) -
                              Number(f.settledToHouse) +
                              Number(f.customerCollected) -
                              Number(f.customerRemitted ?? 0)
                        )}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => closeFloat(f.waiterId)}
                    >
                      Confirm return & close
                    </Button>
                  </li>
                ))}
                {floats.length === 0 ? (
                  <li className="rounded-xl border border-dashed border-[#082B60]/20 px-4 py-8 text-center text-sm text-muted-foreground">
                    No open waiter floats yet.
                  </li>
                ) : null}
              </ul>
            </section>
          ) : null}
        </TabsContent>

        <TabsContent value="payments" className="mt-1 space-y-4">
          <section className="q-surface space-y-5 p-5 sm:p-6">
            <SectionTitle
              icon={<CreditCard className="size-4" />}
              title="Payment methods"
              subtitle="Seeded options appear on POS. Add banks or wallets anytime."
            />
            <div className="space-y-2">
              {paymentMethods.map((method) => (
                <div
                  key={method.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#d7e3f2] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#061B3B]">{method.name}</p>
                    <p className="text-xs text-muted-foreground">
                      code · {method.code}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={method.affectsCashDrawer}
                        disabled={busy}
                        onCheckedChange={(v) =>
                          void patchPaymentMethod(method, {
                            affectsCashDrawer: !!v,
                          })
                        }
                      />
                      Cash drawer
                    </label>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={method.requiresReference}
                        disabled={busy}
                        onCheckedChange={(v) =>
                          void patchPaymentMethod(method, {
                            requiresReference: !!v,
                          })
                        }
                      />
                      Needs reference
                    </label>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={method.isActive}
                        disabled={busy}
                        onCheckedChange={() => void togglePaymentMethod(method)}
                      />
                      Active on POS
                    </label>
                  </div>
                </div>
              ))}
              {!paymentMethods.length ? (
                <p className="text-sm text-muted-foreground">
                  No payment methods yet.
                </p>
              ) : null}
            </div>
          </section>

          <section className="q-surface space-y-5 p-5 sm:p-6">
            <SectionTitle
              icon={<Plus className="size-4" />}
              title="Add method"
              subtitle="Use a short code like cbe_birr or telebirr_merchant."
            />
            <form
              onSubmit={createPaymentMethod}
              className="grid gap-3 sm:grid-cols-2"
            >
              <Field label="Code">
                <Input
                  value={methodForm.code}
                  onChange={(e) =>
                    setMethodForm((f) => ({
                      ...f,
                      code: e.target.value.toLowerCase().replace(/\s+/g, "_"),
                    }))
                  }
                  placeholder="cbe_birr"
                  required
                />
              </Field>
              <Field label="Display name">
                <Input
                  value={methodForm.name}
                  onChange={(e) =>
                    setMethodForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="CBE Birr"
                  required
                />
              </Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <Checkbox
                  checked={methodForm.affectsCashDrawer}
                  onCheckedChange={(v) =>
                    setMethodForm((f) => ({
                      ...f,
                      affectsCashDrawer: !!v,
                    }))
                  }
                />
                Affects cash drawer / till
              </label>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <Checkbox
                  checked={methodForm.requiresReference}
                  onCheckedChange={(v) =>
                    setMethodForm((f) => ({
                      ...f,
                      requiresReference: !!v,
                    }))
                  }
                />
                Requires reference (card last4 / txn id)
              </label>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  disabled={busy}
                  className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                >
                  <Plus className="size-4" />
                  Add payment method
                </Button>
              </div>
            </form>
          </section>
        </TabsContent>

        <TabsContent value="print" className="mt-1">
          <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
            <div className="space-y-4">
              <section className="q-surface space-y-5 p-5 sm:p-6">
                <SectionTitle
                  icon={<Printer className="size-4" />}
                  title="Printer defaults"
                  subtitle="Paper size and what appears on printed tickets."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Paper width">
                    <Select
                      value={paperWidth}
                      onValueChange={(v: string | null) =>
                        patch("printPaperWidthMm", Number(v ?? 80))
                      }
                      items={[
                        { value: "58", label: "58 mm (compact)" },
                        { value: "80", label: "80 mm (standard)" },
                      ]}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="58">58 mm (compact)</SelectItem>
                        <SelectItem value="80">80 mm (standard)</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="space-y-3 rounded-xl border border-[#d7e3f2] bg-[#F4F7FB] p-3">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={settings.printShowLogo}
                        onCheckedChange={(checked) =>
                          patch("printShowLogo", checked === true)
                        }
                      />
                      Show restaurant name / logo block
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={settings.printShowTaxBreakdown}
                        onCheckedChange={(checked) =>
                          patch("printShowTaxBreakdown", checked === true)
                        }
                      />
                      Show tax breakdown on invoice
                    </label>
                  </div>
                </div>
              </section>

              <section className="q-surface space-y-5 p-5 sm:p-6">
                <SectionTitle
                  icon={<FileText className="size-4" />}
                  title="Guest receipt & invoice"
                  subtitle="Headers, footers, and legal notes on customer copies."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Invoice title" className="sm:col-span-2">
                    <Input
                      value={settings.invoiceTitle}
                      onChange={(e) => patch("invoiceTitle", e.target.value)}
                    />
                  </Field>
                  <Field label="Receipt header" className="sm:col-span-2">
                    <Input
                      value={settings.receiptHeader ?? ""}
                      placeholder="Welcome line above the order"
                      onChange={(e) =>
                        patch("receiptHeader", e.target.value || null)
                      }
                    />
                  </Field>
                  <Field label="Receipt footer" className="sm:col-span-2">
                    <Input
                      value={settings.receiptFooter ?? ""}
                      placeholder="Thank you message"
                      onChange={(e) =>
                        patch("receiptFooter", e.target.value || null)
                      }
                    />
                  </Field>
                  <Field label="Invoice notes" className="sm:col-span-2">
                    <Textarea
                      value={settings.invoiceNotes ?? ""}
                      placeholder="TIN, bank details, return policy…"
                      onChange={(e) =>
                        patch("invoiceNotes", e.target.value || null)
                      }
                    />
                  </Field>
                </div>
              </section>

              <section className="q-surface space-y-5 p-5 sm:p-6">
                <SectionTitle
                  icon={<ChefHat className="size-4" />}
                  title="Kitchen ticket (KOT)"
                  subtitle="Printed when an order is fired to the kitchen."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="KOT header">
                    <Input
                      value={settings.kotHeader ?? ""}
                      placeholder="KITCHEN ORDER"
                      onChange={(e) =>
                        patch("kotHeader", e.target.value || null)
                      }
                    />
                  </Field>
                  <Field label="KOT footer">
                    <Input
                      value={settings.kotFooter ?? ""}
                      placeholder="Allergies? Check notes"
                      onChange={(e) =>
                        patch("kotFooter", e.target.value || null)
                      }
                    />
                  </Field>
                </div>
              </section>
            </div>

            <aside className="q-surface sticky top-4 h-fit space-y-4 overflow-hidden p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#082B60]">Live preview</p>
                <span className="rounded-full bg-[#FFF3E8] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#FF7900] uppercase">
                  {paperWidth} mm
                </span>
              </div>
              <PrintPreview settings={settings} />
            </aside>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SectionTitle({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
}) {
  return (
    <div className="flex gap-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#082B60] text-white shadow-sm">
        {icon}
      </div>
      <div>
        <h2 className="font-heading text-base font-semibold text-[#061B3B]">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  )
}

function Field({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Label className="text-[#082B60]">{label}</Label>
      {children}
    </div>
  )
}

function FlowCard({
  active,
  title,
  description,
  onClick,
}: {
  active: boolean
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`q-press rounded-2xl border p-4 text-left transition-colors ${
        active
          ? "border-[#FF7900] bg-[#FFF3E8] shadow-sm ring-1 ring-[#FF7900]/30"
          : "border-[#d7e3f2] bg-white hover:border-[#082B60]/30"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-[#061B3B]">{title}</p>
        <span
          className={`size-2.5 rounded-full ${
            active ? "bg-[#FF7900]" : "bg-[#d7e3f2]"
          }`}
        />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
    </button>
  )
}

function PrintPreview({ settings }: { settings: RestaurantSettings }) {
  const width = Number(settings.printPaperWidthMm) === 58 ? "w-[220px]" : "w-[280px]"
  return (
    <div
      className={`mx-auto ${width} rounded-lg border border-dashed border-[#082B60]/25 bg-white p-4 font-mono text-[11px] leading-relaxed text-[#061B3B] shadow-inner`}
    >
      {settings.printShowLogo ? (
        <div className="mb-3 text-center">
          <p className="font-sans text-sm font-bold tracking-wide">
            {settings.restaurantName}
          </p>
          {settings.address ? (
            <p className="text-[10px] text-muted-foreground">{settings.address}</p>
          ) : null}
          {settings.phone ? (
            <p className="text-[10px] text-muted-foreground">{settings.phone}</p>
          ) : null}
        </div>
      ) : null}
      <p className="text-center font-sans text-xs font-semibold">
        {settings.invoiceTitle}
      </p>
      {settings.receiptHeader ? (
        <p className="mt-1 text-center text-[10px]">{settings.receiptHeader}</p>
      ) : null}
      <div className="my-3 border-t border-dashed border-[#082B60]/20" />
      <div className="space-y-1">
        <div className="flex justify-between gap-2">
          <span>1× Beef Burger</span>
          <span>350.00</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>2× Lemonade</span>
          <span>140.00</span>
        </div>
      </div>
      <div className="my-3 border-t border-dashed border-[#082B60]/20" />
      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>490.00</span>
        </div>
        {settings.printShowTaxBreakdown ? (
          <div className="flex justify-between text-muted-foreground">
            <span>Tax {num(settings.taxRatePercent)}%</span>
            <span>
              {(
                (490 * num(settings.taxRatePercent)) /
                100
              ).toFixed(2)}
            </span>
          </div>
        ) : null}
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span>
            {(
              490 *
              (1 + num(settings.taxRatePercent) / 100)
            ).toFixed(2)}{" "}
            {settings.currency}
          </span>
        </div>
      </div>
      {settings.invoiceNotes ? (
        <>
          <div className="my-3 border-t border-dashed border-[#082B60]/20" />
          <p className="whitespace-pre-wrap text-[10px] text-muted-foreground">
            {settings.invoiceNotes}
          </p>
        </>
      ) : null}
      {settings.receiptFooter ? (
        <p className="mt-3 text-center text-[10px]">{settings.receiptFooter}</p>
      ) : null}
      <div className="my-4 border-t border-dashed border-[#082B60]/20" />
      <p className="text-center font-sans text-[10px] font-semibold tracking-widest text-[#082B60]">
        {settings.kotHeader || "KITCHEN ORDER"}
      </p>
      <p className="mt-1 text-center text-[10px] text-muted-foreground">
        T05 · Grill
      </p>
      {settings.kotFooter ? (
        <p className="mt-2 text-center text-[10px]">{settings.kotFooter}</p>
      ) : null}
    </div>
  )
}
