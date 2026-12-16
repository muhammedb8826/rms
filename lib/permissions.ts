import type { AuthUser, Role } from "@/lib/api/types"

export const MANAGEMENT_ROLES: Role[] = ["owner", "manager"]
export const POS_ROLES: Role[] = ["owner", "manager", "cashier", "waiter"]
export const KDS_ROLES: Role[] = [
  "owner",
  "manager",
  "waiter",
  "chef",
  "barista",
]
export const INVENTORY_ROLES: Role[] = ["owner", "manager"]
export const RECIPE_ROLES: Role[] = ["owner", "manager", "chef"]
export const STAFF_ROLES: Role[] = ["owner", "manager"]
export const CRM_ROLES: Role[] = ["owner", "manager", "cashier", "waiter"]

export function hasRole(user: AuthUser | null, roles: Role[]): boolean {
  if (!user) return false
  return roles.includes(user.role)
}

export function canViewDashboard(user: AuthUser | null): boolean {
  return (
    hasRole(user, MANAGEMENT_ROLES) && Boolean(user?.canViewSensitiveReports)
  )
}

export function canUseCash(user: AuthUser | null): boolean {
  return Boolean(user?.canAccessCashDrawer)
}

export function canVoid(user: AuthUser | null): boolean {
  return Boolean(user?.canVoidOrders)
}
