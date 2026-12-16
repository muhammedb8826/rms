"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BookOpenIcon,
  CalendarDaysIcon,
  ChefHatIcon,
  LayoutDashboardIcon,
  PackageIcon,
  SettingsIcon,
  SquareMenuIcon,
  UsersIcon,
  UtensilsCrossedIcon,
  LogOutIcon,
  ContactIcon,
  NotebookPenIcon,
} from "lucide-react"

import { useRequireAuth } from "@/components/auth-provider"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import {
  canViewDashboard,
  CRM_ROLES,
  hasRole,
  INVENTORY_ROLES,
  KDS_ROLES,
  MANAGEMENT_ROLES,
  POS_ROLES,
  RECIPE_ROLES,
  STAFF_ROLES,
} from "@/lib/permissions"
import type { AuthUser } from "@/lib/api/types"
import { cn } from "@/lib/utils"

type NavItem = {
  title: string
  url: string
  icon: React.ReactNode
  visible: (user: AuthUser) => boolean
  group: "ops" | "supply" | "people" | "admin"
}

const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: <LayoutDashboardIcon />,
    visible: (u) => canViewDashboard(u) || hasRole(u, MANAGEMENT_ROLES),
    group: "ops",
  },
  {
    title: "Floor",
    url: "/floor",
    icon: <SquareMenuIcon />,
    visible: (u) => hasRole(u, POS_ROLES),
    group: "ops",
  },
  {
    title: "POS",
    url: "/pos",
    icon: <UtensilsCrossedIcon />,
    visible: (u) => hasRole(u, POS_ROLES),
    group: "ops",
  },
  {
    title: "Kitchen",
    url: "/kds",
    icon: <ChefHatIcon />,
    visible: (u) => hasRole(u, KDS_ROLES),
    group: "ops",
  },
  {
    title: "Menu",
    url: "/menu",
    icon: <NotebookPenIcon />,
    visible: (u) => hasRole(u, MANAGEMENT_ROLES),
    group: "supply",
  },
  {
    title: "Inventory",
    url: "/inventory",
    icon: <PackageIcon />,
    visible: (u) => hasRole(u, INVENTORY_ROLES),
    group: "supply",
  },
  {
    title: "Recipes",
    url: "/recipes",
    icon: <BookOpenIcon />,
    visible: (u) => hasRole(u, RECIPE_ROLES),
    group: "supply",
  },
  {
    title: "Customers",
    url: "/customers",
    icon: <ContactIcon />,
    visible: (u) => hasRole(u, CRM_ROLES),
    group: "people",
  },
  {
    title: "Reservations",
    url: "/reservations",
    icon: <CalendarDaysIcon />,
    visible: (u) => hasRole(u, CRM_ROLES),
    group: "people",
  },
  {
    title: "Staff",
    url: "/staff",
    icon: <UsersIcon />,
    visible: (u) => hasRole(u, STAFF_ROLES),
    group: "people",
  },
  {
    title: "Settings",
    url: "/settings",
    icon: <SettingsIcon />,
    visible: (u) => hasRole(u, MANAGEMENT_ROLES),
    group: "admin",
  },
]

const GROUP_LABELS: Record<NavItem["group"], string> = {
  ops: "Operations",
  supply: "Catalog & stock",
  people: "People",
  admin: "Administration",
}

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/floor": "Floor plan",
  "/pos": "Point of sale",
  "/kds": "Kitchen display",
  "/menu": "Menu",
  "/inventory": "Inventory",
  "/recipes": "Recipes",
  "/customers": "Customers",
  "/reservations": "Reservations",
  "/staff": "Staff",
  "/settings": "Settings",
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, ready, logout } = useRequireAuth()
  const pathname = usePathname()
  const router = useRouter()

  const items = React.useMemo(() => {
    if (!user) return []
    return NAV_ITEMS.filter((item) => item.visible(user))
  }, [user])

  const groups = React.useMemo(() => {
    const order: NavItem["group"][] = ["ops", "supply", "people", "admin"]
    return order
      .map((group) => ({
        group,
        label: GROUP_LABELS[group],
        items: items.filter((i) => i.group === group),
      }))
      .filter((g) => g.items.length > 0)
  }, [items])

  if (!ready || !user) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center bg-workspace text-sm text-muted-foreground">
        <div className="flex items-center gap-3 rounded-full border bg-card px-4 py-2 shadow-sm">
          <span className="size-2 animate-pulse rounded-full bg-[#FF7900]" />
          Loading Qenenia RMS…
        </div>
      </div>
    )
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "17.5rem",
          "--header-height": "3.5rem",
        } as React.CSSProperties
      }
    >
      <Sidebar collapsible="offcanvas" variant="inset">
        <SidebarHeader className="border-b border-sidebar-border/80">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                className="h-12 data-[slot=sidebar-menu-button]:p-2!"
                render={<Link href="/dashboard" />}
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-[#FF7900] text-white">
                  <UtensilsCrossedIcon className="size-4" />
                </span>
                <span className="flex flex-col items-start leading-tight">
                  <span className="font-heading text-sm font-semibold tracking-tight">
                    Qenenia RMS
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-sidebar-foreground/60">
                    Restaurant OS
                  </span>
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent className="gap-1 px-1 py-2">
          {groups.map((group) => (
            <SidebarGroup key={group.group} className="py-1">
              <SidebarGroupLabel className="px-3 text-[10px] uppercase tracking-[0.16em] text-sidebar-foreground/50">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const active =
                      pathname === item.url ||
                      pathname.startsWith(`${item.url}/`)
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          tooltip={item.title}
                          isActive={active}
                          className={cn(
                            "relative transition-colors",
                            active &&
                              "bg-sidebar-accent text-sidebar-accent-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-[#FF7900]"
                          )}
                          render={<Link href={item.url} />}
                        >
                          {item.icon}
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border/80">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                className="text-sidebar-foreground/80 hover:text-white"
                onClick={() => {
                  logout()
                  router.replace("/login")
                }}
              >
                <LogOutIcon />
                <span>Log out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <NavUser
            user={{
              name: user.name,
              email: `${user.role} · ${user.email}`,
              avatar: "",
            }}
          />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="bg-workspace">
        <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center gap-2 border-b border-border/70 bg-card/90 backdrop-blur supports-backdrop-filter:bg-card/75">
          <div className="flex w-full items-center gap-2 px-3 sm:px-4 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-1 hidden h-4 data-vertical:self-auto sm:block"
            />
            <div className="min-w-0 flex-1">
              <h1 className="font-heading truncate text-base font-semibold tracking-tight text-[#061B3B]">
                {TITLES[pathname] ?? "Qenenia RMS"}
              </h1>
            </div>
            <Badge
              variant="outline"
              className="hidden capitalize border-[#082B60]/20 bg-[#EFF5FC] text-[#082B60] sm:inline-flex"
            >
              {user.role}
            </Badge>
          </div>
        </header>
        <div className="q-fade-in flex min-h-0 flex-1 flex-col overflow-auto">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
