"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { ChevronRightIcon, ReceiptIcon } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Order } from "@/lib/api/types"
import { money } from "@/lib/format"
import {
  EmptyState,
  PageFrame,
  PageHeader,
  PageToolbar,
} from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export default function OrdersPage() {
  const { withAuth } = useApi()
  const [orders, setOrders] = React.useState<Order[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")

  React.useEffect(() => {
    let cancelled = false
    withAuth((token) => api.orders.list(token))
      .then((data) => {
        if (!cancelled) setOrders(data)
      })
      .catch((error) => {
        if (!cancelled)
          toast.error(error instanceof Error ? error.message : "Failed to load")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [withAuth])

  const [orderStatus, setOrderStatus] = React.useState("all")
  const filtered = orders.filter((o) => {
    if (orderStatus !== "all" && o.status !== orderStatus) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.type.replace("_", " ").includes(q) ||
      (o.table?.name?.toLowerCase().includes(q) ?? false)
    )
  })

  return (
    <PageFrame>
      <PageHeader
        title="Orders"
        description="Open and recent tickets from the floor."
        actions={
          <Link
            href="/pos"
            className={cn(
              buttonVariants(),
              "bg-[#FF7900] text-white hover:bg-[#e56d00]"
            )}
          >
            New order
          </Link>
        }
      />
      <PageToolbar
        filters={
          <select
            aria-label="Order status"
            value={orderStatus}
            onChange={(e) => setOrderStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            {[...new Set(orders.map((o) => o.status))].map((value) => (
              <option key={value} value={value}>
                {value[0].toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>
        }
        search={{
          value: search,
          onChange: setSearch,
          placeholder: "Search order #, table…",
        }}
      />

      {loading ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Loading orders…
        </p>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptIcon className="size-5" />}
          title={orders.length ? "No matching orders" : "No orders yet"}
          description={
            orders.length
              ? "Try another order number or status."
              : "Tickets you hold or send from POS show up here."
          }
          action={
            <Link
              href="/pos"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Open POS
            </Link>
          }
        />
      ) : (
        <ul className="orders-list divide-y divide-border overflow-hidden rounded-xl border border-[#d7e3f2] bg-card">
          {filtered.map((order) => (
            <li key={order.id}>
              <Link
                href="/pos"
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E8] text-[#FF7900]">
                  <ReceiptIcon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-[#061B3B]">
                      {order.orderNumber}
                    </p>
                    <Badge variant="outline" className="capitalize">
                      {order.status}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground capitalize">
                    {order.type.replace("_", " ")}
                    {order.table ? ` · ${order.table.name}` : ""}
                    {" · "}
                    {order.paymentStatus ?? "unpaid"}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-[#061B3B]">
                  {money(order.total)}
                </p>
                <ChevronRightIcon className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageFrame>
  )
}
