"use client"

import * as React from "react"
import Link from "next/link"
import { io, type Socket } from "socket.io-client"
import { toast } from "sonner"
import { RefreshCw } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { getApiBaseUrl } from "@/lib/api/client"
import type { KdsTicket, OrderItemStatus } from "@/lib/api/types"
import { RestaurantContext } from "@/components/app-shell"
import { formatElapsed } from "@/lib/format"
import { DesignHeading, DesignStatus } from "@/components/design-ui"
import { Button } from "@/components/ui/button"

const NEXT_STATUS: Partial<Record<OrderItemStatus, OrderItemStatus>> = {
  queued: "preparing",
  preparing: "ready",
  ready: "served",
}

type Board = "kitchen" | "bar" | "expedite"

function itemColumn(status: OrderItemStatus, board: Board) {
  if (board === "expedite") {
    if (status === "ready") return "Ready"
    if (status === "served") return "Served"
    return "Preparing"
  }
  if (status === "preparing") return "Preparing"
  if (status === "ready") return "Ready"
  return "New"
}

export default function KdsPage() {
  const { withAuth, token } = useApi()
  const [tickets, setTickets] = React.useState<KdsTicket[]>([])
  const [board, setBoard] = React.useState<Board>("kitchen")
  const kitchen = React.useContext(RestaurantContext)?.preferences?.["kitchen-config"]
  React.useEffect(() => {
    const sync = () => {
      const hash = location.hash
      setBoard(hash === "#bar" ? "bar" : hash === "#expedite" || hash === "#all" ? "expedite" : "kitchen")
    }
    sync()
    window.addEventListener("hashchange", sync)
    return () => window.removeEventListener("hashchange", sync)
  }, [])
  const [connected, setConnected] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((t) => api.kds.tickets(t))
      setTickets(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load KDS")
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

  React.useEffect(() => {
    if (!token) return
    const socket: Socket = io(`${getApiBaseUrl()}/kds`, {
      transports: ["websocket", "polling"],
    })
    socket.on("connected", () => setConnected(true))
    socket.on("connect", () => setConnected(true))
    socket.on("disconnect", () => setConnected(false))
    socket.on("tickets-changed", load)
    const poll = setInterval(load, 10000)
    return () => {
      clearInterval(poll)
      socket.disconnect()
    }
  }, [token, load])

  async function bump(itemId: string, status: OrderItemStatus) {
    const next = NEXT_STATUS[status]
    if (!next) return
    try {
      await withAuth((t) => api.kds.updateItem(t, itemId, next))
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed")
    }
  }

  const filteredTickets = tickets
    .map((ticket) => ({
      ...ticket,
      items: ticket.items.filter((item) => {
        if (item.status === "voided") return false
        if (board === "bar") return item.prepStation === "bar"
        if (board === "kitchen") return item.prepStation !== "bar"
        return true
      }),
    }))
    .filter((ticket) => ticket.items.length)

  const columns =
    board === "expedite" ? ["Preparing", "Ready", "Served"] : ["New", "Preparing", "Ready"]
  const title =
    board === "expedite"
      ? "Expeditor"
      : board === "bar"
        ? "Beverage station"
        : "Kitchen display"
  const description =
    board === "expedite"
      ? "Coordinate prepared items and hand orders to the waiters."
      : "Live preparation queue. Waiter advances must be settled before preparation."

  return (
    <div className="design-page">
      <DesignHeading
        title={title}
        description={description}
        actions={
          <>
            <button
              type="button"
              className="overview-link"
              onClick={() => {
                void load()
                toast.success("Queue refreshed")
              }}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
            <Link className="overview-link" href="/orders">
              All orders
            </Link>
          </>
        }
      />
      <p className="design-note" style={{ marginBottom: 14 }}>
        Only authorized orders appear here.{" "}
        {connected ? "Live updates are connected." : "Polling for ticket updates."}
        {kitchen?.["Default station"]
          ? " Default station: " + String(kitchen["Default station"])
          : ""}
      </p>
      <div className="ticket-grid">
        {columns.map((col, index) => {
          const cards = filteredTickets
            .map((ticket) => ({
              ticket,
              items: ticket.items.filter(
                (item) => itemColumn(item.status, board) === col
              ),
            }))
            .filter((row) => row.items.length)
          return (
            <section
              key={col}
              className={
                "ticket-col" +
                (index === 0 ? " new" : index === columns.length - 1 ? " ready" : "")
              }
            >
              <h2>
                {col}
                <span>{cards.length}</span>
              </h2>
              {cards.map(({ ticket, items }) => (
                <article key={ticket.orderId + col} className="design-ticket">
                  <div className="flex justify-between gap-2">
                    <h3>{ticket.orderNumber}</h3>
                    <DesignStatus value={ticket.table?.name || ticket.type} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatElapsed(ticket.elapsedSeconds)}
                  </p>
                  <div className="mt-2 space-y-2">
                    {items.map((item) => (
                      <div key={item.id}>
                        <div className="flex justify-between gap-2">
                          <b>
                            {item.quantity}× {item.name}
                          </b>
                          <span className="text-xs capitalize text-muted-foreground">
                            {item.prepStation}
                          </span>
                        </div>
                        {item.notes ? (
                          <p className="text-xs text-muted-foreground">{item.notes}</p>
                        ) : null}
                        {NEXT_STATUS[item.status] ? (
                          <Button
                            size="sm"
                            className="mt-2 w-full design-primary"
                            onClick={() => bump(item.id, item.status)}
                          >
                            {item.status === "queued"
                              ? "Start preparing"
                              : item.status === "preparing"
                                ? "Mark ready"
                                : "Hand to waiter"}
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </div>
  )
}
