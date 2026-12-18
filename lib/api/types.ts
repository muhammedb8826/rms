export type Role =
  | "owner"
  | "manager"
  | "cashier"
  | "waiter"
  | "chef"
  | "barista"

export type PrepStation =
  | "grill"
  | "pantry"
  | "fryer"
  | "bar"
  | "dessert"
  | "general"

export type TableStatus = "available" | "occupied" | "reserved" | "dirty"

export type OrderType = "dine_in" | "takeaway" | "online" | "delivery"

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled"

export type OrderItemStatus =
  | "queued"
  | "preparing"
  | "ready"
  | "served"
  | "voided"

/** Catalog payment method code (e.g. cash, card, telebirr). */
export type PaymentMethod = string

export interface PaymentMethodDef {
  id: string
  code: string
  name: string
  affectsCashDrawer: boolean
  requiresReference: boolean
  isActive: boolean
  sortOrder: number
  createdAt?: string
  updatedAt?: string
}

export type PurchaseOrderStatus = "draft" | "sent" | "received" | "cancelled"

export type OrderPaymentStatus =
  | "unpaid"
  | "partially_paid"
  | "paid"
  | "refunded"

export type OrderInventoryStatus = "pending" | "consumed" | "released"

export type CashSessionStatus = "open" | "closed"

export type OrderFlowMode = "standard" | "waiter_float"

export type ReservationStatus =
  | "booked"
  | "seated"
  | "cancelled"
  | "no_show"
  | "completed"

export interface PermissionDefinition {
  id: string
  code: string
  name: string
  module: string
  description: string | null
}

export interface RolePermissions {
  role: Role
  label: string
  permissions: string[]
}

export interface AuthUser {
 terminalId?:string
 terminalTimeout?:number
  id: string
  name: string
  email: string
  role: Role
  permissions?: string[]
  canAccessCashDrawer: boolean
  canVoidOrders: boolean
  canViewSensitiveReports: boolean
}

export interface AuthResponse {
  accessToken: string
  user: AuthUser
}

export interface User extends AuthUser {
  hourlyRate: string | number
  isActive: boolean
  phone?: string | null
  avatarUrl?: string | null
  address?: string | null
  hireDate?: string | null
  employmentType?: string | null
  notes?: string | null
  assignedTableIds?: string[] | null
  createdAt: string
  updatedAt?: string
  passwordHash?: string
}

export type EmploymentType = "full_time" | "part_time" | "contract" | "temporary"

export interface CreateStaffPayload {
  name: string
  email: string
  role?: Role
  phone?: string
  avatarUrl?: string
  address?: string
  hireDate?: string
  employmentType?: string
  notes?: string
  assignedTableIds?: string[]
  permissionCodes?: string[]
  firstShift?: {
    startTime: string
    endTime: string
    notes?: string
  }
}

export interface MenuItem {
  id: string
  name: string
  description: string | null
  imageUrl: string | null
  price: string | number
  prepStation: PrepStation
  isAvailable: boolean
  prepTimeMinutes: number | null
  categoryId: string
  category?: { id: string; name: string }
  createdAt?: string
  updatedAt?: string
}

export interface MediaAsset {
  id: string
  filename: string
  originalName: string
  mimeType: string
  size: number
  url: string
  uploadedById: string | null
  createdAt: string
  updatedAt?: string
}

export interface MenuCategory {
  id: string
  name: string
  sortOrder: number
  isActive: boolean
  items?: MenuItem[]
  createdAt?: string
  updatedAt?: string
}

export interface RestaurantTable {
  id: string
  name: string
  capacity: number
  status: TableStatus
  floorX: number
  floorY: number
  floorWidth: number
  floorHeight: number
  floorSection: number
  createdAt?: string
  updatedAt?: string
}

