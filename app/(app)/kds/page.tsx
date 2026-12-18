"use client"

import * as React from "react"
import { io, type Socket } from "socket.io-client"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { getApiBaseUrl } from "@/lib/api/client"
import type { KdsTicket, OrderItemStatus, PrepStation } from "@/lib/api/types"
import { ChefHatIcon } from "lucide-react"
import { RestaurantContext } from "@/components/app-shell"
import { formatElapsed } from "@/lib/format"
import {
  EmptyState,
  PageFrame,
  PageHeader,
  PageToolbar,
} from "@/components/page"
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
  const kitchen=React.useContext(RestaurantContext)?.preferences?.["kitchen-config"]
  React.useEffect(()=>{
    const sync=()=>{const key=String(kitchen?.["Default station"]??"All").toLowerCase();setStation(location.hash==="#bar"?"bar":location.hash==="#all"?"all":STATIONS.find(s=>s===key)??"all")}
    sync()
    window.addEventListener("hashchange",sync)
    return ()=>window.removeEventListener("hashchange",sync)
  },[kitchen])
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
    socket.on("tickets-changed", load)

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
    <PageFrame className="gap-4">
      <PageHeader
        eyebrow="Kitchen display"
        eyebrowIcon={<ChefHatIcon className="size-3.5 text-[#FF7900]" />}
        title="KDS"
        description="Bump tickets by station as food moves from prep to ready."
      />

      <PageToolbar
        filters={
          <Select
            value={station}
            onValueChange={(v: string | null) => {
              if (v) setStation(v as PrepStation | "all")
            }}
            items={STATIONS.map((s) => ({ value: s, label: s }))}
          >
            <SelectTrigger className="w-full sm:w-44">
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
        }
        status={
          <Badge
            variant="outline"
            className={
              connected
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800"
                : "border-[#FF7900]/40 bg-[#FFF3E8] text-[#082B60] dark:bg-[#2a1a0d]"
            }
          >
            <span
              className={`mr-1.5 inline-block size-1.5 rounded-full ${
                connected ? "animate-pulse bg-emerald-500" : "bg-[#FF7900]"
              }`}
            />
            {connected ? "Live · WebSocket" : "Polling"}
          </Badge>
        }
      />

      {tickets.length === 0 ? (
        <EmptyState
          icon={<ChefHatIcon className="size-5" />}
          title="No active kitchen tickets"
          description="New orders appear here as soon as they hit the kitchen."
          className="flex-1"
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
          {tickets.map((ticket) => (
            <article
              key={ticket.orderId}
              className="q-surface q-interactive flex flex-col gap-3 p-3 sm:p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-heading font-semibold text-[#061B3B]">
                    {ticket.orderNumber}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {ticket.type.replace("_", " ")}
                    {ticket.table ? ` · ${ticket.table.name}` : ""}
                  </p>
                </div>
                {kitchen?.["Show preparation timer"]!==false && <Badge
                  variant="outline"
                  className={
                    ticket.elapsedSeconds > Number(kitchen?.["Overdue after (minutes)"]??18)*60
                      ? "border-rose-500/40 bg-rose-50 text-rose-700"
                      : ticket.elapsedSeconds > Number(kitchen?.["Warning after (minutes)"]??10)*60
                        ? "border-[#FF7900]/40 bg-[#FFF3E8] text-[#082B60]"
                        : "border-[#082B60]/20 bg-[#EFF5FC] text-[#082B60]"
                  }
                >
                  {formatElapsed(ticket.elapsedSeconds)}
                </Badge>}
              </div>

              <ul className="space-y-2">
                {ticket.items.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[#d7e3f2] bg-[#F4F7FB] p-2.5 text-sm"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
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
                          className="q-press w-full shrink-0 bg-[#FF7900] text-white hover:bg-[#e56d00] sm:w-auto"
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
    </PageFrame>
  )
}
