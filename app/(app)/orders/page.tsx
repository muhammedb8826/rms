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

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const data = await withAuth((token) => api.orders.list(token))
      setOrders(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [withAuth])

  React.useEffect(() => {
    void load()
  }, [load])

  const filtered = orders.filter((o) => {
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
          title="No orders yet"
          description="Tickets you hold or send from POS show up here."
          action={
            <Link href="/pos" className={cn(buttonVariants({ variant: "outline" }))}>
              Open POS
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-[#d7e3f2] bg-card">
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
