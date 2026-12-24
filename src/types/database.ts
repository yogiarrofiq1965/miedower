export type TableStatus = "available" | "occupied";
export type OrderMode = "dinein" | "takeaway";
export type PaymentMethod = "qris_online" | "cashier";
export type PaymentStatus = "unpaid" | "paid" | "expired";
export type OrderStatus =
  | "pending_payment"
  | "waiting_cashier"
  | "confirmed"
  | "cooking"
  | "ready"
  | "completed"
  | "cancelled";

export interface Outlet {
  id: string;
  slug: string;
  name: string;
  address: string;
  is_active: boolean;
  created_at?: string;
}

export interface RestaurantTable {
  id: string;
  outlet_id: string;
  table_number: number;
  qr_token: string;
  status: TableStatus;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  created_at?: string;
}

export interface MenuAddon {
  id: string;
  menu_item_id: string;
  name: string;
  additional_price: number;
  created_at?: string;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_available: boolean;
  has_spice_level: boolean;
  is_popular: boolean;
  created_at?: string;
  menu_addons?: MenuAddon[];
}

export interface SelectedAddon {
  id: string;
  name: string;
  additional_price: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  selected_addons: SelectedAddon[];
  notes: string;
  created_at?: string;
}

export interface Order {
  id: string;
  order_code: string;
  outlet_id: string;
  table_number: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  order_mode: OrderMode;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  subtotal: number;
  discount_amount?: number;
  promo_code?: string | null;
  tax: number;
  total_amount: number;
  xendit_external_id: string | null;
  xendit_qr_id?: string | null;
  xendit_qr_string: string | null;
  payment_expires_at?: string | null;
  created_at: string;
  updated_at: string;
  outlets?: Outlet;
  order_items?: OrderItem[];
}

export interface TableSession {
  outlet_id: string;
  outlet_slug: string;
  outlet_name: string;
  outlet_address: string;
  table_number: number;
  qr_token: string;
}

export interface CartItem {
  cartItemId: string;
  menu_item_id: string;
  name: string;
  image_url: string;
  base_price: number;
  quantity: number;
  has_spice_level: boolean;
  spice_level: number | null;
  selected_addons: SelectedAddon[];
  notes: string;
}

export type PromoDiscountType = "percentage" | "fixed";

export interface AppPromo {
  id: string;
  outlet_id: string | null;
  code: string;
  title: string;
  description: string;
  discount_type: PromoDiscountType;
  discount_value: number;
  min_subtotal: number;
  max_discount: number | null;
  app_only: boolean;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AppSettings {
  id: number;
  apk_download_url: string;
  app_banner_enabled: boolean;
  app_banner_title: string;
  app_banner_subtitle: string;
  updated_at?: string;
}
