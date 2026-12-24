export interface RecentOrderSummary {
  order_code: string;
  outlet_name: string;
  table_number: number;
  total_amount: number;
  created_at: string;
}

const RECENT_ORDERS_KEY = "mie_dower_recent_orders";
const MAX_RECENT_ORDERS = 5;

export function getRecentOrders(): RecentOrderSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentOrderSummary[]) : [];
  } catch {
    return [];
  }
}

export function saveRecentOrder(entry: RecentOrderSummary): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getRecentOrders().filter(
      (item) => item.order_code !== entry.order_code
    );
    const next = [entry, ...existing].slice(0, MAX_RECENT_ORDERS);
    localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
