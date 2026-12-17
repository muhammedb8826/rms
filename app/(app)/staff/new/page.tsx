"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  LayoutGridIcon,
  PlusIcon,
  ShieldIcon,
  UserIcon,
} from "lucide-react"
import { toast } from "sonner"

import { MediaImageField } from "@/components/media-image-field"
import { MenuItemImage } from "@/components/menu-item-image"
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
import { Textarea } from "@/components/ui/textarea"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  EmploymentType,
  PermissionDefinition,
  RestaurantTable,
  Role,
} from "@/lib/api/types"
import { cn } from "@/lib/utils"

const STEPS = [
  { id: "personal", label: "Personal details" },
  { id: "employment", label: "Employment" },
  { id: "access", label: "System access" },
  { id: "assignments", label: "Assignments" },
  { id: "review", label: "Review" },
] as const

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

const EMPLOYMENT_TYPES: { value: EmploymentType; label: string }[] = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "temporary", label: "Temporary" },
]

function Field({
  label,
  required,
  children,
  className,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <label className={cn("grid gap-1.5 text-sm", className)}>
      <span className="font-medium text-[#082B60]">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </span>
      {children}
    </label>
  )
}

function defaultShiftStart() {
  const d = new Date()
  d.setHours(7, 0, 0, 0)
  if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1)
  return toLocalInput(d)
}

function defaultShiftEnd(startLocal: string) {
  const d = new Date(startLocal)
  if (Number.isNaN(d.getTime())) return ""
  d.setHours(d.getHours() + 8)
  return toLocalInput(d)
}

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toIso(local: string) {
  const d = new Date(local)
  return d.toISOString()
}

