"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { MenuCategory, MenuItem, PrepStation } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { MenuItemImage } from "@/components/menu-item-image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const STATIONS: PrepStation[] = [
  "grill",
  "pantry",
  "fryer",
  "bar",
  "dessert",
  "general",
]

export default function MenuPage() {
  const { withAuth } = useApi()
  const [categories, setCategories] = React.useState<MenuCategory[]>([])
  const [categoryName, setCategoryName] = React.useState("")
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    imageUrl: "",
    price: "",
    categoryId: "",
    prepStation: "general" as PrepStation,
    prepTimeMinutes: "10",
  })
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((token) => api.menu.categories(token))
      setCategories(data)
      if (!form.categoryId && data[0]) {
        setForm((f) => ({ ...f, categoryId: data[0].id }))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth, form.categoryId])

  React.useEffect(() => {
    load()
  }, [load])

  const items = categories.flatMap((c) =>
    (c.items ?? []).map((item) => ({ ...item, categoryName: c.name }))
  )

  async function createCategory() {
    if (!categoryName.trim()) return
    setBusy(true)
    try {
      await withAuth((token) =>
        api.menu.createCategory(token, {
          name: categoryName.trim(),
          sortOrder: categories.length + 1,
        })
      )
      setCategoryName("")
      toast.success("Category created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function createItem() {
    if (!form.name || !form.categoryId || !form.price) {
      toast.error("Name, category, and price are required")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.menu.createItem(token, {
          name: form.name,
          description: form.description || undefined,
          imageUrl: form.imageUrl.trim() || undefined,
          price: Number(form.price),
          categoryId: form.categoryId,
          prepStation: form.prepStation,
          prepTimeMinutes: Number(form.prepTimeMinutes) || undefined,
          isAvailable: true,
        })
      )
      setForm((f) => ({
        ...f,
        name: "",
        description: "",
        imageUrl: "",
        price: "",
      }))
      toast.success("Menu item created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function toggleAvailability(item: MenuItem) {
    try {
      await withAuth((token) =>
        api.menu.updateItem(token, item.id, {
          isAvailable: !item.isAvailable,
        })
      )
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed")
    }
  }

  async function deleteItem(id: string) {
    try {
      await withAuth((token) => api.menu.deleteItem(token, id))
      toast.success("Item deleted")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed")
    }
  }

  return (
    <div className="grid flex-1 gap-6 p-4 lg:grid-cols-[320px_1fr] lg:p-6">
      <aside className="space-y-6">
        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="text-sm font-medium">New category</h2>
          <Input
            placeholder="Category name"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
          />
          <Button disabled={busy} onClick={createCategory} className="w-full">
            Add category
          </Button>
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="text-sm font-medium">New menu item</h2>
          <div className="space-y-2">
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Input
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Image URL</Label>
            <Input
              placeholder="https://…"
              value={form.imageUrl}
              onChange={(e) =>
                setForm({ ...form, imageUrl: e.target.value })
              }
            />
            {form.imageUrl.trim() ? (
              <MenuItemImage
                src={form.imageUrl.trim()}
                alt={form.name || "Preview"}
                className="mt-1 aspect-video w-full rounded-lg"
              />
            ) : null}
          </div>
          <div className="space-y-2">
            <Label>Price</Label>
            <Input
              type="number"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Select
              value={form.categoryId || null}
              onValueChange={(v) =>
                setForm({ ...form, categoryId: v ?? "" })
              }
              items={categories.map((c) => ({ value: c.id, label: c.name }))}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Prep station</Label>
            <Select
              value={form.prepStation}
              onValueChange={(v) =>
                setForm({
                  ...form,
                  prepStation: (v as PrepStation) ?? "general",
                })
              }
              items={STATIONS.map((s) => ({ value: s, label: s }))}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button disabled={busy} onClick={createItem} className="w-full">
            Add item
          </Button>
        </section>
      </aside>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Menu items</h2>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14" />
                <TableHead>Item</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Station</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <MenuItemImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="size-10 rounded-lg"
                    />
                  </TableCell>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>{item.categoryName}</TableCell>
                  <TableCell className="capitalize">{item.prepStation}</TableCell>
                  <TableCell className="tabular-nums">
                    {money(item.price)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.isAvailable ? "outline" : "secondary"}>
                      {item.isAvailable ? "available" : "86'd"}
                    </Badge>
                  </TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleAvailability(item)}
                    >
                      {item.isAvailable ? "Mark sold out" : "Make available"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteItem(item.id)}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">
                    No menu items yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
        <p className="text-xs text-muted-foreground">
          Prep times default to {num(form.prepTimeMinutes)} minutes.
        </p>
      </section>
    </div>
  )
}
