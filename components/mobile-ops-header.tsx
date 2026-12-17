"use client"

import * as React from "react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  CheckIcon,
  ChevronDownIcon,
  LaptopIcon,
  LogOutIcon,
  MapPinIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

const THEME_OPTIONS = [
  { value: "system", label: "System", icon: LaptopIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
] as const

/** Dark mobile header matching the POS design reference. */
export function MobileOpsHeader() {
  const { user, logout } = useAuth()
  const { withAuth } = useApi()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const [locationLabel, setLocationLabel] = React.useState("Main branch")

  React.useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const settings = await withAuth((token) => api.settings.get(token))
        if (cancelled) return
        const place =
          settings.address?.split(",")[0]?.trim() ||
          settings.restaurantName ||
          "Restaurant"
        setLocationLabel(`${place} • Main branch`)
      } catch {
        // keep fallback
      }
    })()
    return () => {
      cancelled = true
    }
  }, [withAuth])

  if (!user) return null

  return (
    <header
      className="ops-header">
      <SidebarTrigger className="shrink-0" />
      <div className="ops-brand">
        <span aria-hidden className="q-mark" />
        <strong>Qenenia <span className="font-normal">RMS</span></strong>
        <span className="ops-location" title={locationLabel}>
          <MapPinIcon className="size-4 shrink-0" />
          <span className="truncate">{locationLabel}</span>
        </span>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-full outline-none"
            />
          }
        >
          <Avatar className="size-8 border border-white/20">
            <AvatarImage src="" alt={user.name} />
            <AvatarFallback className="bg-slate-500 text-xs text-white">
              {initials(user.name) || "??"}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-16 truncate text-sm font-semibold sm:max-w-32">
            {user.name.split(" ")[0]}
          </span>
          <ChevronDownIcon className="size-3.5 opacity-70" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{user.name}</span>
                <span className="text-xs text-muted-foreground capitalize">
                  {user.role}
                </span>
              </div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
              <DropdownMenuItem
                key={value}
                onClick={() => setTheme(value)}
              >
                <Icon className="size-4" />
                {label}
                {theme === value ? (
                  <CheckIcon className="ml-auto size-4" />
                ) : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              logout()
              router.replace("/login")
            }}
          >
            <LogOutIcon className="size-4" />
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}
