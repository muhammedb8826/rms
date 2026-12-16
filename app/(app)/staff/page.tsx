"use client"

import * as React from "react"
import {
  BadgeCheck,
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
  manager: "border-[#FF7900]/40 bg-[#FFF3E8] text-[#082B60]",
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

  const applyStaffData = React.useCallback(
    (
      users: User[],
      shiftList: Shift[],
      attendanceList: Attendance[],
      payrollReport: PayrollReport
    ) => {
      setEmployees(users)
      setShifts(shiftList)
      setAttendance(attendanceList)
      setPayroll(payrollReport)
      setEmployeeId((current) => current || users[0]?.id || "")
    },
    []
  )

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth(async (token) =>
        Promise.all([
          api.users.list(token),
          api.staff.shifts(token),
          api.staff.attendance(token),
          api.staff.payroll(token, startOfMonthIso(), nowIso()),
          api.permissions.catalog(token),
        ])
      )
      const [users, shiftList, attendanceList, payrollReport, permissions] =
        data
      applyStaffData(users, shiftList, attendanceList, payrollReport)
      setCatalog(permissions)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth, applyStaffData])

  React.useEffect(() => {
    let cancelled = false
    withAuth(async (token) =>
      Promise.all([
        api.users.list(token),
        api.staff.shifts(token),
        api.staff.attendance(token),
        api.staff.payroll(token, startOfMonthIso(), nowIso()),
        api.permissions.catalog(token),
      ])
    )
      .then((data) => {
        if (cancelled) return
        const [users, shiftList, attendanceList, payrollReport, permissions] =
          data
        applyStaffData(users, shiftList, attendanceList, payrollReport)
        setCatalog(permissions)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "Failed to load"
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [withAuth, applyStaffData])

  const catalogByModule = React.useMemo(() => {
    const groups = new Map<string, PermissionDefinition[]>()
    for (const perm of catalog) {
      const list = groups.get(perm.module) ?? []
      list.push(perm)
      groups.set(perm.module, list)
    }
    return [...groups.entries()]
  }, [catalog])

  async function togglePermission(
    emp: User,
    code: string,
    enabled: boolean
  ) {
    const current = new Set(emp.permissions ?? [])
    if (enabled) current.add(code)
    else current.delete(code)
    await patchUser(emp.id, { permissionCodes: [...current] })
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
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function patchUser(
    id: string,
    body: Parameters<typeof api.users.updatePermissions>[2]
  ) {
    try {
      await withAuth((token) => api.users.updatePermissions(token, id, body))
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed")
    }
  }

  async function createShift(e: React.FormEvent) {
    e.preventDefault()
    if (!employeeId || !startTime || !endTime) return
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
    <div className="relative flex flex-1 flex-col gap-5 overflow-auto p-4 lg:p-6">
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
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-[#061B3B] sm:text-3xl">
            Staff
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Manage team accounts, permissions, shifts, and month-to-date pay.
          </p>
        </div>

        <div className="q-surface flex flex-wrap items-center gap-3 p-3 sm:gap-4 sm:p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium tracking-wide text-[#082B60]/70 uppercase">
              Time clock
            </p>
            <p className="truncate text-sm font-medium text-[#061B3B]">
              {user?.name}
              <span className="ml-2 text-xs font-normal text-muted-foreground capitalize">
                · {user?.role}
              </span>
            </p>
          </div>
          {openAttendance ? (
            <Button
              disabled={busy}
              onClick={() => clockOut(openAttendance.id)}
              className="q-press gap-2 bg-[#082B60] text-white hover:bg-[#061B3B]"
            >
              <LogOut className="size-4" />
              Clock out
            </Button>
          ) : (
            <Button
              disabled={busy}
              onClick={clockIn}
              className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
            >
              <LogIn className="size-4" />
              Clock in
            </Button>
          )}
        </div>
      </header>

      <div className="q-fade-in relative grid gap-3 sm:grid-cols-3">
        <Metric
          label="Team members"
          value={String(employees.length)}
          hint={`${activeCount} active`}
          tone="navy"
        />
        <Metric
          label="Clocked in now"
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
            Time & payroll
          </TabsTrigger>
        </TabsList>

        <TabsContent value="team" className="mt-1 space-y-4">
          <section className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                Add team member
              </Button>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogContent className="max-w-md">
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
                          if (v)
                            setNewStaff((s) => ({ ...s, role: v as Role }))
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

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {employees.map((emp) => (
                <article
                  key={emp.id}
                  className="q-surface q-interactive flex flex-col gap-4 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#082B60_0%,#FF7900_140%)] text-sm font-semibold text-white shadow-sm">
                      {initials(emp.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-[#061B3B]">
                          {emp.name}
                        </p>
                        {emp.isActive ? (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/30 bg-emerald-50 text-[10px] text-emerald-800"
                          >
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Inactive
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {emp.email}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Role">
                      <Select
                        value={emp.role}
                        onValueChange={(v: string | null) => {
                          if (v) patchUser(emp.id, { role: v as Role })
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
                    <div className="space-y-2">
                      <Label className="text-[#082B60]">Rate</Label>
                      <div className="flex h-9 items-center rounded-lg border border-[#d7e3f2] bg-[#F4F7FB] px-3 text-sm font-medium tabular-nums text-[#061B3B]">
                        {money(emp.hourlyRate)}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          /hr
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`inline-flex w-fit rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${ROLE_TONE[emp.role]}`}
                  >
                    {ROLE_LABEL[emp.role]}
                  </div>

                  <div className="space-y-2 rounded-xl border border-[#d7e3f2] bg-[#F4F7FB] p-3">
                    <p className="text-[11px] font-medium tracking-wide text-[#082B60]/70 uppercase">
                      Permissions
                    </p>
                    <div className="max-h-48 space-y-3 overflow-y-auto pr-1">
                      {catalogByModule.map(([module, perms]) => (
                        <div key={module} className="space-y-1.5">
                          <p className="text-[10px] font-semibold tracking-wide text-[#082B60]/55 uppercase">
                            {module.replace(/_/g, " ")}
                          </p>
                          {perms.map((perm) => {
                            const checked =
                              emp.permissions?.includes(perm.code) ??
                              (perm.code === "cash.drawer"
                                ? emp.canAccessCashDrawer
                                : perm.code === "orders.void" ||
                                    perm.code === "payments.refund"
                                  ? emp.canVoidOrders
                                  : perm.code === "reports.sensitive"
                                    ? emp.canViewSensitiveReports
                                    : false)
                            return (
                              <label
                                key={perm.code}
                                className="flex items-start gap-2 text-xs"
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={(value) =>
                                    togglePermission(
                                      emp,
                                      perm.code,
                                      value === true
                                    )
                                  }
                                  className="mt-0.5"
                                />
                                <span className="leading-snug">
                                  <span className="font-medium text-[#061B3B]">
                                    {perm.name}
                                  </span>
                                  <span className="mt-0.5 block text-[10px] text-muted-foreground">
                                    {perm.code}
                                  </span>
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      ))}
                      {catalog.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Loading permission catalog…
                        </p>
                      ) : null}
                    </div>
                    <label className="flex items-center gap-2 border-t border-[#d7e3f2] pt-2 text-xs">
                      <Checkbox
                        checked={emp.isActive}
                        onCheckedChange={(checked) =>
                          patchUser(emp.id, { isActive: checked === true })
                        }
                      />
                      Account active
                    </label>
                  </div>
                </article>
              ))}
              {employees.length === 0 ? (
                <div className="q-surface col-span-full border-dashed px-4 py-12 text-center text-sm text-muted-foreground">
                  No staff yet — create the first account above.
                </div>
              ) : null}
            </div>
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
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <Field label="Employee" className="lg:col-span-2">
                <Select
                  value={employeeId || null}
                  onValueChange={(v: string | null) => setEmployeeId(v ?? "")}
                  items={employees.map((emp) => ({
                    value: emp.id,
                    label: `${emp.name} · ${ROLE_LABEL[emp.role]}`,
                  }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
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
            <div className="overflow-x-auto">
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
                        <div className="font-medium text-[#061B3B]">
                          {shift.employee?.name ?? shift.employeeId}
                        </div>
                        {shift.roleOverride ? (
                          <Badge
                            variant="outline"
                            className="mt-1 capitalize border-[#FF7900]/30 bg-[#FFF3E8] text-[#082B60]"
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
                          <p className="text-sm font-medium text-[#061B3B]">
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
                    <p className="font-heading text-2xl font-semibold text-[#061B3B]">
                      {money(payroll.totalGrossPay)}
                    </p>
                  </div>
                ) : null}
              </div>
              <div className="overflow-x-auto">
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
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell>{money(row.hourlyRate)}/hr</TableCell>
                        <TableCell>
                          {num(row.hoursWorked).toFixed(2)}
                        </TableCell>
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
      <p className="mt-1 font-heading text-2xl font-semibold text-[#061B3B]">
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
        <h2 className="font-heading text-base font-semibold text-[#061B3B]">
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
      <Label className="text-[#082B60]">{label}</Label>
      {children}
    </div>
  )
}
