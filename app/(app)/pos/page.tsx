"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  BikeIcon,
  ChefHatIcon,
  CreditCardIcon,
  MinusIcon,
  PauseIcon,
  PlusIcon,
  ReceiptIcon,
  SearchIcon,
  ShoppingBagIcon,
  TableIcon,
  UtensilsCrossedIcon,
  WalletIcon,
} from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { MenuItemImage } from "@/components/menu-item-image"
import { MOBILE_CART_BAR_BOTTOM } from "@/components/mobile-bottom-nav"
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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"

import { clearAuth } from "@/lib/api/auth-storage"
import { WaiterSwitch } from "@/components/waiter-switch"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  CashSession,
  MenuCategory,
  MenuItem,
  Order,
  OrderFlowMode,
  OrderType,
  PaymentMethodDef,
  RestaurantSettings,
  RestaurantTable,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { canUseCash, canVoid, hasRole } from "@/lib/permissions"
import { cn } from "@/lib/utils"

type CartLine = {
  menuItemId: string
  name: string
  price: number
  quantity: number
  notes: string
  imageUrl?: string | null
}

const ORDER_TYPES: {
  value: OrderType
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { value: "dine_in", label: "Dine-in", icon: UtensilsCrossedIcon },
  { value: "takeaway", label: "Takeaway", icon: ShoppingBagIcon },
  { value: "delivery", label: "Delivery", icon: BikeIcon },
]

