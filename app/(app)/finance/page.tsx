"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Banknote, Clock, Coins, Plus, Wallet } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Order, WaiterFloatSession } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { DesignHeading, DesignMetrics } from "@/components/design-ui"

const accounting = [
  ["/workspace/accounts", "Chart of accounts"],
  ["/workspace/journals", "Journal entries"],
  ["/workspace/payables", "Payables & receivables"],
  ["/workspace/periods", "Financial periods"],
  ["/workspace/refunds", "Refunds & credits"],
] as const

export default function FinancePage() {
  const { withAuth } = useApi()
  const [orders, setOrders] = React.useState<Order[]>([])
  const [floats, setFloats] = React.useState<WaiterFloatSession[]>([])

  React.useEffect(() => {
    withAuth((token) =>
      Promise.all([
        api.orders.list(token),
        api.waiterFloats.list(token).catch(() => []),
      ])
    )
      .then(([list, advances]) => {
        setOrders(list)
        setFloats(advances)
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
  }, [withAuth])

  const paid = orders
    .filter((o) => o.paymentStatus === "paid")
    .reduce((sum, o) => sum + num(o.total), 0)
  const unpaid = orders
    .filter(
      (o) =>
        o.status !== "cancelled" &&
        ["unpaid", "partially_paid"].includes(o.paymentStatus)
    )
    .reduce((sum, o) => sum + num(o.total), 0)
  const settled = floats.reduce((sum, a) => sum + num(a.settledToHouse), 0)
  const outstanding = floats
    .filter((a) => a.status === "open")
    .reduce((sum, a) => {
      const unused =
        a.unusedAdvance != null
          ? num(a.unusedAdvance)
          : num(a.openingFloat) - num(a.settledToHouse)
      const cash = num(a.customerCollected) - num(a.customerRemitted)
      return sum + unused + cash
    }, 0)

  const methods = new Map<string, number>()
  for (const order of orders) {
    for (const payment of order.payments ?? []) {
      if (payment.status !== "completed") continue
      methods.set(
        payment.method,
        (methods.get(payment.method) || 0) + num(payment.amount)
      )
    }
  }

  return (
    <div className="design-page">
      <DesignHeading
        title="Finance overview"
        description="Monitor cash, customer collections and operational reconciliation."
        actions={
          <Link className="overview-link design-primary" href="/workspace/expenses">
            <Plus size={16} />
            Record expense
          </Link>
        }
      />
      <DesignMetrics
        items={[
          { label: "Customer collections", value: money(paid), icon: Wallet },
          { label: "Unpaid order value", value: money(unpaid), icon: Clock },
          {
            label: "Internal advance settlements",
            value: money(settled),
            icon: Banknote,
            hint: "Not customer revenue",
          },
          {
            label: "Outstanding advance & cash",
            value: money(outstanding),
            icon: Coins,
          },
        ]}
      />
      <div className="design-cols-equal">
        <section className="design-panel">
          <header>
            <h2>Payment reconciliation</h2>
            <Link href="/workspace/settlements">Review settlements</Link>
          </header>
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Collected</th>
                </tr>
              </thead>
              <tbody>
                {[...methods.entries()].map(([method, amount]) => (
                  <tr key={method}>
                    <td className="capitalize">{method}</td>
                    <td>{money(amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!methods.size && (
              <p className="design-empty">No completed payments yet.</p>
            )}
          </div>
        </section>
        <section className="design-panel">
          <header>
            <h2>Accounting workspace</h2>
          </header>
          <div className="overview-quick">
            {accounting.map(([href, label]) => (
              <Link key={href} href={href}>
                <b className="grow">{label}</b>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
