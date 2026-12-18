"use client"
import * as React from "react"
import Link from "next/link"
import { useAuth } from "@/components/auth-provider"
import { apiRequest } from "@/lib/api/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { Monitor, ShieldCheck, LockKeyhole } from "lucide-react"

type Device = { name: string; id: string; expiresAt: string; seats: string[] }
type Data = {
  people: { name: string; id: string; role: string }[]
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
export default function TerminalPage() {
  const { user, token, logout } = useAuth()
  const [data, set] = React.useState<Data>()
  const [current, select] = React.useState("")
  const [search, filter] = React.useState("")
  const [editing, edit] = React.useState("")
  const [busy, wait] = React.useState(false)
  const [error, fail] = React.useState("")
  const [local, remember] = React.useState("")
  const load = React.useCallback(async () => {
    if (!token) return
    const result = await apiRequest<Data>("/auth/pos/devices", { token })
    set(result)
    remember(sessionStorage.getItem("terminal.id") || "")
  }, [token])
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
  if (!user || !["manager", "owner"].includes(user.role))
    return (
      <p className="p-6">
        Sign in as a manager to authorize a shared terminal.
      </p>
    )
  if (!data) return <p className="p-6">{error || "Loading terminals..."}</p>
  const { devices, people, policy } = data
  const here = devices.find((d) => d.id === local)
  const device = devices.find((d) => d.id === current) || here || devices[0]
  const live = here?.id === device?.id && !!here
  const rows = people.filter((p) =>
    (p.name + " " + p.role + (p.role === "cashier" ? " reception" : ""))
      .toLowerCase()
      .includes(search.toLowerCase()),
  )
  return (
    <div className="design-page space-y-4">
      <div className="design-heading">
        <div>
          <h1>Shared terminals</h1>
          <p>Authorize this tab, assign PINs and lock it for staff.</p>
        </div>
        <Link className="underline" href="/settings#staff-config">
          Terminal settings
        </Link>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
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
              <strong>{here.name}</strong> &middot; Authorized until{" "}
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
                  { method: "POST", token, body: { name } },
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
          {policy.digits}-digit PIN &middot; Locks after {policy.timeout}s idle
          &middot; {policy.attempts} attempts &middot;{" "}
          {policy.shifts ? "Scheduled shifts only" : "All assigned staff"}
        </p>
        <p className="text-sm">
          Use the cashier role for reception. Set your own approval PIN for
          sensitive actions. PINs are specific to this terminal. Closing the tab
          requires authorization again.
        </p>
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
                              { method: "DELETE", token },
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
                      const pin = form.get("pin")
                      if (pin !== form.get("confirm"))
                        return toast.error("PINs do not match")
                      run(async () => {
                        await apiRequest("/auth/pos/devices/" + device.id, {
                          method: "POST",
                          token,
                          body: { userId: p.id, pin },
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
                    <Button type="submit" disabled={busy}>Save PIN</Button>
                  </form>
                )}
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}
