"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { useAuth } from "@/components/auth-provider"
import { api } from "@/lib/api"
import type { CashSession } from "@/lib/api/types"
import { money } from "@/lib/format"
import { canUseCash, hasRole } from "@/lib/permissions"

export default function CashSessionsPage() {
  const { withAuth } = useApi()
  const { user } = useAuth()
  const [rows, setRows] = React.useState<CashSession[]>([])
  const [current, setCurrent] = React.useState<CashSession | null>(null)
  const [opening, setOpening] = React.useState("0")
  const [closing, setClosing] = React.useState("")
  const [busy, setBusy] = React.useState(false)

  const refresh = React.useCallback(async () => {
    try {
      const [list, session] = await withAuth((token) =>
        Promise.all([
          api.cash.list(token),
          api.cash.current(token).catch(() => null),
        ])
      )
      setRows(list)
      setCurrent(session)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load cash sessions")
    }
  }, [withAuth])

  React.useEffect(() => {
    void refresh()
  }, [refresh])

  async function openSession() {
    if (!canUseCash(user)) {
      toast.error("Cash drawer access required")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.cash.open(token, { openingFloat: Number(opening) || 0 })
      )
      toast.success("Cash session opened")
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open session")
    } finally {
      setBusy(false)
    }
  }

  async function closeSession() {
    const amount = Number(closing)
    if (!Number.isFinite(amount)) {
      toast.error("Enter the declared closing cash")
      return
    }
    setBusy(true)
    try {
      const session = await withAuth((token) =>
        api.cash.close(token, { closingCash: amount })
      )
      toast.success(`Session closed · variance ${money(session.variance ?? 0)}`)
      setClosing("")
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not close session")
    } finally {
      setBusy(false)
    }
  }

  if (!hasRole(user, ["owner", "manager", "cashier"])) {
    return (
      <div className="design-page">
        <p>Cash session access is required for this page.</p>
      </div>
    )
  }

  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Cash sessions</h1>
          <p>Opening cash, collections, closing count and cashier reconciliation.</p>
        </div>
      </div>

      <section className="design-panel" style={{ marginBottom: 16 }}>
        <header>
          <h2>{current ? "Open session" : "No open session"}</h2>
        </header>
        <div className="ops-form">
          {current ? (
            <>
              <p>
                Opened {new Date(current.openedAt).toLocaleString()} · float{" "}
                {money(current.openingFloat)}
              </p>
              <label>
                Declared closing cash (ETB)
                <input
                  type="number"
                  min="0"
                  value={closing}
                  onChange={(e) => setClosing(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="overview-link design-primary"
                disabled={busy}
                onClick={() => void closeSession()}
              >
                Record closing count
              </button>
            </>
          ) : (
            <>
              <label>
                Opening float (ETB)
                <input
                  type="number"
                  min="0"
                  value={opening}
                  onChange={(e) => setOpening(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="overview-link design-primary"
                disabled={busy}
                onClick={() => void openSession()}
              >
                Open session
              </button>
            </>
          )}
        </div>
      </section>

      <section className="design-panel">
        <header>
          <h2>Session history</h2>
        </header>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Cashier</th>
                <th>Opened</th>
                <th>Opening float</th>
                <th>Declared</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.openedBy?.name ?? row.openedById}</td>
                  <td>{new Date(row.openedAt).toLocaleString()}</td>
                  <td>{money(row.openingFloat)}</td>
                  <td>
                    {row.closingCash == null ? "—" : money(row.closingCash)}
                  </td>
                  <td>{row.status}</td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={5} className="ops-empty">
                    No cash sessions yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
