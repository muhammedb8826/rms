"use client"
import * as React from "react"
import { apiRequest, resolveMediaUrl } from "@/lib/api/client"
import { persistAuth } from "@/lib/api/auth-storage"
import type { AuthResponse } from "@/lib/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
type Person = {
  id: string
  name: string
  avatarUrl?: string
  role: string
  approval: boolean
  locked: boolean
}
type Roster = { people: Person[]; name: string; digits: number }
function load() {
  return apiRequest<Roster>("/auth/pos/roster", {
    method: "POST",
    body: { key: sessionStorage.getItem("terminal.key") },
  })
}
export function WaiterPicker() {
  const [data, set] = React.useState<Roster>()
  const [person, select] = React.useState<Person>()
  const [busy, wait] = React.useState(false)
  const [error, fail] = React.useState("")
  const [search, filter] = React.useState("")
  React.useEffect(() => {
    if (!sessionStorage.getItem("terminal.key")) return
    load()
      .then(set)
      .catch((e) => fail(e.message))
  }, [])
  if (!data) return error ? <p role="alert">{error}</p> : null
  const people = data.people.filter(
    (p) => !p.approval && p.name.toLowerCase().includes(search.toLowerCase()),
  )
  async function unlock(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const pin = new FormData(form).get("pin")
    form.reset()
    wait(true)
    fail("")
    try {
      const res = await apiRequest<AuthResponse>("/auth/pos/unlock", {
        method: "POST",
        body: {
          userId: person?.id,
          key: sessionStorage.getItem("terminal.key"),
          pin,
        },
      })
      persistAuth(res.accessToken, res.user)
      location.replace(
        ["chef", "barista"].includes(res.user.role)
          ? "/kds"
          : res.user.role === "cashier"
            ? "/cashier"
            : "/pos",
      )
    } catch (e) {
      fail(e instanceof Error ? e.message : "Sign in failed")
      wait(false)
      load()
        .then(set)
        .catch(() => set(undefined))
    }
  }
  return (
    <div className="space-y-3 border-b pb-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{data.name}</h2>
        {person && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              select(undefined)
              fail("")
            }}
          >
            Change staff
          </Button>
        )}
      </div>
      {person ? (
        <form className="space-y-3" onSubmit={unlock}>
          <p>
            Welcome, <strong>{person.name}</strong>
          </p>
          <Input
            className="h-14 text-center text-xl tracking-[0.45em]"
            autoFocus
            required
            name="pin"
            type="password"
            aria-label="Staff PIN"
            autoComplete="off"
            inputMode="numeric"
            minLength={data.digits}
            maxLength={data.digits}
            pattern={"[0-9]{" + data.digits + "}"}
          />
          <Button
            type="submit"
            disabled={busy}
            className="h-12 w-full bg-orange-600 text-white hover:bg-orange-700"
          >
            Unlock with {data.digits}-digit PIN
          </Button>
        </form>
      ) : (
        <>
          {data.people.length > 6 && (
            <Input
              placeholder="Find your name"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          )}
          <div className="grid max-h-[45dvh] grid-cols-2 gap-2 overflow-y-auto">
            {people.map((p) => (
              <button
                key={p.id}
                disabled={p.locked}
                onClick={() => {
                  select(p)
                  fail("")
                }}
                className="flex min-w-0 flex-col items-center gap-1 rounded-xl border p-3 hover:border-orange-500 disabled:opacity-60"
              >
                {p.avatarUrl ? (
                  <img
                    className="size-12 rounded-full object-cover"
                    src={resolveMediaUrl(p.avatarUrl) || undefined}
                    alt=""
                  />
                ) : (
                  <span className="grid size-12 place-items-center rounded-full bg-orange-100 text-xl font-bold text-orange-800">
                    {p.name[0]}
                  </span>
                )}
                <strong className="max-w-full truncate">{p.name}</strong>
                <span className="text-xs capitalize">
                  {p.locked ? "Locked" : p.role}
                </span>
              </button>
            ))}
          </div>
          {!people.length && (
            <p className="text-sm">
              No matching profiles. Ask a manager to assign access.
            </p>
          )}
        </>
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
export function ApprovalDialog() {
  const ref = React.useRef<HTMLDialogElement>(null)
  const [data, set] = React.useState<Roster>()
  const [action, title] = React.useState("")
  const answer = React.useRef<((value: unknown) => void) | null>(null)
  React.useEffect(() => {
    function open(event: Event) {
      const { resolve, path } = (event as CustomEvent).detail
      if (answer.current) {
        resolve(null)
        return
      }
      answer.current = resolve
      title(
        path.endsWith("refund")
          ? "Refund"
          : path.endsWith("void") ||
              path.endsWith("status") ||
              path.includes("/items/")
            ? "Void or cancel"
            : "Discount",
      )
      set(undefined)
      ref.current?.showModal()
      load()
        .then(set)
        .catch(() => ref.current?.close())
    }
    window.addEventListener("manager-approval", open)
    return () => window.removeEventListener("manager-approval", open)
  }, [])
  const supervisors = data?.people.filter((p) => p.approval && !p.locked)
  return (
    <dialog
      ref={ref}
      className="fixed inset-0 m-auto w-[min(92vw,24rem)] rounded-2xl bg-card p-5 text-card-foreground backdrop:bg-black/50"
      onClose={() => {
        answer.current?.(null)
        answer.current = null
        set(undefined)
      }}
    >
      <h2 className="mb-4 text-lg font-bold">
        {action} &middot; Manager approval
      </h2>
      {!data ? (
        <p>Loading...</p>
      ) : supervisors?.length ? (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            const values = new FormData(e.currentTarget)
            answer.current?.({ id: values.get("id"), pin: values.get("pin") })
            answer.current = null
            ref.current?.close()
          }}
        >
          <select
            name="id"
            aria-label="Manager"
            className="h-12 rounded-lg border bg-background px-3"
          >
            {supervisors.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Input
            required
            autoFocus
            name="pin"
            placeholder="Manager PIN"
            type="password"
            autoComplete="off"
            inputMode="numeric"
            minLength={data.digits}
            maxLength={data.digits}
            pattern={"[0-9]{" + data.digits + "}"}
          />
          <Button type="submit">Approve</Button>
        </form>
      ) : (
        <p>A manager must set an approval PIN on this terminal first.</p>
      )}
      <Button
        className="mt-2 w-full"
        variant="outline"
        onClick={() => ref.current?.close()}
      >
        Cancel
      </Button>
    </dialog>
  )
}
