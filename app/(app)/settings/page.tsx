"use client"
import { Subscription } from "@/components/subscription"
import * as React from "react"
import Link from "next/link"
import {
  Search,
  Save,
  RotateCcw,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react"
import { toast } from "sonner"
import { useApi } from "@/hooks/use-api"
import { apiRequest } from "@/lib/api/client"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Values = Record<string, string | boolean>
type Section = {
  title: string
  desc: string
  values: Values
  fields: string[][]
  toggles: [string, boolean][]
}
type Sections = Record<string, Section>
const connected = new Set([
  "Opening advance (ETB)",
  "Enable attendance tracking",
  "Default station",
  "POS operator timeout (seconds)",
  "Session lifetime (minutes)",
  "Maximum advance (ETB)",
  "Timezone",
  "Business day cutoff",
  "Restaurant name",
  "Contact phone",
  "Contact email",
  "Default branch",
  "Brand name",
  "Primary color",
  "Accent color",
  "Receipt heading",
  "Receipt footer",
  "Receipt width",
  "Paper width",
  "Show restaurant logo on receipt",
  "Currency",
  "Default currency",
  "Enable dine-in",
  "Enable takeaway",
  "Enable delivery",
  "Order payment workflow",
  "Default order channel",
  "Shared terminal timeout (seconds)",
  "Lock terminal after order confirmation",
  "Allow split bills",
  "Tax rate (configure approved rate)",
  "Service charge (%)",
  "Default payment method",
  "Cash payments",
  "Card terminal",
  "Chapa hosted payments",
  "Telebirr",
  "M-PESA",
  "POS PIN max attempts",
  "Require refund approval",
  "Terminal PIN length",
  "Terminal authorization (hours)",
  "Require scheduled shift for PIN access",
  "Require discount approval",
  "Require void approval",
  "Enable fast employee switching",
  "Warning after (minutes)",
  "Overdue after (minutes)",
  "Show preparation timer",
])
const tools: Record<string, [string, string]> = {
  general: ["operations", "Address & business profile"],
  payments: ["payments", "Manage payment methods"],
  advance: ["flow", "Manage waiter advances"],
  workflow: ["flow", "Order flow & floats"],
  printers: ["print", "Print templates"],
  branding: ["print", "Invoice & kitchen templates"],
}

export default function SettingsPage() {
  const { withAuth } = useApi()
  const [data, setData] = React.useState<Sections>({})
  const [id, setId] = React.useState("general")
  const [query, setQuery] = React.useState("")
  const [draft, setDraft] = React.useState<Values>({})
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState("")
  const [methods, setMethods] = React.useState<string[]>([])
  const load = React.useCallback(
    () =>
      withAuth((token) =>
        apiRequest<Sections>("/workspace/configuration", { token }),
      )
        .then((result) => {
          setData(result)
          setError("")
          const selected = location.hash.slice(1)
          setId(Object.hasOwn(result, selected) ? selected : "general")
        })
        .catch((e) => setError(e.message)),
    [withAuth],
  )
  React.useEffect(() => {
    void load()
    void withAuth((token) => api.paymentMethods.list(token))
      .then((list) => setMethods(list.map((m) => m.code)))
      .catch(() => {})
  }, [load, withAuth])
  React.useEffect(() => {
    function change() {
      const key = location.hash.slice(1)
      if (Object.hasOwn(data, key)) {
        setId(key)
        setDraft({})
      }
    }
    window.addEventListener("hashchange", change)
    return () => window.removeEventListener("hashchange", change)
  }, [data])
  const section = data[id]
  if (error)
    return (
      <div className="p-6">
        {error} <Button onClick={load}>Retry</Button>
      </div>
    )
  if (!section) return <p className="p-6">Loading settings...</p>
  const values = { ...section.values, ...draft }
  const dirty = Object.keys(draft).some((k) => draft[k] !== section.values[k])
  const matches = Object.entries(data).filter(([, s]) =>
    [s.title, ...s.fields.map((f) => f[0]), ...s.toggles.map((t) => t[0])]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  function change(key: string, value: string | boolean) {
    setDraft((d) => ({ ...d, [key]: value }))
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await withAuth((token) =>
        apiRequest<Values>("/workspace/configuration/" + id, {
          token,
          method: "PATCH",
          body: { values },
        }),
      )
      setData((prev) => ({ ...prev, [id]: { ...section, values: saved } }))
      setDraft({})
      window.dispatchEvent(new Event("restaurant-settings"))
      toast.success(section.title + " saved")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }
  function reset() {
    const next: Values = {}
    for (const [label, value] of [...section.fields, ...section.toggles])
      next[String(label)] = value
    setDraft(next)
  }
  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Settings</h1>
          <p>
            Configure restaurant policies, operations, access and integrations.
          </p>
        </div>
        <label className="design-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Find a setting"
            value={query}
            placeholder="Find a setting"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="config-layout">
        <nav className="design-panel config-nav" aria-label="Settings sections">
          {matches.map(([key, s]) => (
            <a
              key={key}
              href={"#" + key}
              aria-current={key === id ? "page" : undefined}
              onClick={(e) => {
                if (
                  saving ||
                  (dirty && key !== id && !confirm("Discard unsaved changes?"))
                )
                  e.preventDefault()
              }}
            >
              <SlidersHorizontal size={15} />
              {s.title}
              <ChevronRight size={14} />
            </a>
          ))}
          {!matches.length && <p>No matching settings</p>}
          <Link href="/settings/tools">
            Operational tools
            <ChevronRight size={15} />
          </Link>
        </nav>
        {id === "subscription" ? (
          <Subscription />
        ) : (
          <form className="design-panel config-form" onSubmit={save}>
            <header>
              <h2>{section.title}</h2>
              <p>{section.desc}</p>
              {tools[id] && (
                <Link href={"/settings/tools#" + tools[id][0]}>
                  {tools[id][1]} &rarr;
                </Link>
              )}
            </header>
            <fieldset disabled={saving}>
              <div className="config-grid">
                {id === "security" && (
                  <p>
                    Sign-in is managed by Keycloak. Realm and client settings
                    are configured on the server.
                  </p>
                )}
                {section.fields.map(([key, initial, choices]) => {
                  if (
                    ["Realm", "Identity provider", "OIDC issuer"].includes(key)
                  )
                    return null
                  const val = String(values[key] ?? "")
                  const options =
                    key === "Default payment method" && methods.length
                      ? methods.filter(
                          (m) => m.toLowerCase() !== val.toLowerCase(),
                        )
                      : choices?.split(",")
                  const type = initial.startsWith("#")
                    ? "color"
                    : /^\d\d:\d\d$/.test(initial)
                      ? "time"
                      : /^\d+$/.test(initial)
                        ? "number"
                        : key === "Contact email"
                          ? "email"
                          : "text"
                  return (
                    <label key={key}>
                      <span>
                        {key}
                        {(!connected.has(key) ||
                          (id === "branch" &&
                            key === "Business day cutoff")) && (
                          <small>Preference</small>
                        )}
                      </span>
                      {options ? (
                        <select
                          value={val}
                          onChange={(e) => change(key, e.target.value)}
                        >
                          {[...new Set([...options, val])].map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          type={type}
                          required={
                            type === "number" ||
                            type === "time" ||
                            key === "Restaurant name" ||
                            key === "Brand name"
                          }
                          maxLength={500}
                          min={type === "number" ? 0 : undefined}
                          step={type === "number" ? "0.01" : undefined}
                          value={val}
                          onChange={(e) => change(key, e.target.value)}
                        />
                      )}
                    </label>
                  )
                })}
              </div>
              <h3>Policies &amp; preferences</h3>
              {section.toggles.map(([key]) => (
                <label key={key} className="config-toggle">
                  <span>
                    {key}
                    {!connected.has(key) && <small>Preference</small>}
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!!values[key]}
                    onChange={(e) => change(key, e.target.checked)}
                  />
                </label>
              ))}
              <p className="config-info">
                Fields marked Preference are saved for planning. They do not
                activate services or enforce policies. Do not enter passwords or
                API keys.
              </p>
            </fieldset>
            <footer>
              <span>{dirty ? "Unsaved changes" : "Restaurant settings"}</span>
              <Button
                type="button"
                disabled={saving}
                variant="outline"
                onClick={reset}
              >
                <RotateCcw />
                Reset section
              </Button>
              <Button
                type="submit"
                className="design-primary"
                disabled={!dirty || saving}
              >
                <Save />
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </footer>
          </form>
        )}
      </div>
    </div>
  )
}
