"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  CheckCircle2,
  Clock,
  Download,
  Plus,
  ReceiptText,
  Wallet,
} from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import type { Order, Payment } from "@/lib/api/types"
import { money } from "@/lib/format"
import {
  DesignHeading,
  DesignMetrics,
  DesignStatus,
  exportCsv,
} from "@/components/design-ui"

export default function OrdersPage() {
  const { withAuth } = useApi()
  const { user } = useAuth()
  const canRefund =
    user?.role === "owner" ||
    ((user?.role === "manager" ||
      (user?.terminalId && user.role === "cashier")) &&
      user.permissions?.includes("payments.refund"))
  const [review, show] = React.useState<{ id: string; payments: Payment[] }>()
  const [busy, wait] = React.useState(false)
  const [orders, setOrders] = React.useState<Order[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [orderStatus, setOrderStatus] = React.useState("all")
  const [selected, setSelected] = React.useState<Order | null>(null)

  const load = React.useCallback(() => {
    withAuth((token) => api.orders.list(token))
      .then(setOrders)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
      .finally(() => setLoading(false))
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

  async function reviewRefund(order: Order) {
    if (review?.id === order.id) {
      show(undefined)
      return
    }
    wait(true)
    try {
      const payments = await withAuth((t) => api.payments.forOrder(t, order.id))
      show({
        id: order.id,
        payments: payments.filter((p) => p.status === "completed"),
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Cannot load payments")
    } finally {
      wait(false)
    }
  }

  async function refund(e: React.FormEvent<HTMLFormElement>, p: Payment) {
    e.preventDefault()
    const reason = String(
      new FormData(e.currentTarget).get("reason") || ""
    ).trim()
    if (
      !reason ||
      busy ||
      !confirm("Record a full refund of " + money(p.amount) + "?")
    )
      return
    wait(true)
    try {
      const result = await withAuth((t) =>
        api.payments.refund(t, p.id, { reason, amount: Number(p.amount) })
      )
      setOrders((list) =>
        list.map((o) =>
          o.id === result.order.id ? { ...o, ...result.order } : o
        )
      )
      show(undefined)
      toast.success("Refund recorded")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Refund failed")
    } finally {
      wait(false)
    }
  }

  const filtered = orders.filter((o) => {
    if (orderStatus !== "all" && o.status !== orderStatus) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.type.replace("_", " ").includes(q) ||
      (o.table?.name?.toLowerCase().includes(q) ?? false) ||
      (o.server?.name?.toLowerCase().includes(q) ?? false)
    )
  })

  const openOrders = orders.filter(
    (o) => !["completed", "cancelled"].includes(o.status)
  )
  const paidOrders = orders.filter((o) => o.paymentStatus === "paid")
  const orderValue = orders.reduce((sum, o) => sum + Number(o.total), 0)

  return (
    <div className="design-page">
      <DesignHeading
        title="Orders"
        description="Track every order from placement through payment and service."
        actions={
          <Link className="overview-link design-primary" href="/pos">
            <Plus size={16} />
            New order
          </Link>
        }
      />
      <DesignMetrics
        items={[
          {
            label: "Total orders",
            value: orders.length,
            icon: ReceiptText,
          },
          { label: "Open orders", value: openOrders.length, icon: Clock },
          { label: "Paid orders", value: paidOrders.length, icon: CheckCircle2 },
          { label: "Order value", value: money(orderValue), icon: Wallet },
        ]}
      />
      <section className="design-panel">
        <header className="design-toolbar">
          <label className="design-search">
            <input
              type="search"
              placeholder="Search order, table, waiter"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Order status"
            value={orderStatus}
            onChange={(e) => setOrderStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            {[...new Set(orders.map((o) => o.status))].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="overview-link"
            onClick={() =>
              exportCsv(
                "orders",
                ["Order", "Table", "Waiter", "Total", "Status"],
                orders.map((o) => [
                  o.orderNumber,
                  o.table?.name || o.type,
                  o.server?.name || "",
                  Number(o.total),
                  o.status,
                ])
              )
            }
          >
            <Download size={16} />
            Export
          </button>
        </header>
        {loading ? (
          <p className="design-empty">Loading orders…</p>
        ) : (
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Order",
                    "Table / channel",
                    "Waiter",
                    "Total",
                    "Status",
                    "Payment",
                    "",
                  ].map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => (
                  <tr key={order.id}>
                    <td data-label="Order">
                      <b>{order.orderNumber}</b>
                      <div className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td data-label="Table / channel">
                      {order.table?.name || order.type.replace("_", " ")}
                    </td>
                    <td data-label="Waiter">{order.server?.name || "—"}</td>
                    <td data-label="Total">
                      <b>{money(order.total)}</b>
                    </td>
                    <td data-label="Status">
                      <DesignStatus value={order.status.replace("_", " ")} />
                    </td>
                    <td data-label="Payment">
                      <DesignStatus
                        value={(order.paymentStatus || "unpaid").replace(
                          "_",
                          " "
                        )}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="overview-link"
                        onClick={() => setSelected(order)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <p className="design-empty">
                {orders.length ? "No matching orders" : "No orders yet"}
              </p>
            )}
          </div>
        )}
      </section>

      {selected ? (
        <div className="ops-dialog" role="dialog" aria-modal="true">
          <div className="design-panel ops-dialog-card" style={{ width: "min(36rem, 100%)" }}>
            <header>
              <h2>Order {selected.orderNumber}</h2>
              <button
                type="button"
                className="overview-link"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
            </header>
            <div className="p-5 space-y-3">
              <div className="flex gap-2">
                <DesignStatus value={selected.status.replace("_", " ")} />
                <DesignStatus
                  value={(selected.paymentStatus || "unpaid").replace("_", " ")}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                {selected.server?.name || "Waiter"} ·{" "}
                {selected.table?.name || selected.type.replace("_", " ")}
              </p>
              <div className="register-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Qty</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>{money(Number(item.unitPrice) * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between">
                <b>Order total</b>
                <h2>{money(selected.total)}</h2>
              </div>
              {!["completed", "cancelled"].includes(selected.status) && (
                <Link className="overview-link design-primary" href="/cashier">
                  Open cashier
                </Link>
              )}
              {canRefund &&
                ["paid", "partially_paid"].includes(
                  selected.paymentStatus || ""
                ) && (
                  <div className="space-y-2">
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => reviewRefund(selected)}
                    >
                      {review?.id === selected.id
                        ? "Close refund"
                        : "Review refund"}
                    </Button>
                    {review?.id === selected.id &&
                      review.payments.map((p) => (
                        <form
                          key={p.id}
                          className="flex flex-col gap-2 sm:flex-row"
                          onSubmit={(e) => refund(e, p)}
                        >
                          <input
                            className="h-11 min-w-0 flex-1 rounded-lg border bg-background px-3"
                            name="reason"
                            placeholder="Reason for refund"
                            required
                            maxLength={180}
                          />
                          <Button disabled={busy} type="submit">
                            Refund {money(p.amount)} ({p.method})
                          </Button>
                        </form>
                      ))}
                  </div>
                )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
