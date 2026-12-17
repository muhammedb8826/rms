import { cn } from "@/lib/utils"

export function ListShell({
  title,
  subtitle,
  toolbar,
  children,
  footer,
  className,
}: {
  title?: string
  subtitle?: string
  toolbar?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("page-list q-surface overflow-hidden", className)}>
      {(title || toolbar) && (
        <div className="flex flex-col gap-3 border-b border-border bg-[linear-gradient(135deg,var(--light-blue)_0%,var(--brand-soft)_100%)] px-4 py-4 dark:bg-[linear-gradient(135deg,#152744_0%,#2a1a0d_100%)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          {title ? (
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                {title}
              </h2>
              {subtitle ? (
                <p className="text-xs text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
          ) : (
            <div />
          )}
          {toolbar}
        </div>
      )}
      {children}
      {footer ? (
        <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground sm:px-5">
          {footer}
        </div>
      ) : null}
    </section>
  )
}
