"use client"

import * as React from "react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { DashboardAnalytics } from "@/lib/api/types"
import { money, percent } from "@/lib/format"
import { canViewDashboard } from "@/lib/permissions"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
      <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
        Loading dashboard…
      </div>
    )
  }

  if (forbidden || !data) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="font-medium">Analytics restricted</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Your role needs manager access with{" "}
          <code className="text-xs">canViewSensitiveReports</code> to view this
          dashboard.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 py-4 md:py-6">
      <div className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
        <Metric
          label="Revenue"
          value={money(data.dailyRevenue)}
          hint="Completed orders in range"
        />
        <Metric
          label="Orders"
          value={String(data.completedOrders)}
          hint={`Avg ticket ${money(data.averageTicket)}`}
        />
        <Metric
          label="Food cost"
          value={money(data.estimatedFoodCost)}
          hint="Estimated from recipes"
        />
        <Metric
          label="Profit"
          value={money(data.profit)}
          hint={`Margin ${percent(data.profitMargin)}`}
        />
      </div>

      <div className="grid gap-6 px-4 lg:grid-cols-2 lg:px-6">
        <div className="space-y-3">
          <h2 className="text-sm font-medium">Peak hours</h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hour</TableHead>
                  <TableHead>Orders</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.peakHours.map((row) => (
                  <TableRow key={row.hour}>
                    <TableCell>
                      {String(row.hour).padStart(2, "0")}:00
                    </TableCell>
                    <TableCell>{row.orders}</TableCell>
                    <TableCell className="text-right">
                      {money(row.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
                {data.peakHours.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      No peak-hour data yet
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-medium">Top menu items</h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topMenuItems.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{row.quantity}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {money(row.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
                {data.topMenuItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-muted-foreground">
                      No sales yet
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  )
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">
          {value}
        </CardTitle>
      </CardHeader>
      <CardFooter className="text-sm text-muted-foreground">{hint}</CardFooter>
    </Card>
  )
}
