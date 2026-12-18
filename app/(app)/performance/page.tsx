"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Order, User } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { DesignHeading, exportCsv } from "@/components/design-ui"

export default function PerformancePage() {
  const { withAuth } = useApi()
  const [employees, setEmployees] = React.useState<User[]>([])
  const [orders, setOrders] = React.useState<Order[]>([])

  React.useEffect(() => {
    withAuth((token) =>
      Promise.all([api.users.list(token), api.orders.list(token)])
    )
      .then(([users, list]) => {
        setEmployees(users)
        setOrders(list)
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
  }, [withAuth])

  const waiters = employees.filter((employee) => employee.role === "waiter")
  const rows = waiters.map((waiter) => {
    const own = orders.filter(
      (order) => order.serverId === waiter.id && order.status !== "cancelled"
    )
    const paid = own
      .filter((order) => order.paymentStatus === "paid")
      .reduce((sum, order) => sum + num(order.total), 0)
    const value = own.reduce((sum, order) => sum + num(order.total), 0)
    return {
      name: waiter.name,
      orders: own.length,
      completed: own.filter((order) => order.status === "completed").length,
      paid,
      average: own.length ? value / own.length : 0,
    }
  })

  return (
    <div className="design-page">
      <DesignHeading
        title="Staff performance"
        description="Review order activity and sales attributed to each waiter."
        actions={
          <button
            type="button"
            className="overview-link"
            onClick={() =>
              exportCsv(
                "staff-performance",
                ["Waiter", "Orders", "Completed", "Paid sales", "Average order"],
                rows.map((row) => [
                  row.name,
                  row.orders,
                  row.completed,
                  row.paid,
                  row.average.toFixed(0),
                ])
              )
            }
          >
            <Download size={16} />
            Export
          </button>
        }
      />
      <section className="design-panel">
        <header>
          <h2>Waiter performance</h2>
        </header>
        <div className="register-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Waiter",
                  "Orders",
                  "Completed",
                  "Paid sales",
                  "Average order value",
                ].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td>{row.orders}</td>
                  <td>{row.completed}</td>
                  <td>{money(row.paid)}</td>
                  <td>{money(row.average)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="design-empty">No waiters found.</p>}
        </div>
      </section>
    </div>
  )
}
