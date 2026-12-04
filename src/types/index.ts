export type OptionType = "TEMPERATURE" | "SUGAR" | "TOPPING";

export type OrderType = "PICKUP" | "DINE_IN";
export type PaymentMethod = "QRIS" | "CASHIER";
export type PaymentStatus = "PENDING" | "PAID";
export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "PREPARING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export interface Category {
  id: number;
  name: string;
}

export interface Product {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  basePrice: number;
  isFeatured: boolean;
  isAvailable: boolean;
}

export interface MenuOption {
  id: number;
  type: OptionType;
  name: string;
  extraPrice: number;
}

export interface Menu {
  categories: Category[];
  products: Product[];
  options: MenuOption[];
}

export interface Promo {
  code: string;
  discountType: "PERCENT" | "FIXED";
  value: number;
}

/** Item keranjang yang dikirim client. Harga tidak pernah dikirim. */
export interface CartLineInput {
  productId: number;
  quantity: number;
  temperatureId: number;
  sugarId: number;
  toppingIds: number[];
}

export interface QuoteLine {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  temperature: string;
  sugar: string;
  toppings: string[];
}

export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  total: number;
  promoCode: string | null;
}

export interface OrderItemView {
  productName: string;
  quantity: number;
  unitPrice: number;
  temperature: string;
  sugar: string;
  toppings: string[];
}

export interface OrderView {
  code: string;
  customerName: string;
  whatsapp: string;
  orderType: OrderType;
  tableNumber: string | null;
  pickupTime: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  total: number;
  createdAt: string;
  items: OrderItemView[];
}
