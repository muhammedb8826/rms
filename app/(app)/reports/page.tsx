"use client"

import * as React from "react"
import { toast } from "sonner"
import { BookOpen, Coins, Download, ReceiptText, Wallet } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Ingredient, MenuItem, Order, User, WaiterFloatSession } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import {
  DesignHeading,
  DesignMetrics,
  exportCsv,
} from "@/components/design-ui"

const TYPES = [
  "Sales by waiter",
  "Menu performance",
  "Advance balances",
  "Inventory valuation",
  "Order detail",
] as const

export default function ReportsPage() {
  const { withAuth } = useApi()
  const [type, setType] = React.useState<(typeof TYPES)[number]>("Sales by waiter")
  const [orders, setOrders] = React.useState<Order[]>([])
  const [users, setUsers] = React.useState<User[]>([])
  const [items, setItems] = React.useState<MenuItem[]>([])
  const [floats, setFloats] = React.useState<WaiterFloatSession[]>([])
  const [stock, setStock] = React.useState<Ingredient[]>([])

  React.useEffect(() => {
    withAuth((token) =>
      Promise.all([
        api.orders.list(token),
        api.users.list(token).catch(() => []),
        api.menu.items(token).catch(() => []),
        api.waiterFloats.list(token).catch(() => []),
        api.inventory.ingredients(token).catch(() => []),
      ])
    )
      .then(([list, staff, menu, advances, ingredients]) => {
        setOrders(list)
        setUsers(staff)
        setItems(menu)
        setFloats(advances)
        setStock(ingredients)
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
  }, [withAuth])

  const table = React.useMemo(() => {
    if (type === "Sales by waiter") {
      const waiters = users.filter((user) => user.role === "waiter")
      return {
        cols: ["Waiter", "Orders", "Total value", "Customer paid"],
        rows: waiters.map((waiter) => {
          const own = orders.filter((order) => order.serverId === waiter.id)
          return [
            waiter.name,
            own.length,
            money(own.reduce((sum, order) => sum + num(order.total), 0)),
            money(
              own
                .filter((order) => order.paymentStatus === "paid")
                .reduce((sum, order) => sum + num(order.total), 0)
            ),
          ]
        }),
      }
    }
    if (type === "Menu performance") {
      return {
        cols: ["Item", "Units", "Order value"],
        rows: items.map((item) => {
          const lines = orders.flatMap((order) =>
            order.items.filter((line) => line.menuItemId === item.id)
          )
          return [
            item.name,
            lines.reduce((sum, line) => sum + line.quantity, 0),
            money(lines.reduce((sum, line) => sum + num(line.lineTotal), 0)),
          ]
        }),
      }
    }
    if (type === "Advance balances") {
      return {
        cols: ["Waiter", "Issued", "Settled", "Unused", "Customer cash held"],
        rows: floats.map((advance) => [
          advance.waiter?.name || advance.waiterId,
          money(advance.openingFloat),
          money(advance.settledToHouse),
          money(
            advance.unusedAdvance != null
              ? advance.unusedAdvance
              : num(advance.openingFloat) - num(advance.settledToHouse)
          ),
          money(num(advance.customerCollected) - num(advance.customerRemitted)),
        ]),
      }
    }
    if (type === "Inventory valuation") {
      return {
        cols: ["Item", "On hand", "Unit", "Reorder point"],
        rows: stock.map((item) => [
          item.name,
          String(item.quantityOnHand),
          item.unit,
          String(item.reorderThreshold),
        ]),
      }
    }
    return {
      cols: ["Order", "Waiter", "Order value", "Paid"],
      rows: orders.map((order) => [
        order.orderNumber,
        order.server?.name || "",
        money(order.total),
        order.paymentStatus === "paid" ? money(order.total) : money(0),
      ]),
    }
  }, [type, orders, users, items, floats, stock])

  const collected = orders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((sum, order) => sum + num(order.total), 0)

  return (
    <div className="design-page">
      <DesignHeading
        title="Reports & analytics"
        description="Explore operational and sales data from the restaurant workspace."
        actions={
          <button
            type="button"
            className="overview-link design-primary"
            onClick={() => exportCsv("qenenia-report", table.cols, table.rows)}
          >
            <Download size={16} />
            Export report
          </button>
        }
      />
      <DesignMetrics
        items={[
          { label: "Orders", value: orders.length, icon: ReceiptText },
          {
            label: "Order value",
            value: money(orders.reduce((sum, order) => sum + num(order.total), 0)),
            icon: Wallet,
          },
          { label: "Collected", value: money(collected), icon: Coins },
          {
            label: "Published menu items",
            value: items.filter((item) => item.isAvailable).length,
            icon: BookOpen,
          },
        ]}
      />
      <section className="design-panel">
        <header className="design-toolbar">
          <select
            aria-label="Report type"
            value={type}
            onChange={(e) => setType(e.target.value as (typeof TYPES)[number])}
          >
            {TYPES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </header>
        <div className="register-scroll">
          <table>
            <thead>
              <tr>
                {table.cols.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!table.rows.length && <p className="design-empty">No report rows.</p>}
        </div>
      </section>
    </div>
  )
}
