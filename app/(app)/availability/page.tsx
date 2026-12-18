"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { BookOpen } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { MenuCategory } from "@/lib/api/types"
import { money } from "@/lib/format"
import { DesignHeading, DesignStatus } from "@/components/design-ui"

export default function AvailabilityPage() {
  const { withAuth } = useApi()
  const [categories, setCategories] = React.useState<MenuCategory[]>([])
  const [query, setQuery] = React.useState("")
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(() => {
    withAuth((token) => api.menu.categories(token))
      .then(setCategories)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
      .finally(() => setLoading(false))
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

  const items = categories.flatMap((category) =>
    (category.items ?? []).map((item) => ({ ...item, categoryName: category.name }))
  )
  const filtered = items.filter((item) =>
    (item.name + " " + item.categoryName)
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )

  async function toggle(id: string, isAvailable: boolean) {
    try {
      await withAuth((token) =>
        api.menu.updateItem(token, id, { isAvailable: !isAvailable })
      )
      toast.success("Availability updated")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed")
    }
  }

  return (
    <div className="design-page">
      <DesignHeading
        title="Availability"
        description="Temporarily hide menu items from sale without deleting them."
        actions={
          <Link className="overview-link" href="/menu">
            <BookOpen size={16} />
            Menu items
          </Link>
        }
      />
      <section className="design-panel">
        <header className="design-toolbar">
          <label className="design-search">
            <input
              type="search"
              placeholder="Search items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </header>
        {loading ? (
          <p className="design-empty">Loading availability…</p>
        ) : (
          <div className="register-scroll">
            <table>
              <thead>
                <tr>
                  {["Item", "Category", "Price", "Status", "Available on POS"].map(
                    (c) => (
                      <th key={c}>{c}</th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Item">
                      <b>{item.name}</b>
                    </td>
                    <td data-label="Category">{item.categoryName}</td>
                    <td data-label="Price">{money(item.price)}</td>
                    <td data-label="Status">
                      <DesignStatus
                        value={item.isAvailable ? "Available" : "Hidden"}
                      />
                    </td>
                    <td data-label="Available on POS">
                      <input
                        className="design-switch"
                        type="checkbox"
                        role="switch"
                        aria-checked={item.isAvailable}
                        aria-label={"Availability for " + item.name}
                        checked={item.isAvailable}
                        onChange={() => toggle(item.id, item.isAvailable)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && <p className="design-empty">No menu items</p>}
          </div>
        )}
      </section>
    </div>
  )
}
