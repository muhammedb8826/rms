"use client"

import * as React from "react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Attendance, PayrollReport, Role, Shift, User } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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

function startOfMonthIso() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString()
}

function nowIso() {
  return new Date().toISOString()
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
        ])
      )
      applyStaffData(...data)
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
      ])
    )
      .then((data) => {
        if (!cancelled) applyStaffData(...data)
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

  return (
    <div className="flex flex-col gap-8 p-4 lg:p-6">
      <section className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
        <div className="flex-1">
          <p className="font-medium">Time clock</p>
          <p className="text-sm text-muted-foreground">
            Signed in as {user?.name}
          </p>
        </div>
        {openAttendance ? (
          <Button disabled={busy} onClick={() => clockOut(openAttendance.id)}>
            Clock out
          </Button>
        ) : (
          <Button disabled={busy} onClick={clockIn}>
            Clock in
          </Button>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Create staff account</h2>
        <form
          onSubmit={createStaff}
          className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="space-y-1">
            <Label>Name</Label>
            <Input
              required
              value={newStaff.name}
              onChange={(e) =>
                setNewStaff((s) => ({ ...s, name: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Email</Label>
            <Input
              type="email"
              required
              value={newStaff.email}
              onChange={(e) =>
                setNewStaff((s) => ({ ...s, email: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Password</Label>
            <Input
              type="password"
              required
              minLength={6}
              value={newStaff.password}
              onChange={(e) =>
                setNewStaff((s) => ({ ...s, password: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Role</Label>
            <Select
              value={newStaff.role}
              onValueChange={(v) => {
                if (v) setNewStaff((s) => ({ ...s, role: v as Role }))
              }}
              items={ROLES.map((role) => ({ value: role, label: role }))}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Hourly rate</Label>
            <Input
              type="number"
              step="0.01"
              value={newStaff.hourlyRate}
              onChange={(e) =>
                setNewStaff((s) => ({ ...s, hourlyRate: e.target.value }))
              }
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={busy} className="w-full">
              Create account
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Team</h2>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.map((emp) => (
                <TableRow key={emp.id}>
                  <TableCell>
                    <div className="font-medium">{emp.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {emp.email}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={emp.role}
                      onValueChange={(v) => {
                        if (v) patchUser(emp.id, { role: v as Role })
                      }}
                      items={ROLES.map((role) => ({
                        value: role,
                        label: role,
                      }))}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {money(emp.hourlyRate)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-2 text-xs">
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={emp.canAccessCashDrawer}
                          onCheckedChange={(checked) =>
                            patchUser(emp.id, {
                              canAccessCashDrawer: checked === true,
                            })
                          }
                        />
                        Cash drawer
                      </label>
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={emp.canVoidOrders}
                          onCheckedChange={(checked) =>
                            patchUser(emp.id, {
                              canVoidOrders: checked === true,
                            })
                          }
                        />
                        Void orders
                      </label>
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={emp.canViewSensitiveReports}
                          onCheckedChange={(checked) =>
                            patchUser(emp.id, {
                              canViewSensitiveReports: checked === true,
                            })
                          }
                        />
                        Sensitive reports
                      </label>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Checkbox
                      checked={emp.isActive}
                      onCheckedChange={(checked) =>
                        patchUser(emp.id, { isActive: checked === true })
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
              {employees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    No staff yet
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Schedule shift</h2>
        <form
          onSubmit={createShift}
          className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1">
            <Label>Employee</Label>
            <Select
              value={employeeId || null}
              onValueChange={(v) => setEmployeeId(v ?? "")}
              items={employees.map((emp) => ({
                value: emp.id,
                label: `${emp.name} · ${emp.role}`,
              }))}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select employee" />
              </SelectTrigger>
              <SelectContent>
                {employees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.name} · {emp.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Start</Label>
            <Input
              type="datetime-local"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>End</Label>
            <Input
              type="datetime-local"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dinner rush"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={busy}>
              Add shift
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Upcoming / recent shifts</h2>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Start</TableHead>
                <TableHead>End</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shifts.map((shift) => (
                <TableRow key={shift.id}>
                  <TableCell>
                    {shift.employee?.name ?? shift.employeeId}
                    {shift.roleOverride ? (
                      <Badge variant="outline" className="ml-2 capitalize">
                        {shift.roleOverride}
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {new Date(shift.startTime).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    {new Date(shift.endTime).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {shift.notes || "—"}
                  </TableCell>
                </TableRow>
              ))}
              {shifts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground">
                    No shifts scheduled
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Payroll (month to date)</h2>
        {payroll ? (
          <>
            <p className="text-sm text-muted-foreground">
              Total gross {money(payroll.totalGrossPay)}
            </p>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Rate</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payroll.employees.map((row) => (
                    <TableRow key={row.employeeId}>
                      <TableCell>{row.name}</TableCell>
                      <TableCell>{money(row.hourlyRate)}/hr</TableCell>
                      <TableCell>{num(row.hoursWorked).toFixed(2)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(row.grossPay)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No payroll data.</p>
        )}
      </section>
    </div>
  )
}
