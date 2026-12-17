"use client"

import * as React from "react"
import {
  BadgeCheck,
  Search,
  Pencil,
  CalendarClock,
  Clock3,
  LogIn,
  LogOut,
  Plus,
  Shield,
  Users,
  Wallet,
} from "lucide-react"
import { toast } from "sonner"

import { PageToolbar } from "@/components/page"
import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  Attendance,
  PayrollReport,
  PermissionDefinition,
  Role,
  Shift,
  User,
} from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const ROLES: Role[] = [
  "owner",
  "manager",
  "cashier",
  "waiter",
  "chef",
  "barista",
]

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
  waiter: "Waiter",
  chef: "Chef",
  barista: "Barista",
}

const ROLE_TONE: Record<Role, string> = {
  owner: "border-[#082B60]/30 bg-[#082B60] text-white",
  manager: "border-[#FF7900]/40 bg-[#FFF3E8] text-foreground",
  cashier: "border-emerald-500/30 bg-emerald-50 text-emerald-800",
  waiter: "border-sky-500/30 bg-sky-50 text-sky-800",
  chef: "border-violet-500/30 bg-violet-50 text-violet-800",
  barista: "border-amber-500/30 bg-amber-50 text-amber-900",
}

function startOfMonthIso() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString()
}

function nowIso() {
  return new Date().toISOString()
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
}

