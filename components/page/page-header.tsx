import { cn } from "@/lib/utils"

export function PageHeader({
  eyebrow,
  eyebrowIcon,
  title,
  description,
  actions,
  meta,
  className,
}: {
  eyebrow?: string
  eyebrowIcon?: React.ReactNode
  title: string
  description?: string
  actions?: React.ReactNode
  meta?: React.ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        "page-heading q-slide-up flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between",
        className
      )}
    >
      <div className="space-y-1">
        {eyebrow ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#082B60]/10 bg-card/80 px-3 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur dark:border-border">
            {eyebrowIcon}
            {eyebrow}
          </div>
        ) : null}
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {(actions || meta) && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {meta}
          {actions}
        </div>
      )}
    </header>
  )
}
