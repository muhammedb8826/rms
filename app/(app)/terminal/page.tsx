"use client"

import * as React from "react"
import Link from "next/link"
import { LockKeyhole, Monitor, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api } from "@/lib/api"
import { persistAuth } from "@/lib/api/auth-storage"
import { apiRequest } from "@/lib/api/client"
import type { AuthResponse, Order, WaiterFloatSession } from "@/lib/api/types"
import { money, num } from "@/lib/format"

type Device = { name: string; id: string; expiresAt: string; seats: string[] }
type Person = { name: string; id: string; role: string; locked?: boolean }
type Data = {
  people: Person[]
  devices: Device[]
  policy: {
    enabled: boolean
    digits: number
    hours: number
    timeout: number
    attempts: number
    shifts: boolean
  }
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

export default function TerminalPage() {
  const { user, token, logout } = useAuth()
  const [data, set] = React.useState<Data>()
  const [roster, setRoster] = React.useState<Person[]>([])
  const [digits, setDigits] = React.useState(4)
  const [orders, setOrders] = React.useState<Order[]>([])
  const [floats, setFloats] = React.useState<WaiterFloatSession[]>([])
  const [current, select] = React.useState("")
  const [search, filter] = React.useState("")
  const [editing, edit] = React.useState("")
  const [busy, wait] = React.useState(false)
  const [error, fail] = React.useState("")
  const [local, remember] = React.useState("")
  const [pinFor, setPinFor] = React.useState<Person | null>(null)
  const [pin, setPin] = React.useState("")
  const manager = user?.role === "owner" || user?.role === "manager"

  const load = React.useCallback(async () => {
    if (!token) return
    remember(sessionStorage.getItem("terminal.id") || "")
    const key = sessionStorage.getItem("terminal.key")
    if (key) {
      const next = await apiRequest<{ people: Person[]; digits: number }>(
        "/auth/pos/roster",
        { method: "POST", body: { key } }
      )
      setRoster(next.people.filter((person) => person.role === "waiter"))
      setDigits(next.digits)
    }
    const [orderList, openFloats] = await Promise.all([
      api.orders.list(token).catch(() => [] as Order[]),
      api.waiterFloats.listOpen(token).catch(() => [] as WaiterFloatSession[]),
    ])
    setOrders(orderList)
    setFloats(openFloats)
    if (manager) {
      const result = await apiRequest<Data>("/auth/pos/devices", { token })
      set(result)
      if (!key) {
        setRoster(
          result.people.filter((person) => person.role === "waiter")
        )
        setDigits(result.policy.digits)
      }
    }
  }, [token, manager])

  React.useEffect(() => {
    load().catch((e) => fail(e.message))
  }, [load])

  async function run(action: () => Promise<void>) {
    if (busy) return
    wait(true)
    fail("")
    try {
      await action()
      edit("")
      await load()
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to save")
    } finally {
      wait(false)
    }
  }

  async function unlock(event: React.FormEvent) {
    event.preventDefault()
    if (!pinFor) return
    const key = sessionStorage.getItem("terminal.key")
    if (!key) {
      toast.error("Authorize this shared terminal first")
      return
    }
    wait(true)
    try {
      const res = await apiRequest<AuthResponse>("/auth/pos/unlock", {
        method: "POST",
        body: { userId: pinFor.id, key, pin },
      })
      persistAuth(res.accessToken, res.user)
      location.replace("/pos")
    } catch (e) {
      fail(e instanceof Error ? e.message : "Incorrect PIN")
      wait(false)
    }
  }

  if (!user) return <p className="p-6">Loading terminals...</p>
  const devices = data?.devices ?? []
  const people = data?.people ?? []
  const policy = data?.policy
  const here = devices.find((d) => d.id === local)
  const device = devices.find((d) => d.id === current) || here || devices[0]
  const live = here?.id === device?.id && !!here
  const rows = people.filter((p) =>
    (p.name + " " + p.role + (p.role === "cashier" ? " reception" : ""))
      .toLowerCase()
      .includes(search.toLowerCase())
  )
  const waiters = roster.filter((person) =>
    person.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="design-page space-y-4">
      <div className="design-heading">
        <div>
          <h1>Shared waiter terminal</h1>
          <p>Each waiter identifies themselves before using the shared POS.</p>
        </div>
        <Link className="overview-link" href="/pos">
          Open POS
        </Link>
      </div>

      <p className="waiter-note">
        Tap a waiter, enter their terminal PIN, and continue on the shared POS.
      </p>

      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}

      <div className="waiter-grid">
        {waiters.map((waiter) => {
          const openOrders = orders.filter(
            (order) =>
              order.serverId === waiter.id &&
              !["completed", "cancelled"].includes(order.status)
          ).length
          const unused = floats
            .filter((row) => row.waiterId === waiter.id && row.status === "open")
            .reduce(
              (sum, row) =>
                sum +
                num(
                  row.unusedAdvance ??
                    num(row.openingFloat) - num(row.settledToHouse)
                ),
              0
            )
          return (
            <article key={waiter.id} className="design-panel waiter-card">
              <span className="waiter-avatar">{initials(waiter.name)}</span>
              <h2>{waiter.name}</h2>
              <p className="ops-muted">
                {waiter.locked ? "PIN locked" : "On duty"}
              </p>
              <div className="waiter-stat">
                <span className="ops-muted">Open orders</span>
                <b>{openOrders}</b>
              </div>
              <div className="waiter-stat">
                <span className="ops-muted">Unused advance</span>
                <b>{money(unused)}</b>
              </div>
              <button
                type="button"
                className="overview-link design-primary ops-full"
                disabled={busy || waiter.locked}
                onClick={() => {
                  setPinFor(waiter)
                  setPin("")
                  fail("")
                }}
              >
                <LockKeyhole size={16} />
                Enter PIN
              </button>
            </article>
          )
        })}
        {manager ? (
          <article className="design-panel waiter-card">
            <h2>Add a waiter</h2>
            <p className="ops-muted">Create an employee with POS access.</p>
            <Link className="overview-link" href="/staff">
              Manage employees
            </Link>
          </article>
        ) : null}
        {!waiters.length ? (
          <p className="ops-empty">
            {manager
              ? "Authorize this terminal and set waiter PINs below."
              : "Ask a manager to authorize this shared terminal."}
          </p>
        ) : null}
      </div>

      {manager && data && policy ? (
        <>
          <section className="design-panel space-y-4 p-4">
            <h2 className="flex items-center gap-2 font-bold">
              <Monitor size={20} />
              This device
            </h2>
            {!policy.enabled ? (
              <p>Enable fast employee switching in terminal settings first.</p>
            ) : here ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <strong>{here.name}</strong> · Authorized until{" "}
                  {new Date(here.expiresAt).toLocaleString()}
                </span>
                <Button
                  className="design-primary"
                  disabled={busy || !here.seats.some((id) => id !== user.id)}
                  onClick={() => {
                    logout()
                    location.replace("/login")
                  }}
                >
                  <LockKeyhole />
                  Lock for staff
                </Button>
              </div>
            ) : (
              <form
                className="flex flex-col gap-3 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  const name = new FormData(e.currentTarget).get("name")
                  run(async () => {
                    const result = await apiRequest<{ id: string; key: string }>(
                      "/auth/pos/devices",
                      { method: "POST", token, body: { name } }
                    )
                    sessionStorage.setItem("terminal.key", result.key)
                    sessionStorage.setItem("terminal.id", result.id)
                    select(result.id)
                    toast.success("Device authorized")
                  })
                }}
              >
                <Input
                  name="name"
                  aria-label="Terminal name"
                  required
                  maxLength={60}
                  placeholder="Front desk tablet"
                />
                <Button type="submit" disabled={busy} className="design-primary">
                  <ShieldCheck />
                  Authorize for {policy.hours} hours
                </Button>
              </form>
            )}
            <p className="text-sm text-muted-foreground">
              {policy.digits}-digit PIN · Locks after {policy.timeout}s idle ·{" "}
              {policy.attempts} attempts ·{" "}
              {policy.shifts ? "Scheduled shifts only" : "All assigned staff"}
            </p>
            <Link className="underline" href="/settings#staff-config">
              Terminal settings
            </Link>
          </section>
          {device && (
            <section className="design-panel space-y-4 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  className="h-11 min-w-0 max-w-full flex-1 rounded-xl border bg-background px-3"
                  aria-label="Manage terminal"
                  value={device.id}
                  onChange={(e) => {
                    select(e.target.value)
                    edit("")
                  }}
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.id === local ? " (this tab)" : ""}
                    </option>
                  ))}
                </select>
                <Button
                  disabled={busy}
                  variant="destructive"
                  onClick={() => {
                    if (confirm("Revoke " + device.name + " and all of its PINs?"))
                      run(async () => {
                        await apiRequest("/auth/pos/devices/" + device.id, {
                          method: "DELETE",
                          token,
                        })
                        if (live) {
                          sessionStorage.removeItem("terminal.key")
                          sessionStorage.removeItem("terminal.id")
                        }
                        select("")
                      })
                  }}
                >
                  Revoke
                </Button>
              </div>
              <Input
                placeholder="Search staff or role"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
              {!rows.length && <p>No staff found.</p>}
              {rows.map((p) => {
                const assigned = device.seats.includes(p.id)
                return (
                  <div className="space-y-3 border-t pt-3" key={p.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="mr-auto min-w-0 break-words">
                        <strong>{p.name}</strong>
                        <p className="text-sm text-muted-foreground">
                          {p.id === user.id ? "Manager approval only" : p.role}{" "}
                          {assigned ? " / PIN set" : ""}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() => edit(editing === p.id ? "" : p.id)}
                      >
                        {editing === p.id
                          ? "Cancel"
                          : assigned
                            ? "Reset PIN"
                            : "Set PIN"}
                      </Button>
                      {assigned && (
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            if (confirm("Remove access for " + p.name + "?"))
                              run(async () => {
                                await apiRequest(
                                  "/auth/pos/devices/" + device.id + "/" + p.id,
                                  { method: "DELETE", token }
                                )
                              })
                          }}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    {editing === p.id && (
                      <form
                        className="grid gap-2 sm:grid-cols-3"
                        onSubmit={(e) => {
                          e.preventDefault()
                          const form = new FormData(e.currentTarget)
                          const nextPin = form.get("pin")
                          if (nextPin !== form.get("confirm"))
                            return toast.error("PINs do not match")
                          run(async () => {
                            await apiRequest("/auth/pos/devices/" + device.id, {
                              method: "POST",
                              token,
                              body: { userId: p.id, pin: nextPin },
                            })
                            toast.success("PIN saved")
                          })
                        }}
                      >
                        {["pin", "confirm"].map((field, i) => (
                          <Input
                            key={field}
                            type="password"
                            autoComplete="new-password"
                            required
                            inputMode="numeric"
                            pattern={"[0-9]{" + policy.digits + "}"}
                            maxLength={policy.digits}
                            name={field}
                            placeholder={
                              i ? "Confirm PIN" : policy.digits + "-digit PIN"
                            }
                          />
                        ))}
                        <Button type="submit" disabled={busy}>
                          Save PIN
                        </Button>
                      </form>
                    )}
                  </div>
                )
              })}
            </section>
          )}
        </>
      ) : null}

      <Dialog
        open={Boolean(pinFor)}
        onOpenChange={(open) => {
          if (!open) setPinFor(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unlock {pinFor?.name}</DialogTitle>
            <DialogDescription>
              Enter this waiter&apos;s {digits}-digit PIN.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-3" onSubmit={(event) => void unlock(event)}>
            <Input
              autoFocus
              required
              type="password"
              inputMode="numeric"
              autoComplete="off"
              minLength={digits}
              maxLength={digits}
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              aria-label="Waiter PIN"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPinFor(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                Unlock POS
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
