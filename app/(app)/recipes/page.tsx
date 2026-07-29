"use client"

import * as React from "react"
import { toast } from "sonner"

import { useApi } from "@/hooks/use-api"
import { api } from "@/lib/api"
import type { Recipe, RecipeCosting } from "@/lib/api/types"
import { money, num, percent } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  const [costing, setCosting] = React.useState<RecipeCosting | null>(null)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const data = await withAuth((token) => api.recipes.list(token))
      setRecipes(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load")
    }
  }, [withAuth])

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

  return (
    <div className="grid flex-1 gap-6 p-4 lg:grid-cols-[1fr_360px] lg:p-6">
      <section className="space-y-3">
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
                      variant={selectedId === recipe.id ? "default" : "outline"}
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
                    No recipes yet. Create them via POST /recipes.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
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
