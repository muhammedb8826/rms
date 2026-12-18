"use client"
import * as React from "react"
import { apiRequest } from "@/lib/api/client"
import { getStoredToken, clearAuth } from "@/lib/api/auth-storage"
import { Button } from "@/components/ui/button"
type Status = {
  plan: string
  cycle: string
  renewOn: string
  status: string
  contact: string
}
export function Subscription() {
  const [info, set] = React.useState<Status>()
  const [error, fail] = React.useState("")
  React.useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      location.replace("/login")
      return
    }
    apiRequest<Status>("/auth/subscription", { token })
      .then(set)
      .catch((e) => fail(e.message))
  }, [])
  return (
    <section className="mx-auto w-full max-w-lg space-y-5 rounded-2xl border bg-card p-6 text-card-foreground shadow-sm">
      <h1 className="text-xl font-bold">Restaurant subscription</h1>
      {info ? (
        <>
          <p className="font-medium">
            {info.plan} &middot; {info.status}
          </p>
          {info.renewOn && (
            <p>
              {info.cycle} &middot; Renewal due {info.renewOn} (UTC)
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            For manual activation or renewal, contact your provider.
          </p>
          <p className="break-words">{info.contact}</p>
          <Button
            onClick={() =>
              location.replace(
                info.status === "Active" ? "/login" : "/subscription",
              )
            }
          >
            {info.status === "Active" ? "Continue to RMS" : "Check activation"}
          </Button>
        </>
      ) : (
        error || "Checking subscription..."
      )}
      <Button
        variant="outline"
        className="ml-2"
        onClick={() => {
          clearAuth()
          location.replace("/login")
        }}
      >
        Sign out
      </Button>
    </section>
  )
}
