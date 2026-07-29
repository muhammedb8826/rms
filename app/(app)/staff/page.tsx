"use client"

import * as React from "react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Attendance, PayrollReport, Shift, User } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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

  const load = React.useCallback(async () => {
    try {
      const [users, shiftList, attendanceList, payrollReport] =
        await withAuth(async (token) =>
          Promise.all([
            api.users.list(token),
            api.staff.shifts(token),
            api.staff.attendance(token),
            api.staff.payroll(token, startOfMonthIso(), nowIso()),
          ])
        )
      setEmployees(users)
      setShifts(shiftList)
      setAttendance(attendanceList)
      setPayroll(payrollReport)
      setEmployeeId((current) => current || users[0]?.id || "")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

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
