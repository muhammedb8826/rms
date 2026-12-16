"use client"

import * as React from "react"
import { BookOpenIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type {
  Ingredient,
  MenuItem,
  Recipe,
  RecipeCosting,
} from "@/lib/api/types"
import { money, num, percent } from "@/lib/format"
import { MenuItemImage } from "@/components/menu-item-image"
import {
  EmptyState,
  Field,
  ListShell,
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

export default function RecipesPage() {
  const { withAuth } = useApi()
  const [recipes, setRecipes] = React.useState<Recipe[]>([])
  const [menuItems, setMenuItems] = React.useState<MenuItem[]>([])
  const [ingredients, setIngredients] = React.useState<Ingredient[]>([])
  const [costing, setCosting] = React.useState<RecipeCosting | null>(null)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    menuItemId: "",
    instructions: "",
    ingredientId: "",
    quantity: "0.1",
  })
  const [lines, setLines] = React.useState<
    { ingredientId: string; name: string; quantity: number }[]
  >([])
  const [busy, setBusy] = React.useState(false)
  const [viewMode, setViewMode] = useViewMode("rms.recipes.view", "table")

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const [recipeRows, items, stock] = await withAuth(async (token) =>
        Promise.all([
          api.recipes.list(token),
          api.menu.items(token),
          api.inventory.ingredients(token),
        ])
      )
      setRecipes(recipeRows)
      setMenuItems(items)
      setIngredients(stock)
      setForm((f) => ({
        ...f,
        menuItemId: f.menuItemId || items[0]?.id || "",
        ingredientId: f.ingredientId || stock[0]?.id || "",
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

  const linkedIds = new Set(recipes.map((r) => r.menuItemId))
  const availableMenuItems = menuItems.filter((m) => !linkedIds.has(m.id))

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return recipes
    return recipes.filter((recipe) =>
      (recipe.menuItem?.name ?? "").toLowerCase().includes(q)
    )
  }, [recipes, search])

  async function showCosting(id: string) {
    setSelectedId(id)
    try {
      const data = await withAuth((token) => api.recipes.costing(token, id))
      setCosting(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Costing failed")
    }
  }

  function addLine() {
    const ingredient = ingredients.find((i) => i.id === form.ingredientId)
    if (!ingredient) return
    const quantity = Number(form.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error("Enter a valid quantity")
      return
    }
    setLines((prev) => {
      const existing = prev.find((l) => l.ingredientId === ingredient.id)
      if (existing) {
        return prev.map((l) =>
          l.ingredientId === ingredient.id
            ? { ...l, quantity: l.quantity + quantity }
            : l
        )
      }
      return [
        ...prev,
        {
          ingredientId: ingredient.id,
          name: ingredient.name,
          quantity,
        },
      ]
    })
  }

  async function createRecipe(e: React.FormEvent) {
    e.preventDefault()
    if (!form.menuItemId || lines.length === 0) {
      toast.error("Pick a menu item and at least one ingredient")
      return
    }
    setBusy(true)
    try {
      await withAuth((token) =>
        api.recipes.create(token, {
          menuItemId: form.menuItemId,
          instructions: form.instructions || undefined,
          portionYield: 1,
          ingredients: lines.map((l) => ({
            ingredientId: l.ingredientId,
            quantity: l.quantity,
          })),
        })
      )
      setLines([])
      setForm((f) => ({ ...f, instructions: "" }))
      setCreateOpen(false)
      toast.success("Recipe created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Kitchen recipes"
        eyebrowIcon={<BookOpenIcon className="size-3.5 text-[#FF7900]" />}
        title="Recipes"
        description="Link menu items to ingredients and check food cost vs sell price."
        actions={
          <Button
            className="q-press gap-2 bg-[#FF7900] text-white hover:bg-[#e56d00]"
            onClick={() => setCreateOpen(true)}
          >
            <PlusIcon className="size-4" />
            New recipe
          </Button>
        }
      />

      <div className="grid flex-1 gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <PageToolbar
            search={{
              value: search,
              onChange: setSearch,
              placeholder: "Search by menu item",
            }}
            actions={<ViewModeToggle value={viewMode} onChange={setViewMode} />}
          />

          <ListShell
            title="Recipe book"
            subtitle={loading ? "Loading…" : `${filtered.length} recipes`}
          >
            {loading ? (
              <div className="px-5 py-12 text-center text-sm text-muted-foreground">
                Loading recipes…
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<BookOpenIcon className="size-5" />}
                  title="No recipes yet"
                  description="Create a recipe to track ingredient cost for each dish."
                  action={
                    <Button
                      className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
                      onClick={() => setCreateOpen(true)}
                    >
                      New recipe
                    </Button>
                  }
                />
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                {filtered.map((recipe) => (
                  <article
                    key={recipe.id}
                    className="q-interactive space-y-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex items-center gap-3">
                      <MenuItemImage
                        src={recipe.menuItem?.imageUrl}
                        alt={recipe.menuItem?.name ?? "Item"}
                        className="size-12 rounded-lg"
                      />
                      <div>
                        <p className="font-semibold">
                          {recipe.menuItem?.name ?? recipe.menuItemId}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {recipe.ingredients.length} ingredients · yield{" "}
                          {num(recipe.portionYield)}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="w-full"
                      variant={
                        selectedId === recipe.id ? "default" : "outline"
                      }
                      onClick={() => showCosting(recipe.id)}
                    >
                      View cost
                    </Button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Menu item</TableHead>
                      <TableHead>Ingredients</TableHead>
                      <TableHead>Yield</TableHead>
                      <TableHead className="text-right">Costing</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((recipe) => (
                      <TableRow key={recipe.id} className="hover:bg-muted/40">
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <MenuItemImage
                              src={recipe.menuItem?.imageUrl}
                              alt={recipe.menuItem?.name ?? "Item"}
                              className="size-9 rounded-lg"
                            />
                            <span className="font-medium">
                              {recipe.menuItem?.name ?? recipe.menuItemId}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {recipe.ingredients.length}
                          </Badge>
                        </TableCell>
                        <TableCell>{num(recipe.portionYield)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant={
                              selectedId === recipe.id ? "default" : "outline"
                            }
                            onClick={() => showCosting(recipe.id)}
                          >
                            View cost
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </ListShell>
        </div>

        <aside className="q-surface h-fit p-5">
          <h2 className="mb-3 font-heading text-base font-semibold text-foreground">
            Recipe costing
          </h2>
          {costing ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <MenuItemImage
                  src={costing.imageUrl}
                  alt={costing.menuItem}
                  className="size-16 shrink-0 rounded-xl"
                />
                <div>
                  <p className="text-lg font-semibold text-foreground">
                    {costing.menuItem}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Selling price {money(costing.menuPrice)}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-muted p-3">
                  <p className="text-muted-foreground">Ingredient cost</p>
                  <p className="text-lg font-semibold tabular-nums text-foreground">
                    {money(costing.foodCost)}
                  </p>
                </div>
                <div className="rounded-lg bg-muted p-3">
                  <p className="text-muted-foreground">Food cost %</p>
                  <p className="text-lg font-semibold tabular-nums text-[#FF7900]">
                    {percent(costing.foodCostPercent)}
                  </p>
                </div>
              </div>
              <div>
                <div className="mb-2 flex justify-between text-xs text-muted-foreground">
                  <span>Cost</span>
                  <span>Margin</span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-emerald-500/30">
                  <div
                    className="h-full bg-[#FF7900]"
                    style={{
                      width: `${Math.min(100, Math.max(0, costing.foodCostPercent))}%`,
                    }}
                  />
                </div>
              </div>
              <ul className="space-y-2 text-sm">
                {costing.ingredients.map((line) => (
                  <li
                    key={`${line.name}-${line.quantity}`}
                    className="flex justify-between gap-2 border-b border-border pb-2 last:border-0"
                  >
                    <span>
                      {line.name}
                      <span className="block text-xs text-muted-foreground">
                        {line.quantity} {line.unit} @ {money(line.unitCost)}
                      </span>
                    </span>
                    <span className="tabular-nums">{money(line.lineCost)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState
              title="Select a recipe"
              description="Open costing to compare food cost against menu price."
              className="border-0 py-8"
            />
          )}
        </aside>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={createRecipe}>
            <DialogHeader>
              <DialogTitle>New recipe</DialogTitle>
              <DialogDescription>
                Attach ingredients and quantities to a menu item.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4">
              <Field label="Menu item">
                <Select
                  value={form.menuItemId || null}
                  onValueChange={(v: string | null) =>
                    setForm({ ...form, menuItemId: v ?? "" })
                  }
                  items={availableMenuItems.map((m) => ({
                    value: m.id,
                    label: m.name,
                  }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select item" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMenuItems.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Instructions">
                <Input
                  value={form.instructions}
                  onChange={(e) =>
                    setForm({ ...form, instructions: e.target.value })
                  }
                  placeholder="Optional prep notes"
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-[1fr_100px_auto]">
                <Field label="Ingredient">
                  <Select
                    value={form.ingredientId || null}
                    onValueChange={(v: string | null) =>
                      setForm({ ...form, ingredientId: v ?? "" })
                    }
                    items={ingredients.map((i) => ({
                      value: i.id,
                      label: `${i.name} (${i.unit})`,
                    }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select ingredient" />
                    </SelectTrigger>
                    <SelectContent>
                      {ingredients.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.name} ({i.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Qty">
                  <Input
                    type="number"
                    value={form.quantity}
                    onChange={(e) =>
                      setForm({ ...form, quantity: e.target.value })
                    }
                  />
                </Field>
                <div className="flex items-end">
                  <Button type="button" variant="outline" onClick={addLine}>
                    Add
                  </Button>
                </div>
              </div>
              {lines.length > 0 ? (
                <ul className="space-y-1 rounded-xl border border-border bg-muted/40 p-3 text-sm">
                  {lines.map((l) => (
                    <li key={l.ingredientId} className="flex justify-between">
                      <span>{l.name}</span>
                      <span className="tabular-nums">{l.quantity}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Add at least one ingredient line.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="bg-[#FF7900] text-white hover:bg-[#e56d00]"
              >
                Save recipe
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageFrame>
  )
}
