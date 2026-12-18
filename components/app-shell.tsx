"use client"
import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bell,
  BookOpen,
  ChevronRight,
  Contact,
  LayoutDashboard,
  Package,
  Search,
  Settings,
  Users,
  Utensils,
  Wallet,
  LogOut,
  Menu,
} from "lucide-react"
import { useRequireAuth } from "@/components/auth-provider"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api"
import type { AuthUser, RestaurantSettings } from "@/lib/api/types"
import {
  canViewDashboard,
  CRM_ROLES,
  hasRole,
  KDS_ROLES,
  MANAGEMENT_ROLES,
  POS_ROLES,
  RECIPE_ROLES,
} from "@/lib/permissions"
import { groups } from "@/lib/workspace.json"

const targets: Record<string, string> = {
  reports: "/reports",
  dashboard: "/dashboard",
  live: "/live",
  pos: "/pos",
  waiters: "/terminal",
  tables: "/floor",
  orders: "/orders",
  reservations: "/reservations",
  kitchen: "/kds",
  bar: "/kds#bar",
  expedite: "/kds#expedite",
  cashier: "/cashier",
  receipts: "/receipts",
  advances: "/advances",
  "cash-sessions": "/cash-sessions",
  "menu-items": "/menu",
  availability: "/availability",
  publishing: "/publishing",
  recipes: "/recipes",
  stock: "/inventory",
  ingredients: "/inventory#ingredients",
  "purchase-orders": "/inventory#purchases",
  finance: "/finance",
  staff: "/staff",
  shifts: "/shifts",
  attendance: "/staff#payroll",
  compensation: "/staff#payroll",
  performance: "/performance",
  customers: "/customers",
  "digital-menu": "/digital-menu",
  settings: "/settings",
  roles: "/roles",
  devices: "/terminal",
  sync: "/sync",
  notifications: "/notifications",
}
const icons = [
  LayoutDashboard,
  Utensils,
  BookOpen,
  Package,
  Wallet,
  Users,
  Contact,
  Settings,
]
function allowed(user: AuthUser, id: string) {
  if (hasRole(user, MANAGEMENT_ROLES)) return true
  if (id === "dashboard" || id === "live") return canViewDashboard(user)
  if (["kitchen", "bar", "expedite"].includes(id))
    return hasRole(user, KDS_ROLES)
  if (id === "recipes") return hasRole(user, RECIPE_ROLES)
  if (["customers", "reservations"].includes(id))
    return hasRole(user, CRM_ROLES)
  if (id === "waiters") return hasRole(user, POS_ROLES)
  if (["cashier", "receipts", "advances", "cash-sessions"].includes(id))
    return hasRole(user, ["owner", "manager", "cashier"])
  return (
    ["pos", "orders", "tables"].includes(id) && hasRole(user, POS_ROLES)
  )
}

export const RestaurantContext = React.createContext<RestaurantSettings | null>(
  null,
)
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, token, ready, logout } = useRequireAuth()
  const [config, setConfig] = React.useState<RestaurantSettings | null>(null)
  React.useEffect(() => {
    if (!token) return
    let current = true
    const refresh = () =>
      api.settings
        .get(token)
        .then((row) => {
          if (current) setConfig(row)
        })
        .catch(() => {})
    void refresh()
    window.addEventListener("restaurant-settings", refresh)
    window.addEventListener("focus", refresh)
    return () => {
      current = false
      window.removeEventListener("restaurant-settings", refresh)
      window.removeEventListener("focus", refresh)
    }
  }, [token])
  if (!ready || !user) return <p className="p-6">Loading Qenenia RMS...</p>
  return (
    <RestaurantContext.Provider value={config}>
      <SidebarProvider className="rms-shell">
        <Workspace user={user} logout={logout}>
          {children}
        </Workspace>
      </SidebarProvider>
    </RestaurantContext.Provider>
  )
}

