"use client"

import * as React from "react"
import { io, type Socket } from "socket.io-client"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { getApiBaseUrl } from "@/lib/api/client"
import type { KdsTicket, OrderItemStatus, PrepStation } from "@/lib/api/types"
import { formatElapsed } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const STATIONS: Array<PrepStation | "all"> = [
  "all",
  "grill",
  "pantry",
  "fryer",
  "bar",
  "dessert",
  "general",
]

const NEXT_STATUS: Partial<Record<OrderItemStatus, OrderItemStatus>> = {
  queued: "preparing",
  preparing: "ready",
  ready: "served",
}

export default function KdsPage() {
  const { withAuth, token } = useApi()
  const [tickets, setTickets] = React.useState<KdsTicket[]>([])
  const [station, setStation] = React.useState<PrepStation | "all">("all")
  const [connected, setConnected] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((t) =>
        api.kds.tickets(t, station === "all" ? undefined : station)
      )
      setTickets(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load KDS")
    }
  }, [withAuth, station])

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
    socket.on("tickets", (payload: KdsTicket[]) => {
      if (station === "all") {
        setTickets(payload)
      } else {
        setTickets(
          payload
            .map((ticket) => ({
              ...ticket,
              items: ticket.items.filter((i) => i.prepStation === station),
            }))
            .filter((ticket) => ticket.items.length > 0)
        )
      }
    })

    const poll = setInterval(load, 10000)

    return () => {
      clearInterval(poll)
      socket.disconnect()
    }
  }, [token, station, load])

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

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Station</span>
          <Select
            value={station}
            onValueChange={(v) => {
              if (v) setStation(v as PrepStation | "all")
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Badge variant="outline">
          {connected ? "Live · WebSocket" : "Polling"}
        </Badge>
      </div>

      {tickets.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
          No active kitchen tickets
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {tickets.map((ticket) => (
            <article
              key={ticket.orderId}
              className="flex flex-col gap-3 rounded-xl border bg-background p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{ticket.orderNumber}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {ticket.type.replace("_", " ")}
                    {ticket.table ? ` · ${ticket.table.name}` : ""}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    ticket.elapsedSeconds > 600
                      ? "border-rose-500/40 text-rose-700"
                      : ticket.elapsedSeconds > 300
                        ? "border-amber-500/40 text-amber-700"
                        : ""
                  }
                >
                  {formatElapsed(ticket.elapsedSeconds)}
                </Badge>
              </div>

              <ul className="space-y-2">
                {ticket.items.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border bg-muted/40 p-2 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">
                          {item.quantity}× {item.name}
                        </p>
                        {item.notes ? (
                          <p className="text-xs text-muted-foreground">
                            {item.notes}
                          </p>
                        ) : null}
                        <p className="mt-1 text-xs capitalize text-muted-foreground">
                          {item.prepStation} · {item.status}
                        </p>
                      </div>
                      {NEXT_STATUS[item.status] ? (
                        <Button
                          size="sm"
                          onClick={() => bump(item.id, item.status)}
                        >
                          → {NEXT_STATUS[item.status]}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
