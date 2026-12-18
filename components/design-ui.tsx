"use client"

import * as React from "react"
import type { LucideIcon } from "lucide-react"

export function DesignHeading({
  title,
  description,
  actions,
}: {
  title: string
  description: string
  actions?: React.ReactNode
}) {
  return (
    <div className="design-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

export function DesignMetrics({
  items,
}: {
  items: Array<{
    label: string
    value: React.ReactNode
    icon: LucideIcon
    hint?: string
  }>
}) {
  return (
    <div className="overview-stats">
      {items.map(({ label, value, icon: Icon, hint }) => (
        <article key={label} className="design-panel">
          <Icon size={19} />
          <span>{label}</span>
          <b>{value}</b>
          {hint ? <small>{hint}</small> : null}
        </article>
      ))}
    </div>
  )
}

export function statusTone(value: string) {
  const text = value.toLowerCase()
  if (
    /available|active|paid|completed|published|synced|on duty|open|ready|served|received|enabled/.test(
      text
    )
  )
    return "ok"
  if (/pending|preparing|partial|draft|reserved|warn|await/.test(text))
    return "warn"
  if (/cancelled|inactive|hidden|failed|dirty|unpaid|low/.test(text))
    return "bad"
  return "info"
}

export function DesignStatus({ value }: { value: string }) {
  return <span className={"design-status " + statusTone(value)}>{value}</span>
}

export function exportCsv(
  title: string,
  columns: string[],
  rows: Array<Array<string | number>>
) {
  const csv = [columns, ...rows]
    .map((row) =>
      row
        .map((v) => {
          const text = String(v ?? "")
          return '"' + (/^[=+@-]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"'
        })
        .join(",")
    )
    .join("\r\n")
  const a = document.createElement("a")
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" })
  )
  a.download = title + ".csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}
