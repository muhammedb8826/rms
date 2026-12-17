"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { EyeIcon, EyeOffIcon, UtensilsCrossedIcon } from "lucide-react"

import { WaiterPicker } from "@/components/waiter-switch"
import { useAuth } from "@/components/auth-provider"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError } from "@/lib/api/types"

export default function LoginPage() {
  const { login, ready, token } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)

  React.useEffect(() => {
    if (ready && token) {
      router.replace("/dashboard")
    }
  }, [ready, token, router])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await login(email, password)
      toast.success("Signed in")
      router.replace("/dashboard")
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : "Something went wrong"
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-full flex-1 overflow-hidden bg-background">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_var(--light-blue)_0%,_var(--workspace)_45%,_var(--brand-soft)_100%)] dark:bg-[radial-gradient(ellipse_at_top_left,_#152744_0%,_#0b1425_50%,_#2a1a0d_100%)]"
      />
      <div
        aria-hidden
        className="absolute -top-24 -right-16 size-72 rounded-full bg-[#FF7900]/15 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute -bottom-28 -left-20 size-80 rounded-full bg-[#082B60]/15 blur-3xl"
      />

      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:gap-16 lg:px-10">
        <section className="q-slide-up max-w-xl space-y-4 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-foreground backdrop-blur">
            <span className="size-1.5 rounded-full bg-[#FF7900]" />
            Qenenia Restaurant Management
          </div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Qenenia{" "}
            <span className="text-[#FF7900]">RMS</span>
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base lg:mx-0">
            Run floor, POS, kitchen, inventory, and staff from one branded
            workspace — built for speed on tablet and desktop.
          </p>
        </section>

        <section
          className="q-slide-up q-surface mx-auto w-full max-w-md space-y-5 p-5 sm:p-7"
          style={{ animationDelay: "80ms" }}
        >
          <WaiterPicker />
          <form className="space-y-5" onSubmit={onSubmit}>
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-[#082B60] text-white shadow-sm">
              <UtensilsCrossedIcon className="size-5" />
            </div>
            <div>
              <h2 className="font-heading text-lg font-semibold text-[#061B3B]">
                Staff sign in
              </h2>
              <p className="text-xs text-muted-foreground">
                Use your restaurant account
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="h-11 bg-white"
              placeholder="you@restaurant.local"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="current-password"
                className="h-11 bg-white pr-10"
                placeholder="••••••••"
              />
              <button
                type="button"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="q-press h-11 w-full bg-[#FF7900] text-white hover:bg-[#e56d00]"
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign in"}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Accounts are created by a manager under Staff.
          </p>
          </form>
        </section>
      </div>
    </div>
  )
}

