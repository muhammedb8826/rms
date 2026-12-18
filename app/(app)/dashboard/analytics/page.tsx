"use client"

import * as React from "react"
import { LayoutDashboardIcon } from "lucide-react"
import { toast } from "sonner"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { DashboardAnalytics } from "@/lib/api/types"
import { money, percent } from "@/lib/format"
import { canViewDashboard } from "@/lib/permissions"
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
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const hourlyConfig = {
  orders: { label: "Orders", color: "#082B60" },
  revenue: { label: "Revenue", color: "#FF7900" },
} satisfies ChartConfig

const tableConfig = {
  orders: { label: "Orders", color: "#FF7900" },
} satisfies ChartConfig

const foodConfig = {
  quantity: { label: "Qty sold", color: "#082B60" },
} satisfies ChartConfig

const drinksConfig = {
  quantity: { label: "Qty sold", color: "#0ea5e9" },
} satisfies ChartConfig

const paymentColors = ["#FF7900", "#082B60", "#0ea5e9", "#f59e0b", "#10b981"]

function methodLabel(method: string) {
  return method
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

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
        if (
          message.toLowerCase().includes("sensitive") ||
          message.toLowerCase().includes("forbidden")
        ) {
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

  const trends = data.trends
  const hourly = trends?.hourly ?? []
  const topTables = trends?.topTables ?? []
  const paymentMethods = trends?.paymentMethods ?? []
  const topFood = trends?.topFood ?? []
  const topDrinks = trends?.topDrinks ?? []

  const paymentChart = paymentMethods.map((row) => ({
    ...row,
    label: methodLabel(row.method),
  }))

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Insights"
        eyebrowIcon={
          <LayoutDashboardIcon className="size-3.5 text-[#FF7900]" />
        }
        title="Dashboard"
        description="Trends across tables, menu, drinks, and payment methods."
      />

      <div className="q-fade-in grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Revenue"
          value={money(data.dailyRevenue)}
          hint="Completed payments in range"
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

      <div className="grid gap-5 xl:grid-cols-2">
        <ListShell title="Orders by hour" subtitle="Full-day pace">
          <div className="p-4 pt-2">
            {hourly.some((h) => h.orders > 0) ? (
              <ChartContainer config={hourlyConfig} className="h-[260px] w-full">
                <AreaChart data={hourly}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                  />
                  <YAxis tickLine={false} axisLine={false} width={28} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="orders"
                    stroke="var(--color-orders)"
                    fill="var(--color-orders)"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            ) : (
              <EmptyState
                title="No hourly data yet"
                description="Complete orders to see rush windows."
                className="border-0 py-10"
              />
            )}
          </div>
        </ListShell>

        <ListShell title="Payment methods" subtitle="Share of completed payments">
          <div className="p-4 pt-2">
            {paymentChart.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-[220px_1fr] sm:items-center">
                <ChartContainer
                  config={{
                    amount: { label: "Amount", color: "#FF7900" },
                  }}
                  className="mx-auto h-[220px] w-full"
                >
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent nameKey="label" />} />
                    <Pie
                      data={paymentChart}
                      dataKey="amount"
                      nameKey="label"
                      innerRadius={48}
                      outerRadius={80}
                      strokeWidth={2}
                    >
                      {paymentChart.map((entry, index) => (
                        <Cell
                          key={entry.method}
                          fill={paymentColors[index % paymentColors.length]}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <ul className="space-y-2 text-sm">
                  {paymentChart.map((row, index) => (
                    <li
                      key={row.method}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="flex items-center gap-2 capitalize">
                        <span
                          className="size-2.5 rounded-full"
                          style={{
                            background:
                              paymentColors[index % paymentColors.length],
                          }}
                        />
                        {row.label}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {row.count} · {money(row.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyState
                title="No payments yet"
                description="Payment mix appears after checkouts."
                className="border-0 py-10"
              />
            )}
          </div>
        </ListShell>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <ListShell title="Busiest tables" subtitle="Orders & revenue by table">
          <div className="p-4 pt-2">
            {topTables.length > 0 ? (
              <ChartContainer config={tableConfig} className="h-[280px] w-full">
                <BarChart data={topTables} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    width={72}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="orders"
                    fill="var(--color-orders)"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState
                title="No table trends yet"
                description="Dine-in completed orders feed this chart."
                className="border-0 py-10"
              />
            )}
          </div>
        </ListShell>

        <ListShell title="Top sellers" subtitle="Overall menu movers">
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

      <div className="grid gap-5 xl:grid-cols-2">
        <ListShell title="Trending food" subtitle="Non-bar prep stations">
          <div className="p-4 pt-2">
            {topFood.length > 0 ? (
              <ChartContainer config={foodConfig} className="h-[280px] w-full">
                <BarChart data={topFood}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={70}
                  />
                  <YAxis tickLine={false} axisLine={false} width={28} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="quantity"
                    fill="var(--color-quantity)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState
                title="No food trends yet"
                description="Food items show once kitchen tickets complete."
                className="border-0 py-10"
              />
            )}
          </div>
        </ListShell>

        <ListShell title="Trending drinks" subtitle="Bar station items">
          <div className="p-4 pt-2">
            {topDrinks.length > 0 ? (
              <ChartContainer config={drinksConfig} className="h-[280px] w-full">
                <BarChart data={topDrinks}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={70}
                  />
                  <YAxis tickLine={false} axisLine={false} width={28} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="quantity"
                    fill="var(--color-quantity)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState
                title="No drink trends yet"
                description="Bar-station items appear here after sales."
                className="border-0 py-10"
              />
            )}
          </div>
        </ListShell>
      </div>
    </PageFrame>
  )
}
