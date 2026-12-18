"use client"

import * as React from "react"
import Link from "next/link"
import { Banknote, CheckCircle2, Coins, Receipt, Users, Wallet } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { useAuth } from "@/components/auth-provider"
import { api } from "@/lib/api"
import type {
  CashSession,
  Order,
  OrderFlowMode,
  PaymentMethodDef,
  WaiterFloatSession,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { canUseCash, hasRole } from "@/lib/permissions"

function paidAmount(order: Order) {
  return (order.payments ?? [])
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + num(p.amount), 0)
}

function dueAmount(order: Order) {
  return Math.max(0, Number((num(order.total) - paidAmount(order)).toFixed(2)))
}

function statusLabel(order: Order, floatMode: boolean) {
  if (
    floatMode &&
    !order.advanceSettledAt &&
    ["pending", "confirmed"].includes(order.status)
  ) {
    return "Awaiting settlement"
  }
  return order.status.replace("_", " ")
}

export default function CashierPage() {
  const { withAuth } = useApi()
  const { user } = useAuth()
  const [orders, setOrders] = React.useState<Order[]>([])
  const [selectedId, setSelectedId] = React.useState("")
  const [selected, setSelected] = React.useState<Order | null>(null)
  const [floats, setFloats] = React.useState<WaiterFloatSession[]>([])
  const [flow, setFlow] = React.useState<OrderFlowMode>("standard")
  const [methods, setMethods] = React.useState<PaymentMethodDef[]>([])
  const [cashSession, setCashSession] = React.useState<CashSession | null>(null)
  const [payMethod, setPayMethod] = React.useState("cash")
  const [payAmount, setPayAmount] = React.useState("")
  const [payRef, setPayRef] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [loading, setLoading] = React.useState(true)

  const refresh = React.useCallback(async () => {
    try {
      const [list, openFloats, settings, paymentMethods, session] =
        await withAuth((token) =>
          Promise.all([
            api.orders.list(token),
            api.waiterFloats.listOpen(token).catch(() => []),
            api.settings.get(token),
            api.paymentMethods.list(token),
            api.cash.current(token).catch(() => null),
          ])
        )
      const queue = list.filter(
        (o) =>
          o.status !== "cancelled" &&
          o.paymentStatus !== "paid" &&
          o.paymentStatus !== "refunded"
      )
      setOrders(queue)
      setFloats(openFloats)
      setFlow(settings.orderFlowMode ?? "standard")
      setMethods(paymentMethods)
      setCashSession(session)
      setSelectedId((current) =>
        queue.some((o) => o.id === current) ? current : (queue[0]?.id ?? "")
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load cashier queue")
    } finally {
      setLoading(false)
    }
  }, [withAuth])

  React.useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), 8000)
    return () => window.clearInterval(timer)
  }, [refresh])

  React.useEffect(() => {
    if (!selectedId) {
      setSelected(null)
      return
    }
    let cancelled = false
    withAuth((token) => api.orders.get(token, selectedId))
      .then((order) => {
        if (!cancelled) {
          setSelected(order)
          setPayAmount(String(dueAmount(order)))
        }
      })
      .catch((error) => {
        if (!cancelled)
          toast.error(error instanceof Error ? error.message : "Could not load order")
      })
    return () => {
      cancelled = true
    }
  }, [selectedId, withAuth])

  const floatMode = flow === "waiter_float"
  const awaiting = orders.filter(
    (o) =>
      floatMode &&
      !o.advanceSettledAt &&
      ["pending", "confirmed"].includes(o.status)
  )
  const paymentQueue = orders.filter((o) => o.status === "served")
  const collected = orders.reduce((sum, o) => sum + paidAmount(o), 0)
  const held =
    !!selected &&
    floatMode &&
    !selected.advanceSettledAt &&
    ["pending", "confirmed"].includes(selected.status)
  const canPay = !!selected && selected.status === "served" && dueAmount(selected) > 0
  const waiterFloat = selected
    ? floats.find((f) => f.waiterId === selected.serverId)
    : undefined
  const unused = waiterFloat
    ? num(
        waiterFloat.unusedAdvance ??
          num(waiterFloat.openingFloat) - num(waiterFloat.settledToHouse)
      )
    : 0
  const method = methods.find((m) => m.code === payMethod) ?? methods[0]

  async function settle() {
    if (!selected) return
    setBusy(true)
    try {
      const updated = await withAuth((token) =>
        api.orders.settleAdvance(token, selected.id)
      )
      toast.success(
        `Settled ${money(updated.advanceSettlementAmount ?? updated.total)} · kitchen released`
      )
      await refresh()
      setSelectedId(updated.id)
      setSelected(updated)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Settlement failed")
    } finally {
      setBusy(false)
    }
  }

  async function recordPayment() {
    if (!selected || !method) return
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
          orderId: selected.id,
          splits: [
            {
              method: method.code,
              amount,
              walletProvider:
                method.requiresReference && payRef.trim()
                  ? payRef.trim()
                  : undefined,
            },
          ],
        })
      )
      const refreshed = await withAuth((token) =>
        api.orders.get(token, selected.id)
      )
      setSelected(refreshed)
      setPayAmount(String(dueAmount(refreshed)))
      toast.success(
        result.remaining === 0
          ? "Payment recorded"
          : `Payment recorded · remaining ${money(result.remaining)}`
      )
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed")
    } finally {
      setBusy(false)
    }
  }

  if (!hasRole(user, ["owner", "manager", "cashier"])) {
    return (
      <div className="design-page">
        <p>Cashier access is required for this page.</p>
      </div>
    )
  }

  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Cashier & payments</h1>
          <p>
            Settle waiter-funded orders before preparation and record customer
            payments after service.
          </p>
        </div>
        <div className="flex gap-2">
          <Link className="overview-link" href="/cash-sessions">
            <Coins size={16} />
            Cash session
          </Link>
          <Link className="overview-link" href="/receipts">
            <Receipt size={16} />
            Receipts
          </Link>
        </div>
      </div>

      <div className="overview-stats">
        {(
          [
            ["Awaiting internal settlement", String(awaiting.length), Banknote],
            ["Customer payment queue", String(paymentQueue.length), Wallet],
            ["Collected on open tickets", money(collected), CheckCircle2],
            ["Open advances", String(floats.length), Users],
          ] as const
        ).map(([label, value, Icon]) => (
          <article key={label} className="design-panel">
            <Icon size={19} />
            <span>{label}</span>
            <b>{value}</b>
          </article>
        ))}
      </div>

      <div className="ops-cols">
        <section className="design-panel">
          <header>
            <h2>Order queue</h2>
            <button
              type="button"
              className="overview-link"
              disabled={busy}
              onClick={() => void refresh()}
            >
              Refresh
            </button>
          </header>
          <div className="ops-queue">
            {loading ? (
              <p className="ops-empty">Loading queue…</p>
            ) : orders.length ? (
              orders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  className={
                    "ops-queue-item" +
                    (order.id === selectedId ? " selected" : "")
                  }
                  onClick={() => setSelectedId(order.id)}
                >
                  <div className="ops-row">
                    <b>
                      {order.orderNumber} · {order.table?.name ?? order.type}
                    </b>
                    <strong>{money(order.total)}</strong>
                  </div>
                  <div className="ops-row muted">
                    <span>{order.server?.name ?? "Waiter"}</span>
                    <span>{statusLabel(order, floatMode)}</span>
                  </div>
                </button>
              ))
            ) : (
              <p className="ops-empty">Queue clear</p>
            )}
          </div>
        </section>

        <section className="design-panel">
          <header>
            <h2>{selected ? selected.orderNumber : "Select an order"}</h2>
          </header>
          <div className="ops-detail">
            {selected ? (
              <>
                <div className="ops-row">
                  <span className="ops-badge">
                    {statusLabel(selected, floatMode)}
                  </span>
                  <span className="ops-badge">{selected.paymentStatus}</span>
                </div>
                <p className="ops-muted">
                  {selected.server?.name ?? "Waiter"} ·{" "}
                  {selected.table?.name ?? selected.type.replace("_", " ")} ·{" "}
                  {floatMode ? "Waiter advance" : "Standard"}
                </p>
                <table className="ops-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Qty</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="ops-row ops-total">
                  <b>Total due</b>
                  <h2>{money(dueAmount(selected))}</h2>
                </div>

                {held ? (
                  <>
                    <p className="ops-note">
                      This is an internal settlement, not customer revenue.
                    </p>
                    <div className="ops-row">
                      <span>Available waiter advance</span>
                      <b>{money(unused)}</b>
                    </div>
                    <button
                      type="button"
                      className="overview-link design-primary ops-full"
                      disabled={
                        busy ||
                        !waiterFloat ||
                        unused + 0.001 < dueAmount(selected)
                      }
                      onClick={() => void settle()}
                    >
                      <Banknote size={16} />
                      Settle & release to kitchen
                    </button>
                    {!waiterFloat ? (
                      <p className="ops-muted">
                        Issue an advance for this waiter first.{" "}
                        <Link href="/advances">Waiter advances</Link>
                      </p>
                    ) : null}
                  </>
                ) : canPay ? (
                  <form
                    className="ops-pay"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void recordPayment()
                    }}
                  >
                    <label>
                      Payment method
                      <select
                        value={method?.code ?? ""}
                        onChange={(e) => setPayMethod(e.target.value)}
                      >
                        {methods.map((item) => (
                          <option key={item.id} value={item.code}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Amount (ETB)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                      />
                    </label>
                    {method?.requiresReference ? (
                      <label>
                        Reference
                        <input
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                        />
                      </label>
                    ) : null}
                    {method?.affectsCashDrawer && !cashSession ? (
                      <p className="ops-note">
                        Open a cash session before taking cash.{" "}
                        <Link href="/cash-sessions">Cash sessions</Link>
                      </p>
                    ) : null}
                    <button
                      type="submit"
                      className="overview-link design-primary ops-full"
                      disabled={busy}
                    >
                      Record payment
                    </button>
                  </form>
                ) : (
                  <p className="ops-note">
                    Customer payment is enabled once the order is served.
                  </p>
                )}
              </>
            ) : (
              <p className="ops-empty">Select from the queue</p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
