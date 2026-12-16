"use client"

import * as React from "react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { DashboardAnalytics } from "@/lib/api/types"
import { money, percent } from "@/lib/format"
import { canViewDashboard } from "@/lib/permissions"
import { LayoutDashboardIcon } from "lucide-react"
import { MenuItemImage } from "@/components/menu-item-image"
import {
  EmptyState,
  ListShell,
  Metric,
  PageFrame,
  PageHeader,
} from "@/components/page"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function DashboardPage() {
  const { user } = useAuth()
  const { withAuth } = useApi()
  const [data, setData] = React.useState<DashboardAnalytics | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [forbidden, setForbidden] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false
    async function load() {
      if (!canViewDashboard(user)) {
        setForbidden(true)
        setLoading(false)
        return
      }
      try {
        const result = await withAuth((token) => api.analytics.dashboard(token))
        if (!cancelled) setData(result)
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to load dashboard"
        if (message.toLowerCase().includes("sensitive") || message.toLowerCase().includes("forbidden")) {
          setForbidden(true)
        } else {
          toast.error(message)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [user, withAuth])

  if (loading) {
    return (
      <PageFrame>
        <div className="flex flex-1 items-center justify-center py-16 text-sm text-muted-foreground">
          Loading dashboard…
        </div>
      </PageFrame>
    )
  }

  if (forbidden || !data) {
    return (
      <PageFrame>
        <PageHeader
          eyebrow="Insights"
          eyebrowIcon={
            <LayoutDashboardIcon className="size-3.5 text-[#FF7900]" />
          }
          title="Dashboard"
          description="Sales and kitchen performance for managers."
        />
        <EmptyState
          title="Analytics restricted"
          description="Your account needs reports.sensitive permission to view this dashboard."
        />
      </PageFrame>
    )
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Insights"
        eyebrowIcon={
          <LayoutDashboardIcon className="size-3.5 text-[#FF7900]" />
        }
        title="Dashboard"
        description="Revenue, tickets, and what sold today."
      />

      <div className="q-fade-in grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Revenue"
          value={money(data.dailyRevenue)}
          hint="Completed orders in range"
          tone="navy"
        />
        <Metric
          label="Orders"
          value={String(data.completedOrders)}
          hint={`Avg ticket ${money(data.averageTicket)}`}
          tone="orange"
        />
        <Metric
          label="Food cost"
          value={money(data.estimatedFoodCost)}
          hint="Estimated from recipes"
          tone="soft"
        />
        <Metric
          label="Profit"
          value={money(data.profit)}
          hint={`Margin ${percent(data.profitMargin)}`}
          tone="soft"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ListShell title="Peak hours" subtitle="Orders by hour">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Hour</TableHead>
                  <TableHead>Orders</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.peakHours.map((row) => (
                  <TableRow key={row.hour} className="hover:bg-muted/40">
                    <TableCell>
                      {String(row.hour).padStart(2, "0")}:00
                    </TableCell>
                    <TableCell>{row.orders}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {money(row.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
                {data.peakHours.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No peak-hour data yet
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </ListShell>

        <ListShell title="Top menu items" subtitle="Best sellers">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Item</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topMenuItems.map((row) => (
                  <TableRow key={row.name} className="hover:bg-muted/40">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <MenuItemImage
                          src={row.imageUrl}
                          alt={row.name}
                          className="size-9 rounded-full"
                        />
                        <span className="font-medium">{row.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="border-[#FF7900]/30 bg-[#FFF3E8] text-[#082B60] dark:bg-[#2a1a0d]"
                      >
                        {row.quantity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {money(row.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
                {data.topMenuItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No sales yet
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </ListShell>
      </div>
    </PageFrame>
  )
}
