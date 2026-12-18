"use client"

import * as React from "react"
import { toast } from "sonner"
import { Bell } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Ingredient, Order } from "@/lib/api/types"
import { DesignHeading } from "@/components/design-ui"

type Notice = {
  id: string
  title: string
  detail: string
  time: string
}

export default function NotificationsPage() {
  const { withAuth } = useApi()
  const [notices, setNotices] = React.useState<Notice[]>([])

  const load = React.useCallback(() => {
    withAuth((token) =>
      Promise.all([
        api.inventory.lowStock(token).catch(() => [] as Ingredient[]),
        api.orders.list(token).catch(() => [] as Order[]),
      ])
    )
      .then(([stock, orders]) => {
        const low = stock.map((item) => ({
          id: "stock-" + item.id,
          title: "Low stock",
          detail: item.name + " has " + item.quantityOnHand + " " + item.unit + " remaining",
          time: "Inventory",
        }))
        const awaiting = orders
          .filter(
            (order) =>
              !order.advanceSettledAt &&
              ["pending", "confirmed"].includes(order.status)
          )
          .slice(0, 8)
          .map((order) => ({
            id: "order-" + order.id,
            title: "Order " + order.orderNumber,
            detail:
              (order.table?.name || order.type) +
              " · " +
              (order.server?.name || "Waiter") +
              " · " +
              order.status,
            time: new Date(order.createdAt).toLocaleString(),
          }))
        setNotices([...low, ...awaiting])
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
  }, [withAuth])

  React.useEffect(() => {
    load()
    const timer = setInterval(load, 20000)
    return () => clearInterval(timer)
  }, [load])

  return (
    <div className="design-page">
      <DesignHeading
        title="Notifications"
        description="Operational alerts, menu changes and inventory reminders."
        actions={
          <button
            type="button"
            className="overview-link design-primary"
            onClick={() => setNotices([])}
          >
            Clear all
          </button>
        }
      />
      <section className="design-panel">
        <header>
          <h2>Activity inbox</h2>
        </header>
        <div className="p-4 space-y-2">
          {notices.map((notice) => (
            <div key={notice.id} className="design-queue-item flex items-start gap-3">
              <Bell size={18} />
              <div className="grow">
                <b>{notice.title}</b>
                <p className="text-sm text-muted-foreground">{notice.detail}</p>
                <span className="text-xs text-muted-foreground">{notice.time}</span>
              </div>
              <button
                type="button"
                className="overview-link"
                onClick={() =>
                  setNotices((rows) => rows.filter((row) => row.id !== notice.id))
                }
              >
                Dismiss
              </button>
            </div>
          ))}
          {!notices.length && (
            <p className="design-empty">No unread notifications</p>
          )}
        </div>
      </section>
    </div>
  )
}
