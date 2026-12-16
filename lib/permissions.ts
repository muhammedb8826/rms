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

export function hasPermission(
  user: AuthUser | null | undefined,
  code: string
): boolean {
  if (!user) return false
  if (user.role === "owner") return true
  if (user.permissions?.includes(code)) return true

  if (code === "cash.drawer") return Boolean(user.canAccessCashDrawer)
  if (code === "orders.void" || code === "payments.refund") {
    return Boolean(user.canVoidOrders)
  }
  if (code === "reports.sensitive") {
    return Boolean(user.canViewSensitiveReports)
  }
  return false
}

export function canViewDashboard(user: AuthUser | null): boolean {
  return (
    hasRole(user, MANAGEMENT_ROLES) &&
    hasPermission(user, "reports.sensitive")
  )
}

export function canUseCash(user: AuthUser | null): boolean {
  return hasPermission(user, "cash.drawer")
}

export function canVoid(user: AuthUser | null): boolean {
  return hasPermission(user, "orders.void")
}
