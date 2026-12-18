"use client"

import * as React from "react"
import Link from "next/link"
import {
  Banknote,
  BookOpen,
  ChefHat,
  ChevronRight,
  Plus,
  ReceiptText,
  Settings,
  Users,
  Wallet,
  ChartColumn,
} from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { apiRequest } from "@/lib/api/client"
import { api } from "@/lib/api"
import type { Order } from "@/lib/api/types"
import { money } from "@/lib/format"
import { canViewDashboard } from "@/lib/permissions"
import {
  DesignHeading,
  DesignMetrics,
  DesignStatus,
} from "@/components/design-ui"
import { Button } from "@/components/ui/button"

type Overview = {
  recent: Order[]
  active: number
  onDuty: number
  awaiting: number
  sales: { date: string; amount: number }[]
}

const shortcuts = [
  ["/terminal", "Shared waiter terminal", Users],
  ["/kds", "Kitchen display", ChefHat],
  ["/cashier", "Cashier queue", Wallet],
  ["/advances", "Waiter advance balances", Banknote],
  ["/menu", "Manage menu", BookOpen],
  ["/settings#workflow", "Order workflow settings", Settings],
] as const

export default function LivePage() {
  const { user } = useAuth()
  const { withAuth } = useApi()
  const [data, setData] = React.useState<Overview>()
  const [orders, setOrders] = React.useState<Order[]>([])
  const [error, setError] = React.useState("")

  const refresh = React.useCallback(() => {
    if (!canViewDashboard(user)) {
      setError("Live operations are limited to managers with reports access.")
      return
    }
    Promise.all([
      withAuth((t) => apiRequest<Overview>("/analytics/overview", { token: t })),
      withAuth((t) => api.orders.list(t)),
    ])
      .then(([overview, list]) => {
        setData(overview)
        setOrders(list)
        setError("")
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
  }, [user, withAuth])

  React.useEffect(() => {
    void refresh()
    const interval = setInterval(refresh, 15000)
    return () => clearInterval(interval)
  }, [refresh])

  if (error)
    return (
      <div className="design-page">
        <p>{error}</p>
        <Button onClick={refresh}>Retry</Button>
      </div>
    )
  if (!data) return <p className="p-6">Loading live operations...</p>

  const collected = data.sales.at(-1)?.amount ?? 0
  const kitchen = orders.filter((o) =>
    ["confirmed", "preparing", "ready"].includes(o.status)
  ).length
  const unpaid = orders.filter(
    (o) =>
      o.status !== "cancelled" &&
      ["unpaid", "partially_paid"].includes(o.paymentStatus)
  ).length

  return (
    <div className="design-page">
      <DesignHeading
        title="Live operations"
        description="Monitor orders, kitchen flow, payment queue and staff on duty."
        actions={
          <>
            <Link className="overview-link design-primary" href="/pos">
              <Plus size={16} />
              New order
            </Link>
            <Link className="overview-link" href="/reports">
              <ChartColumn size={16} />
              View reports
            </Link>
          </>
        }
      />
      <DesignMetrics
        items={[
          {
            label: "Collected payments",
            value: money(collected),
            icon: Wallet,
            hint: "Today",
          },
          {
            label: "Active orders",
            value: data.active,
            icon: ReceiptText,
            hint: "All open statuses",
          },
          {
            label: "Waiters on duty",
            value: data.onDuty,
            icon: Users,
            hint: "Current shift",
          },
          {
            label: "Awaiting settlement",
            value: data.awaiting,
            icon: Banknote,
            hint: "Waiter advance orders",
          },
        ]}
      />
      <div className="design-cols-equal" style={{ marginBottom: 16 }}>
        <section className="design-panel">
          <header>
            <h2>Kitchen flow</h2>
            <Link href="/kds">Open kitchen</Link>
          </header>
          <div className="p-5">
            <b className="text-2xl">{kitchen}</b>
            <p className="text-muted-foreground">Tickets in preparation or ready</p>
          </div>
        </section>
        <section className="design-panel">
          <header>
            <h2>Payment queue</h2>
            <Link href="/cashier">Open cashier</Link>
          </header>
          <div className="p-5">
            <b className="text-2xl">{unpaid}</b>
            <p className="text-muted-foreground">Unpaid or partially paid tickets</p>
          </div>
        </section>
      </div>
      <div className="overview-grid">
        <section className="design-panel">
          <header>
            <h2>Recent orders</h2>
            <Link href="/orders">All orders &rarr;</Link>
          </header>
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  {["Order", "Table", "Waiter", "Status", "Total"].map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.recent.map((o) => (
                  <tr key={o.id}>
                    <td data-label="Order">{o.orderNumber}</td>
                    <td data-label="Table">{o.table?.name ?? "-"}</td>
                    <td data-label="Waiter">{o.server?.name ?? "-"}</td>
                    <td data-label="Status">
                      <DesignStatus value={o.status} />
                    </td>
                    <td data-label="Total">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.recent.length && <p className="p-5">No recent orders</p>}
          </div>
        </section>
        <section className="design-panel">
          <header>
            <h2>Quick access</h2>
          </header>
          <div className="overview-quick">
            {shortcuts.map(([href, label, Icon]) => (
              <Link key={href} href={href}>
                <Icon size={17} />
                {label}
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
