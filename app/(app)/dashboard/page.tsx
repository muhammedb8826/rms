"use client"
import * as React from "react"
import Link from "next/link"
import {
  Banknote,
  ChartColumn,
  BookOpen,
  ChevronRight,
  ChefHat,
  ReceiptText,
  Settings,
  Users,
  Wallet,
  Plus,
} from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { apiRequest } from "@/lib/api/client"
import type { Order } from "@/lib/api/types"
import { money } from "@/lib/format"
import { Button } from "@/components/ui/button"

type Overview = {
  sales: { date: string; amount: number }[]
  methods: { name: string; amount: number }[]
  recent: Order[]
  active: number
  onDuty: number
  awaiting: number
}
const colors = ["#f38b34", "#25466a", "#6395bb", "#16845b", "#8961bf"]
const shortcuts = [
  ["/terminal", "Shared waiter terminal", Users],
  ["/kds", "Kitchen display", ChefHat],
  ["/pos#cashier", "Cashier queue", Wallet],
  ["/settings/tools#flow", "Waiter advance balances", Banknote],
  ["/menu", "Manage menu", BookOpen],
  ["/settings#workflow", "Order workflow settings", Settings],
] as const
export default function Dashboard() {
  const { user } = useAuth()
  const { withAuth } = useApi()
  const [data, setData] = React.useState<Overview>()
  const [error, setError] = React.useState("")
  const refresh = React.useCallback(
    () =>
      withAuth((t) => apiRequest<Overview>("/analytics/overview", { token: t }))
        .then((result) => {
          setData(result)
          setError("")
        })
        .catch((e) => setError(e.message)),
    [withAuth]
  )
  React.useEffect(() => {
    void refresh()
    const interval = setInterval(refresh, 30000)
    return () => clearInterval(interval)
  }, [refresh])
  if (error)
    return (
      <div className="p-6">
        {error} <Button onClick={refresh}>Retry</Button>{" "}
        <Link href="/pos">Open POS</Link>
      </div>
    )
  if (!data) return <p className="p-6">Loading restaurant activity...</p>
  const total = data.sales.reduce((sum, d) => sum + d.amount, 0)
  const high = Math.max(...data.sales.map((d) => d.amount), 1)
  let edge = 0
  const stops = data.methods.map((m, i) => {
    const start = edge
    edge += (m.amount / total) * 100
    return colors[i % colors.length] + " " + start + "% " + edge + "%"
  })
  const stats = [
    ["Collected payments", money(data.sales.at(-1)?.amount), Wallet, "Today"],
    ["Active orders", data.active, ReceiptText, "All open statuses"],
    ["Waiters on duty", data.onDuty, Users, "Current shift"],
    ["Awaiting settlement", data.awaiting, Banknote, "Waiter advance orders"],
  ] as const
  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Dashboard</h1>
          <p>
            Welcome back, {user?.name.split(" ")[0]}. Here is your restaurant
            overview.
          </p>
        </div>
        <div className="flex gap-2">
          <Link className="overview-link design-primary" href="/pos">
            <Plus size={16} />
            New order
          </Link>
          <Link className="overview-link" href="/dashboard/analytics">
            <ChartColumn size={16} />
            View reports
          </Link>
        </div>
      </div>
      <div className="overview-stats">
        {stats.map(([label, value, Icon, hint]) => (
          <article key={label} className="design-panel">
            <Icon size={19} />
            <span>{label}</span>
            <b>{value}</b>
            <small>{hint}</small>
          </article>
        ))}
      </div>
      <div className="overview-grid">
        <section className="design-panel">
          <header>
            <h2>Sales overview</h2>
          </header>
          <div className="p-5">
            <b className="text-2xl">{money(total)}</b>
            <p className="text-muted-foreground">Last seven business days</p>
            <div className="overview-chart">
              {data.sales.map((d, i) => (
                <div key={d.date} title={d.date + " / " + money(d.amount)}>
                  <span
                    style={{
                      height: Math.max(1, (100 * d.amount) / high) + "%",
                      background: i === 6 ? "var(--orange)" : "#94a9c0",
                    }}
                  />
                  <small>
                    {new Date(d.date + "T12:00").toLocaleDateString("en", {
                      weekday: "short",
                    })}
                  </small>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="design-panel">
          <header>
            <h2>Payment methods</h2>
          </header>
          <div
            className="overview-donut"
            style={{
              background: total
                ? "conic-gradient(" + stops.join(",") + ")"
                : "var(--muted)",
            }}
          >
            <strong>{total ? "100%" : "0%"}</strong>
          </div>
          <div className="space-y-2 p-4">
            {data.methods.map((m, i) => (
              <div key={m.name} className="flex items-center gap-2 capitalize">
                <span
                  className="size-3 rounded-full"
                  style={{ background: colors[i % colors.length] }}
                />
                {m.name}
                <b className="ml-auto">
                  {total ? Math.round((100 * m.amount) / total) : 0}%
                </b>
              </div>
            ))}
            {!total && (
              <p className="text-center">No payments in this period</p>
            )}
          </div>
        </section>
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
                      <span className="rounded-full bg-muted px-2 py-1 text-xs capitalize">
                        {o.status}
                      </span>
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
