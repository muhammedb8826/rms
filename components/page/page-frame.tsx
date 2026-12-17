import { cn } from "@/lib/utils"

export function PageFrame({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "page-frame relative flex flex-1 flex-col gap-5 overflow-auto p-4 lg:p-6",
        className
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_top,_rgba(255,121,0,0.12),_transparent_55%),radial-gradient(ellipse_at_20%_0%,_rgba(8,43,96,0.12),_transparent_45%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(255,121,0,0.08),_transparent_55%),radial-gradient(ellipse_at_20%_0%,_rgba(8,43,96,0.2),_transparent_45%)]"
      />
      <div className="relative z-10 flex flex-1 flex-col gap-5">{children}</div>
    </div>
  )
}
