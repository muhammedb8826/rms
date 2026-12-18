"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { ShieldCheck } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { PermissionDefinition, RolePermissions } from "@/lib/api/types"
import { DesignHeading } from "@/components/design-ui"
import { Button } from "@/components/ui/button"

export default function RolesPage() {
  const { withAuth } = useApi()
  const [roles, setRoles] = React.useState<RolePermissions[]>([])
  const [catalog, setCatalog] = React.useState<PermissionDefinition[]>([])
  const [selected, setSelected] = React.useState<RolePermissions | null>(null)

  React.useEffect(() => {
    withAuth((token) =>
      Promise.all([api.permissions.roles(token), api.permissions.catalog(token)])
    )
      .then(([roleRows, permissions]) => {
        setRoles(roleRows)
        setCatalog(permissions)
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
  }, [withAuth])

  return (
    <div className="design-page">
      <DesignHeading
        title="Roles & permissions"
        description="Review branch-scoped roles and the permissions granted to each."
        actions={
          <Link className="overview-link" href="/staff">
            Manage staff access
          </Link>
        }
      />
      <p className="design-note" style={{ marginBottom: 14 }}>
        Role permissions are enforced by the RMS API and Keycloak staff accounts.
      </p>
      <section className="design-panel">
        <div className="register-scroll">
          <table>
            <thead>
              <tr>
                {["Role", "Permissions", "Actions"].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.role}>
                  <td>
                    <b>{role.label || role.role}</b>
                  </td>
                  <td>{role.permissions.length} granted</td>
                  <td>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(role)}
                    >
                      <ShieldCheck className="size-4" />
                      Permissions
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {selected ? (
        <div className="ops-dialog" role="dialog" aria-modal="true">
          <div className="design-panel ops-dialog-card" style={{ width: "min(36rem, 100%)" }}>
            <header>
              <h2>{selected.label || selected.role}</h2>
              <button
                type="button"
                className="overview-link"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
            </header>
            <div className="p-5 space-y-2 max-h-[60vh] overflow-auto">
              {catalog.map((permission) => (
                <div key={permission.code} className="flex justify-between gap-3 text-sm">
                  <span>{permission.name}</span>
                  <b>
                    {selected.permissions.includes(permission.code)
                      ? "Granted"
                      : "Denied"}
                  </b>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