export interface OrderItem {
  id: string
  orderId: string
  menuItemId: string
  name: string
  quantity: number
  unitPrice: string | number
  lineTotal: string | number
  prepStation: PrepStation
  status: OrderItemStatus
  notes: string | null
  startedAt: string | null
  readyAt: string | null
}

export interface Payment {
  id: string
  orderId: string
  method: PaymentMethod
  status: string
  amount: string | number
  tipAmount: string | number
  externalReference: string | null
  cardLast4: string | null
  walletProvider: string | null
  processedById: string
  failureReason: string | null
  createdAt: string
}

export interface Order {
  id: string
  orderNumber: string
  type: OrderType
  status: OrderStatus
  paymentStatus: OrderPaymentStatus
  inventoryStatus: OrderInventoryStatus
  tableId: string | null
  serverId: string
  customerId?: string | null
  customerName: string | null
  customerPhone: string | null
  deliveryAddress: string | null
  notes: string | null
  subtotal: string | number
  discountAmount: string | number
  discountPercent: string | number
  taxAmount: string | number
  serviceChargeAmount?: string | number
  total: string | number
  sentToKitchenAt: string | null
  advanceSettledAt?: string | null
  advanceSettlementAmount?: string | number | null
  completedAt: string | null
  items: OrderItem[]
  table?: { id: string; name: string; status?: TableStatus } | null
  server?: { id: string; name: string } | null
  payments?: Payment[]
  createdAt: string
  updatedAt: string
}

export interface RestaurantSettings {
  preferences?: Record<string,Record<string,string | boolean>>
  id: string
  restaurantName: string
  currency: string
  taxRatePercent: string | number
  serviceChargePercent: string | number
  orderFlowMode: OrderFlowMode
  address: string | null
  phone: string | null
  email: string | null
  receiptHeader: string | null
  receiptFooter: string | null
  invoiceTitle: string
  invoiceNotes: string | null
  kotHeader: string | null
  kotFooter: string | null
  printPaperWidthMm: number
  printShowLogo: boolean
  printShowTaxBreakdown: boolean
  createdAt: string
  updatedAt: string
}

export interface WaiterFloatSession {
  id: string
  status: CashSessionStatus
  waiterId: string
  openedById: string
  closedById: string | null
  openingFloat: string | number
  settledToHouse: string | number
  customerCollected: string | number
  customerRemitted: string | number
  unusedAdvance?: string | number
  expectedReturn?: string | number
  closingCash: string | number | null
  expectedCash: string | number | null
  variance: string | number | null
  notes: string | null
  openedAt: string
  closedAt: string | null
  waiter?: User
  openedBy?: User
  closedBy?: User | null
}

