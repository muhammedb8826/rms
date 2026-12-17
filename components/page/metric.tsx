import { cn } from "@/lib/utils"

export function Metric({
  label,
  value,
  hint,
  tone = "soft",
  className,
}: {
  label: string
  value: string
  hint?: string
  tone?: "navy" | "orange" | "soft"
  className?: string
}) {
  const border =
    tone === "navy"
      ? "border-l-[#082B60]"
      : tone === "orange"
        ? "border-l-[#FF7900]"
        : "border-l-[#3b82f6]"

  return (
    <div className={cn("page-metric q-surface border-l-4 p-4", border, className)}>
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 font-heading text-2xl font-semibold text-foreground">
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
