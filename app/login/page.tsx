"use client"
import * as React from "react"
import { WaiterPicker } from "@/components/waiter-switch"
import { Button } from "@/components/ui/button"
import { apiRequest } from "@/lib/api/client"
import {
  persistAuth,
  getStoredUser,
  getStoredToken,
} from "@/lib/api/auth-storage"
import type { AuthUser } from "@/lib/api/types"

function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")
}
function random() {
  return encode(crypto.getRandomValues(new Uint8Array(32)))
}
function home(user: AuthUser) {
  location.replace(
    ["chef", "barista"].includes(user.role)
      ? "/kds"
      : ["owner", "manager"].includes(user.role)
        ? "/dashboard"
        : user.role === "cashier"
          ? "/cashier"
          : "/pos",
  )
}
async function start() {
  const { issuer, clientId, redirectUri } = await apiRequest<{
    issuer: string
    clientId: string
    redirectUri: string
  }>("/auth/identity")
  if (new URL(redirectUri).origin !== location.origin)
    throw Error("Open RMS at " + redirectUri)
  const state = random(),
    verifier = random(),
    nonce = random()
  const challenge = encode(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  )
  sessionStorage.setItem("rms.oidc", JSON.stringify({ state, verifier, nonce }))
  location.assign(
    issuer +
      "/protocol/openid-connect/auth?" +
      new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        prompt: "login",
        state,
        nonce,
        code_challenge: challenge,
        code_challenge_method: "S256",
      }),
  )
}
export default function Login() {
  const [error, setError] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const once = React.useRef(false)
  React.useEffect(() => {
    if (once.current) return
    once.current = true
    const q = new URLSearchParams(location.search)
    const code = q.get("code")
    if (!code && !q.has("error")) {
      const user = getStoredUser()
      if (user && getStoredToken()) home(user)
      return
    }
    history.replaceState(null, "", "/login")
    const pending = JSON.parse(sessionStorage.getItem("rms.oidc") || "null")
    sessionStorage.removeItem("rms.oidc")
    if (!code || !pending || pending.state !== q.get("state")) {
      setError("Sign-in expired or cancelled. Please try again.")
      return
    }
    setBusy(true)
    apiRequest<{ accessToken: string; user: AuthUser }>("/auth/keycloak", {
      method: "POST",
      body: { code, nonce: pending.nonce, verifier: pending.verifier },
    })
      .then((res) => {
        persistAuth(res.accessToken, res.user)
        home(res.user)
      })
      .catch((e) => {
        setError(e.message)
        setBusy(false)
      })
  }, [])
  return (
    <main className="grid min-h-dvh place-items-center bg-[#10233c] p-4">
      <section className="w-full max-w-md space-y-5 rounded-3xl bg-card p-6 shadow-xl sm:p-9">
        <h1 className="text-2xl font-bold">
          <span className="text-orange-500">Q</span>enenia RMS
        </h1>
        {!busy && <WaiterPicker />}
        <p className="text-sm text-muted-foreground">
          Sign in with your restaurant staff account.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          className="h-12 w-full bg-orange-600 text-white hover:bg-orange-700"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            start().catch((e) => {
              setError(e.message)
              setBusy(false)
            })
          }}
        >
          {busy ? "Signing in..." : "Sign in with Keycloak"}
        </Button>

      </section>
    </main>
  )
}