function orderTypeLabel(type: OrderType) {
  return ORDER_TYPES.find((t) => t.value === type)?.label ?? type.replace("_", " ")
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
  const { user, logout } = useAuth()
  const { token, withAuth } = useApi()

  const [categories, setCategories] = React.useState<MenuCategory[]>([])
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [activeCategory, setActiveCategory] = React.useState<string>("all")
  const [search, setSearch] = React.useState("")
  const [orderType, setOrderType] = React.useState<OrderType>("dine_in")
  const [tableId, setTableId] = React.useState(
    searchParams.get("tableId") ?? ""
  )
  const [notes, setNotes] = React.useState("")
  const [cart, setCart] = React.useState<CartLine[]>([])
  const [order, setOrder] = React.useState<Order | null>(null)
  const [discountPercent, setDiscountPercent] = React.useState("")
  const [paymentMethods, setPaymentMethods] = React.useState<
    PaymentMethodDef[]
  >([])
  const [payMethod, setPayMethod] = React.useState("cash")
  const [payAmount, setPayAmount] = React.useState("")
  const [tipAmount, setTipAmount] = React.useState("0")
  const [cardLast4, setCardLast4] = React.useState("")
  const [payReference, setPayReference] = React.useState("")
  const [cashReceived, setCashReceived] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [cashSession, setCashSession] = React.useState<CashSession | null>(null)
  const [openingFloat, setOpeningFloat] = React.useState("100")
  const [closingCash, setClosingCash] = React.useState("")
  const [orderFlowMode, setOrderFlowMode] =
    React.useState<OrderFlowMode>("standard")
  const [printSettings, setPrintSettings] =
    React.useState<RestaurantSettings | null>(null)
  const [mobileOrderOpen, setMobileOrderOpen] = React.useState(false)
  const [checkoutOpen, setCheckoutOpen] = React.useState(false)
  const [receptionQueue, setReceptionQueue] = React.useState<Order[]>([])

  type Ticket = {
    tableId: string
    orderType: OrderType
    notes: string
    cart: CartLine[]
    orderId?: string
  }
  const storageKey = user?.role === "waiter" ? "pos.tickets." + user.id : ""
  const [parked, setParked] = React.useState<Ticket[]>([])
  const [loadedKey, setLoadedKey] = React.useState("")
  const [restoreError, setRestoreError] = React.useState(false)

  const restore = React.useCallback(async (ticket: Ticket) => {
    const current = ticket.orderId
      ? await withAuth(token => api.orders.get(token, ticket.orderId!))
      : null
    if (current && current.serverId !== user?.id) throw new Error("Ticket belongs to another waiter")
    setOrder(current)
    setOrderType(ticket.orderType)
    setTableId(ticket.tableId)
    setNotes(ticket.notes)
    setCart(current ? [] : ticket.cart)
    setDiscountPercent("")
    setPayAmount("")
    setTipAmount("0")
    setCardLast4("")
  }, [withAuth, user?.id])

  React.useEffect(() => {
    if (!storageKey) return
    const saved = sessionStorage.getItem(storageKey)
    async function loadTickets() {
      if (saved) {
        const data: { active: Ticket; parked: Ticket[] } = JSON.parse(saved)
        const requested = searchParams.get("tableId")
        if (requested && requested !== data.active.tableId) {
          const match = data.parked.find(t => t.tableId === requested)
          setParked([...data.parked.filter(t => t !== match),
            ...(data.active.cart.length || data.active.notes || data.active.orderId ? [data.active] : [])])
          await restore(match ?? { tableId: requested, orderType: "dine_in", notes: "", cart: [] })
        } else {
          setParked(data.parked)
          await restore(data.active)
        }
      }
      setLoadedKey(storageKey)
    }
    loadTickets().catch(() => setRestoreError(true))
  }, [storageKey, restore, searchParams])

  React.useEffect(() => {
    if (!storageKey || loadedKey !== storageKey) return
    const active = { tableId, orderType, notes, cart, orderId: order?.id }
    sessionStorage.setItem(storageKey, JSON.stringify({ active, parked }))
  }, [storageKey, loadedKey, tableId, orderType, notes, cart, order?.id, parked])

  async function changeTicket(next?: Ticket) {
    setBusy(true)
    try {
      const remaining = parked.filter(t => t !== next)
      if (order || cart.length || notes) {
        remaining.push({ tableId, orderType, cart, notes, orderId: order?.id })
      }
      await restore(next ?? { tableId: "", orderType: "dine_in", cart: [], notes: "" })
      setParked(remaining)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resume ticket")
    } finally {
      setBusy(false)
    }
  }
  const waiterFloatMode = orderFlowMode === "waiter_float"
  const canRunReception =
    waiterFloatMode && hasRole(user, ["owner", "manager", "cashier"])

  const refreshReceptionQueue = React.useCallback(async () => {
    if (!canRunReception) {
      setReceptionQueue([])
      return
    }
    try {
      const [pending, confirmed] = await withAuth((token) =>
        Promise.all([
          api.orders.list(token, "pending"),
          api.orders.list(token, "confirmed"),
        ])
      )
      const list = [
        ...(Array.isArray(pending) ? pending : []),
        ...(Array.isArray(confirmed) ? confirmed : []),
      ]
      setReceptionQueue(list.filter((o) => !o.advanceSettledAt))
    } catch {
      setReceptionQueue([])
    }
  }, [canRunReception, withAuth])

  React.useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [cats, floor, session, settings, methods] = await withAuth(
          async (token) =>
            Promise.all([
              api.menu.categories(token),
              api.tables.list(token),
              api.cash.current(token).catch(() => null),
              api.settings.get(token),
              api.paymentMethods.list(token),
            ])
        )
        if (cancelled) return
        setCategories(cats)
        setTables(floor)
        setCashSession(session)
        setOrderFlowMode(settings.orderFlowMode ?? "standard")
        setPrintSettings(settings)
        const policies=settings.preferences?.payments
        const switches:Record<string,string>={cash:"Cash payments",card:"Card terminal",chapa:"Chapa hosted payments",telebirr:"Telebirr",mpesa:"M-PESA"}
        const enabled=methods.filter(m=>policies?.[switches[m.code]]!==false)
        setPaymentMethods(enabled)
        const selectable = enabled.filter(
          (m) => !m.affectsCashDrawer || canUseCash(user)
        )
        const preferred =
          selectable.find((m) => m.code.toLowerCase() === String(policies?.["Default payment method"]??"cash").toLowerCase()) ?? selectable[0]
        if (preferred) setPayMethod(preferred.code)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to load")
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [user, withAuth])

  React.useEffect(() => {
    void refreshReceptionQueue()
    if (!canRunReception) return
    const id = window.setInterval(() => {
      void refreshReceptionQueue()
    }, 8000)
    return () => window.clearInterval(id)
  }, [canRunReception, refreshReceptionQueue])

  const workflow=printSettings?.preferences?.workflow
  const branch=printSettings?.preferences?.branch
  const channels=React.useMemo(()=>ORDER_TYPES.filter(t=>branch?.["Enable "+t.label.toLowerCase()]!==false),[branch])
  const shared=printSettings?.preferences?.["staff-config"]?.["Enable fast employee switching"]!==false
  const waiterTools=React.useRef<HTMLDetailsElement>(null)
  React.useEffect(()=>{
    if(!printSettings || order || cart.length || tableId || (storageKey && loadedKey!==storageKey))return
    const preferred=channels.find(t=>t.label===workflow?.["Default order channel"])??channels[0]
    if(preferred)setOrderType(preferred.value)
  },[printSettings,channels,workflow,order,cart.length,tableId,storageKey,loadedKey])
  React.useEffect(()=>{
    function openTools(){
      if(location.hash==="#switch"&&waiterTools.current){
        waiterTools.current.open=true
        waiterTools.current.scrollIntoView({block:"nearest"})
      }
    }
    openTools()
    window.addEventListener("hashchange",openTools)
    return ()=>window.removeEventListener("hashchange",openTools)
  },[loadedKey])
  React.useEffect(()=>{
    if(!shared||user?.role!=="waiter"||busy||!sessionStorage.getItem("pos.waiters"))return
    const seconds=Number(workflow?.["Shared terminal timeout (seconds)"]??printSettings?.preferences?.["staff-config"]?.["POS operator timeout (seconds)"])
    if(!Number.isFinite(seconds)||seconds<10)return
    let timer:number
    function reset(){
      window.clearTimeout(timer)
      timer=window.setTimeout(()=>{clearAuth();window.location.replace("/login")},seconds*1000)
    }
    const events=["pointerdown","keydown","input","wheel","touchmove"]
    events.forEach(type=>window.addEventListener(type,reset))
    reset()
    return ()=>{window.clearTimeout(timer);events.forEach(type=>window.removeEventListener(type,reset))}
  },[shared,workflow,printSettings,user,busy])
  const selectedPayMethod = React.useMemo(
    () => paymentMethods.find((m) => m.code === payMethod) ?? null,
    [paymentMethods, payMethod]
  )

  const selectablePayMethods = React.useMemo(
    () =>
      paymentMethods.filter(
        (m) => !m.affectsCashDrawer || canUseCash(user)
      ),
    [paymentMethods, user]
  )

  const payChangeDue = React.useMemo(() => {
    if (!selectedPayMethod?.affectsCashDrawer) return null
    const received = Number(cashReceived)
    const amount = Number(payAmount)
    if (!Number.isFinite(received) || !Number.isFinite(amount)) return null
    return Number((received - amount).toFixed(2))
  }, [cashReceived, payAmount, selectedPayMethod])

  const allItems = React.useMemo(() => {
    const list: MenuItem[] = []
    for (const cat of categories) {
      for (const item of cat.items ?? []) {
        if (item.isAvailable) {
          list.push({ ...item, categoryId: item.categoryId || cat.id })
        }
      }
    }
    return list
  }, [categories])

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return allItems.filter((item) => {
      if (activeCategory !== "all" && item.categoryId !== activeCategory) {
        return false
      }
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [activeCategory, allItems, search])

  const selectedTable = tables.find((t) => t.id === tableId)
  const cartCount = cart.reduce((sum, l) => sum + l.quantity, 0)
  const cartTotal = cart.reduce((sum, l) => sum + l.price * l.quantity, 0)
  const displayTotal = order ? num(order.total) : cartTotal
  const displaySubtotal = order ? num(order.subtotal) : cartTotal
  const displayDiscount = order ? num(order.discountAmount) : 0

  function addToCart(item: MenuItem) {
    if (order) {
      toast.message("Finish or start a new ticket before adding items")
      return
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItemId === item.id)
      if (existing) {
        return prev.map((l) =>
          l.menuItemId === item.id ? { ...l, quantity: l.quantity + 1 } : l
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

  function bumpQty(menuItemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) =>
          l.menuItemId === menuItemId
            ? { ...l, quantity: l.quantity + delta }
            : l
        )
        .filter((l) => l.quantity > 0)
    )
  }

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

  async function ensureOrder(): Promise<Order | null> {
    if (order) return order
    if (orderType === "dine_in" && !tableId) {
      toast.error("Select a table for dine-in orders")
      return null
    }
    if (cart.length === 0) {
      toast.error("Add at least one item")
      return null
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
      return created
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
      return null
    } finally {
      setBusy(false)
    }
  }

  async function holdOrder() {
    const created = await ensureOrder()
    if (created) {
      toast.success(`Held ${created.orderNumber}`)
      setMobileOrderOpen(false)
    }
  }

  async function sendToKitchen() {
    const current = await ensureOrder()
    if (!current) return
    if (
      waiterFloatMode &&
      !current.advanceSettledAt &&
      current.paymentStatus !== "paid"
    ) {
      toast.error("Awaiting cashier settlement from waiter advance")
      return
    }
    if (
      current.status !== "pending" &&
      current.status !== "confirmed"
    ) {
      toast.error("Order already sent to kitchen")
      return
    }
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.sendToKitchen(token, current.id)
      )
      setOrder(updated)
      toast.success("Sent to kitchen")
      if(shared && user?.role==="waiter" && workflow?.["Lock terminal after order confirmation"]){clearAuth();window.location.replace("/login")}
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Send failed")
    } finally {
      setBusy(false)
    }
  }

  async function openCheckout() {
    const current = await ensureOrder()
    if (!current) return
    if (
      current.status === "completed" ||
      current.status === "cancelled" ||
      current.paymentStatus === "paid"
    ) {
      toast.message("Order is already paid")
      return
    }
    setPayAmount(String(num(current.total)))
    setCheckoutOpen(true)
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
    const method =
      selectedPayMethod ??
      paymentMethods.find((m) => m.code === payMethod) ??
      null
    if (!method) {
      toast.error("Select a payment method")
      return
    }
    if (method.affectsCashDrawer && !canUseCash(user)) {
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
              method: method.code,
              amount,
              tipAmount: Number(tipAmount) || 0,
              cardLast4:
                method.code === "card" && cardLast4 ? cardLast4 : undefined,
              walletProvider:
                method.code !== "card" && method.requiresReference
                  ? payReference.trim() || method.name
                  : undefined,
            },
          ],
        })
      )
      const refreshed = await withAuth((token) =>
        api.orders.get(token, order.id)
      )
      setOrder(refreshed)
      if (result.remaining === 0) {
        setCheckoutOpen(false)
        toast.success(
          waiterFloatMode
            ? "Customer payment recorded"
            : "Paid in full — order completed"
        )
        void refreshReceptionQueue()
      } else {
        toast.success(
          `Payment recorded · remaining ${money(result.remaining)}`
        )
        setPayAmount(String(result.remaining))
        void refreshReceptionQueue()
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed")
    } finally {
      setBusy(false)
    }
  }

  async function openReceptionOrder(queued: Order) {
    setBusy(true)
    try {
      const full = await withAuth((token) => api.orders.get(token, queued.id))
      setOrder(full)
      setCart([])
      setTableId(full.tableId ?? "")
      setOrderType(full.type)
      setPayAmount(String(num(full.total)))
      toast.message(`Settlement: ${full.orderNumber}`)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not open order"
      )
    } finally {
      setBusy(false)
    }
  }

  async function settleAdvance() {
    const current = order ?? (await ensureOrder())
    if (!current) return
    if (current.advanceSettledAt) {
      toast.message("Advance already settled")
      return
    }
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.settleAdvance(token, current.id)
      )
      setOrder(updated)
      toast.success(
        `Settled ${money(updated.advanceSettlementAmount ?? updated.total)} from advance — kitchen released`
      )
      void refreshReceptionQueue()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Settlement failed"
      )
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
    setCheckoutOpen(false)
  }

  const canSendKitchen =
    !waiterFloatMode ||
    !!order?.advanceSettledAt ||
    order?.paymentStatus === "paid"
  const canSettleAdvance =
    waiterFloatMode &&
    canRunReception &&
    !!order &&
    !order.advanceSettledAt &&
    order.status !== "completed" &&
    order.status !== "cancelled"
  const kitchenReady =
    !order ||
    order.status === "pending" ||
    order.status === "confirmed"
  const canPay =
    !order ||
    (order.status !== "completed" &&
      order.status !== "cancelled" &&
      order.paymentStatus !== "paid")

  const tablePicker = orderType === "dine_in" ? (
          <div className="flex items-center gap-3">
            <Label className="text-xs font-medium text-[#082B60]">Table</Label>
            <Select
              value={tableId || null}
              onValueChange={(v: string | null) => setTableId(v ?? "")}
              disabled={Boolean(order)}
              items={tables.map((t) => ({
                value: t.id,
                label: `${t.name} · ${t.status}`,
              }))}
            >
              <SelectTrigger className="h-11 min-w-0 flex-1 rounded-xl border bg-card shadow-sm dark:border dark:border-border dark:bg-card">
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
        ) : null

  const orderPanel = (
    <OrderPanel
      tablePicker={tablePicker}
      userName={user?.name ?? "Staff"}
      order={order}
      orderType={orderType}
      selectedTableName={selectedTable?.name}
      cart={cart}
      notes={notes}
      onNotesChange={setNotes}
      displaySubtotal={displaySubtotal}
      displayDiscount={displayDiscount}
      displayTotal={displayTotal}
      busy={busy}
      waiterFloatMode={waiterFloatMode}
      canVoid={canVoid(user)}
      canDiscount={hasRole(user, ["owner", "manager", "cashier"])}
      discountPercent={discountPercent}
      onDiscountPercentChange={setDiscountPercent}
      onApplyDiscount={applyDiscount}
      onBumpQty={bumpQty}
      onVoidLine={voidLine}
      onHold={holdOrder}
      onSendKitchen={sendToKitchen}
      onSettleAdvance={settleAdvance}
      onPay={openCheckout}
      onPrint={printTicket}
      onMarkServed={markServed}
      onNewTicket={newTicket}
      canHold={!order && cart.length > 0}
      canSend={Boolean(
        (order || cart.length > 0) && kitchenReady && canSendKitchen
      )}
      canSettleAdvance={canSettleAdvance}
      canPay={Boolean((order || cart.length > 0) && canPay)}
      showMarkServed={Boolean(
        order &&
          ((order.status === "ready" && !waiterFloatMode) ||
            ((order.status === "ready" || order.status === "preparing") &&
              !!order.advanceSettledAt &&
              waiterFloatMode))
      )}
    />
  )

  if (storageKey && loadedKey !== storageKey) {
    return <div className="p-6">{restoreError ? <>
      <p>Unable to restore ticket.</p>
      <Button onClick={() => window.location.reload()}>Retry</Button>
      {token && user && <WaiterSwitch name={user.name} token={token} disabled={false} />}
    </> : "Restoring tickets…"}</div>
  }

  const ActiveTypeIcon =
    ORDER_TYPES.find((t) => t.value === (order?.type ?? orderType))?.icon ??
    UtensilsCrossedIcon

  return (
    <div className="pos-workspace">
      <section className="pos-catalog">
        <div className="pos-intro">
          <div><h1>Point of sale</h1><p>Operator &middot; {user?.name}</p></div>
          {shared&&user?.role==="waiter"&&<button disabled={busy} onClick={()=>{logout();window.location.replace("/login")}}>Switch waiter</button>}
          <Button variant="outline" disabled={busy} onClick={()=>{if(!cart.length||confirm("Clear this draft and start another order?"))newTicket()}}>+ New order</Button>
        </div>
        {user?.role === "waiter" && token && <details id="switch" ref={waiterTools} className="pos-tools"><summary>Waiter & tickets ({parked.length})</summary>
          {shared&&<WaiterSwitch token={token} name={user.name} disabled={busy} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy || !(order || cart.length || notes)}
              onClick={() => changeTicket()}>Park ticket</Button>
            {parked.map((t, i) => (
              <Button key={i} variant="secondary" disabled={busy} onClick={() => changeTicket(t)}>
                Resume {tables.find(table => table.id === t.tableId)?.name || orderTypeLabel(t.orderType)} · {i + 1}
              </Button>
            ))}
          </div>
        </details>}
        {waiterFloatMode ? (
          <div className="rounded-xl border border-[#FF7900]/40 bg-[#FFF3E8] px-3 py-2 text-sm text-[#082B60]">
            <p className="font-semibold">
              Waiter advance: settle internally, then guest pays later
            </p>
            <p className="text-xs text-muted-foreground">
              Cashier draws the bill from the waiter&apos;s opening advance to
              release kitchen. Customer payment is a separate step after
              service.
            </p>
          </div>
        ) : null}

        {canRunReception ? (
          <div className="rounded-xl border border-[#d7e3f2] bg-white p-3 dark:bg-card">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#061B3B]">
                Order settlement queue
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void refreshReceptionQueue()}
              >
                Refresh
              </Button>
            </div>
            {receptionQueue.length ? (
              <ul className="space-y-2">
                {receptionQueue.map((queued) => (
                  <li key={queued.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void openReceptionOrder(queued)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#d7e3f2] px-3 py-2 text-left text-sm transition hover:border-[#FF7900]/50 hover:bg-[#FFF8F1]"
                    >
                      <span className="min-w-0">
                        <span className="font-semibold text-[#061B3B]">
                          {queued.orderNumber}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {queued.table?.name ?? "No table"}
                          {queued.server?.name
                            ? ` · ${queued.server.name}`
                            : ""}{" "}
                          · await settle
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold text-[#FF7900]">
                        {money(queued.total)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                No tickets waiting for advance settlement.
              </p>
            )}
          </div>
        ) : null}

        {canUseCash(user) ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#d7e3f2] bg-white px-3 py-2 text-xs lg:flex dark:bg-card">
            <span className="font-medium text-[#082B60]">
              Cash {cashSession ? "open" : "closed"}
            </span>
            <span className="text-muted-foreground">
              {cashSession
                ? `since ${new Date(cashSession.openedAt).toLocaleTimeString()}`
                : "Required for cash payments"}
            </span>
            <div className="ml-auto flex items-center gap-2">
              {!cashSession ? (
                <>
                  <Input
                    className="h-7 w-20"
                    type="number"
                    value={openingFloat}
                    onChange={(e) => setOpeningFloat(e.target.value)}
                    placeholder="Float"
                  />
                  <Button
                    size="sm"
                    className="h-7"
                    disabled={busy}
                    onClick={openCashSession}
                  >
                    Open
                  </Button>
                </>
              ) : (
                <>
                  <Input
                    className="h-7 w-24"
                    type="number"
                    value={closingCash}
                    onChange={(e) => setClosingCash(e.target.value)}
                    placeholder="Count"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7"
                    disabled={busy}
                    onClick={closeCashSession}
                  >
                    Close
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}

        {/* Desktop: search first (tablet/desktop mock) */}
        <div className="pos-search relative hidden md:block">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 rounded-xl border-0 bg-white pl-9 shadow-sm dark:border dark:border-border dark:bg-card"
            placeholder="Search menu items…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Mobile order context strip */}
        <div className="flex items-center gap-3 overflow-x-auto rounded-2xl bg-white px-3 py-2.5 shadow-sm md:hidden dark:bg-card">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#061B3B]">
            <ReceiptIcon className="size-3.5 text-[#FF7900]" />
            {order?.orderNumber ?? "New order"}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#082B60]">
            <TableIcon className="size-3.5 text-[#9CA3AF]" />
            {order?.table?.name ?? selectedTable?.name ?? "No table"}
          </span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#FF7900]">
            <ActiveTypeIcon className="size-3.5" />
            {orderTypeLabel(order?.type ?? orderType)}
          </span>
        </div>

        <div className="pos-types grid grid-cols-3 gap-2">
          {channels.map(({ value, label, icon: Icon }) => {
            const active = orderType === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                disabled={Boolean(order)}
                onClick={() => setOrderType(value)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-semibold transition-colors sm:gap-2 sm:text-sm",
                  active
                    ? "border-transparent bg-[#FF7900] text-white shadow-md shadow-[#FF7900]/25"
                    : "border-transparent bg-white text-[#082B60] shadow-sm hover:bg-white dark:border-border dark:bg-card",
                  order && "opacity-60"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        <div className="md:hidden">{tablePicker}</div>

        {/* Mobile search (after table, per mobile mock) */}
        <div className="relative md:hidden">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 rounded-2xl border-0 bg-white pl-9 shadow-sm dark:border dark:border-border dark:bg-card"
            placeholder="Search food or drink…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="pos-categories -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CategoryPill
            active={activeCategory === "all"}
            onClick={() => setActiveCategory("all")}
          >
            All
          </CategoryPill>
          {categories.map((cat) => (
            <CategoryPill
              key={cat.id}
              active={activeCategory === cat.id}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.name}
            </CategoryPill>
          ))}
        </div>

        <div className="pos-products">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="overflow-hidden rounded-2xl bg-white shadow-sm dark:border dark:border-border dark:bg-card"
            >
              <MenuItemImage
                src={item.imageUrl}
                alt={item.name}
                className="pos-photo w-full"
              />
              <div className="flex items-center justify-between gap-1 p-2 sm:p-3">
                <div className="min-w-0">
                  <p className="line-clamp-2 break-words text-sm font-bold text-[#111827]">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-[#FF7900]">
                    {money(item.price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addToCart(item)}
                  className="q-press flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FF7900] text-white shadow-md shadow-[#FF7900]/30 hover:bg-[#e56d00]"
                  aria-label={`Add ${item.name}`}
                >
                  <PlusIcon className="size-5 stroke-[2.5]" />
                </button>
              </div>
            </article>
          ))}
          {filteredItems.length === 0 ? (
            <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
              No available items match your filters.
            </p>
          ) : null}
        </div>
      </section>

      <aside className="pos-ticket">
        {orderPanel}
      </aside>

      {(cartCount > 0 || order) && (
        <div
          className={cn(
            "fixed inset-x-3 z-40 md:hidden",
            MOBILE_CART_BAR_BOTTOM
          )}
        >
          <button
            type="button"
            onClick={() => setMobileOrderOpen(true)}
            className="pos-cart flex w-full items-center gap-2 rounded-2xl bg-[#12283e] px-4 py-3.5 text-white shadow-2xl"
          >
            <ShoppingBagIcon className="size-5 shrink-0 text-white/90" />
            <span className="min-w-0 truncate text-sm font-medium text-white/90">
              {order
                ? order.orderNumber
                : `${cartCount} item${cartCount === 1 ? "" : "s"}`}
            </span>
            <span className="ml-auto shrink-0 text-lg font-bold tabular-nums">
              {money(displayTotal)}
            </span>
            <span className="shrink-0 rounded-xl bg-[#FF7900] px-3.5 py-2 text-sm font-semibold">
              View order →
            </span>
          </button>
        </div>
      )}

      <Sheet open={mobileOrderOpen} onOpenChange={setMobileOrderOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] rounded-t-2xl p-0 sm:max-w-none"
          showCloseButton
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Current order</SheetTitle>
          </SheetHeader>
          <div className="flex h-[88dvh] flex-col overflow-hidden">
            {orderPanel}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent
          className="grid-cols-1 gap-4 p-4 sm:p-6"
          style={{
            inset: 0,
            margin: "auto",
            translate: "none",
            width: "min(28rem, 100% - 1.5rem)",
            height: "fit-content",
            maxHeight: "calc(100dvh - 1.5rem)",
            overflowY: "auto",
            overscrollBehavior: "contain",
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {waiterFloatMode ? "Record customer payment" : "Checkout"}
            </DialogTitle>
            <DialogDescription className="break-words">
              {order
                ? waiterFloatMode
                  ? `Guest payment for ${order.orderNumber}${
                      order.server?.name
                        ? ` · Waiter ${order.server.name}`
                        : ""
                    } (does not settle advance)`
                  : `Collect payment for ${order.orderNumber}${
                      order.server?.name
                        ? ` · Waiter ${order.server.name}`
                        : ""
                    }`
                : "Collect payment"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid min-w-0 grid-cols-1 gap-4">
            {waiterFloatMode &&
            order?.serverId &&
            hasRole(user, ["owner", "manager", "cashier"]) ? (
              <div className="rounded-xl border border-[#d7e3f2] bg-muted/40 px-3 py-2 text-sm">
                <p className="text-muted-foreground">
                  Guest payment needs an open advance for this waiter (issue in
                  Settings → Order flow). Settlement from advance is a separate
                  action on the ticket.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={busy}
                  onClick={async () => {
                    if (!order.serverId) return
                    setBusy(true)
                    try {
                      await withAuth((token) =>
                        api.waiterFloats.open(token, {
                          waiterId: order.serverId,
                          openingFloat: Number(openingFloat) || 500,
                        })
                      )
                      toast.success(
                        `Advance issued for ${order.server?.name ?? "waiter"}`
                      )
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Could not issue advance"
                      )
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  Issue advance
                  {order.server?.name ? ` · ${order.server.name}` : ""}
                </Button>
              </div>
            ) : null}
            <fieldset className="min-w-0">
              <legend className="mb-2 font-medium">Payment method</legend>
              <div className="flex flex-wrap gap-2">
                {selectablePayMethods.map((method) => (
                  <label
                    key={method.id}
                    className="flex min-w-[5.5rem] flex-1 cursor-pointer"
                  >
                    <input
                      type="radio"
                      className="peer sr-only"
                      name="payment-method"
                      value={method.code}
                      checked={payMethod === method.code}
                      onChange={() => setPayMethod(method.code)}
                    />
                    <span className="flex min-h-11 w-full items-center justify-center rounded-xl border px-2 py-1 text-center text-sm font-semibold leading-tight peer-checked:border-[#FF7900] peer-checked:bg-[#FFF3E8] peer-checked:text-[#082B60] peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                      {method.name}
                    </span>
                  </label>
                ))}
                {!selectablePayMethods.length ? (
                  <p className="text-sm text-muted-foreground">
                    No payment methods available.
                  </p>
                ) : null}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="pay-Amount">Amount</Label>
                <Input
                  id="pay-Amount"
                  className="h-11 min-w-0"
                  inputMode="decimal"
                  type="number"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-Tip">Tip</Label>
                <Input
                  id="pay-Tip"
                  className="h-11 min-w-0"
                  inputMode="decimal"
                  type="number"
                  step="0.01"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                />
              </div>
            </div>
            {selectedPayMethod?.affectsCashDrawer ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cash-received">Cash received</Label>
                  <Input
                    id="cash-received"
                    className="h-11 min-w-0"
                    inputMode="decimal"
                    type="number"
                    step="0.01"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder={payAmount || "0"}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Change due</Label>
                  <div className="flex h-11 items-center rounded-lg border bg-muted/40 px-3 text-sm font-semibold">
                    {payChangeDue != null && payChangeDue >= 0
                      ? money(payChangeDue)
                      : "—"}
                  </div>
                </div>
              </div>
            ) : null}
            {selectedPayMethod?.code === "card" ? (
              <Input
                className="h-11 min-w-0"
                inputMode="numeric"
                aria-label="Last four digits of the card"
                placeholder="Card last 4"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value)}
              />
            ) : null}
            {selectedPayMethod &&
            selectedPayMethod.requiresReference &&
            selectedPayMethod.code !== "card" ? (
              <Input
                className="h-11 min-w-0"
                aria-label="Payment reference"
                placeholder={`${selectedPayMethod.name} reference (optional)`}
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
              />
            ) : null}
          </div>
          <DialogFooter className="[&_button]:min-h-11">
            <Button
              variant="outline"
              onClick={() => setCheckoutOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={busy}
              className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              onClick={takePayment}
            >
              {waiterFloatMode ? "Record customer payment" : "Take payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CategoryPill({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors",
        active
          ? "bg-[#FF7900] text-white shadow-[#FF7900]/25"
          : "bg-white text-[#082B60] hover:bg-white dark:bg-card"
      )}
    >
      {children}
    </button>
  )
}

function OrderPanel({
  tablePicker,
  userName,
  order,
  orderType,
  selectedTableName,
  cart,
  notes,
  onNotesChange,
  displaySubtotal,
  displayDiscount,
  displayTotal,
  busy,
  waiterFloatMode,
  canVoid: allowVoid,
  canDiscount,
  discountPercent,
  onDiscountPercentChange,
  onApplyDiscount,
  onBumpQty,
  onVoidLine,
  onHold,
  onSendKitchen,
  onSettleAdvance,
  onPay,
  onPrint,
  onMarkServed,
  onNewTicket,
  canHold,
  canSend,
  canSettleAdvance,
  canPay,
  showMarkServed,
}: {
  tablePicker: React.ReactNode
  userName: string
  order: Order | null
  orderType: OrderType
  selectedTableName?: string
  cart: CartLine[]
  notes: string
  onNotesChange: (v: string) => void
  displaySubtotal: number
  displayDiscount: number
  displayTotal: number
  busy: boolean
  waiterFloatMode: boolean
  canVoid: boolean
  canDiscount: boolean
  discountPercent: string
  onDiscountPercentChange: (v: string) => void
  onApplyDiscount: () => void
  onBumpQty: (menuItemId: string, delta: number) => void
  onVoidLine: (itemId: string) => void
  onHold: () => void
  onSendKitchen: () => void
  onSettleAdvance: () => void
  onPay: () => void
  onPrint: () => void
  onMarkServed: () => void
  onNewTicket: () => void
  canHold: boolean
  canSend: boolean
  canSettleAdvance: boolean
  canPay: boolean
  showMarkServed: boolean
}) {
  const type = order?.type ?? orderType
  const TypeIcon =
    ORDER_TYPES.find((t) => t.value === type)?.icon ?? UtensilsCrossedIcon

  return (
    <div className="ticket-body flex h-full min-h-0 flex-col bg-white dark:bg-card">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
        <p className="text-xl font-bold text-[#111827]">
          {order?.orderNumber ?? "New order"}
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3E8] px-3 py-1 text-xs font-semibold text-[#FF7900]">
          <TypeIcon className="size-3.5" />
          {orderTypeLabel(type)}
        </span>
      </div>

      <div className="flex flex-wrap gap-2 px-4 pb-3">
        {(order?.table?.name || selectedTableName) && type === "dine_in" ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F4F6] px-3 py-1.5 text-xs font-medium text-[#082B60]">
            <TableIcon className="size-3.5" />
            {order?.table?.name ?? selectedTableName}
          </span>
        ) : null}
        <span className="rounded-full bg-[#F3F4F6] px-3 py-1.5 text-xs font-medium text-[#082B60]">
          Staff: {userName}
        </span>
        {order ? (
          <>
            <Badge variant="outline" className="capitalize">
              {order.status}
            </Badge>
            <Badge variant="secondary" className="capitalize">
              {order.paymentStatus ?? "unpaid"}
            </Badge>
            {waiterFloatMode && order.advanceSettledAt ? (
              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                Advance settled
              </Badge>
            ) : null}
            {waiterFloatMode && !order.advanceSettledAt ? (
              <Badge variant="outline" className="border-amber-400 text-amber-800">
                Awaiting settlement
              </Badge>
            ) : null}
          </>
        ) : null}
      </div>

      {tablePicker && <div className="hidden px-4 pb-2 md:block">{tablePicker}</div>}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {!order && cart.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Tap + on menu items to build the order.
          </p>
        ) : null}

        {!order
          ? cart.map((line) => (
              <div
                key={line.menuItemId}
                className="ticket-line flex items-center gap-2"
              >
                <MenuItemImage
                  src={line.imageUrl}
                  alt={line.name}
                  className="size-12 shrink-0 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-[#061B3B]">
                    {line.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {money(line.price)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="flex size-7 items-center justify-center rounded-full border border-[#d7e3f2] text-[#082B60]"
                    onClick={() => onBumpQty(line.menuItemId, -1)}
                  >
                    <MinusIcon className="size-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-semibold tabular-nums">
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    className="flex size-7 items-center justify-center rounded-full border border-[#d7e3f2] text-[#082B60]"
                    onClick={() => onBumpQty(line.menuItemId, 1)}
                  >
                    <PlusIcon className="size-3.5" />
                  </button>
                </div>
                <p className="w-16 text-right text-sm font-semibold tabular-nums text-[#061B3B]">
                  {money(line.price * line.quantity)}
                </p>
              </div>
            ))
          : order.items.map((item) => (
              <div key={item.id} className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[#061B3B]">
                    {item.quantity}× {item.name}
                  </p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {item.status}
                    {item.notes ? ` · ${item.notes}` : ""}
                  </p>
                  {allowVoid && item.status !== "voided" ? (
                    <button
                      type="button"
                      className="mt-0.5 text-xs text-destructive underline-offset-2 hover:underline"
                      onClick={() => onVoidLine(item.id)}
                    >
                      Void
                    </button>
                  ) : null}
                </div>
                <p className="text-sm font-semibold tabular-nums">
                  {money(item.lineTotal)}
                </p>
              </div>
            ))}

        {!order ? (
          <Textarea
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Add order notes…"
            className="min-h-16 resize-none rounded-xl"
          />
        ) : order.notes ? (
          <p className="rounded-xl bg-[#F5F8FC] px-3 py-2 text-xs text-muted-foreground">
            {order.notes}
          </p>
        ) : null}
      </div>

      <div className="space-y-3 border-t border-[#d7e3f2] px-4 py-4">
        <div className="space-y-1 text-sm">
          <Row label="Subtotal" value={money(displaySubtotal)} />
          <Row label="Discount" value={money(displayDiscount)} />
          {order ? <Row label="Tax" value={money(order.taxAmount)} /> : null}
          <Row label="Total" value={money(displayTotal)} bold />
        </div>

        {order && canDiscount ? (
          <div className="flex gap-2">
            <Input
              type="number"
              placeholder="% discount"
              value={discountPercent}
              onChange={(e) => onDiscountPercentChange(e.target.value)}
            />
            <Button
              variant="outline"
              disabled={busy}
              onClick={onApplyDiscount}
            >
              Apply
            </Button>
          </div>
        ) : null}

        {waiterFloatMode ? (
          <p className="rounded-lg bg-[#FFF3E8] px-3 py-2 text-xs text-[#082B60]">
            {canSettleAdvance
              ? "Cashier: settle from waiter advance to release kitchen. Guest payment is separate."
              : order?.advanceSettledAt
                ? "Kitchen released from advance. Record customer payment when the guest pays."
                : "Awaiting cashier settlement from waiter advance."}
            {!canSend && !order?.advanceSettledAt
              ? " Send to Kitchen stays locked until settled."
              : null}
          </p>
        ) : null}

        {canSettleAdvance ? (
          <Button
            className="h-12 w-full bg-[#FF7900] text-base text-white hover:bg-[#e56d00]"
            disabled={busy}
            onClick={onSettleAdvance}
          >
            <WalletIcon className="size-4" />
            Receive {money(displayTotal)} & release to kitchen
          </Button>
        ) : null}

        <Button
          className={cn(
            "h-12 w-full text-base",
            canSettleAdvance
              ? "border border-[#d7e3f2] bg-white text-[#082B60] hover:bg-[#F5F8FC]"
              : "bg-[#FF7900] text-white hover:bg-[#e56d00]"
          )}
          variant={canSettleAdvance ? "outline" : "default"}
          disabled={busy || !canPay}
          onClick={onPay}
        >
          <CreditCardIcon className="size-4" />
          {waiterFloatMode
            ? `Record customer payment ${money(displayTotal)}`
            : `Pay ${money(displayTotal)}`}
        </Button>

        <div className="grid grid-cols-[2fr_3fr] gap-2">
          <Button
            variant="outline"
            className="h-11"
            disabled={busy || !canHold}
            onClick={onHold}
          >
            <PauseIcon className="size-4" />
            Hold
          </Button>
          <Button
            variant="outline"
            className="h-11"
            disabled={busy || !canSend}
            onClick={onSendKitchen}
          >
            <ChefHatIcon className="size-4" />
            {waiterFloatMode && !canSend
              ? "Awaiting settlement"
              : "Send to Kitchen"}
          </Button>
        </div>

        {order ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={onPrint}>
              Print
            </Button>
            {showMarkServed ? (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={onMarkServed}
              >
                {waiterFloatMode ? "Mark served & close" : "Mark served"}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={onNewTicket}>
              New ticket
            </Button>
          </div>
        ) : null}
      </div>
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
      className={cn(
        "flex justify-between",
        bold ? "text-base font-semibold text-[#061B3B]" : "text-muted-foreground"
      )}
    >
      <span>{label}</span>
      <span className="tabular-nums text-foreground">{value}</span>
    </div>
  )
}


