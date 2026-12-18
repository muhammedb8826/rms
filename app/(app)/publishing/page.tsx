"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  Building2,
  CheckCircle2,
  FileText,
  History,
  Plus,
  UploadCloud,
} from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import { apiRequest } from "@/lib/api/client"
import type { MenuCategory } from "@/lib/api/types"
import { money } from "@/lib/format"
import {
  DesignHeading,
  DesignMetrics,
} from "@/components/design-ui"

type Publication = {
  id: string
  fields: Record<string, string>
}

export default function PublishingPage() {
  const { user } = useAuth()
  const { withAuth } = useApi()
  const [categories, setCategories] = React.useState<MenuCategory[]>([])
  const [history, setHistory] = React.useState<Publication[]>([])
  const [branch, setBranch] = React.useState("Restaurant")
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const [menu, settings, rows] = await withAuth((token) =>
        Promise.all([
          api.menu.categories(token),
          api.settings.get(token),
          apiRequest<Publication[]>("/workspace/registers/publication-history", {
            token,
          }).catch(() => []),
        ])
      )
      setCategories(menu)
      setBranch(settings.restaurantName)
      setHistory(rows)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

  React.useEffect(() => {
    void load()
  }, [load])

  const items = categories.flatMap((category) =>
    (category.items ?? []).map((item) => ({
      ...item,
      categoryName: category.name,
    }))
  )
  const hidden = items.filter((item) => !item.isAvailable)
  const published = items.filter((item) => item.isAvailable)
  const revision = "v" + Math.max(history.length, 1)

  async function publishHidden() {
    if (!hidden.length) {
      toast.message("All items are already available on POS")
      return
    }
    if (!confirm("Publish " + hidden.length + " hidden item(s) to the POS catalog?"))
      return
    setBusy(true)
    try {
      await withAuth(async (token) => {
        for (const item of hidden) {
          await api.menu.updateItem(token, item.id, { isAvailable: true })
        }
        await apiRequest("/workspace/registers/publication-history", {
          token,
          method: "POST",
          body: {
            fields: {
              Revision: "v" + (history.length + 1),
              Branch: branch,
              Changes: hidden.length + " items made available",
              "Published by": user?.name || "Manager",
              "Effective date": new Date().toLocaleString(),
              Status: "Published",
            },
          },
        }).catch(() => undefined)
      })
      toast.success("Menu published")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Publish failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="design-page">
      <DesignHeading
        title="Menu publishing"
        description="Review hidden items and publish a new revision to restaurant terminals."
        actions={
          <>
            <Link className="overview-link" href="/workspace/publication-history">
              <History size={16} />
              History
            </Link>
            <button
              type="button"
              className="overview-link design-primary"
              disabled={busy}
              onClick={() => void publishHidden()}
            >
              <UploadCloud size={16} />
              Publish all hidden
            </button>
          </>
        }
      />
      <DesignMetrics
        items={[
          { label: "Live revision", value: revision, icon: History },
          { label: "Hidden items", value: hidden.length, icon: FileText },
          { label: "Published items", value: published.length, icon: CheckCircle2 },
          { label: "Target branch", value: branch, icon: Building2 },
        ]}
      />
      <section className="design-panel">
        <header>
          <h2>Hidden from POS</h2>
          <Link href="/menu">
            <Plus size={16} />
            Create or edit item
          </Link>
        </header>
        {hidden.length ? (
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  {["Item", "SKU", "Price", "Station", ""].map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hidden.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.id.slice(0, 8)}</td>
                    <td>{money(item.price)}</td>
                    <td className="capitalize">{item.prepStation}</td>
                    <td>
                      <Link href="/menu">Edit</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="design-empty">All items are available on POS.</p>
        )}
      </section>
      <div style={{ height: 16 }} />
      <section className="design-panel">
        <header>
          <h2>Publication workflow</h2>
        </header>
        <div className="design-pillrow" style={{ paddingTop: 16 }}>
          {[
            "Create item",
            "Set price",
            "Set preparation",
            "Review changes",
            "Publish revision",
          ].map((step, index) => (
            <span key={step} className="design-chip">
              {index + 1}. {step}
            </span>
          ))}
        </div>
        <p className="design-note" style={{ margin: "0 16px 16px" }}>
          Publishing makes hidden items available on POS and records the revision
          in publication history.
        </p>
      </section>
    </div>
  )
}
