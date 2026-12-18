"use client"
import Link from "next/link"
import { useContext } from "react"
import { RestaurantContext } from "@/components/app-shell"
import { WaiterPicker, WaiterSwitch } from "@/components/waiter-switch"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
export default function Terminal() {
  const { user, token, logout } = useAuth()
  const config = useContext(RestaurantContext)
  const enabled =
    config?.preferences?.["staff-config"]?.[
      "Enable fast employee switching"
    ] !== false
  if (!user || !token) return null
  return (
    <div className="design-page">
      <div className="design-heading">
        <div>
          <h1>Shared waiter terminal</h1>
          <p>Choose your name and enter your PIN to resume your orders.</p>
        </div>
        <Link href="/pos">Open POS &rarr;</Link>
      </div>
      <section className="design-panel p-5">
        {enabled ? (
          <WaiterPicker terminal />
        ) : (
          <p>PIN switching has been disabled by the restaurant.</p>
        )}
        {enabled && user.role === "waiter" ? (
          <WaiterSwitch name={user.name} token={token} disabled={false} />
        ) : (
          <Button
            onClick={() => {
              logout()
              window.location.replace("/login")
            }}
          >
            Sign in as another employee
          </Button>
        )}
      </section>
    </div>
  )
}