export default function AddEmployeePage() {
  const router = useRouter()
  const { withAuth } = useApi()
  const [step, setStep] = React.useState(0)
  const [busy, setBusy] = React.useState(false)
  const [catalog, setCatalog] = React.useState<PermissionDefinition[]>([])
  const [tables, setTables] = React.useState<RestaurantTable[]>([])
  const [scheduleShift, setScheduleShift] = React.useState(true)
  const [showPassword, setShowPassword] = React.useState(false)

  const [form, setForm] = React.useState({
    name: "",
    phone: "",
    email: "",
    avatarUrl: "",
    address: "",
    hireDate: new Date().toISOString().slice(0, 10),
    employmentType: "full_time" as EmploymentType,
    notes: "",
    password: "",
    role: "waiter" as Role,
    permissionCodes: [] as string[],
    assignedTableIds: [] as string[],
    shiftStart: defaultShiftStart(),
    shiftEnd: defaultShiftEnd(defaultShiftStart()),
    shiftNotes: "",
  })

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [perms, floor] = await withAuth((token) =>
          Promise.all([
            api.permissions.catalog(token),
            api.tables.list(token),
          ])
        )
        if (cancelled) return
        setCatalog(perms)
        setTables(floor)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to load")
      }
    })()
    return () => {
      cancelled = true
    }
  }, [withAuth])

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const roles = await withAuth((token) => api.permissions.roles(token))
        if (cancelled) return
        const match = roles.find((r) => r.role === form.role)
        if (match) {
          setForm((f) => ({ ...f, permissionCodes: match.permissions }))
        }
      } catch {
        // keep current codes
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when role changes
  }, [form.role, withAuth])

  const catalogByModule = React.useMemo(() => {
    const groups = new Map<string, PermissionDefinition[]>()
    for (const perm of catalog) {
      const list = groups.get(perm.module) ?? []
      list.push(perm)
      groups.set(perm.module, list)
    }
    return [...groups.entries()]
  }, [catalog])

  function patch<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function validateStep(index: number) {
    if (index === 0) {
      if (!form.name.trim()) return "Enter a full name"
      if (!form.email.trim()) return "Enter an email"
    }
    if (index === 2) {
      if (form.password.length < 6) return "Password must be at least 6 characters"
    }
    if (index === 3 && scheduleShift) {
      if (!form.shiftStart || !form.shiftEnd) return "Set shift start and end"
      if (new Date(form.shiftEnd) <= new Date(form.shiftStart)) {
        return "Shift end must be after start"
      }
    }
    return null
  }

  function goNext() {
    const error = validateStep(step)
    if (error) {
      toast.error(error)
      return
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 0))
  }

  async function submit() {
    for (let i = 0; i < STEPS.length - 1; i++) {
      const error = validateStep(i)
      if (error) {
        setStep(i)
        toast.error(error)
        return
      }
    }
    setBusy(true)
    try {
      const created = await withAuth((token) =>
        api.users.create(token, {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          phone: form.phone.trim() || undefined,
          avatarUrl: form.avatarUrl.trim() || undefined,
          address: form.address.trim() || undefined,
          hireDate: form.hireDate || undefined,
          employmentType: form.employmentType,
          notes: form.notes.trim() || undefined,
          assignedTableIds: form.assignedTableIds.length
            ? form.assignedTableIds
            : undefined,
          permissionCodes:
            form.role === "owner" ? undefined : form.permissionCodes,
          firstShift: scheduleShift
            ? {
                startTime: toIso(form.shiftStart),
                endTime: toIso(form.shiftEnd),
                notes: form.shiftNotes.trim() || undefined,
              }
            : undefined,
        })
      )
      toast.success(`Created ${created.name}`)
      router.push("/staff")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  const displayName = form.name.trim() || "New employee"
  const employmentLabel =
    EMPLOYMENT_TYPES.find((t) => t.value === form.employmentType)?.label ??
    form.employmentType

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#F3F4F6] dark:bg-transparent">
      <div className="border-b border-[#d7e3f2] bg-white px-4 py-4 sm:px-6 dark:bg-card">
        <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/staff" className="hover:text-[#FF7900]">
            Staff
          </Link>
          <span>/</span>
          <span className="text-foreground">Add employee</span>
        </div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#061B3B]">
          Add employee
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a staff profile and configure access.
        </p>

        <ol className="mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
          {STEPS.map((s, i) => {
            const done = i < step
            const active = i === step
            return (
              <li key={s.id} className="flex items-center gap-2">
                {i > 0 ? (
                  <span className="hidden h-px w-6 bg-[#d7e3f2] sm:block" />
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (i <= step) setStep(i)
                  }}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-1 py-0.5 text-left text-xs font-semibold sm:text-sm",
                    active && "text-[#FF7900]",
                    done && "text-[#082B60]",
                    !active && !done && "text-muted-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full text-xs font-bold",
                      active && "bg-[#FF7900] text-white",
                      done && "bg-emerald-500 text-white",
                      !active && !done && "bg-[#E5E7EB] text-[#6B7280]"
                    )}
                  >
                    {done ? <CheckIcon className="size-3.5" /> : i + 1}
                  </span>
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-4 p-4 pb-28 lg:grid-cols-[minmax(0,1fr)_300px] lg:p-6 lg:pb-28">
        <div className="space-y-4 rounded-2xl border border-[#d7e3f2] bg-white p-4 sm:p-6 dark:bg-card">
          {step === 0 ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#061B3B]">
                  Personal details
                </h2>
                <p className="text-sm text-muted-foreground">
                  Basic identity for this team member.
                </p>
              </div>
              <div className="max-w-xs">
                <MediaImageField
                  label="Photo"
                  value={form.avatarUrl}
                  alt={displayName}
                  onChange={(avatarUrl) => patch("avatarUrl", avatarUrl)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" required className="sm:col-span-2">
                  <Input
                    value={form.name}
                    onChange={(e) => patch("name", e.target.value)}
                    placeholder="Hana Tesfaye"
                    autoFocus
                  />
                </Field>
                <Field label="Phone number">
                  <Input
                    value={form.phone}
                    onChange={(e) => patch("phone", e.target.value)}
                    placeholder="+251 9XX XXX XXX"
                  />
                </Field>
                <Field label="Email address" required>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => patch("email", e.target.value)}
                    placeholder="name@restaurant.com"
                  />
                </Field>
                <Field label="Address" className="sm:col-span-2">
                  <Textarea
                    value={form.address}
                    onChange={(e) => patch("address", e.target.value)}
                    placeholder="e.g., Kebele 03, Bishoftu, Ethiopia"
                    className="min-h-20"
                  />
                </Field>
              </div>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#061B3B]">
                  Employment
                </h2>
                <p className="text-sm text-muted-foreground">
                  Hire details for this account. Pay is not configured here.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Employee code">
                  <Input value="Auto-generated on create" disabled />
                </Field>
                <Field label="Hire date">
                  <Input
                    type="date"
                    value={form.hireDate}
                    onChange={(e) => patch("hireDate", e.target.value)}
                  />
                </Field>
                <Field label="Employment type">
                  <Select
                    value={form.employmentType}
                    onValueChange={(v: string | null) => {
                      if (v) patch("employmentType", v as EmploymentType)
                    }}
                    items={EMPLOYMENT_TYPES}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EMPLOYMENT_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Notes" className="sm:col-span-2">
                  <Textarea
                    value={form.notes}
                    onChange={(e) => patch("notes", e.target.value)}
                    maxLength={500}
                    placeholder="Optional employment notes"
                    className="min-h-24"
                  />
                  <span className="text-xs text-muted-foreground">
                    {form.notes.length}/500
                  </span>
                </Field>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#061B3B]">
                  System access
                </h2>
                <p className="text-sm text-muted-foreground">
                  Login credentials, role, and permissions.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Password" required>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      minLength={6}
                      value={form.password}
                      onChange={(e) => patch("password", e.target.value)}
                      placeholder="At least 6 characters"
                      className="pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOffIcon className="size-4" />
                      ) : (
                        <EyeIcon className="size-4" />
                      )}
                    </button>
                  </div>
                </Field>
                <Field label="Role" required>
                  <Select
                    value={form.role}
                    onValueChange={(v: string | null) => {
                      if (v) patch("role", v as Role)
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
              </div>
              {form.role === "owner" ? (
                <p className="rounded-xl bg-muted px-3 py-2 text-sm">
                  Owners always receive full access.
                </p>
              ) : (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#082B60]">
                    Permissions
                  </h3>
                  {catalogByModule.map(([module, perms]) => (
                    <div
                      key={module}
                      className="rounded-xl border border-[#d7e3f2] p-3"
                    >
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {module}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {perms.map((perm) => {
                          const checked = form.permissionCodes.includes(
                            perm.code
                          )
                          return (
                            <label
                              key={perm.id}
                              className="flex items-start gap-2 text-sm"
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(value) => {
                                  setForm((f) => ({
                                    ...f,
                                    permissionCodes: value
                                      ? [...f.permissionCodes, perm.code]
                                      : f.permissionCodes.filter(
                                          (c) => c !== perm.code
                                        ),
                                  }))
                                }}
                              />
                              <span>
                                <span className="font-medium">{perm.name}</span>
                                <span className="block text-xs text-muted-foreground">
                                  {perm.code}
                                </span>
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {step === 3 ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#061B3B]">
                  Assignments
                </h2>
                <p className="text-sm text-muted-foreground">
                  Optional first shift and table coverage.
                </p>
              </div>

              <div className="rounded-xl border border-[#d7e3f2] bg-[#FFF8F1] px-3 py-2 text-sm text-[#082B60]">
                Role <strong>{ROLE_LABEL[form.role]}</strong> — permissions were
                set in the previous step.
              </div>

              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={scheduleShift}
                  onCheckedChange={(v) => setScheduleShift(!!v)}
                />
                Schedule first shift
              </label>

              {scheduleShift ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Shift start" required>
                    <Input
                      type="datetime-local"
                      value={form.shiftStart}
                      onChange={(e) => {
                        patch("shiftStart", e.target.value)
                        if (
                          !form.shiftEnd ||
                          new Date(form.shiftEnd) <= new Date(e.target.value)
                        ) {
                          patch("shiftEnd", defaultShiftEnd(e.target.value))
                        }
                      }}
                    />
                  </Field>
                  <Field label="Shift end" required>
                    <Input
                      type="datetime-local"
                      value={form.shiftEnd}
                      onChange={(e) => patch("shiftEnd", e.target.value)}
                    />
                  </Field>
                  <Field label="Shift notes" className="sm:col-span-2">
                    <Input
                      value={form.shiftNotes}
                      onChange={(e) => patch("shiftNotes", e.target.value)}
                      placeholder="Optional"
                    />
                  </Field>
                </div>
              ) : null}

              <div className="space-y-2">
                <Label className="text-sm font-medium text-[#082B60]">
                  Assigned tables
                </Label>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {tables.map((table) => {
                    const selected = form.assignedTableIds.includes(table.id)
                    return (
                      <button
                        key={table.id}
                        type="button"
                        onClick={() => {
                          setForm((f) => ({
                            ...f,
                            assignedTableIds: selected
                              ? f.assignedTableIds.filter((id) => id !== table.id)
                              : [...f.assignedTableIds, table.id],
                          }))
                        }}
                        className={cn(
                          "rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors",
                          selected
                            ? "border-[#FF7900] bg-[#FF7900] text-white"
                            : "border-[#d7e3f2] bg-white text-[#082B60] hover:border-[#FF7900]/40"
                        )}
                      >
                        {table.name}
                      </button>
                    )
                  })}
                  {tables.length === 0 ? (
                    <p className="col-span-full text-sm text-muted-foreground">
                      No tables yet. Add tables on the Floor page.
                    </p>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {step === 4 ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#061B3B]">Review</h2>
                <p className="text-sm text-muted-foreground">
                  Confirm details before creating the account.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ReviewCard title="Personal details" onEdit={() => setStep(0)}>
                  <Row label="Name" value={displayName} />
                  <Row label="Phone" value={form.phone || "—"} />
                  <Row label="Email" value={form.email || "—"} />
                  <Row label="Address" value={form.address || "—"} />
                </ReviewCard>
                <ReviewCard title="Employment" onEdit={() => setStep(1)}>
                  <Row label="Hire date" value={form.hireDate || "—"} />
                  <Row label="Type" value={employmentLabel} />
                  <Row label="Notes" value={form.notes || "—"} />
                </ReviewCard>
                <ReviewCard title="System access" onEdit={() => setStep(2)}>
                  <Row label="Role" value={ROLE_LABEL[form.role]} />
                  <Row
                    label="Permissions"
                    value={
                      form.role === "owner"
                        ? "Full access"
                        : `${form.permissionCodes.length} selected`
                    }
                  />
                </ReviewCard>
                <ReviewCard title="Assignments" onEdit={() => setStep(3)}>
                  <Row
                    label="First shift"
                    value={
                      scheduleShift
                        ? `${new Date(form.shiftStart).toLocaleString()} → ${new Date(form.shiftEnd).toLocaleString()}`
                        : "Not scheduled"
                    }
                  />
                  <Row
                    label="Tables"
                    value={
                      form.assignedTableIds.length
                        ? tables
                            .filter((t) => form.assignedTableIds.includes(t.id))
                            .map((t) => t.name)
                            .join(", ")
                        : "None"
                    }
                  />
                </ReviewCard>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="h-fit space-y-3 lg:sticky lg:top-4">
          <div className="rounded-2xl border border-[#d7e3f2] bg-white p-4 dark:bg-card">
            <p className="mb-3 text-sm font-semibold text-[#061B3B]">
              Employee summary
            </p>
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 overflow-hidden rounded-full">
                {form.avatarUrl ? (
                  <MenuItemImage
                    src={form.avatarUrl}
                    alt={displayName}
                    className="size-20"
                  />
                ) : (
                  <span className="flex size-20 items-center justify-center rounded-full bg-[#132740] text-lg font-bold text-white">
                    {displayName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? "")
                      .join("") || "?"}
                  </span>
                )}
              </div>
              <p className="font-semibold text-[#061B3B]">{displayName}</p>
              <Badge className="mt-1 border-transparent bg-[#FFF3E8] text-[#FF7900]">
                {step < 4 ? "New employee" : "Ready to create"}
              </Badge>
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-[#082B60]">
              <SummaryLine icon={<UserIcon className="size-3.5" />}>
                {ROLE_LABEL[form.role]}
              </SummaryLine>
              <SummaryLine icon={<BriefcaseIcon className="size-3.5" />}>
                {employmentLabel}
              </SummaryLine>
              <SummaryLine icon={<ShieldIcon className="size-3.5" />}>
                {form.email || "Email not set"}
              </SummaryLine>
              <SummaryLine icon={<CalendarIcon className="size-3.5" />}>
                {scheduleShift
                  ? `Shift ${new Date(form.shiftStart).toLocaleDateString()}`
                  : "No shift yet"}
              </SummaryLine>
              <SummaryLine icon={<LayoutGridIcon className="size-3.5" />}>
                {form.assignedTableIds.length
                  ? `${form.assignedTableIds.length} tables`
                  : "No tables"}
              </SummaryLine>
            </ul>
          </div>
          {step < 4 ? (
            <div className="rounded-2xl border border-[#d7e3f2] bg-white p-4 text-sm dark:bg-card">
              <p className="font-semibold text-[#061B3B]">Next steps</p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-muted-foreground">
                {STEPS.slice(step + 1).map((s) => (
                  <li key={s.id}>{s.label}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-[#d7e3f2] bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-[var(--sidebar-width,0px)] dark:bg-card/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          {step === 0 ? (
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/staff" />}
            >
              Cancel
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={goBack}>
              <ArrowLeftIcon className="size-4" />
              Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              onClick={goNext}
            >
              Continue
              <ArrowRightIcon className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={busy}
              className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              onClick={submit}
            >
              <PlusIcon className="size-4" />
              Create employee
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function ReviewCard({
  title,
  onEdit,
  children,
}: {
  title: string
  onEdit: () => void
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-[#d7e3f2] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-semibold text-[#061B3B]">{title}</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
          Edit
        </Button>
      </div>
      <div className="space-y-2 text-sm">{children}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] text-right font-medium text-[#061B3B]">
        {value}
      </span>
    </div>
  )
}

function SummaryLine({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-0.5 text-[#FF7900]">{icon}</span>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  )
}
