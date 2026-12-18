"use client"

import * as React from "react"
import { Banknote, Coins, ReceiptText, Wallet } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { useAuth } from "@/components/auth-provider"
import { api } from "@/lib/api"
import type { User, WaiterFloatSession } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { hasRole } from "@/lib/permissions"

function unused(session: WaiterFloatSession) {
  return num(
    session.unusedAdvance ??
      num(session.openingFloat) - num(session.settledToHouse)
  )
}

function customerCash(session: WaiterFloatSession) {
  return num(session.customerCollected) - num(session.customerRemitted)
}

export default function AdvancesPage() {
  const { withAuth } = useApi()
  const { user } = useAuth()
  const [rows, setRows] = React.useState<WaiterFloatSession[]>([])
  const [staff, setStaff] = React.useState<User[]>([])
  const [query, setQuery] = React.useState("")
  const [status, setStatus] = React.useState("")
  const [waiterId, setWaiterId] = React.useState("")
  const [opening, setOpening] = React.useState("5000")
  const [closing, setClosing] = React.useState<Record<string, string>>({})
  const [busy, setBusy] = React.useState(false)

  const refresh = React.useCallback(async () => {
    try {
      const [floats, users] = await withAuth(async (token) => {
        const list = await api.waiterFloats.list(token)
        const people = await api.users.list(token).catch(() => [] as User[])
        return [list, people] as const
      })
      setRows(floats)
      const waiters = users.filter(
        (u) => u.isActive && (u.role === "waiter" || u.role === "cashier")
      )
      setStaff(waiters)
      setWaiterId((current) => current || waiters[0]?.id || "")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load advances")
    }
  }, [withAuth])

  React.useEffect(() => {
    void refresh()
  }, [refresh])

  const filtered = rows.filter((row) => {
    if (status && row.status !== status) return false
    const hay = `${row.waiter?.name ?? ""} ${row.id}`.toLowerCase()
    return hay.includes(query.trim().toLowerCase())
  })
  const issued = rows.reduce((sum, row) => sum + num(row.openingFloat), 0)
  const settled = rows.reduce((sum, row) => sum + num(row.settledToHouse), 0)
  const unusedTotal = rows
    .filter((row) => row.status === "open")
    .reduce((sum, row) => sum + unused(row), 0)
  const held = rows
    .filter((row) => row.status === "open")
    .reduce((sum, row) => sum + customerCash(row), 0)

  async function issue() {
    const amount = Number(opening)
    if (!waiterId) {
      toast.error("Select a waiter")
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a positive amount")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.waiterFloats.open(token, { waiterId, openingFloat: amount })
      )
      toast.success("Opening advance issued")
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not issue advance")
    } finally {
      setBusy(false)
    }
  }

  async function close(row: WaiterFloatSession) {
    const amount = Number(closing[row.id] ?? "")
    if (!Number.isFinite(amount)) {
      toast.error("Enter the cash counted at close")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.waiterFloats.close(token, row.waiterId, { closingCash: amount })
      )
      toast.success("Shift advance closed")
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not close advance")
    } finally {
      setBusy(false)
    }
  }

  if (!hasRole(user, ["owner", "manager", "cashier"])) {
    return (
      <div className="design-page">
        <p>Advance management requires cashier access.</p>
      </div>
    )
  }

  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Waiter advances</h1>
          <p>
            Manage house-funded opening balances, internal settlements and shift
            reconciliation.
          </p>
        </div>
      </div>

      <div className="overview-stats">
        {(
          [
            ["Opening advances", money(issued), Banknote],
            ["Internal settlements", money(settled), ReceiptText],
            ["Unused advance", money(unusedTotal), Wallet],
            ["Customer cash outstanding", money(held), Coins],
          ] as const
        ).map(([label, value, Icon]) => (
          <article key={label} className="design-panel">
            <Icon size={19} />
            <span>{label}</span>
            <b>{value}</b>
          </article>
        ))}
      </div>

      <p className="ops-note">
        Unused house advance and customer cash are separate obligations. For a
        5,000 ETB advance with 3,000 ETB internal settlements, 2,000 ETB is
        unused; also return any customer money still held.
      </p>

      <section className="design-panel" style={{ marginTop: 14 }}>
        <header>
          <h2>Issue advance</h2>
        </header>
        <div className="ops-form">
          <label>
            Waiter
            {staff.length ? (
              <select
                value={waiterId}
                onChange={(e) => setWaiterId(e.target.value)}
              >
                {staff.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                placeholder="Waiter ID"
                value={waiterId}
                onChange={(e) => setWaiterId(e.target.value)}
              />
            )}
          </label>
          <label>
            Amount (ETB)
            <input
              type="number"
              min="1"
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="overview-link design-primary"
            disabled={busy}
            onClick={() => void issue()}
          >
            Issue advance
          </button>
        </div>
      </section>

      <section className="design-panel" style={{ marginTop: 16 }}>
        <header>
          <label className="design-search">
            <input
              type="search"
              placeholder="Search waiters"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </header>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>Waiter</th>
                <th>Issued</th>
                <th>Settled</th>
                <th>Unused</th>
                <th>Customer cash held</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <b>{row.waiter?.name ?? row.waiterId}</b>
                    <div className="ops-muted">{row.id.slice(0, 8)}</div>
                  </td>
                  <td>{money(row.openingFloat)}</td>
                  <td>{money(row.settledToHouse)}</td>
                  <td>{money(unused(row))}</td>
                  <td>{money(customerCash(row))}</td>
                  <td>{row.status}</td>
                  <td>
                    {row.status === "open" ? (
                      <div className="ops-inline">
                        <input
                          type="number"
                          placeholder="Counted cash"
                          value={closing[row.id] ?? ""}
                          onChange={(e) =>
                            setClosing((prev) => ({
                              ...prev,
                              [row.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="overview-link"
                          disabled={busy}
                          onClick={() => void close(row)}
                        >
                          Close
                        </button>
                      </div>
                    ) : (
                      money(row.variance ?? 0)
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length ? (
                <tr>
                  <td colSpan={7} className="ops-empty">
                    No waiter advances yet.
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
