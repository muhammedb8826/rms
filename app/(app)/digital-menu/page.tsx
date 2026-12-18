"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { UploadCloud } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { MenuCategory } from "@/lib/api/types"
import { money } from "@/lib/format"
import { MenuItemImage } from "@/components/menu-item-image"
import { DesignHeading } from "@/components/design-ui"

export default function DigitalMenuPage() {
  const { withAuth } = useApi()
  const [categories, setCategories] = React.useState<MenuCategory[]>([])
  const [restaurant, setRestaurant] = React.useState("Qenenia Restaurant")
  const [branch, setBranch] = React.useState("")

  React.useEffect(() => {
    withAuth((token) =>
      Promise.all([api.menu.categories(token), api.settings.get(token)])
    )
      .then(([menu, settings]) => {
        setCategories(menu)
        setRestaurant(settings.restaurantName)
        setBranch(String(settings.preferences?.branch?.["Default branch"] || ""))
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Failed to load")
      )
  }, [withAuth])

  const items = categories.flatMap((category) =>
    (category.items ?? [])
      .filter((item) => item.isAvailable)
      .map((item) => ({ ...item, categoryName: category.name }))
  )

  return (
    <div className="design-page">
      <DesignHeading
        title="Digital menu"
        description="Preview the customer-facing menu from the published catalog."
        actions={
          <Link className="overview-link" href="/publishing">
            <UploadCloud size={16} />
            Manage publication
          </Link>
        }
      />
      <section className="design-panel">
        <header>
          <h2>Customer menu preview</h2>
        </header>
        <div className="p-6 text-center">
          <h1>{restaurant}</h1>
          <p className="text-muted-foreground">
            {branch || restaurant} · {items.length} published items
          </p>
        </div>
        <div className="design-product-grid">
          {items.map((item) => (
            <article key={item.id} className="design-product">
              <MenuItemImage
                src={item.imageUrl}
                alt={item.name}
                className="aspect-[4/3] w-full"
              />
              <div className="design-product-body">
                <b>{item.name}</b>
                <p className="text-sm text-muted-foreground">
                  {item.description || item.categoryName}
                </p>
                <strong>{money(item.price)}</strong>
              </div>
            </article>
          ))}
        </div>
        {!items.length && (
          <p className="design-empty">No published items are available.</p>
        )}
      </section>
    </div>
  )
}
