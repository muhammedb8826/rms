"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  BikeIcon,
  MinusIcon,
  PauseIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  Trash2Icon,
  UtensilsCrossedIcon,
} from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { MenuItemImage } from "@/components/menu-item-image"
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
import { Textarea } from "@/components/ui/textarea"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { apiRequest } from "@/lib/api/client"
import { persistAuth } from "@/lib/api/auth-storage"
import type {
  AuthResponse,
  MenuCategory,
  MenuItem,
  Order,
  OrderFlowMode,
  OrderType,
  RestaurantSettings,
  RestaurantTable,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { canVoid, hasRole } from "@/lib/permissions"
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

type FloorPerson = {
  id: string
  name: string
  role: string
  locked?: boolean
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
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
  const [busy, setBusy] = React.useState(false)
  const [orderFlowMode, setOrderFlowMode] =
    React.useState<OrderFlowMode>("standard")
  const [printSettings, setPrintSettings] =
    React.useState<RestaurantSettings | null>(null)
  const [mobileOrderOpen, setMobileOrderOpen] = React.useState(false)
  const [editLineId, setEditLineId] = React.useState<string | null>(null)
  const [floorStaff, setFloorStaff] = React.useState<FloorPerson[]>([])
  const [pinDigits, setPinDigits] = React.useState(4)
  const [pinFor, setPinFor] = React.useState<FloorPerson | null>(null)
  const [pin, setPin] = React.useState("")
  const [pinError, setPinError] = React.useState("")
  const [editNote, setEditNote] = React.useState("")

  type Ticket = {
    tableId: string
    orderType: OrderType
    notes: string
    cart: CartLine[]
    orderId?: string
  }
  const storageKey = user?.terminalId || user?.role === "waiter" ? "pos.tickets." + user.id : ""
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

  React.useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [cats, floor, settings] = await withAuth(async (token) =>
          Promise.all([
            api.menu.categories(token),
            api.tables.list(token),
            api.settings.get(token),
          ])
        )
        if (cancelled) return
        setCategories(cats)
        setTables(floor)
        setOrderFlowMode(settings.orderFlowMode ?? "standard")
        setPrintSettings(settings)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to load")
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [withAuth])

  React.useEffect(() => {
    let cancelled = false
    async function loadFloor() {
      const key = sessionStorage.getItem("terminal.key")
      if (key) {
        try {
          const roster = await apiRequest<{
            people: FloorPerson[]
            digits: number
          }>("/auth/pos/roster", { method: "POST", body: { key } })
          if (!cancelled) {
            setFloorStaff(
              roster.people.filter((person) => person.role === "waiter")
            )
            setPinDigits(roster.digits)
          }
          return
        } catch {
          /* fall through to staff list when the manager is signed in */
        }
      }
      try {
        const users = await withAuth((token) => api.users.list(token))
        if (!cancelled) {
          setFloorStaff(
            users
              .filter((person) => person.isActive && person.role === "waiter")
              .map((person) => ({
                id: person.id,
                name: person.name,
                role: person.role,
              }))
          )
        }
      } catch {
        if (!cancelled && user) {
          setFloorStaff([{ id: user.id, name: user.name, role: user.role }])
        }
      }
    }
    void loadFloor()
    return () => {
      cancelled = true
    }
  }, [user, withAuth])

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

  async function sendToCashier() {
    const created = await ensureOrder()
    if (created) {
      toast.success("Sent to cashier for advance settlement")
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
      if(shared && user?.terminalId && workflow?.["Lock terminal after order confirmation"]){logout();window.location.replace("/login")}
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
      toast.success("Item voided")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Void failed")
    } finally {
      setBusy(false)
    }
  }

  function newTicket() {
    setOrder(null)
    setCart([])
    setNotes("")
    setDiscountPercent("")
  }

  const canSendKitchen =
    !waiterFloatMode ||
    !!order?.advanceSettledAt ||
    order?.paymentStatus === "paid"
  const kitchenReady =
    !order ||
    order.status === "pending" ||
    order.status === "confirmed"

  const tablePicker = orderType === "dine_in" ? (
          <select
            className="pos-select"
            aria-label="Table"
            value={tableId}
            disabled={Boolean(order)}
            onChange={(e) => setTableId(e.target.value)}
          >
            <option value="">Select table</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        ) : null

  const orderPanel = (
    <OrderPanel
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
      onSendCashier={sendToCashier}
      onPrint={printTicket}
      onMarkServed={markServed}
      onNewTicket={newTicket}
      onEditLine={(id) => {
        const line = cart.find((l) => l.menuItemId === id)
        setEditLineId(id)
        setEditNote(line?.notes ?? "")
      }}
      canSendCashier={Boolean(
        waiterFloatMode &&
          (cart.length > 0 || order) &&
          (!order ||
            order.status === "pending" ||
            order.status === "confirmed") &&
          !order?.advanceSettledAt
      )}
      canHold={!order && cart.length > 0}
      canSend={Boolean(
        (order || cart.length > 0) && kitchenReady && canSendKitchen
      )}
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
    </> : "Restoring tickets…"}</div>
  }

  const branchName = printSettings?.restaurantName ?? "Restaurant"
  const waitersOnDuty = floorStaff.length
    ? floorStaff
    : user
      ? [{ id: user.id, name: user.name, role: user.role }]
      : []

  async function unlockWaiter(event: React.FormEvent) {
    event.preventDefault()
    if (!pinFor) return
    const key = sessionStorage.getItem("terminal.key")
    if (!key) {
      window.location.assign("/terminal")
      return
    }
    setBusy(true)
    setPinError("")
    try {
      const res = await apiRequest<AuthResponse>("/auth/pos/unlock", {
        method: "POST",
        body: { userId: pinFor.id, key, pin },
      })
      persistAuth(res.accessToken, res.user)
      location.replace(
        ["chef", "barista"].includes(res.user.role)
          ? "/kds"
          : res.user.role === "cashier"
            ? "/cashier"
            : "/pos"
      )
    } catch (error) {
      setPinError(error instanceof Error ? error.message : "Incorrect PIN")
      setBusy(false)
    }
  }

  return (
    <div className="design-pos pos-workspace">
      <div className="pos-head">
        <div>
          <h1>Point of sale</h1>
          <p>Place orders quickly · {branchName}</p>
        </div>
        <div className="pos-head-actions">
          {shared ? (
            <Link className="pos-btn" href="/terminal">
              Switch waiter
            </Link>
          ) : null}
          <button
            type="button"
            className="pos-btn"
            disabled={busy}
            onClick={() => {
              if (!cart.length || confirm("Clear this draft and start another order?"))
                newTicket()
            }}
          >
            <PlusIcon className="size-4" />
            New order
          </button>
        </div>
      </div>

      <div className="pos-operator-row">
        {waitersOnDuty.map((person) => (
          <button
            key={person.id}
            type="button"
            className={"pos-chip" + (person.id === user?.id ? " active" : "")}
            disabled={busy || person.locked}
            onClick={() => {
              if (person.id === user?.id) return
              if (cart.length || order) {
                toast.error("Place or clear the current order before switching")
                return
              }
              if (!sessionStorage.getItem("terminal.key")) {
                window.location.assign("/terminal")
                return
              }
              setPinFor(person)
              setPin("")
              setPinError("")
            }}
          >
            <span className="pos-avatar">{initials(person.name)}</span>
            {person.name}
          </button>
        ))}
        <span className="pos-chip">
          <ShieldCheckIcon className="size-3.5" />
          Operator: <b>{user?.name ?? "Staff"}</b>
        </span>
      </div>
      {(user?.terminalId || user?.role === "waiter") && token ? (
        <details id="switch" ref={waiterTools} className="pos-ops">
          <summary className="pos-muted">My tickets ({parked.length})</summary>
          <div className="pos-operator-row">
            <button
              type="button"
              className="pos-btn"
              disabled={busy || !(order || cart.length || notes)}
              onClick={() => changeTicket()}
            >
              Park ticket
            </button>
            {parked.map((t, i) => (
              <button
                key={i}
                type="button"
                className="pos-chip"
                disabled={busy}
                onClick={() => changeTicket(t)}
              >
                Resume{" "}
                {tables.find((table) => table.id === t.tableId)?.name ||
                  orderTypeLabel(t.orderType)}{" "}
                · {i + 1}
              </button>
            ))}
          </div>
        </details>
      ) : null}

      <div className="pos-layout">
        <section className="pos-panel">
          <div className="pos-panel-body">
            <div className="pos-channel-row">
              <div className="pos-tabs">
                {channels.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    className={orderType === value ? "active" : ""}
                    disabled={Boolean(order)}
                    onClick={() => setOrderType(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tablePicker}
            </div>
            <label className="pos-search">
              <SearchIcon className="size-4" />
              <input
                placeholder="Search menu items or SKU"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="pos-pills">
              <button
                type="button"
                className={activeCategory === "all" ? "active" : ""}
                onClick={() => setActiveCategory("all")}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={activeCategory === cat.id ? "active" : ""}
                  onClick={() => setActiveCategory(cat.id)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
            <div className="pos-product-grid">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="pos-product"
                  onClick={() => addToCart(item)}
                >
                  <MenuItemImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="pos-product-photo"
                  />
                  <div className="pos-product-body">
                    <b>{item.name}</b>
                    <span className="pos-muted">
                      {item.category?.name ??
                        categories.find((c) => c.id === item.categoryId)?.name ??
                        ""}
                    </span>
                    <div className="pos-price-row">
                      <strong>{money(item.price)}</strong>
                      <span className="pos-add">
                        <PlusIcon className="size-3.5" />
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            {filteredItems.length === 0 ? (
              <p className="pos-empty">No menu items</p>
            ) : null}
          </div>
        </section>

        <section
          className={cn("pos-panel pos-cart-panel", mobileOrderOpen && "show-mobile")}
        >
          {orderPanel}
        </section>
      </div>

      <div className="pos-mobile-cart">
        <div>
          <b>{order ? order.orderNumber : `${cartCount} item(s)`}</b>
          <div className="pos-muted">{money(displayTotal)}</div>
        </div>
        <button
          type="button"
          className="pos-btn primary"
          onClick={() => setMobileOrderOpen((open) => !open)}
        >
          {mobileOrderOpen ? "Hide cart" : "View cart"}
        </button>
      </div>

      <Dialog
        open={Boolean(editLineId)}
        onOpenChange={(open) => {
          if (!open) setEditLineId(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Customize {cart.find((l) => l.menuItemId === editLineId)?.name}
            </DialogTitle>
            <DialogDescription>Kitchen note for this item.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={editNote}
            onChange={(e) => setEditNote(e.target.value)}
            placeholder="Kitchen note"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditLineId(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!editLineId) return
                setCart((prev) =>
                  prev.map((line) =>
                    line.menuItemId === editLineId
                      ? { ...line, notes: editNote }
                      : line
                  )
                )
                setEditLineId(null)
              }}
            >
              Apply options
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(pinFor)}
        onOpenChange={(open) => {
          if (!open) setPinFor(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unlock {pinFor?.name}</DialogTitle>
            <DialogDescription>
              Enter this waiter&apos;s {pinDigits}-digit PIN.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-3" onSubmit={(event) => void unlockWaiter(event)}>
            <Input
              autoFocus
              required
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              minLength={pinDigits}
              maxLength={pinDigits}
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              aria-label="Waiter PIN"
            />
            {pinError ? (
              <p className="text-sm text-destructive" role="alert">
                {pinError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPinFor(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                Unlock POS
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  )
}

function OrderPanel({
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
  onSendCashier,
  onPrint,
  onMarkServed,
  onNewTicket,
  onEditLine,
  canHold,
  canSend,
  canSendCashier,
  showMarkServed,
}: {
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
  onSendCashier: () => void
  onPrint: () => void
  onMarkServed: () => void
  onNewTicket: () => void
  onEditLine: (menuItemId: string) => void
  canHold: boolean
  canSend: boolean
  canSendCashier: boolean
  showMarkServed: boolean
}) {
  const type = order?.type ?? orderType
  const locationLabel =
    type === "dine_in"
      ? (order?.table?.name ?? selectedTableName ?? "No table")
      : orderTypeLabel(type)
  const empty = !order && cart.length === 0
  const qty = order
    ? order.items.reduce((sum, item) => sum + item.quantity, 0)
    : cart.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <>
      <div className="pos-panel-head">
        <div>
          <h2>Current order</h2>
          <span className="pos-muted">
            {locationLabel} · {userName}
            {order ? ` · ${order.orderNumber}` : ""}
          </span>
        </div>
        <button
          type="button"
          className="pos-icon-btn"
          aria-label="Clear order"
          onClick={onNewTicket}
        >
          <Trash2Icon className="size-4" />
        </button>
      </div>
      <div className="pos-panel-body">
        {empty ? (
          <div className="pos-empty">
            <h3>Add items to the order</h3>
          </div>
        ) : !order ? (
          cart.map((line) => (
            <div key={line.menuItemId} className="pos-cart-item">
              <MenuItemImage
                src={line.imageUrl}
                alt={line.name}
                className="pos-cart-thumb"
              />
              <div className="grow">
                <b>{line.name}</b>
                <div className="pos-muted">{money(line.price)}</div>
                <button
                  type="button"
                  className="pos-edit"
                  onClick={() => onEditLine(line.menuItemId)}
                >
                  Edit options
                </button>
                {line.notes ? (
                  <div className="pos-muted">{line.notes}</div>
                ) : null}
              </div>
              <div className="pos-stepper">
                <button
                  type="button"
                  aria-label="Decrease"
                  onClick={() => onBumpQty(line.menuItemId, -1)}
                >
                  <MinusIcon className="size-3.5" />
                </button>
                <b>{line.quantity}</b>
                <button
                  type="button"
                  aria-label="Increase"
                  onClick={() => onBumpQty(line.menuItemId, 1)}
                >
                  <PlusIcon className="size-3.5" />
                </button>
              </div>
            </div>
          ))
        ) : (
          order.items.map((item) => (
            <div key={item.id} className="pos-cart-item">
              <div className="grow">
                <b>
                  {item.quantity}× {item.name}
                </b>
                <div className="pos-muted capitalize">
                  {item.status}
                  {item.notes ? ` · ${item.notes}` : ""}
                </div>
                {allowVoid && item.status !== "voided" ? (
                  <button
                    type="button"
                    className="pos-edit"
                    onClick={() => onVoidLine(item.id)}
                  >
                    Void
                  </button>
                ) : null}
              </div>
              <strong>{money(item.lineTotal)}</strong>
            </div>
          ))
        )}

        {!order ? (
          <textarea
            className="pos-notes"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Add order notes…"
          />
        ) : order.notes ? (
          <p className="pos-muted">{order.notes}</p>
        ) : null}

        <div className="pos-cart-total">
          <div className="row pos-muted">
            <span>Subtotal</span>
            <b>{money(displaySubtotal)}</b>
          </div>
          {displayDiscount ? (
            <div className="row pos-muted" style={{ marginTop: 6 }}>
              <span>Discount</span>
              <b>{money(displayDiscount)}</b>
            </div>
          ) : null}
          {order ? (
            <div className="row pos-muted" style={{ marginTop: 6 }}>
              <span>Tax</span>
              <b>{money(order.taxAmount)}</b>
            </div>
          ) : null}
          <div className="row" style={{ marginTop: 10 }}>
            <b>Total</b>
            <h2>{money(displayTotal)}</h2>
          </div>
        </div>

        {order && canDiscount ? (
          <div className="pos-head-actions" style={{ marginTop: 12 }}>
            <Input
              type="number"
              placeholder="% discount"
              value={discountPercent}
              onChange={(e) => onDiscountPercentChange(e.target.value)}
            />
            <button
              type="button"
              className="pos-btn"
              disabled={busy}
              onClick={onApplyDiscount}
            >
              Apply
            </button>
          </div>
        ) : null}

        <div className={cn("pos-note", waiterFloatMode && "warn")}>
          {waiterFloatMode
            ? "Internal waiter advance settlement is required before kitchen release."
            : "Order goes straight to kitchen; collect payment after service."}
        </div>

        {waiterFloatMode && (!order || !order.advanceSettledAt) ? (
          <button
            type="button"
            className="pos-btn primary full"
            disabled={busy || qty === 0 || Boolean(order)}
            onClick={onSendCashier}
          >
            <SendIcon className="size-4" />
            {order ? "Awaiting cashier settlement" : "Send to cashier"}
          </button>
        ) : (
          <button
            type="button"
            className="pos-btn primary full"
            disabled={busy || !canSend}
            onClick={onSendKitchen}
          >
            <SendIcon className="size-4" />
            Send to kitchen
          </button>
        )}

        {canHold ? (
          <button
            type="button"
            className="pos-btn full"
            style={{ marginTop: 8 }}
            disabled={busy}
            onClick={onHold}
          >
            <PauseIcon className="size-4" />
            Hold
          </button>
        ) : null}

        {order ? (
          <div className="pos-head-actions" style={{ marginTop: 10 }}>
            <button type="button" className="pos-btn" onClick={onPrint}>
              Print
            </button>
            {showMarkServed ? (
              <button
                type="button"
                className="pos-btn"
                disabled={busy}
                onClick={onMarkServed}
              >
                Mark served
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}


