"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Order } from "@/lib/api/types"
import { money, num } from "@/lib/format"

export default function ReceiptsPage() {
  const { withAuth } = useApi()
  const [orders, setOrders] = React.useState<Order[]>([])
  const [query, setQuery] = React.useState("")
  const [preview, setPreview] = React.useState<Order | null>(null)

  React.useEffect(() => {
    withAuth((token) => api.orders.list(token))
      .then((list) =>
        setOrders(list.filter((order) => order.paymentStatus === "paid"))
      )
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Could not load receipts")
      )
  }, [withAuth])

  const rows = orders.filter((order) => {
    const hay = `${order.orderNumber} ${order.table?.name ?? ""} ${order.server?.name ?? ""}`.toLowerCase()
    return hay.includes(query.trim().toLowerCase())
  })

  function printReceipt(order: Order) {
    const win = window.open("", "_blank", "width=400,height=720")
    if (!win) {
      toast.error("Allow pop-ups to print")
      return
    }
    const lines = order.items
      .map(
        (item) =>
          `<div style="display:flex;justify-content:space-between"><span>${item.quantity} × ${item.name}</span><b>${money(item.lineTotal)}</b></div>`
      )
      .join("")
    win.document.write(`<!doctype html><html><head><title>R-${order.orderNumber}</title>
      <style>body{font-family:ui-sans-serif,system-ui;padding:24px;color:#15263c} .center{text-align:center} .rule{border-top:1px dashed #c9d4e3;margin:12px 0}</style>
      </head><body>
      <div class="center"><h2>Receipt R-${order.orderNumber}</h2></div>
      <div class="rule"></div>
      <div>Order ${order.orderNumber} · ${order.table?.name ?? order.type}</div>
      <div>Waiter: ${order.server?.name ?? "—"}</div>
      <div class="rule"></div>
      ${lines}
      <div class="rule"></div>
      <div style="display:flex;justify-content:space-between"><b>Total</b><h2>${money(order.total)}</h2></div>
      <p class="center">Thank you for dining with us!</p>
      </body></html>`)
    win.document.close()
    win.focus()
    win.print()
  }

  function exportCsv() {
    const csv = [
      ["Receipt", "Order", "Table", "Amount"],
      ...rows.map((order) => [
        "R-" + order.orderNumber,
        order.orderNumber,
        order.table?.name ?? order.type,
        String(num(order.total)),
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
      .join("\r\n")
    const link = document.createElement("a")
    link.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" })
    )
    link.download = "receipts.csv"
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Receipts</h1>
          <p>Review paid orders and reprint their receipts.</p>
        </div>
        <button type="button" className="overview-link" onClick={exportCsv}>
          Export
        </button>
      </div>

      <section className="design-panel">
        <header>
          <label className="design-search">
            <input
              type="search"
              placeholder="Search receipts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </header>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Order</th>
                <th>Table</th>
                <th>Amount</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((order) => (
                <tr key={order.id}>
                  <td>
                    <b>R-{order.orderNumber}</b>
                  </td>
                  <td>{order.orderNumber}</td>
                  <td>{order.table?.name ?? order.type}</td>
                  <td>{money(order.total)}</td>
                  <td>Paid</td>
                  <td>
                    <button
                      type="button"
                      className="overview-link"
                      onClick={() => setPreview(order)}
                    >
                      Preview
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="ops-empty">
                    No paid receipts yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {preview ? (
        <div className="ops-dialog" role="dialog" aria-modal="true">
          <div className="design-panel ops-dialog-card">
            <header>
              <h2>Receipt R-{preview.orderNumber}</h2>
              <button
                type="button"
                className="overview-link"
                onClick={() => setPreview(null)}
              >
                Close
              </button>
            </header>
            <div className="ops-detail">
              <p className="ops-muted">
                {preview.table?.name ?? preview.type} ·{" "}
                {preview.server?.name ?? "Waiter"}
              </p>
              {preview.items.map((item) => (
                <div key={item.id} className="ops-row">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <b>{money(item.lineTotal)}</b>
                </div>
              ))}
              <div className="ops-row ops-total">
                <b>Total</b>
                <h2>{money(preview.total)}</h2>
              </div>
              <button
                type="button"
                className="overview-link design-primary ops-full"
                onClick={() => printReceipt(preview)}
              >
                Print
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
