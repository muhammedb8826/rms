export function num(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export function money(value: string | number | null | undefined): string {
  const formatted = new Intl.NumberFormat("en-ET", {
    maximumFractionDigits: 0,
  }).format(num(value))
  return `${formatted} ETB`
}

export function percent(value: string | number | null | undefined): string {
  return `${num(value).toFixed(1)}%`
}

export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, "0")}`
}
