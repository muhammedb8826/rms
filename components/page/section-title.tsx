import { cn } from "@/lib/utils"

export function SectionTitle({
  icon,
  title,
  subtitle,
  className,
}: {
  icon?: React.ReactNode
  title: string
  subtitle?: string
  className?: string
}) {
  return (
    <div className={cn("flex gap-3", className)}>
      {icon ? (
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#082B60] text-white shadow-sm dark:bg-[#FF7900] dark:text-[#061B3B]">
          {icon}
        </div>
      ) : null}
      <div>
        <h2 className="font-heading text-base font-semibold text-foreground">
          {title}
        </h2>
        {subtitle ? (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
    </div>
  )
}
