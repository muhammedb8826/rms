"use client"

import * as React from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { apiRequest } from "@/lib/api/client"
import { clearAuth, persistAuth, getStoredUser } from "@/lib/api/auth-storage"
import type { AuthResponse } from "@/lib/api/types"

type Seat = { userId: string; name: string; key: string; expiresAt: string }
const rosterKey = "pos.waiters"

function roster(): Seat[] {
  const seats: Seat[] = JSON.parse(sessionStorage.getItem(rosterKey) || "[]")
  return seats.filter((s) => Date.parse(s.expiresAt) > Date.now())
}

function PinInput() {
  return (
    <Input
      aria-label="Six-digit PIN"
      name="pin"
      type="password"
      autoComplete="off"
      placeholder="6-digit PIN"
      inputMode="numeric"
      pattern="[0-9]{6}"
      maxLength={6}
      required
    />
  )
}

export function WaiterSwitch({
  token,
  disabled,
  name,
}: {
  token: string
  disabled: boolean
  name: string
}) {
  const [editing, setEditing] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  async function enroll(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setSaving(true)
    try {
      const seat = await apiRequest<Seat>("/auth/pos/enroll", {
        method: "POST",
        token,
        body,
      })
      const others = roster().filter((s) => s.userId !== seat.userId)
      const user = getStoredUser()
      if (!user || user.id !== seat.userId) throw new Error("Sign in again")
      clearAuth()
      sessionStorage.setItem(rosterKey, JSON.stringify([...others, seat]))
      persistAuth(token, user)
      setEditing(false)
      toast.success("PIN enabled for 12 hours in this tab")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not enable PIN")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-auto text-sm">{name}</strong>
        <Button
          variant="outline"
          disabled={saving || disabled}
          onClick={() => setEditing(!editing)}
        >
          {editing ? "Cancel" : "Set PIN"}
        </Button>
        <Button
          disabled={saving || disabled}
          onClick={() => {
            clearAuth()
            window.location.replace("/login")
          }}
        >
          Switch waiter
        </Button>
      </div>
      {editing && (
        <form onSubmit={enroll} className="mt-3 grid gap-2 sm:grid-cols-2">
          
          <PinInput />
          <Button type="submit" disabled={saving || disabled}>
            Enable for 12 hours
          </Button>
        </form>
      )}
    </div>
  )
}

export function WaiterPicker({
  terminal = false,
}: { terminal?: boolean } = {}) {
  const [seats, setSeats] = React.useState<Seat[]>([])
  const [selected, select] = React.useState<Seat>()
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => {
    setSeats(roster())
  }, [])

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || busy) return
    const form = event.currentTarget
    const pin = new FormData(form).get("pin")
    form.reset()
    setBusy(true)
    try {
      const { userId, key } = selected
      const res = await apiRequest<AuthResponse>("/auth/pos/unlock", {
        method: "POST",
        body: { userId, key, pin },
      })
      persistAuth(res.accessToken, res.user)
      window.location.replace("/pos")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not sign in")
      setBusy(false)
    }
  }

  if (!seats.length)
    return terminal ? (
      <p className="config-info">
        No waiters enrolled in this tab. Sign in as a waiter and set a six-digit
        PIN to start a shared shift.
      </p>
    ) : null
  return (
    <section className="mb-5 space-y-3 border-b pb-5">
      <h2 className="font-semibold">Choose a waiter</h2>
      <div className={terminal ? "terminal-seats" : "grid grid-cols-2 gap-2"}>
        {seats.map((s) => (
          <Button
            key={s.userId}
            type="button"
            disabled={busy}
            variant={selected === s ? "default" : "outline"}
            onClick={() => select(s)}
          >
            {terminal && (
              <span>
                {s.name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </span>
            )}
            {s.name}
          </Button>
        ))}
      </div>
      {selected && (
        <form
          key={selected.userId}
          onSubmit={unlock}
          className="mx-auto flex max-w-md gap-2"
        >
          <PinInput />
          <Button type="submit" disabled={busy}>
            Open POS
          </Button>
        </form>
      )}
    </section>
  )
}
