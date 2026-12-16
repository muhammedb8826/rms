"use client"

import * as React from "react"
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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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

  const load = React.useCallback(async () => {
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
      if (!form.menuItemId && items[0]) {
        setForm((f) => ({ ...f, menuItemId: items[0].id }))
      }
      if (!form.ingredientId && stock[0]) {
        setForm((f) => ({ ...f, ingredientId: stock[0].id }))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth, form.menuItemId, form.ingredientId])

  React.useEffect(() => {
    load()
  }, [load])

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

  async function createRecipe() {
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
      toast.success("Recipe created")
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  const linkedIds = new Set(recipes.map((r) => r.menuItemId))
  const availableMenuItems = menuItems.filter((m) => !linkedIds.has(m.id))

  return (
    <div className="grid flex-1 gap-6 p-4 lg:grid-cols-[1fr_360px] lg:p-6">
      <section className="space-y-6">
        <div className="space-y-3 rounded-xl border p-4">
          <h2 className="text-sm font-medium">Create recipe</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Menu item</Label>
              <Select
                value={form.menuItemId || null}
                onValueChange={(v) =>
                  setForm({ ...form, menuItemId: v ?? "" })
                }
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
            </div>
            <div className="space-y-2">
              <Label>Instructions</Label>
              <Input
                value={form.instructions}
                onChange={(e) =>
                  setForm({ ...form, instructions: e.target.value })
                }
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_120px_auto]">
            <div className="space-y-2">
              <Label>Ingredient</Label>
              <Select
                value={form.ingredientId || null}
                onValueChange={(v) =>
                  setForm({ ...form, ingredientId: v ?? "" })
                }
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
            </div>
            <div className="space-y-2">
              <Label>Qty</Label>
              <Input
                type="number"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value })
                }
              />
            </div>
            <div className="flex items-end">
              <Button type="button" variant="outline" onClick={addLine}>
                Add line
              </Button>
            </div>
          </div>
          {lines.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {lines.map((l) => (
                <li key={l.ingredientId} className="flex justify-between">
                  <span>{l.name}</span>
                  <span className="tabular-nums">{l.quantity}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <Button disabled={busy} onClick={createRecipe}>
            Save recipe
          </Button>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-medium">Recipes</h2>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Menu item</TableHead>
                  <TableHead>Ingredients</TableHead>
                  <TableHead>Yield</TableHead>
                  <TableHead className="text-right">Costing</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recipes.map((recipe) => (
                  <TableRow key={recipe.id}>
                    <TableCell className="font-medium">
                      {recipe.menuItem?.name ?? recipe.menuItemId}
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
                {recipes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      No recipes yet. Create one above.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      <aside className="rounded-xl border p-4">
        <h2 className="mb-3 text-sm font-medium">Recipe costing</h2>
        {costing ? (
          <div className="space-y-4">
            <div>
              <p className="text-lg font-semibold">{costing.menuItem}</p>
              <p className="text-sm text-muted-foreground">
                Menu price {money(costing.menuPrice)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-muted-foreground">Food cost</p>
                <p className="text-lg font-semibold tabular-nums">
                  {money(costing.foodCost)}
                </p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-muted-foreground">Cost %</p>
                <p className="text-lg font-semibold tabular-nums">
                  {percent(costing.foodCostPercent)}
                </p>
              </div>
            </div>
            <ul className="space-y-2 text-sm">
              {costing.ingredients.map((line) => (
                <li
                  key={`${line.name}-${line.quantity}`}
                  className="flex justify-between gap-2 border-b pb-2 last:border-0"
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
          <p className="text-sm text-muted-foreground">
            Select a recipe to see food cost vs menu price.
          </p>
        )}
      </aside>
    </div>
  )
}
