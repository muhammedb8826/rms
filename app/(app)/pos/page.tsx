"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  CashSession,
  MenuCategory,
  Order,
  OrderFlowMode,
  OrderType,
  PaymentMethod,
  RestaurantSettings,
  RestaurantTable,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { canUseCash, canVoid, hasRole } from "@/lib/permissions"
import { MenuItemImage } from "@/components/menu-item-image"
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

type CartLine = {
  menuItemId: string
  name: string
  price: number
  quantity: number
  notes: string
  imageUrl?: string | null
}

export default function PosPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Loading POS…
        </div>
      }
    >
      <PosPageInner />
    </React.Suspense>
  )
}

function PosPageInner() {
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const { withAuth } = useApi()

  const [categories, setCategories] = React.useState<MenuCategory[]>([])
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [activeCategory, setActiveCategory] = React.useState<string | null>(
    null
  )
  const [orderType, setOrderType] = React.useState<OrderType>("dine_in")
  const [tableId, setTableId] = React.useState(
    searchParams.get("tableId") ?? ""
  )
  const [notes, setNotes] = React.useState("")
  const [cart, setCart] = React.useState<CartLine[]>([])
  const [order, setOrder] = React.useState<Order | null>(null)
  const [discountPercent, setDiscountPercent] = React.useState("")
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>("card")
  const [payAmount, setPayAmount] = React.useState("")
  const [tipAmount, setTipAmount] = React.useState("0")
  const [cardLast4, setCardLast4] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [cashSession, setCashSession] = React.useState<CashSession | null>(null)
  const [openingFloat, setOpeningFloat] = React.useState("100")
  const [closingCash, setClosingCash] = React.useState("")
  const [orderFlowMode, setOrderFlowMode] =
    React.useState<OrderFlowMode>("standard")
  const [printSettings, setPrintSettings] =
    React.useState<RestaurantSettings | null>(null)

  const waiterFloatMode = orderFlowMode === "waiter_float"

  React.useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [cats, floor, session, settings] = await withAuth(async (token) =>
          Promise.all([
            api.menu.categories(token),
            api.tables.list(token),
            api.cash.current(token),
            api.settings.get(token),
          ])
        )
        if (cancelled) return
        setCategories(cats)
        setTables(floor)
        setCashSession(session)
        setOrderFlowMode(settings.orderFlowMode ?? "standard")
        setPrintSettings(settings)
        setActiveCategory(cats[0]?.id ?? null)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to load")
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [withAuth])

  async function openCashSession() {
    if (!canUseCash(user)) {
      toast.error("Cash drawer access required")
      return
    }
    setBusy(true)
    try {
      const session = await withAuth((token) =>
        api.cash.open(token, {
          openingFloat: Number(openingFloat) || 0,
        })
      )
      setCashSession(session)
      toast.success("Cash session opened")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Open failed")
    } finally {
      setBusy(false)
    }
  }

  async function closeCashSession() {
    if (!canUseCash(user)) return
    const amount = Number(closingCash)
    if (!Number.isFinite(amount)) {
      toast.error("Enter closing cash count")
      return
    }
    setBusy(true)
    try {
      const session = await withAuth((token) =>
        api.cash.close(token, { closingCash: amount })
      )
      setCashSession(null)
      toast.success(
        `Session closed · variance ${money(session.variance ?? 0)}`
      )
      setClosingCash("")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Close failed")
    } finally {
      setBusy(false)
    }
  }

  const items =
    categories.find((c) => c.id === activeCategory)?.items?.filter(
      (i) => i.isAvailable
    ) ?? []

  function addToCart(item: {
    id: string
    name: string
    price: string | number
    imageUrl?: string | null
  }) {
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItemId === item.id)
      if (existing) {
        return prev.map((l) =>
          l.menuItemId === item.id
            ? { ...l, quantity: l.quantity + 1 }
            : l
        )
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          price: num(item.price),
          quantity: 1,
          notes: "",
          imageUrl: item.imageUrl,
        },
      ]
    })
  }

  const cartTotal = cart.reduce((sum, l) => sum + l.price * l.quantity, 0)

  async function createOrder() {
    if (orderType === "dine_in" && !tableId) {
      toast.error("Select a table for dine-in orders")
      return
    }
    if (cart.length === 0) {
      toast.error("Add at least one item")
      return
    }
    setBusy(true)
    try {
      const created = await withAuth((token) =>
        api.orders.create(token, {
          type: orderType,
          tableId: orderType === "dine_in" ? tableId : undefined,
          notes: notes || undefined,
          items: cart.map((l) => ({
            menuItemId: l.menuItemId,
            quantity: l.quantity,
            notes: l.notes || undefined,
          })),
        })
      )
      setOrder(created)
      setCart([])
      setPayAmount(String(num(created.total)))
      toast.success(`Created ${created.orderNumber}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function sendToKitchen() {
    if (!order) return
    if (waiterFloatMode && order.paymentStatus !== "paid") {
      toast.error("Pay reception first — that approves and fires kitchen")
      return
    }
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.sendToKitchen(token, order.id)
      )
      setOrder(updated)
      toast.success("Sent to kitchen")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Send failed")
    } finally {
      setBusy(false)
    }
  }

  async function markServed() {
    if (!order) return
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.updateStatus(token, order.id, "served")
      )
      setOrder(updated)
      toast.success(
        waiterFloatMode
          ? "Served — order closed (guest pays waiter offline)"
          : "Marked served"
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed")
    } finally {
      setBusy(false)
    }
  }

  function printTicket() {
    if (!order) return
    const s = printSettings
    const width = Number(s?.printPaperWidthMm) === 58 ? 280 : 360
    const lines = order.items
      .map(
        (i) =>
          `<div style="display:flex;justify-content:space-between;gap:8px"><span>${i.quantity}× ${i.name}${i.notes ? ` <em>(${i.notes})</em>` : ""}</span><span>${money(i.lineTotal)}</span></div>`
      )
      .join("")
    const taxLine =
      s?.printShowTaxBreakdown !== false
        ? `<div style="display:flex;justify-content:space-between"><span>Tax</span><span>${money(order.taxAmount)}</span></div>`
        : ""
    const win = window.open("", "_blank", `width=${width + 40},height=720`)
    if (!win) {
      toast.error("Allow pop-ups to print")
      return
    }
    win.document.write(`<!doctype html><html><head><title>${order.orderNumber}</title>
      <style>
        body{font-family:ui-monospace,Consolas,monospace;padding:16px;color:#061B3B;width:${width}px;margin:0 auto}
        .center{text-align:center}.muted{color:#4a5d7a;font-size:11px}
        .rule{border-top:1px dashed #082B6033;margin:12px 0}
        h1{font-size:15px;margin:0} h2{font-size:13px;margin:6px 0 0}
      </style></head><body>
      ${
        s?.printShowLogo !== false
          ? `<div class="center"><h1>${s?.restaurantName ?? "Restaurant"}</h1>
             ${s?.address ? `<div class="muted">${s.address}</div>` : ""}
             ${s?.phone ? `<div class="muted">${s.phone}</div>` : ""}</div>`
          : ""
      }
      <div class="center"><h2>${s?.invoiceTitle ?? "Receipt"}</h2>
      ${s?.receiptHeader ? `<div class="muted">${s.receiptHeader}</div>` : ""}</div>
      <div class="rule"></div>
      <div><strong>${order.orderNumber}</strong></div>
      <div class="muted">${order.type.replace("_", " ")}${order.table ? ` · ${order.table.name}` : ""}</div>
      <div class="rule"></div>
      ${lines}
      <div class="rule"></div>
      <div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>${money(order.subtotal)}</span></div>
      ${taxLine}
      <div style="display:flex;justify-content:space-between;font-weight:700"><span>Total</span><span>${money(order.total)}</span></div>
      <div class="muted" style="margin-top:8px">Payment: ${order.paymentStatus ?? "unpaid"} · ${order.status}</div>
      ${s?.invoiceNotes ? `<div class="rule"></div><div class="muted" style="white-space:pre-wrap">${s.invoiceNotes}</div>` : ""}
      ${s?.receiptFooter ? `<div class="center" style="margin-top:12px">${s.receiptFooter}</div>` : ""}
      <div class="rule"></div>
      <div class="center"><strong>${s?.kotHeader ?? "KITCHEN ORDER"}</strong></div>
      ${s?.kotFooter ? `<div class="center muted">${s.kotFooter}</div>` : ""}
      </body></html>`)
    win.document.close()
    win.focus()
    win.print()
  }

  async function applyDiscount() {
    if (!order || !hasRole(user, ["owner", "manager", "cashier"])) return
    const pct = Number(discountPercent)
    if (!Number.isFinite(pct)) {
      toast.error("Enter a discount percent")
      return
    }
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.discount(token, order.id, { discountPercent: pct })
      )
      setOrder(updated)
      setPayAmount(String(num(updated.total)))
      toast.success("Discount applied")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Discount failed")
    } finally {
      setBusy(false)
    }
  }

  async function voidLine(itemId: string) {
    if (!order || !canVoid(user)) return
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.voidItem(token, order.id, itemId)
      )
      setOrder(updated)
      setPayAmount(String(num(updated.total)))
      toast.success("Item voided")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Void failed")
    } finally {
      setBusy(false)
    }
  }

  async function takePayment() {
    if (!order) return
    if (payMethod === "cash" && !canUseCash(user)) {
      toast.error("Cash drawer access required")
      return
    }
    const amount = Number(payAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a payment amount")
      return
    }
    setBusy(true)
    try {
      const result = await withAuth((token) =>
        api.payments.create(token, {
          orderId: order.id,
          splits: [
            {
              method: payMethod,
              amount,
              tipAmount: Number(tipAmount) || 0,
              cardLast4:
                payMethod === "card" && cardLast4
                  ? cardLast4
                  : undefined,
              walletProvider:
                payMethod === "mobile_wallet" ? "apple_pay" : undefined,
            },
          ],
        })
      )
      const refreshed = await withAuth((token) =>
        api.orders.get(token, order.id)
      )
      setOrder(refreshed)
      if (result.remaining === 0) {
        toast.success(
          waiterFloatMode
            ? "Paid at reception — approved & sent to kitchen"
            : "Paid in full — order completed"
        )
      } else {
        toast.success(
          `Payment recorded · remaining ${money(result.remaining)}`
        )
        setPayAmount(String(result.remaining))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed")
    } finally {
      setBusy(false)
    }
  }

  function newTicket() {
    setOrder(null)
    setCart([])
    setNotes("")
    setDiscountPercent("")
    setPayAmount("")
  }

  return (
    <div className="grid flex-1 gap-3 p-3 sm:gap-4 sm:p-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:p-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section className="order-2 space-y-4 lg:order-1">
        {canUseCash(user) ? (
          <div className="q-surface flex flex-col gap-3 p-3 text-sm sm:flex-row sm:flex-wrap sm:items-end">
            <div className="mr-auto">
              <p className="font-medium text-[#082B60]">Cash register</p>
              <p className="text-xs text-muted-foreground">
                {cashSession
                  ? `Open since ${new Date(cashSession.openedAt).toLocaleTimeString()}`
                  : "No open session — required for cash payments"}
              </p>
            </div>
            {!cashSession ? (
              <>
                <Input
                  className="w-28"
                  type="number"
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  placeholder="Float"
                />
                <Button size="sm" disabled={busy} onClick={openCashSession}>
                  Open
                </Button>
              </>
            ) : (
              <>
                <Input
                  className="w-28"
                  type="number"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  placeholder="Close count"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={closeCashSession}
                >
                  Close
                </Button>
              </>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={activeCategory === cat.id ? "default" : "outline"}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.name}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => addToCart(item)}
              className="q-press q-interactive group overflow-hidden rounded-xl border border-[#d7e3f2] bg-card text-left shadow-sm hover:border-[#FF7900]/45"
            >
              <MenuItemImage
                src={item.imageUrl}
                alt={item.name}
                className="aspect-[4/3] w-full"
              />
              <div className="space-y-1 p-3">
                <p className="line-clamp-1 font-medium text-[#061B3B]">
                  {item.name}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {item.description}
                </p>
                <p className="pt-1 text-sm font-semibold tabular-nums text-[#FF7900]">
                  {money(item.price)}
                </p>
              </div>
            </button>
          ))}
          {items.length === 0 ? (
            <p className="col-span-full text-sm text-muted-foreground">
              No available items in this category.
            </p>
          ) : null}
        </div>
      </section>

      <aside className="q-surface order-1 flex flex-col gap-4 p-3 sm:p-4 lg:order-2 lg:sticky lg:top-[calc(var(--header-height)+0.75rem)] lg:max-h-[calc(100dvh-var(--header-height)-1.5rem)] lg:overflow-auto">
        {!order ? (
          <>
            <div className="space-y-2">
              <Label>Order type</Label>
              <Select
                value={orderType}
                onValueChange={(v: string | null) => {
                  if (v) setOrderType(v as OrderType)
                }}
                items={(
                  ["dine_in", "takeaway", "online", "delivery"] as const
                ).map((t) => ({
                  value: t,
                  label: t.replace("_", " "),
                }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    ["dine_in", "takeaway", "online", "delivery"] as const
                  ).map((t) => (
                    <SelectItem key={t} value={t}>
                      {t.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {orderType === "dine_in" ? (
              <div className="space-y-2">
                <Label>Table</Label>
                <Select
                  value={tableId || null}
                  onValueChange={(v: string | null) => setTableId(v ?? "")}
                  items={tables.map((t) => ({
                    value: t.id,
                    label: `${t.name} · ${t.status}`,
                  }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select table" />
                  </SelectTrigger>
                  <SelectContent>
                    {tables.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} · {t.status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-2">
              <Label>Notes</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Allergies, requests…"
              />
            </div>

            <div className="flex-1 space-y-2 overflow-auto">
              <p className="text-sm font-medium">Cart</p>
              {cart.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Tap menu items to add them.
                </p>
              ) : (
                cart.map((line) => (
                  <div
                    key={line.menuItemId}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <MenuItemImage
                        src={line.imageUrl}
                        alt={line.name}
                        className="size-10 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate">
                          {line.quantity}× {line.name}
                        </p>
                        <p className="text-muted-foreground">
                          {money(line.price * line.quantity)}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="icon-xs"
                        variant="outline"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((l) =>
                                l.menuItemId === line.menuItemId
                                  ? { ...l, quantity: l.quantity - 1 }
                                  : l
                              )
                              .filter((l) => l.quantity > 0)
                          )
                        }
                      >
                        −
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="outline"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((l) =>
                              l.menuItemId === line.menuItemId
                                ? { ...l, quantity: l.quantity + 1 }
                                : l
                            )
                          )
                        }
                      >
                        +
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t pt-3 text-sm font-medium">
              <span>Subtotal</span>
              <span className="tabular-nums">{money(cartTotal)}</span>
            </div>
            <Button disabled={busy} onClick={createOrder}>
              Create order
            </Button>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{order.orderNumber}</p>
                <div className="flex gap-1">
                  <Badge variant="outline" className="capitalize">
                    {order.status}
                  </Badge>
                  <Badge variant="secondary" className="capitalize">
                    {order.paymentStatus ?? "unpaid"}
                  </Badge>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {order.type.replace("_", " ")}
                {order.table ? ` · ${order.table.name}` : ""}
              </p>
            </div>

            <div className="max-h-48 space-y-2 overflow-auto">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 text-sm"
                >
                  <div>
                    <p>
                      {item.quantity}× {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {item.status}
                      {item.notes ? ` · ${item.notes}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums">{money(item.lineTotal)}</p>
                    {canVoid(user) && item.status !== "voided" ? (
                      <button
                        type="button"
                        className="text-xs text-destructive underline-offset-2 hover:underline"
                        onClick={() => voidLine(item.id)}
                      >
                        Void
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 border-t pt-3 text-sm">
              <Row label="Subtotal" value={money(order.subtotal)} />
              <Row label="Discount" value={money(order.discountAmount)} />
              <Row label="Tax" value={money(order.taxAmount)} />
              {order.serviceChargeAmount != null ? (
                <Row
                  label="Service"
                  value={money(order.serviceChargeAmount)}
                />
              ) : null}
              <Row label="Total" value={money(order.total)} bold />
            </div>

            {hasRole(user, ["owner", "manager", "cashier"]) ? (
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="% discount"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                />
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={applyDiscount}
                >
                  Apply
                </Button>
              </div>
            ) : null}

            {waiterFloatMode ? (
              <p className="rounded-lg bg-[#FFF3E8] px-3 py-2 text-xs text-[#082B60]">
                Waiter-float mode: pay at reception to approve, then kitchen
                runs. Guest pays the waiter offline.
              </p>
            ) : null}

            {!waiterFloatMode &&
            (order.status === "pending" || order.status === "confirmed") ? (
              <Button disabled={busy} onClick={sendToKitchen}>
                Send to kitchen
              </Button>
            ) : null}

            {waiterFloatMode &&
            (order.status === "pending" || order.status === "confirmed") &&
            order.paymentStatus === "paid" ? (
              <Button disabled={busy} onClick={sendToKitchen}>
                Send to kitchen
              </Button>
            ) : null}

            {(order.status === "ready" || order.status === "preparing") &&
            order.paymentStatus === "paid" &&
            waiterFloatMode ? (
              <Button disabled={busy} onClick={markServed}>
                Mark served & close
              </Button>
            ) : null}

            {order.status === "ready" && !waiterFloatMode ? (
              <Button
                variant="outline"
                disabled={busy}
                onClick={markServed}
              >
                Mark served
              </Button>
            ) : null}

            <Button variant="outline" onClick={printTicket}>
              Print ticket
            </Button>

            {order.status !== "completed" &&
            order.status !== "cancelled" &&
            order.paymentStatus !== "paid" ? (
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm font-medium">
                  {waiterFloatMode
                    ? "Pay reception (waiter float)"
                    : "Checkout"}
                </p>
                <Select
                  value={payMethod}
                  onValueChange={(v: string | null) => {
                    if (v) setPayMethod(v as PaymentMethod)
                  }}
                  items={[
                    { value: "card", label: "Card" },
                    ...(canUseCash(user)
                      ? [{ value: "cash", label: "Cash" }]
                      : []),
                    { value: "mobile_wallet", label: "Mobile wallet" },
                  ]}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="card">Card</SelectItem>
                    {canUseCash(user) ? (
                      <SelectItem value="cash">Cash</SelectItem>
                    ) : null}
                    <SelectItem value="mobile_wallet">Mobile wallet</SelectItem>
                  </SelectContent>
                </Select>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Amount</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tip</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={tipAmount}
                      onChange={(e) => setTipAmount(e.target.value)}
                    />
                  </div>
                </div>
                {payMethod === "card" ? (
                  <Input
                    placeholder="Card last 4"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                  />
                ) : null}
                <Button disabled={busy} onClick={takePayment}>
                  {waiterFloatMode ? "Pay & send to kitchen" : "Take payment"}
                </Button>
              </div>
            ) : null}

            <Button variant="outline" onClick={newTicket}>
              New ticket
            </Button>
          </>
        )}
      </aside>
    </div>
  )
}

function Row({
  label,
  value,
  bold,
}: {
  label: string
  value: string
  bold?: boolean
}) {
  return (
    <div
      className={`flex justify-between ${bold ? "font-semibold" : "text-muted-foreground"}`}
    >
      <span>{label}</span>
      <span className="tabular-nums text-foreground">{value}</span>
    </div>
  )
}