export interface Supplier {
  id: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface Customer {
  id: string
  name: string
  phone: string | null
  email: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface Reservation {
  id: string
  customerId: string | null
  tableId: string | null
  guestName: string
  guestPhone: string | null
  partySize: number
  reservedAt: string
  status: ReservationStatus
  notes: string | null
  customer?: Customer | null
  table?: RestaurantTable | null
  createdAt: string
  updatedAt: string
}

export interface CashSession {
  id: string
  status: CashSessionStatus
  openedById: string
  closedById: string | null
  openingFloat: string | number
  closingCash: string | number | null
  expectedCash: string | number | null
  variance: string | number | null
  notes: string | null
  openedAt: string
  closedAt: string | null
  openedBy?: User
  closedBy?: User | null
}

export interface StockMovement {
  id: string
  ingredientId: string
  type: string
  quantityDelta: string | number
  quantityAfter: string | number
  unitCost: string | number | null
  referenceType: string | null
  referenceId: string | null
  notes: string | null
  createdById: string | null
  createdAt: string
  ingredient?: Ingredient
}

export interface CreateOrderItem {
  menuItemId: string
  quantity: number
  notes?: string
}

export interface CreateOrderPayload {
  type: OrderType
  tableId?: string
  notes?: string
  discountPercent?: number
  customerName?: string
  customerPhone?: string
  deliveryAddress?: string
  items: CreateOrderItem[]
}

export interface PaymentSplit {
  method: PaymentMethod
  amount: number
  tipAmount?: number
  cardLast4?: string
  walletProvider?: string
}

export interface PaymentResult {
  payments: Payment[]
  remaining: number
  order: { id: string; status: OrderStatus; total: string | number }
}

export interface KdsTicketItem {
  id: string
  name: string
  quantity: number
  notes: string | null
  prepStation: PrepStation
  status: OrderItemStatus
  startedAt: string | null
  readyAt: string | null
}

export interface KdsTicket {
  orderId: string
  orderNumber: string
  type: OrderType
  table: { id: string; name: string } | null
  sentToKitchenAt: string
  elapsedSeconds: number
  items: KdsTicketItem[]
}

export interface Ingredient {
  id: string
  name: string
  unit: string
  quantityOnHand: string | number
  reorderThreshold: string | number
  reorderQuantity: string | number
  unitCost: string | number
  supplierName: string | null
  supplierId?: string | null
  supplier?: Supplier | null
  createdAt?: string
  updatedAt?: string
}

export interface PurchaseOrderItem {
  id: string
  ingredientId: string
  quantity: string | number
  unitCost: string | number
  lineTotal: string | number
  ingredient?: Ingredient
}

export interface PurchaseOrder {
  id: string
  poNumber: string
  status: PurchaseOrderStatus
  supplierName: string
  totalCost: string | number
  createdById: string
  items: PurchaseOrderItem[]
  createdAt: string
  updatedAt: string
  created?: boolean
  message?: string
}

export interface RecipeIngredient {
  id: string
  recipeId: string
  ingredientId: string
  quantity: string | number
  ingredient?: Ingredient
}

export interface Recipe {
  id: string
  menuItemId: string
  instructions: string | null
  portionYield: string | number
  ingredients: RecipeIngredient[]
  menuItem?: MenuItem
  createdAt: string
  updatedAt: string
}

export interface RecipeCosting {
  recipeId: string
  menuItem: string
  imageUrl?: string | null
  menuPrice: number
  foodCost: number
  foodCostPercent: number
  ingredients: {
    name: string
    quantity: number
    unit: string
    unitCost: number
    lineCost: number
  }[]
}

export interface Shift {
  id: string
  employeeId: string
  startTime: string
  endTime: string
  roleOverride: Role | null
  notes: string | null
  employee?: User
  createdAt: string
  updatedAt: string
}

export interface Attendance {
  id: string
  employeeId: string
  clockIn: string
  clockOut: string | null
  hoursWorked: number | null
  employee?: User
  createdAt: string
}

export interface PayrollReport {
  from: string
  to: string
  employees: {
    employeeId: string
    name: string
    hourlyRate: number
    hoursWorked: number
    grossPay: number
  }[]
  totalGrossPay: number
}

export interface TrendItem {
  name: string
  quantity: number
  revenue: number
  imageUrl?: string | null
  prepStation?: string | null
}

export interface DashboardAnalytics {
  from: string
  to: string
  dailyRevenue: number
  completedOrders: number
  averageTicket: number
  estimatedFoodCost: number
  profit: number
  profitMargin: number
  peakHours: { hour: number; orders: number; revenue: number }[]
  topMenuItems: TrendItem[]
  trends?: {
    hourly: {
      hour: number
      label: string
      orders: number
      revenue: number
    }[]
    topTables: { name: string; orders: number; revenue: number }[]
    paymentMethods: { method: string; count: number; amount: number }[]
    topFood: TrendItem[]
    topDrinks: TrendItem[]
  }
}

export class ApiError extends Error {
  statusCode: number
  error?: string

  constructor(statusCode: number, message: string, error?: string) {
    super(message)
    this.name = "ApiError"
    this.statusCode = statusCode
    this.error = error
  }
}