export default function StaffPage() {
  const { user } = useAuth()
  const { withAuth } = useApi()
  const [employees, setEmployees] = React.useState<User[]>([])
  const [shifts, setShifts] = React.useState<Shift[]>([])
  const [attendance, setAttendance] = React.useState<Attendance[]>([])
  const [payroll, setPayroll] = React.useState<PayrollReport | null>(null)
  const [employeeId, setEmployeeId] = React.useState("")
  const [startTime, setStartTime] = React.useState("")
  const [endTime, setEndTime] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [tab, setTab] = React.useState("team")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [catalog, setCatalog] = React.useState<PermissionDefinition[]>([])
  const [newStaff, setNewStaff] = React.useState({
    name: "",
    email: "",
    password: "",
    role: "waiter" as Role,
    hourlyRate: "12",
  })

  const [query, setQuery] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState("all")
  const [status, setStatus] = React.useState("all")
  const [editing, setEditing] = React.useState<User | null>(null)
  const [accessQuery, setAccessQuery] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [failed, setFailed] = React.useState(false)
  const request = React.useRef(0)

  const load = React.useCallback(
    (signal?: AbortSignal) => {
      const id = ++request.current
      return withAuth((token) =>
        Promise.all([
          api.users.list(token),
          api.staff.shifts(token),
          api.staff.attendance(token),
          api.staff.payroll(token, startOfMonthIso(), nowIso()),
          api.permissions.catalog(token),
        ])
      )
        .then(([users, shifts, attendance, report, permissions]) => {
          if (signal?.aborted || id !== request.current) return
          setEmployees(users)
          setEmployeeId((id) =>
            users.some((emp) => emp.isActive && emp.id === id) ? id : ""
          )
          setShifts(shifts)
          setAttendance(attendance)
          setPayroll(report)
          setCatalog(permissions)
          setFailed(false)
        })
        .catch((error) => {
          if (signal?.aborted || id !== request.current) return
          setFailed(true)
          toast.error(
            error instanceof Error ? error.message : "Failed to load staff"
          )
        })
        .finally(() => {
          if (!signal?.aborted && id === request.current) setLoading(false)
        })
    },
    [withAuth]
  )

  React.useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const clockedIn = new Set(
    attendance.filter((a) => !a.clockOut).map((a) => a.employeeId)
  )
  const filtered = employees.filter(
    (emp) =>
      [emp.name, emp.email].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase())
      ) &&
      (roleFilter === "all" || emp.role === roleFilter) &&
      (status === "all" ||
        (status === "working"
          ? clockedIn.has(emp.id)
          : emp.isActive === (status === "active")))
  )
  const original = employees.find((emp) => emp.id === editing?.id)
  const roleChanged = editing?.role !== original?.role
  function resetFilters() {
    setQuery("")
    setRoleFilter("all")
    setStatus("all")
  }

  const catalogByModule = React.useMemo(() => {
    const groups = new Map<string, PermissionDefinition[]>()
    for (const perm of catalog) {
      if (
        ![perm.name, perm.code, perm.module].some((v) =>
          v.toLowerCase().includes(accessQuery.trim().toLowerCase())
        )
      )
        continue
      const list = groups.get(perm.module) ?? []
      list.push(perm)
      groups.set(perm.module, list)
    }
    return [...groups.entries()]
  }, [catalog, accessQuery])

  async function saveEmployee(event: React.FormEvent) {
    event.preventDefault()
    if (!editing || !original || busy) return
    setBusy(true)
    try {
      const permissionsChanged =
        !!editing.permissions &&
        (editing.permissions.length !== original.permissions?.length ||
          editing.permissions.some(
            (code) => !original.permissions?.includes(code)
          ))
      const updated = await withAuth((token) =>
        api.users.updatePermissions(token, editing.id, {
          ...(roleChanged
            ? { role: editing.role }
            : permissionsChanged
              ? { permissionCodes: editing.permissions }
              : {}),
          ...(editing.isActive !== original.isActive
            ? { isActive: editing.isActive }
            : {}),
          ...(Number(editing.hourlyRate) !== Number(original.hourlyRate)
            ? { hourlyRate: Number(editing.hourlyRate) }
            : {}),
        })
      )
      setEmployees((list) =>
        list.map((emp) => (emp.id === updated.id ? updated : emp))
      )
      setEditing(null)
      toast.success("Staff account updated")
      await load()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save changes"
      )
    } finally {
      setBusy(false)
    }
  }

  async function createStaff(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await withAuth((token) =>
        api.users.create(token, {
          name: newStaff.name,
          email: newStaff.email,
          password: newStaff.password,
          role: newStaff.role,
          hourlyRate: Number(newStaff.hourlyRate) || undefined,
        })
      )
      toast.success(`Created ${newStaff.name}`)
      setNewStaff({
        name: "",
        email: "",
        password: "",
        role: "waiter",
        hourlyRate: "12",
      })
      setCreateOpen(false)
      resetFilters()
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function createShift(e: React.FormEvent) {
    e.preventDefault()
    if (
      !employees.some((emp) => emp.isActive && emp.id === employeeId) ||
      !startTime ||
      !endTime
    )
      return toast.error("Select a staff member and both shift times")
    if (new Date(endTime) <= new Date(startTime))
      return toast.error("End time must be after start time")
    setBusy(true)
    try {
      await withAuth((token) =>
        api.staff.createShift(token, {
          employeeId,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          notes: notes || undefined,
        })
      )
      toast.success("Shift scheduled")
      setNotes("")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function clockIn() {
    const id = user?.id
    if (!id) return
    setBusy(true)
    try {
      await withAuth((token) => api.staff.clockIn(token, id))
      toast.success("Clocked in")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Clock-in failed")
    } finally {
      setBusy(false)
    }
  }

  async function clockOut(attendanceId: string) {
    setBusy(true)
    try {
      await withAuth((token) => api.staff.clockOut(token, attendanceId))
      toast.success("Clocked out")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Clock-out failed")
    } finally {
      setBusy(false)
    }
  }

  const openAttendance = attendance.find(
    (a) => a.employeeId === user?.id && !a.clockOut
  )
  const activeCount = employees.filter((e) => e.isActive).length
  const onShiftNow = attendance.filter((a) => !a.clockOut).length

  return (
    <div className="staff-page relative flex flex-col gap-5 p-4 lg:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_top,_rgba(255,121,0,0.12),_transparent_55%),radial-gradient(ellipse_at_20%_0%,_rgba(8,43,96,0.12),_transparent_45%)]"
      />

      <header className="q-slide-up relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#082B60]/10 bg-white/80 px-3 py-1 text-xs font-medium text-[#082B60] shadow-sm backdrop-blur">
            <Users className="size-3.5 text-[#FF7900]" />
            People & payroll
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Staff
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Manage team accounts, permissions, shifts, and month-to-date pay.
          </p>
        </div>

        <div className="q-surface flex flex-wrap items-center gap-3 p-3 sm:gap-4 sm:p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Time clock
            </p>
            <p className="truncate text-sm font-medium text-foreground">
              {user?.name}
              <span className="ml-2 text-xs font-normal text-muted-foreground capitalize">
                · {user?.role}
              </span>
            </p>
          </div>
          {openAttendance ? (
            <Button
              disabled={busy || loading || failed}
              onClick={() => clockOut(openAttendance.id)}
              className="q-press gap-2 bg-[#082B60] text-white hover:bg-[#061B3B]"
            >
              <LogOut className="size-4" />
              Clock out
            </Button>
          ) : (
            <Button
              disabled={busy || loading || failed}
              onClick={clockIn}
              className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
            >
              <LogIn className="size-4" />
              Clock in
            </Button>
          )}
        </div>
      </header>

      <div className="staff-metrics q-fade-in relative grid grid-cols-3 gap-3">
        <Metric
          label="Team"
          value={String(employees.length)}
          hint={`${activeCount} active`}
          tone="navy"
        />
        <Metric
          label="On duty"
          value={String(onShiftNow)}
          hint="Open attendance"
          tone="orange"
        />
        <Metric
          label="Payroll MTD"
          value={payroll ? money(payroll.totalGrossPay) : "—"}
          hint="Gross pay"
          tone="soft"
        />
      </div>

      {failed && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border bg-card p-3 text-sm"
        >
          Staff data could not be refreshed.
          <Button variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Tabs
        value={tab}
        onValueChange={(v: string | null) => {
          if (v) setTab(v)
        }}
        className="q-fade-in relative gap-4"
      >
        <TabsList
          variant="line"
          className="h-auto w-full flex-wrap justify-start gap-1 border-b border-[#d7e3f2] bg-transparent p-0"
        >
          <TabsTrigger
            value="team"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <Users className="size-4" />
            Team
          </TabsTrigger>
          <TabsTrigger
            value="schedule"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <CalendarClock className="size-4" />
            Schedule
          </TabsTrigger>
          <TabsTrigger
            value="payroll"
            className="h-10 gap-2 rounded-none px-3 data-active:text-[#082B60] data-active:after:bg-[#FF7900]"
          >
            <Wallet className="size-4" />
            Payroll
          </TabsTrigger>
        </TabsList>

        <TabsContent value="team" className="mt-1 space-y-4">
          <section className="space-y-3">
            <div className="staff-directory flex items-center justify-between gap-2">
              <SectionTitle
                icon={<Shield className="size-4" />}
                title="Directory"
                subtitle="Roles, rates, and access permissions."
                inline
              />
              <Button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
              >
                <Plus className="size-4" />
                Add member
              </Button>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogContent className="staff-editor max-w-md">
                <DialogHeader>
                  <DialogTitle>Add team member</DialogTitle>
                  <DialogDescription>
                    Create a login with role and hourly rate. They can sign in
                    right away.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={createStaff} className="grid gap-3">
                  <Field label="Name">
                    <Input
                      required
                      autoFocus
                      value={newStaff.name}
                      onChange={(e) =>
                        setNewStaff((s) => ({ ...s, name: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Email">
                    <Input
                      type="email"
                      required
                      value={newStaff.email}
                      onChange={(e) =>
                        setNewStaff((s) => ({ ...s, email: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Password">
                    <Input
                      type="password"
                      required
                      minLength={6}
                      value={newStaff.password}
                      onChange={(e) =>
                        setNewStaff((s) => ({
                          ...s,
                          password: e.target.value,
                        }))
                      }
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Role">
                      <Select
                        value={newStaff.role}
                        onValueChange={(v: string | null) => {
                          if (v) setNewStaff((s) => ({ ...s, role: v as Role }))
                        }}
                        items={ROLES.map((role) => ({
                          value: role,
                          label: ROLE_LABEL[role],
                        }))}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((role) => (
                            <SelectItem key={role} value={role}>
                              {ROLE_LABEL[role]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Hourly rate">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={newStaff.hourlyRate}
                        onChange={(e) =>
                          setNewStaff((s) => ({
                            ...s,
                            hourlyRate: e.target.value,
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <DialogFooter className="mt-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setCreateOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={busy}
                      className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                    >
                      Create account
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <PageToolbar
              search={{
                value: query,
                onChange: setQuery,
                placeholder: "Search name or email",
              }}
              filters={
                <>
                  <select
                    aria-label="Filter by role"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                  >
                    <option value="all">All roles</option>
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABEL[role]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="working">On duty</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </>
              }
            />
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span aria-live="polite">
                {loading
                  ? "Loading staff..."
                  : filtered.length + " of " + employees.length + " members"}
              </span>
              {(query || roleFilter !== "all" || status !== "all") && (
                <Button variant="ghost" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((emp) => (
                <article
                  key={emp.id}
                  className="staff-member q-surface space-y-3 p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#132740] font-bold text-white">
                      {initials(emp.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-semibold">{emp.name}</h3>
                      <p className="break-all text-xs text-muted-foreground">
                        {emp.email}
                      </p>
                    </div>
                    <Button
                      aria-label={"Edit " + emp.name}
                      variant="outline"
                      onClick={() => {
                        setEditing(emp)
                        setAccessQuery("")
                      }}
                    >
                      <Pencil className="size-4" /> Edit
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
                    <Badge className={ROLE_TONE[emp.role]}>
                      {ROLE_LABEL[emp.role]}
                    </Badge>
                    <span>
                      {!emp.isActive
                        ? "Inactive"
                        : clockedIn.has(emp.id)
                          ? "On duty"
                          : "Active"}
                    </span>
                    <strong className="ml-auto">
                      {money(emp.hourlyRate)}/hr
                    </strong>
                  </div>
                </article>
              ))}
              {!loading && !failed && !filtered.length && (
                <p className="q-surface col-span-full p-6 text-center text-sm">
                  {employees.length
                    ? "No matching staff. Try another name or filter."
                    : "Add a member to start your team."}
                </p>
              )}
            </div>
            <Dialog
              open={!!editing}
              onOpenChange={(open) => {
                if (!open && !busy) setEditing(null)
              }}
            >
              {editing && (
                <DialogContent className="staff-editor">
                  <DialogHeader>
                    <DialogTitle>Edit {editing.name}</DialogTitle>
                    <DialogDescription>{editing.email}</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={saveEmployee} className="space-y-4">
                    <fieldset disabled={busy} className="min-w-0 space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-2">
                          Role
                          <select
                            className="block w-full"
                            value={editing.role}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                role: e.target.value as Role,
                              })
                            }
                          >
                            {ROLES.map((role) => (
                              <option key={role} value={role}>
                                {ROLE_LABEL[role]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-2">
                          ETB per hour
                          <Input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={editing.hourlyRate}
                            onChange={(e) =>
                              setEditing({
                                ...editing,
                                hourlyRate: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <label className="flex items-center gap-3 rounded-xl border p-3">
                        <Checkbox
                          checked={editing.isActive}
                          onCheckedChange={(checked) =>
                            setEditing({ ...editing, isActive: !!checked })
                          }
                        />
                        Account active
                      </label>
                      {roleChanged ? (
                        <p className="rounded-xl bg-muted p-3 text-sm">
                          Saving a new role replaces custom permissions with the
                          defaults for {ROLE_LABEL[editing.role]}. Reopen this
                          account to customize them.
                        </p>
                      ) : editing.role === "owner" ? (
                        <p>Owners always have full access.</p>
                      ) : (
                        <div className="space-y-2">
                          <h3 className="font-semibold">Permissions</h3>
                          {!editing.permissions?.length && (
                            <p className="text-sm text-muted-foreground">
                              With no overrides selected, this account uses the
                              default permissions for its role.
                            </p>
                          )}
                          <div className="relative">
                            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                            <Input
                              type="search"
                              aria-label="Find permissions"
                              placeholder="Find permissions"
                              className="pl-9"
                              value={accessQuery}
                              onChange={(e) => setAccessQuery(e.target.value)}
                            />
                          </div>
                          {catalogByModule.map(([module, perms]) => (
                            <details
                              className="rounded-xl border px-3"
                              key={module}
                              open={accessQuery.trim() ? true : undefined}
                            >
                              <summary className="cursor-pointer py-3 font-medium capitalize">
                                {module.replaceAll("_", " ")} -{" "}
                                {
                                  perms.filter((p) =>
                                    editing.permissions?.includes(p.code)
                                  ).length
                                }
                                /{perms.length}
                              </summary>
                              {perms.map((perm) => (
                                <label
                                  className="flex items-center gap-3 border-t py-3"
                                  key={perm.code}
                                >
                                  <Checkbox
                                    checked={
                                      !!editing.permissions?.includes(perm.code)
                                    }
                                    onCheckedChange={(checked) => {
                                      const codes = new Set(editing.permissions)
                                      if (checked) codes.add(perm.code)
                                      else codes.delete(perm.code)
                                      setEditing({
                                        ...editing,
                                        permissions: [...codes],
                                      })
                                    }}
                                  />
                                  {perm.name}
                                </label>
                              ))}
                            </details>
                          ))}
                          {!catalogByModule.length && (
                            <p>No permissions found.</p>
                          )}
                        </div>
                      )}
                    </fieldset>
                    <DialogFooter className="sticky bottom-0 bg-popover py-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setEditing(null)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={busy}>
                        {busy ? "Saving..." : "Save changes"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              )}
            </Dialog>
          </section>
        </TabsContent>

        <TabsContent value="schedule" className="mt-1 space-y-4">
          <section className="q-surface space-y-5 p-5 sm:p-6">
            <SectionTitle
              icon={<CalendarClock className="size-4" />}
              title="Schedule a shift"
              subtitle="Assign coverage for service periods."
            />
            <form
              onSubmit={createShift}
              className="shift-form grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <Field label="Employee" className="lg:col-span-2">
                <Select
                  value={employeeId || null}
                  onValueChange={(v: string | null) => setEmployeeId(v ?? "")}
                  items={employees
                    .filter((emp) => emp.isActive)
                    .map((emp) => ({
                      value: emp.id,
                      label: `${emp.name} · ${ROLE_LABEL[emp.role]}`,
                    }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees
                      .filter((emp) => emp.isActive)
                      .map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.name} · {ROLE_LABEL[emp.role]}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Start">
                <Input
                  type="datetime-local"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </Field>
              <Field label="End">
                <Input
                  type="datetime-local"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </Field>
              <Field label="Notes" className="sm:col-span-2 lg:col-span-3">
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Dinner rush, patio, bar…"
                />
              </Field>
              <div className="flex items-end">
                <Button
                  type="submit"
                  disabled={busy}
                  className="q-press h-9 w-full bg-[#082B60] text-white hover:bg-[#061B3B]"
                >
                  Add shift
                </Button>
              </div>
            </form>
          </section>

          <section className="q-surface overflow-hidden">
            <div className="border-b border-[#d7e3f2] px-5 py-4">
              <SectionTitle
                icon={<BadgeCheck className="size-4" />}
                title="Shifts"
                subtitle="Upcoming and recent assignments."
                inline
              />
            </div>
            <div className="staff-records shift-records overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Employee</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shifts.map((shift) => (
                    <TableRow key={shift.id} className="hover:bg-[#FFF3E8]/50">
                      <TableCell>
                        <div className="font-medium text-foreground">
                          {shift.employee?.name ?? shift.employeeId}
                        </div>
                        {shift.roleOverride ? (
                          <Badge
                            variant="outline"
                            className="mt-1 capitalize border-[#FF7900]/30 bg-[#FFF3E8] text-foreground"
                          >
                            {shift.roleOverride}
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(shift.startTime).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(shift.endTime).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {shift.notes || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                  {shifts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="py-10 text-center text-muted-foreground"
                      >
                        No shifts scheduled yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="payroll" className="mt-1 space-y-4">
          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
            <section className="q-surface space-y-4 p-5 sm:p-6">
              <SectionTitle
                icon={<Clock3 className="size-4" />}
                title="Live attendance"
                subtitle="Who is currently on the clock."
              />
              <ul className="space-y-2">
                {attendance
                  .filter((a) => !a.clockOut)
                  .map((a) => {
                    const emp = employees.find((e) => e.id === a.employeeId)
                    return (
                      <li
                        key={a.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-50/80 px-3 py-2.5"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {emp?.name ?? a.employeeId}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Since {new Date(a.clockIn).toLocaleTimeString()}
                          </p>
                        </div>
                        <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                      </li>
                    )
                  })}
                {attendance.filter((a) => !a.clockOut).length === 0 ? (
                  <li className="rounded-xl border border-dashed border-[#082B60]/20 px-4 py-8 text-center text-sm text-muted-foreground">
                    Nobody clocked in right now.
                  </li>
                ) : null}
              </ul>
            </section>

            <section className="q-surface overflow-hidden">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#d7e3f2] bg-[linear-gradient(135deg,#EFF5FC_0%,#FFF3E8_100%)] px-5 py-4">
                <SectionTitle
                  icon={<Wallet className="size-4" />}
                  title="Payroll · month to date"
                  subtitle="Gross pay from recorded hours."
                  inline
                />
                {payroll ? (
                  <div className="text-right">
                    <p className="text-[11px] font-medium tracking-wide text-[#082B60]/70 uppercase">
                      Total gross
                    </p>
                    <p className="font-heading text-2xl font-semibold text-foreground">
                      {money(payroll.totalGrossPay)}
                    </p>
                  </div>
                ) : null}
              </div>
              <div className="staff-records pay-records overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Employee</TableHead>
                      <TableHead>Rate</TableHead>
                      <TableHead>Hours</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payroll?.employees.map((row) => (
                      <TableRow
                        key={row.employeeId}
                        className="hover:bg-[#FFF3E8]/50"
                      >
                        <TableCell className="font-medium">
                          {row.name}
                        </TableCell>
                        <TableCell>{money(row.hourlyRate)}/hr</TableCell>
                        <TableCell>{num(row.hoursWorked).toFixed(2)}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-[#FF7900]">
                          {money(row.grossPay)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {!payroll || payroll.employees.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="py-10 text-center text-muted-foreground"
                        >
                          No payroll data yet.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </div>
            </section>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint: string
  tone: "navy" | "orange" | "soft"
}) {
  const border =
    tone === "navy"
      ? "border-l-[#082B60]"
      : tone === "orange"
        ? "border-l-[#FF7900]"
        : "border-l-[#3b82f6]"
  return (
    <div className={`q-surface border-l-4 p-4 ${border}`}>
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

function SectionTitle({
  icon,
  title,
  subtitle,
  inline,
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
  inline?: boolean
}) {
  return (
    <div className={`flex gap-3 ${inline ? "" : ""}`}>
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#082B60] text-white shadow-sm">
        {icon}
      </div>
      <div>
        <h2 className="font-heading text-base font-semibold text-foreground">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  )
}

function Field({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Label className="text-foreground">{label}</Label>
      {children}
    </div>
  )
}
