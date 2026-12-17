import { apiRequest, apiRequestWithMeta, apiUpload } from "@/lib/api/client"
import type {
  Attendance,
  AuthResponse,
  CashSession,
  CreateOrderPayload,
  CreateStaffPayload,
  Customer,
  DashboardAnalytics,
  Ingredient,
  KdsTicket,
  MediaAsset,
  MenuCategory,
  MenuItem,
  Order,
  OrderItemStatus,
  OrderStatus,
  Payment,
  PaymentMethodDef,
  PaymentResult,
  PaymentSplit,
  PayrollReport,
  PurchaseOrder,
  Recipe,
  RecipeCosting,
  Reservation,
  OrderFlowMode,
  RestaurantSettings,
  RestaurantTable,
  PermissionDefinition,
  Role,
  RolePermissions,
  Shift,
  StockMovement,
  Supplier,
  TableStatus,
  User,
  WaiterFloatSession,
} from "@/lib/api/types"

export const api = {
  health: () =>
    apiRequest<{ status: string; service: string; timestamp: string }>(
      "/health"
    ),

  login: (body: { email: string; password: string }) =>
    apiRequest<AuthResponse>("/auth/login", { method: "POST", body }),

  permissions: {
    catalog: (token: string) =>
      apiRequest<PermissionDefinition[]>("/permissions", { token }),
    roles: (token: string) =>
      apiRequest<RolePermissions[]>("/roles", { token }),
    updateRole: (token: string, role: Role, permissionCodes: string[]) =>
      apiRequest<RolePermissions>(`/roles/${role}/permissions`, {
        method: "PATCH",
        token,
        body: { permissionCodes },
      }),
  },

  users: {
    list: async (token: string) => {
      const users: User[] = []
      for (let page = 1; ; page++) {
        const { data, meta } = await apiRequestWithMeta<User[]>("/users", {
          token, query: { page, limit: 200 },
        })
        users.push(...data)
        if (!meta?.hasNextPage || !data.length) return users
      }
    },
    get: (token: string, id: string) =>
      apiRequest<User>(`/users/${id}`, { token }),
    create: (token: string, body: CreateStaffPayload) =>
      apiRequest<User>("/users", { method: "POST", token, body }),
    updatePermissions: (
      token: string,
      id: string,
      body: Partial<{
        role: Role
        permissionCodes: string[]
        canAccessCashDrawer: boolean
        canVoidOrders: boolean
        canViewSensitiveReports: boolean
        isActive: boolean
        hourlyRate: number
        name: string
        email: string
        password: string
        phone: string | null
        avatarUrl: string | null
        address: string | null
        hireDate: string | null
        employmentType: string | null
        notes: string | null
        assignedTableIds: string[] | null
      }>
    ) =>
      apiRequest<User>(`/users/${id}/permissions`, {
        method: "PATCH",
        token,
        body,
      }),
  },

  menu: {
    categories: (token: string) =>
      apiRequest<MenuCategory[]>("/menu/categories", { token }),
    createCategory: (
      token: string,
      body: { name: string; sortOrder?: number }
    ) =>
      apiRequest<MenuCategory>("/menu/categories", {
        method: "POST",
        token,
        body,
      }),
    items: (token: string) =>
      apiRequest<MenuItem[]>("/menu/items", { token }),
    getItem: (token: string, id: string) =>
      apiRequest<MenuItem>(`/menu/items/${id}`, { token }),
    createItem: (
      token: string,
      body: {
        name: string
        description?: string
        imageUrl?: string
        price: number
        categoryId: string
        prepStation?: string
        prepTimeMinutes?: number
        isAvailable?: boolean
      }
    ) =>
      apiRequest<MenuItem>("/menu/items", { method: "POST", token, body }),
    updateItem: (
      token: string,
      id: string,
      body: Partial<{
        name: string
        description: string
        imageUrl: string | null
        price: number
        categoryId: string
        prepStation: string
        prepTimeMinutes: number
        isAvailable: boolean
      }>
    ) =>
      apiRequest<MenuItem>(`/menu/items/${id}`, {
        method: "PATCH",
        token,
        body,
      }),
    deleteItem: (token: string, id: string) =>
      apiRequest<{ deleted: boolean }>(`/menu/items/${id}`, {
        method: "DELETE",
        token,
      }),
  },

  media: {
    list: (token: string, query?: { search?: string; page?: number; limit?: number }) =>
      apiRequest<MediaAsset[]>("/media", { token, query }),
    upload: (token: string, file: File) =>
      apiUpload<MediaAsset>("/media/upload", file, token),
    delete: (token: string, id: string) =>
      apiRequest<{ deleted: boolean }>(`/media/${id}`, {
        method: "DELETE",
        token,
      }),
  },

  tables: {
    list: (token: string) =>
      apiRequest<RestaurantTable[]>("/tables", { token }),
    floorPlan: (token: string) =>
      apiRequest<RestaurantTable[]>("/tables/floor-plan", { token }),
    create: (
      token: string,
      body: {
        name: string
        capacity: number
        floorX?: number
        floorY?: number
        floorWidth?: number
        floorHeight?: number
        floorSection?: number
      }
    ) =>
      apiRequest<RestaurantTable>("/tables", { method: "POST", token, body }),
    updateStatus: (token: string, id: string, status: TableStatus) =>
      apiRequest<RestaurantTable>(`/tables/${id}/status`, {
        method: "PATCH",
        token,
        body: { status },
      }),
    updateFloorPlan: (
      token: string,
      id: string,
      body: Partial<{
        floorX: number
        floorY: number
        floorWidth: number
        floorHeight: number
        floorSection: number
      }>
    ) =>
      apiRequest<RestaurantTable>(`/tables/${id}/floor-plan`, {
        method: "PATCH",
        token,
        body,
      }),
  },

  orders: {
    list: (token: string, status?: OrderStatus) =>
      apiRequest<Order[]>("/orders", { token, query: { status } }),
    get: (token: string, id: string) =>
      apiRequest<Order>(`/orders/${id}`, { token }),
    create: (token: string, body: CreateOrderPayload) =>
      apiRequest<Order>("/orders", { method: "POST", token, body }),
    sendToKitchen: (token: string, id: string) =>
      apiRequest<Order>(`/orders/${id}/send-to-kitchen`, {
        method: "POST",
        token,
      }),
    settleAdvance: (token: string, id: string) =>
      apiRequest<Order>(`/orders/${id}/settle-advance`, {
        method: "POST",
        token,
      }),
    updateStatus: (token: string, id: string, status: OrderStatus) =>
      apiRequest<Order>(`/orders/${id}/status`, {
        method: "PATCH",
        token,
        body: { status },
      }),
    discount: (
      token: string,
      id: string,
      body: { discountPercent?: number; discountAmount?: number }
    ) =>
      apiRequest<Order>(`/orders/${id}/discount`, {
        method: "PATCH",
        token,
        body,
      }),
    voidItem: (token: string, orderId: string, itemId: string) =>
      apiRequest<Order>(`/orders/${orderId}/items/${itemId}/void`, {
        method: "POST",
        token,
      }),
    addItem: (
      token: string,
      orderId: string,
      body: { menuItemId: string; quantity: number; notes?: string }
    ) =>
      apiRequest<Order>(`/orders/${orderId}/items`, {
        method: "POST",
        token,
        body,
      }),
    removeItem: (token: string, orderId: string, itemId: string) =>
      apiRequest<Order>(`/orders/${orderId}/items/${itemId}`, {
        method: "DELETE",
        token,
      }),
  },

  paymentMethods: {
    list: (token: string) =>
      apiRequest<PaymentMethodDef[]>("/payment-methods", { token }),
    listAll: (token: string) =>
      apiRequest<PaymentMethodDef[]>("/payment-methods/all", { token }),
    create: (
      token: string,
      body: {
        code: string
        name: string
        affectsCashDrawer?: boolean
        requiresReference?: boolean
        isActive?: boolean
        sortOrder?: number
      }
    ) =>
      apiRequest<PaymentMethodDef>("/payment-methods", {
        method: "POST",
        token,
        body,
      }),
    update: (
      token: string,
      id: string,
      body: Partial<{
        name: string
        affectsCashDrawer: boolean
        requiresReference: boolean
        isActive: boolean
        sortOrder: number
      }>
    ) =>
      apiRequest<PaymentMethodDef>(`/payment-methods/${id}`, {
        method: "PATCH",
        token,
        body,
      }),
  },

  payments: {
    create: (
      token: string,
      body: { orderId: string; splits: PaymentSplit[] }
    ) =>
      apiRequest<PaymentResult>("/payments", { method: "POST", token, body }),
    forOrder: (token: string, orderId: string) =>
      apiRequest<Payment[]>(`/payments/order/${orderId}`, { token }),
    refund: (
      token: string,
      paymentId: string,
      body?: { amount?: number; reason?: string }
    ) =>
      apiRequest<{ payment: Payment; order: Order }>(
        `/payments/${paymentId}/refund`,
        { method: "POST", token, body }
      ),
  },

  cash: {
    current: (token: string) =>
      apiRequest<CashSession | null>("/cash/sessions/current", { token }),
    list: (token: string) =>
      apiRequest<CashSession[]>("/cash/sessions", { token }),
    open: (
      token: string,
      body: { openingFloat: number; notes?: string }
    ) =>
      apiRequest<CashSession>("/cash/sessions/open", {
        method: "POST",
        token,
        body,
      }),
    close: (
      token: string,
      body: { closingCash: number; notes?: string }
    ) =>
      apiRequest<CashSession>("/cash/sessions/close", {
        method: "POST",
        token,
        body,
      }),
  },

  waiterFloats: {
    listOpen: (token: string) =>
      apiRequest<WaiterFloatSession[]>("/waiter-floats/open", { token }),
    list: (token: string) =>
      apiRequest<WaiterFloatSession[]>("/waiter-floats", { token }),
    forWaiter: (token: string, waiterId: string) =>
      apiRequest<WaiterFloatSession | null>(
        `/waiter-floats/waiter/${waiterId}`,
        { token }
      ),
    open: (
      token: string,
      body: { waiterId: string; openingFloat: number; notes?: string }
    ) =>
      apiRequest<WaiterFloatSession>("/waiter-floats/open", {
        method: "POST",
        token,
        body,
      }),
    close: (
      token: string,
      waiterId: string,
      body: { closingCash: number; notes?: string }
    ) =>
      apiRequest<WaiterFloatSession>(`/waiter-floats/waiter/${waiterId}/close`, {
        method: "POST",
        token,
        body,
      }),
  },

  settings: {
    get: (token: string) =>
      apiRequest<RestaurantSettings>("/settings", { token }),
    update: (
      token: string,
      body: Partial<{
        restaurantName: string
        currency: string
        taxRatePercent: number
        serviceChargePercent: number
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
      }>
    ) =>
      apiRequest<RestaurantSettings>("/settings", {
        method: "PATCH",
        token,
        body,
      }),
  },

  suppliers: {
    list: (token: string) =>
      apiRequest<Supplier[]>("/suppliers", { token }),
    create: (
      token: string,
      body: {
        name: string
        contactName?: string
        phone?: string
        email?: string
        address?: string
        notes?: string
      }
    ) =>
      apiRequest<Supplier>("/suppliers", { method: "POST", token, body }),
    update: (
      token: string,
      id: string,
      body: Partial<Supplier>
    ) =>
      apiRequest<Supplier>(`/suppliers/${id}`, {
        method: "PATCH",
        token,
        body,
      }),
  },

  customers: {
    list: (token: string, search?: string) =>
      apiRequest<Customer[]>("/customers", {
        token,
        query: { search },
      }),
    create: (
      token: string,
      body: {
        name: string
        phone?: string
        email?: string
        notes?: string
      }
    ) =>
      apiRequest<Customer>("/customers", { method: "POST", token, body }),
    update: (
      token: string,
      id: string,
      body: Partial<{
        name: string
        phone: string | null
        email: string | null
        notes: string | null
      }>
    ) =>
      apiRequest<Customer>(`/customers/${id}`, {
        method: "PATCH",
        token,
        body,
      }),
  },

  reservations: {
    list: (token: string, from?: string, to?: string) =>
      apiRequest<Reservation[]>("/reservations", {
        token,
        query: { from, to },
      }),
    create: (
      token: string,
      body: {
        guestName: string
        partySize: number
        reservedAt: string
        guestPhone?: string
        tableId?: string
        customerId?: string
        notes?: string
      }
    ) =>
      apiRequest<Reservation>("/reservations", {
        method: "POST",
        token,
        body,
      }),
    seat: (token: string, id: string) =>
      apiRequest<Reservation>(`/reservations/${id}/seat`, {
        method: "POST",
        token,
      }),
    cancel: (token: string, id: string) =>
      apiRequest<Reservation>(`/reservations/${id}/cancel`, {
        method: "POST",
        token,
      }),
  },

  kds: {
    tickets: (token: string, station?: string) =>
      apiRequest<KdsTicket[]>("/kds/tickets", {
        token,
        query: { station },
      }),
    updateItem: (token: string, itemId: string, status: OrderItemStatus) =>
      apiRequest<{
        id: string
        status: OrderItemStatus
        startedAt: string | null
        readyAt: string | null
      }>(`/kds/items/${itemId}`, {
        method: "PATCH",
        token,
        body: { status },
      }),
  },

  inventory: {
    ingredients: (token: string) =>
      apiRequest<Ingredient[]>("/inventory/ingredients", { token }),
    createIngredient: (
      token: string,
      body: {
        name: string
        unit: string
        quantityOnHand: number
        reorderThreshold: number
        reorderQuantity: number
        unitCost: number
        supplierName?: string
      }
    ) =>
      apiRequest<Ingredient>("/inventory/ingredients", {
        method: "POST",
        token,
        body,
      }),
    adjustStock: (
      token: string,
      id: string,
      body: { quantityDelta: number; unitCost?: number; notes?: string }
    ) =>
      apiRequest<Ingredient>(`/inventory/ingredients/${id}/stock`, {
        method: "PATCH",
        token,
        body,
      }),
    movements: (token: string, ingredientId?: string) =>
      apiRequest<StockMovement[]>("/inventory/movements", {
        token,
        query: { ingredientId },
      }),
    lowStock: (token: string) =>
      apiRequest<Ingredient[]>("/inventory/alerts/low-stock", { token }),
    purchaseOrders: (token: string) =>
      apiRequest<PurchaseOrder[]>("/inventory/purchase-orders", { token }),
    createPurchaseOrder: (
      token: string,
      body: {
        supplierName?: string
        supplierId?: string
        items: { ingredientId: string; quantity: number; unitCost: number }[]
      }
    ) =>
      apiRequest<PurchaseOrder>("/inventory/purchase-orders", {
        method: "POST",
        token,
        body,
      }),
    fromLowStock: (token: string) =>
      apiRequest<PurchaseOrder | { created: false; message: string }>(
        "/inventory/purchase-orders/from-low-stock",
        { method: "POST", token }
      ),
    sendPo: (token: string, id: string) =>
      apiRequest<PurchaseOrder>(`/inventory/purchase-orders/${id}/send`, {
        method: "POST",
        token,
      }),
    receivePo: (token: string, id: string) =>
      apiRequest<PurchaseOrder>(`/inventory/purchase-orders/${id}/receive`, {
        method: "POST",
        token,
      }),
  },

  recipes: {
    list: (token: string) => apiRequest<Recipe[]>("/recipes", { token }),
    get: (token: string, id: string) =>
      apiRequest<Recipe>(`/recipes/${id}`, { token }),
    costing: (token: string, id: string) =>
      apiRequest<RecipeCosting>(`/recipes/${id}/costing`, { token }),
    create: (
      token: string,
      body: {
        menuItemId: string
        instructions?: string
        portionYield?: number
        ingredients: { ingredientId: string; quantity: number }[]
      }
    ) =>
      apiRequest<Recipe>("/recipes", { method: "POST", token, body }),
    update: (
      token: string,
      id: string,
      body: Partial<{
        instructions: string | null
        portionYield: number
        ingredients: { ingredientId: string; quantity: number }[]
      }>
    ) =>
      apiRequest<Recipe>(`/recipes/${id}`, {
        method: "PATCH",
        token,
        body,
      }),
  },

  staff: {
    shifts: (token: string, from?: string, to?: string) =>
      apiRequest<Shift[]>("/staff/shifts", {
        token,
        query: { from, to },
      }),
    createShift: (
      token: string,
      body: {
        employeeId: string
        startTime: string
        endTime: string
        roleOverride?: Role
        notes?: string
      }
    ) =>
      apiRequest<Shift>("/staff/shifts", { method: "POST", token, body }),
    clockIn: (token: string, employeeId: string) =>
      apiRequest<Attendance>("/staff/attendance/clock-in", {
        method: "POST",
        token,
        body: { employeeId },
      }),
    clockOut: (token: string, attendanceId: string) =>
      apiRequest<Attendance>("/staff/attendance/clock-out", {
        method: "POST",
        token,
        body: { attendanceId },
      }),
    attendance: (token: string, employeeId?: string) =>
      apiRequest<Attendance[]>("/staff/attendance", {
        token,
        query: { employeeId },
      }),
    payroll: (token: string, from: string, to: string) =>
      apiRequest<PayrollReport>("/staff/payroll", {
        token,
        query: { from, to },
      }),
  },

  analytics: {
    dashboard: (token: string, from?: string, to?: string) =>
      apiRequest<DashboardAnalytics>("/analytics/dashboard", {
        token,
        query: { from, to },
      }),
  },
}
