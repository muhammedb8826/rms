"use client"

import * as React from "react"
import { apiRequest } from "@/lib/api/client"
import { useAuth } from "@/components/auth-provider"
import { DesignHeading, initials } from "@/components/design-ui"

export default function Account() {
  const { user } = useAuth()
  const [issuer, setIssuer] = React.useState("")

  React.useEffect(() => {
    apiRequest<{ issuer: string }>("/auth/identity")
      .then((row) => setIssuer(row.issuer))
      .catch(() => setIssuer(""))
  }, [])

  return (
    <div className="design-page">
      <DesignHeading
        title="My account"
        description="Manage your profile and display preferences."
      />
      <div className="design-cols-equal">
        <section className="design-panel">
          <header>
            <h2>Personal information</h2>
          </header>
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3">
              <span className="design-avatar big">{initials(user?.name || "User")}</span>
              <div>
                <h2>{user?.name}</h2>
                <p className="capitalize text-muted-foreground">{user?.role}</p>
              </div>
            </div>
            <div className="flex justify-between border-b py-3">
              <span>Email</span>
              <b>{user?.email || "—"}</b>
            </div>
            <div className="flex justify-between py-3">
              <span>Account</span>
              <b>Keycloak</b>
            </div>
          </div>
        </section>
        <section className="design-panel">
          <header>
            <h2>Account security</h2>
          </header>
          <div className="p-5 space-y-3">
            <div className="flex justify-between">
              <b>Role</b>
              <span className="capitalize">{user?.role}</span>
            </div>
            {issuer ? (
              <a className="overview-link" href={issuer + "/account/"}>
                Manage password and security in Keycloak
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">
                Password recovery is handled by Keycloak.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
