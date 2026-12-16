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
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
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

type NavItem = {
  title: string
  url: string
  icon: React.ReactNode
  visible: (user: AuthUser) => boolean
}

const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: <LayoutDashboardIcon />,
    visible: (u) => canViewDashboard(u) || hasRole(u, MANAGEMENT_ROLES),
  },
  {
    title: "Floor",
    url: "/floor",
    icon: <SquareMenuIcon />,
    visible: (u) => hasRole(u, POS_ROLES),
  },
  {
    title: "POS",
    url: "/pos",
    icon: <UtensilsCrossedIcon />,
    visible: (u) => hasRole(u, POS_ROLES),
  },
  {
    title: "Kitchen",
    url: "/kds",
    icon: <ChefHatIcon />,
    visible: (u) => hasRole(u, KDS_ROLES),
  },
  {
    title: "Menu",
    url: "/menu",
    icon: <NotebookPenIcon />,
    visible: (u) => hasRole(u, MANAGEMENT_ROLES),
  },
  {
    title: "Inventory",
    url: "/inventory",
    icon: <PackageIcon />,
    visible: (u) => hasRole(u, INVENTORY_ROLES),
  },
  {
    title: "Recipes",
    url: "/recipes",
    icon: <BookOpenIcon />,
    visible: (u) => hasRole(u, RECIPE_ROLES),
  },
  {
    title: "Customers",
    url: "/customers",
    icon: <ContactIcon />,
    visible: (u) => hasRole(u, CRM_ROLES),
  },
  {
    title: "Reservations",
    url: "/reservations",
    icon: <CalendarDaysIcon />,
    visible: (u) => hasRole(u, CRM_ROLES),
  },
  {
    title: "Staff",
    url: "/staff",
    icon: <UsersIcon />,
    visible: (u) => hasRole(u, STAFF_ROLES),
  },
  {
    title: "Settings",
    url: "/settings",
    icon: <SettingsIcon />,
    visible: (u) => hasRole(u, MANAGEMENT_ROLES),
  },
]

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

  if (!ready || !user) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    )
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 64)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <Sidebar collapsible="offcanvas" variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                className="data-[slot=sidebar-menu-button]:p-1.5!"
                render={<Link href="/dashboard" />}
              >
                <UtensilsCrossedIcon className="size-5!" />
                <span className="text-base font-semibold">Qenenia RMS</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={pathname === item.url || pathname.startsWith(`${item.url}/`)}
                      render={<Link href={item.url} />}
                    >
                      {item.icon}
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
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
      <SidebarInset>
        <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 h-4 data-vertical:self-auto"
            />
            <h1 className="text-base font-medium">
              {TITLES[pathname] ?? "Restaurant"}
            </h1>
          </div>
        </header>
        <div className="flex flex-1 flex-col">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
