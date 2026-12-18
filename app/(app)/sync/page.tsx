"use client"

import * as React from "react"
import { toast } from "sonner"
import { AlertTriangle, RefreshCw, Server, Wifi } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { getApiBaseUrl } from "@/lib/api/client"
import { DesignHeading, DesignMetrics, DesignStatus } from "@/components/design-ui"

export default function SyncPage() {
  const { withAuth } = useApi()
  const [restaurant, setRestaurant] = React.useState("Restaurant")
  const [status, setStatus] = React.useState("Checking")
  const [checked, setChecked] = React.useState("")

  const refresh = React.useCallback(() => {
    const started = Date.now()
    withAuth((token) => api.settings.get(token))
      .then((settings) => {
        setRestaurant(settings.restaurantName)
        setStatus("Connected")
        setChecked(new Date().toLocaleString() + " · " + (Date.now() - started) + " ms")
      })
      .catch((error) => {
        setStatus("Unavailable")
        toast.error(error instanceof Error ? error.message : "Sync check failed")
      })
  }, [withAuth])

  React.useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <div className="design-page">
      <DesignHeading
        title="Offline & sync"
        description="Inspect terminal connection and queued operations."
        actions={
          <button type="button" className="overview-link design-primary" onClick={refresh}>
            <RefreshCw size={16} />
            Check connection
          </button>
        }
      />
      <DesignMetrics
        items={[
          { label: "API endpoint", value: getApiBaseUrl(), icon: Server },
          { label: "Queued operations", value: 0, icon: RefreshCw },
          { label: "Connection", value: status, icon: Wifi },
          { label: "Conflicts", value: 0, icon: AlertTriangle },
        ]}
      />
      <p className="design-note" style={{ marginBottom: 16 }}>
        This terminal talks to the live restaurant API. There is no separate edge
        queue in the current deployment.
      </p>
      <section className="design-panel">
        <header>
          <h2>Connection status</h2>
        </header>
        <div className="register-scroll">
          <table>
            <thead>
              <tr>
                {["Service", "Restaurant", "Status", "Checked"].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Restaurant API</td>
                <td>{restaurant}</td>
                <td>
                  <DesignStatus value={status} />
                </td>
                <td>{checked || "—"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
