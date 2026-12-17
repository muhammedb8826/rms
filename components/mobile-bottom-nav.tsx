"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ClipboardListIcon,
  EllipsisIcon,
  LayoutGridIcon,
  UtensilsCrossedIcon,
} from "lucide-react"

import { useSidebar } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const TABS = [
  {
    href: "/pos",
    label: "POS",
    icon: UtensilsCrossedIcon,
    match: (path: string) => path === "/pos" || path.startsWith("/pos/"),
  },
  {
    href: "/orders",
    label: "Orders",
    icon: ClipboardListIcon,
    match: (path: string) => path === "/orders" || path.startsWith("/orders/"),
  },
  {
    href: "/floor",
    label: "Tables",
    icon: LayoutGridIcon,
    match: (path: string) => path === "/floor" || path.startsWith("/floor/"),
  },
] as const

/**
 * In-flow mobile footer (not position:fixed) so the shell can pin it
 * with flex and it never gets clipped by overflow ancestors.
 */
export function MobileBottomNav() {
  const pathname = usePathname()
  const { openMobile, setOpenMobile } = useSidebar()
  const moreActive = openMobile || !TABS.some(tab => tab.match(pathname))

  return (
    <nav
      aria-label="Primary"
      className="z-20 shrink-0 border-t border-[#E5E7EB] bg-white md:hidden dark:border-border dark:bg-card"
      style={{ paddingBottom: "max(0.35rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-4">
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
                active ? "text-[#FF7900]" : "text-[#6B7280]"
              )}
            >
              <Icon className={cn("size-5", active && "stroke-[2.5]")} />
              <span>{label}</span>
              {active ? (
                <span className="absolute inset-x-8 bottom-0 h-[3px] rounded-full bg-[#FF7900]" />
              ) : null}
            </Link>
          )
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={openMobile}
          onClick={() => setOpenMobile(true)}
          className={cn(
            "relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
            moreActive ? "text-[#FF7900]" : "text-[#6B7280]"
          )}
        >
          <EllipsisIcon className="size-5" />
          <span>More</span>
          {moreActive && (
            <span className="absolute inset-x-8 bottom-0 h-[3px] rounded-full bg-[#FF7900]" />
          )}
        </button>
      </div>
    </nav>
  )
}

/** Extra bottom padding for the POS floating cart above the in-flow nav. */
export const MOBILE_CART_BAR_BOTTOM = "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
