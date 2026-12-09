export type {
  ApiEnvelope,
  ApiError,
  ApiErrorCode,
  ApiErrorEnvelope,
  ApiOperations,
  ApiOrderStatus,
  ApiOrderType,
  ApiPaths,
  ApiPaymentMethod,
  ApiSchemas,
  ApiSuccessEnvelope,
  Money,
  StaffRole,
} from "@contracts/index";

export type PosRole = "kasir" | "barista";
export type AdminRole = "owner" | "head_barista" | "barista" | "kasir";

export interface PosSession {
  employee_id: string;
  full_name: string;
  email: string;
  picture?: string;
  role: PosRole;
  permissions: string[];
  logged_in_at: string;
  exp: number;
}

export interface AdminSession {
  user_id: string;
  name: string;
  email: string;
  picture?: string;
  role: AdminRole;
  logged_in_at: string;
  exp: number;
}

export interface PosActiveShiftView {
  id: string;
  cashier: string;
  opened_at: number;
  opening_cash: number;
}

export interface StockLogRecord {
  id: string;
  ingredient_id: string;
  ingredient_name: string;
  unit: string;
  type: "in" | "count" | "empty" | "created" | "consumed" | "waste";
  previous_qty?: number;
  quantity: number;
  balance_after: number;
  by: string;
  order_no?: string;
  note: string;
  created_at: string;
}

export interface ProductRecipeItem {
  ingredient_id: string;
  qty: number;
}

export interface AdminIngredientRecord {
  id: string;
  name: string;
  unit: string;
  cost_per_unit: number;
  current_stock: number;
  min_stock: number;
}

export interface AdminProductRecord {
  id: string;
  name: string;
  category: string;
  price: number;
  photo_url: string;
  is_best_seller: boolean;
  is_available: boolean;
  is_promo: boolean;
  discount_percent: number;
  recipe: ProductRecipeItem[];
  cost_price: number;
  deleted_at: string | null;
}

export interface AdminWasteRecord {
  id: string;
  ts: number;
  reported_by: string;
  ingredient_id: string;
  qty: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

export interface AdminUserPublic {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

export interface AdminSaleItem {
  product_id: string;
  name: string;
  qty: number;
  price: number;
  cost_snapshot: number;
}

export interface AdminSaleRecord {
  id: string;
  ts: number;
  cashier: string;
  shift_id: string;
  items: AdminSaleItem[];
  total: number;
  cogs: number;
  pay_method: "Cash" | "QRIS";
  status: "Paid" | "Void";
}

export interface AdminDashboardResponse {
  today_revenue: number;
  today_cogs: number;
  today_net_profit: number;
  today_margin_pct: number;
  today_transactions: number;
  top_menu: { name: string; qty: number } | null;
  low_stock: AdminIngredientRecord[];
  pending_waste_count: number;
  sales_7_days: { date: string; label: string; revenue: number }[];
}

export type ReportRange = "today" | "week" | "month";

export interface AdminSalesReportResponse {
  range: ReportRange;
  revenue: number;
  cogs: number;
  net_profit: number;
  margin_pct: number;
  paid_count: number;
  daily: { date: string; label: string; revenue: number }[];
  sales: AdminSaleRecord[];
}

export interface AdminShiftAuditView {
  id: string;
  cashier: string;
  opened_at: number;
  closed_at: number | null;
  opening_cash: number;
  expected_cash: number;
  physical_cash: number | null;
  diff: number | null;
}
