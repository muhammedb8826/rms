"use client"

import * as React from "react"
import { PlusIcon, SquareMenuIcon, TagsIcon } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { MenuCategory, MenuItem, PrepStation } from "@/lib/api/types"
import { money, num } from "@/lib/format"
import { MenuItemImage } from "@/components/menu-item-image"
import {
  EmptyState,
  Field,
  ListShell,
  Metric,
  PageFrame,
  PageHeader,
  PageToolbar,
  ViewModeToggle,
  useViewMode,
} from "@/components/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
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
  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [loading, setLoading] = React.useState(true)
  const [itemOpen, setItemOpen] = React.useState(false)
  const [categoryOpen, setCategoryOpen] = React.useState(false)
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
  const [viewMode, setViewMode] = useViewMode("rms.menu.view", "table")
  const [stationFilter, setStationFilter] = React.useState("all")
  const [availabilityFilter, setAvailabilityFilter] = React.useState("all")

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const data = await withAuth((token) => api.menu.categories(token))
      setCategories(data)
      setForm((f) => ({
        ...f,
        categoryId: f.categoryId || data[0]?.id || "",
      }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [withAuth])

  React.useEffect(() => {
    load()
  }, [load])

  const items = React.useMemo(() => {
    const flat = categories.flatMap((c) =>
      (c.items ?? []).map((item) => ({ ...item, categoryName: c.name }))
    )
    const q = search.trim().toLowerCase()
    return flat.filter((item) => {
      if (categoryFilter !== "all" && item.categoryId !== categoryFilter) {
        return false
      }
      if (stationFilter !== "all" && item.prepStation !== stationFilter) {
        return false
      }
      if (availabilityFilter === "available" && !item.isAvailable) return false
      if (availabilityFilter === "86" && item.isAvailable) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        item.prepStation.toLowerCase().includes(q)
      )
    })
  }, [categories, search, categoryFilter, stationFilter, availabilityFilter])

  const availableCount = items.filter((i) => i.isAvailable).length

  async function createCategory(e: React.FormEvent) {
    e.preventDefault()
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
      setCategoryOpen(false)
      toast.success("Category created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  async function createItem(e: React.FormEvent) {
    e.preventDefault()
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
      setItemOpen(false)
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
    <PageFrame>
      <PageHeader
        eyebrow="Kitchen catalog"
        eyebrowIcon={<SquareMenuIcon className="size-3.5 text-[#FF7900]" />}
        title="Menu"
        description="Categories, prices, prep stations, and 86 status for service."
        actions={
          <>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => setCategoryOpen(true)}
            >
              <TagsIcon className="size-4" />
              Category
            </Button>
            <Button
              className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
              onClick={() => setItemOpen(true)}
            >
              <PlusIcon className="size-4" />
              Add item
            </Button>
          </>
        }
      />

      <div className="q-fade-in grid gap-3 sm:grid-cols-3">
        <Metric
          label="Items"
          value={String(items.length)}
          hint="In current view"
          tone="navy"
        />
        <Metric
          label="Available"
          value={String(availableCount)}
          hint="Ready to sell"
          tone="orange"
        />
        <Metric
          label="Categories"
          value={String(categories.length)}
          hint="Menu sections"
          tone="soft"
        />
      </div>

      <PageToolbar
        search={{
          value: search,
          onChange: setSearch,
          placeholder: "Search items or stations",
        }}
        filters={
          <>
            <Select
              value={categoryFilter}
              onValueChange={(v: string | null) =>
                setCategoryFilter(v ?? "all")
              }
              items={[
                { value: "all", label: "All categories" },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            >
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={stationFilter}
              onValueChange={(v: string | null) =>
                setStationFilter(v ?? "all")
              }
              items={[
                { value: "all", label: "All stations" },
                ...STATIONS.map((s) => ({ value: s, label: s })),
              ]}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stations</SelectItem>
                {STATIONS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={availabilityFilter}
              onValueChange={(v: string | null) =>
                setAvailabilityFilter(v ?? "all")
              }
              items={[
                { value: "all", label: "All status" },
                { value: "available", label: "Available" },
                { value: "86", label: "86'd" },
              ]}
            >
              <SelectTrigger className="w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="86">86&apos;d</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
        actions={<ViewModeToggle value={viewMode} onChange={setViewMode} />}
      />

      <ListShell
        title="Menu items"
        subtitle={
          loading
            ? "Loading…"
            : `Prep times default to ${num(form.prepTimeMinutes)} min`
        }
      >
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-muted-foreground">
            Loading menu…
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<SquareMenuIcon className="size-5" />}
              title="No menu items"
              description="Add a category, then create the first dish or drink."
              action={
                <Button
                  className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                  onClick={() => setItemOpen(true)}
                >
                  Add item
                </Button>
              }
            />
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="q-interactive overflow-hidden rounded-xl border border-border bg-card"
              >
                <MenuItemImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="aspect-[4/3] w-full"
                />
                <div className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.categoryName} · {item.prepStation}
                      </p>
                    </div>
                    <Badge
                      variant={item.isAvailable ? "outline" : "secondary"}
                    >
                      {item.isAvailable ? "available" : "86'd"}
                    </Badge>
                  </div>
                  <p className="font-heading text-lg font-semibold text-[#FF7900]">
                    {money(item.price)}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => toggleAvailability(item)}
                    >
                      {item.isAvailable ? "86" : "Available"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteItem(item.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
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
                  <TableRow key={item.id} className="hover:bg-muted/40">
                    <TableCell>
                      <MenuItemImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="size-10 rounded-lg"
                      />
                    </TableCell>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>{item.categoryName}</TableCell>
                    <TableCell className="capitalize">
                      {item.prepStation}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {money(item.price)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={item.isAvailable ? "outline" : "secondary"}
                      >
                        {item.isAvailable ? "available" : "86'd"}
                      </Badge>
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleAvailability(item)}
                      >
                        {item.isAvailable ? "86" : "Available"}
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
              </TableBody>
            </Table>
          </div>
        )}
      </ListShell>

      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={createCategory}>
            <DialogHeader>
              <DialogTitle>New category</DialogTitle>
              <DialogDescription>
                Group items for POS and kitchen routing.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Field label="Name">
                <Input
                  autoFocus
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="e.g. Mains, Drinks"
                />
              </Field>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoryOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              >
                Save category
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={itemOpen} onOpenChange={setItemOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={createItem}>
            <DialogHeader>
              <DialogTitle>Add menu item</DialogTitle>
              <DialogDescription>
                Price, prep station, and photo for the floor and POS.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4 sm:grid-cols-2">
              <Field label="Name" className="sm:col-span-2">
                <Input
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <Input
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </Field>
              <Field label="Image URL" className="sm:col-span-2">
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
                    className="mt-2 aspect-video w-full rounded-lg"
                  />
                ) : null}
              </Field>
              <Field label="Price">
                <Input
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </Field>
              <Field label="Prep minutes">
                <Input
                  type="number"
                  value={form.prepTimeMinutes}
                  onChange={(e) =>
                    setForm({ ...form, prepTimeMinutes: e.target.value })
                  }
                />
              </Field>
              <Field label="Category">
                <Select
                  value={form.categoryId || null}
                  onValueChange={(v: string | null) =>
                    setForm({ ...form, categoryId: v ?? "" })
                  }
                  items={categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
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
              </Field>
              <Field label="Prep station">
                <Select
                  value={form.prepStation}
                  onValueChange={(v: string | null) =>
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
              </Field>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setItemOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              >
                Save item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}
