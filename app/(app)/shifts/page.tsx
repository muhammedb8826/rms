"use client"

import * as React from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Shift, User } from "@/lib/api/types"
import { DesignHeading, DesignStatus, initials } from "@/components/design-ui"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/page"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

function groupShifts(shifts: Shift[]) {
  const groups = new Map<string, Shift[]>()
  for (const shift of shifts) {
    const start = new Date(shift.startTime)
    const end = new Date(shift.endTime)
    const key =
      start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
      " – " +
      end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    groups.set(key, [...(groups.get(key) || []), shift])
  }
  return [...groups.entries()]
}

export default function ShiftsPage() {
  const { withAuth } = useApi()
  const [shifts, setShifts] = React.useState<Shift[]>([])
  const [employees, setEmployees] = React.useState<User[]>([])
  const [open, setOpen] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [form, setForm] = React.useState({
    employeeId: "",
    startTime: "",
    endTime: "",
    notes: "",
  })

  const load = React.useCallback(async () => {
    try {
      const [rows, users] = await withAuth((token) =>
        Promise.all([api.staff.shifts(token), api.users.list(token)])
      )
      setShifts(rows)
      setEmployees(users.filter((user) => user.isActive))
      setForm((current) => ({
        ...current,
        employeeId: current.employeeId || users.find((u) => u.isActive)?.id || "",
      }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

  React.useEffect(() => {
    void load()
  }, [load])

  async function createShift(e: React.FormEvent) {
    e.preventDefault()
    if (!form.employeeId || !form.startTime || !form.endTime) {
      toast.error("Employee, start and end are required")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.staff.createShift(token, {
          employeeId: form.employeeId,
          startTime: new Date(form.startTime).toISOString(),
          endTime: new Date(form.endTime).toISOString(),
          notes: form.notes || undefined,
        })
      )
      toast.success("Shift scheduled")
      setOpen(false)
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  const groups = groupShifts(shifts)

  return (
    <div className="design-page">
      <DesignHeading
        title="Shift scheduling"
        description="Plan morning and evening coverage across work areas."
        actions={
          <button
            type="button"
            className="overview-link design-primary"
            onClick={() => setOpen(true)}
          >
            <Plus size={16} />
            Add shift
          </button>
        }
      />
      <div className="design-cols-equal">
        {groups.map(([label, rows]) => (
          <section key={label} className="design-panel">
            <header>
              <h2>Shift {label}</h2>
              <DesignStatus value="Active" />
            </header>
            <div className="p-5 space-y-3">
              <p className="text-sm text-muted-foreground">Assigned employees</p>
              {rows.map((shift) => (
                <div key={shift.id} className="flex items-center gap-3">
                  <span className="design-avatar">
                    {initials(shift.employee?.name || "Staff")}
                  </span>
                  <div>
                    <b>{shift.employee?.name || shift.employeeId}</b>
                    <p className="text-xs text-muted-foreground">
                      {new Date(shift.startTime).toLocaleString()} –{" "}
                      {new Date(shift.endTime).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
        {!groups.length && (
          <p className="design-empty">No shifts scheduled yet.</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={createShift}>
            <DialogHeader>
              <DialogTitle>Add shift</DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 py-4">
              <Field label="Employee">
                <select
                  className="h-10 w-full rounded-lg border bg-background px-3"
                  value={form.employeeId}
                  onChange={(e) =>
                    setForm({ ...form, employeeId: e.target.value })
                  }
                >
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Start">
                <Input
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(e) =>
                    setForm({ ...form, startTime: e.target.value })
                  }
                />
              </Field>
              <Field label="End">
                <Input
                  type="datetime-local"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                />
              </Field>
              <Field label="Notes">
                <Input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </Field>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy} className="design-primary">
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
