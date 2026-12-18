"use client"
import * as React from "react"
import { apiRequest } from "@/lib/api/client"
import { useAuth } from "@/components/auth-provider"
export default function Account() {
  const { user } = useAuth()
  const [issuer, set] = React.useState("")
  React.useEffect(() => {
    apiRequest<{ issuer: string }>("/auth/identity")
      .then((x) => set(x.issuer))
      .catch(() => set(""))
  }, [])
  return (
    <div className="design-page">
      <section className="design-panel space-y-4 p-6">
        <h1>My account</h1>
        <p>
          {user?.name} &middot; {user?.role}
        </p>
        <p className="break-words">{user?.email}</p>
        {issuer && (
          <a className="underline" href={issuer + "/account/"}>
            Manage password and security in Keycloak
          </a>
        )}
      </section>
    </div>
  )
}