function Workspace({
  user,
  logout,
  children,
}: {
  user: AuthUser
  logout: () => void
  children: React.ReactNode
}) {
  const config = React.useContext(RestaurantContext)
  const path = usePathname()
  const { openMobile, setOpenMobile } = useSidebar()
  const [account, setAccount] = React.useState(false)
  const [search, setSearch] = React.useState(false)
  const [term, setTerm] = React.useState("")
  const [hash, setHash] = React.useState("")
  const [compact, setCompact] = React.useState(false)
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({})
  const branding = config?.preferences?.branding
  const brand = String(branding?.["Brand name"] || "Qenenia RMS")
  const color = (v: unknown, d: string) =>
    typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d
  const nav = groups
    .map(({ label, items }, index) => ({
      label,
      Icon: icons[index],
      items: items
        .filter(([id]) => allowed(user, id))
        .map(([id, title]) => ({
          id,
          title,
          url: targets[id] ?? "/workspace/" + id,
        })),
    }))
    .filter((g) => g.items.length)
  const pages = nav.flatMap((g) =>
    g.items.map((i) => ({ ...i, group: g.label })),
  )
  const active =
    pages.find((i) => i.url === path + hash) ??
    pages.find((i) => i.url === path) ??
    pages.find((i) => path.startsWith(i.url + "/"))

  React.useEffect(() => {
    const sync = () => setHash(location.hash)
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMobile(false)
        setCompact(false)
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault()
        setSearch(true)
      }
    }
    window.addEventListener("hashchange", sync)
    window.addEventListener("keydown", keys)
    const frame = requestAnimationFrame(sync)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("hashchange", sync)
      window.removeEventListener("keydown", keys)
    }
  }, [path, setOpenMobile])
  const close = () => {
    setOpenMobile(false)
    setCompact(false)
    setSearch(false)
    setTerm("")
  }
  const manager = hasRole(user, MANAGEMENT_ROLES)
  const onMobile = () => window.matchMedia("(max-width:1020px)").matches
  return (
    <div
      className={
        "design-shell" +
        (openMobile ? " drawer-open" : "") +
        (compact ? " compact" : "")
      }
      style={
        {
          "--design-nav": color(branding?.["Primary color"], "#14263e"),
          "--design-accent": color(branding?.["Accent color"], "#f38b34"),
        } as React.CSSProperties
      }
    >
      {openMobile && (
        <button
          className="design-shade"
          aria-label="Close navigation"
          onClick={close}
        />
      )}
      <aside className="design-rail" aria-label="Main navigation">
        <Link
          className="design-brand"
          href={pages[0]?.url ?? "/pos"}
          onClick={close}
        >
          <span className="q-mark" />
          <span>
            <b>{brand}</b>
            <small>Restaurant management</small>
          </span>
        </Link>
        <nav>
          {nav.map(({ Icon, label, items }) => {
            const current = active?.group === label
            const open =
              expanded[label] ??
              (current ||
                label === "Overview" ||
                label === "Restaurant operations")
            return (
              <section key={label}>
                <button
                  aria-expanded={open}
                  className={current ? "parent-active" : ""}
                  onClick={() => setExpanded({ ...expanded, [label]: !open })}
                >
                  <Icon size={19} />
                  {label}
                  <ChevronRight size={15} />
                </button>
                {open && (
                  <div>
                    {items.map((i) => (
                      <Link
                        key={i.id}
                        href={i.url}
                        aria-current={active?.id === i.id ? "page" : undefined}
                        onClick={(event) => {
                          if (
                            i.url.startsWith(path + "#") &&
                            !event.ctrlKey &&
                            !event.metaKey
                          ) {
                            event.preventDefault()
                            location.hash = i.url.split("#")[1]
                          }
                          close()
                          setExpanded((prev) => ({ ...prev, [label]: true }))
                        }}
                      >
                        {i.title}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </nav>
        <button
          className="design-exit"
          onClick={() => {
            logout()
            window.location.replace("/login")
          }}
        >
          <LogOut size={17} />
          Log out
        </button>
      </aside>
      <main className="design-main" data-slot="sidebar-inset">
        <header className="design-top">
          <button
            aria-label="Toggle navigation"
            onClick={() =>
              onMobile() ? setOpenMobile(!openMobile) : setCompact(!compact)
            }
          >
            <Menu size={19} />
          </button>
          <div className="design-crumb">
            <span>
              {active?.group}
              <ChevronRight size={15} />
            </span>
            <b>
              {path === "/account" ? "My account" : (active?.title ?? brand)}
            </b>
          </div>
          <button aria-label="Find a page" onClick={() => setSearch(true)}>
            <Search size={18} />
          </button>
          <span className="branch-name">
            {String(
              config?.preferences?.general?.["Default branch"] ||
                config?.restaurantName ||
                "Main branch",
            )}
          </span>
          {user.terminalId && (
            <button
              type="button"
              title="Lock and switch staff"
              onClick={() => {
                logout()
                location.replace("/login")
              }}
            >
              Lock
            </button>
          )}
          <ThemeToggle />
          {manager && (
            <Link href="/workspace/notifications" aria-label="Notifications">
              <Bell size={18} />
            </Link>
          )}
          <button
            className="design-profile"
            aria-label="Account"
            onClick={() => setAccount(true)}
          >
            <strong>
              {user.name
                .split(" ")
                .slice(0, 2)
                .map((n) => n[0])
                .join("")}
            </strong>
            <span>
              {user.name}
              <small>{user.role}</small>
            </span>
          </button>
        </header>
        <div className="rms-content flex min-w-0 min-h-0 flex-1 flex-col overflow-auto">
          {children}
        </div>
        {hasRole(user, POS_ROLES) && <MobileBottomNav />}
      </main>
      <Dialog open={account} onOpenChange={setAccount}>
        <DialogContent>
          <DialogTitle>{user.name}</DialogTitle>
          <p>
            {user.email} &middot; {user.role}
          </p>
          <Link href="/account" onClick={() => setAccount(false)}>
            My account &rarr;
          </Link>
          <button
            className="design-primary"
            onClick={() => {
              logout()
              window.location.replace("/login")
            }}
          >
            Log out
          </button>
        </DialogContent>
      </Dialog>
      <Dialog open={search} onOpenChange={setSearch}>
        <DialogContent>
          <DialogTitle>Find a page</DialogTitle>
          <Input
            type="search"
            autoFocus
            placeholder="Search pages and tools"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          <div className="grid max-h-[55dvh] overflow-y-auto">
            {pages
              .filter((p) =>
                (p.group + " " + p.title)
                  .toLowerCase()
                  .includes(term.toLowerCase()),
              )
              .map((p) => (
                <Link
                  className="rounded-lg p-3 hover:bg-muted"
                  href={p.url}
                  key={p.id}
                  onClick={(event) => {
                    if (
                      p.url.startsWith(path + "#") &&
                      !event.ctrlKey &&
                      !event.metaKey
                    ) {
                      event.preventDefault()
                      location.hash = p.url.split("#")[1]
                    }
                    setExpanded({ ...expanded, [p.group]: true })
                    close()
                  }}
                >
                  {p.title}{" "}
                  <small className="text-muted-foreground">{p.group}</small>
                </Link>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
