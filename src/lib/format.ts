import { AppPromo, OrderStatus, PaymentStatus } from "@/types/database";

export const PB1_TAX_RATE = 0.1; // Pajak PB1 10%
export const QRIS_EXPIRY_MINUTES = 15;

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTimeID(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function calculateTaxAndTotal(
  subtotal: number,
  discountAmount = 0
): {
  subtotal: number;
  discountAmount: number;
  taxableSubtotal: number;
  tax: number;
  totalAmount: number;
} {
  const cleanSubtotal = Math.max(0, Math.round(subtotal));
  const cleanDiscount = Math.min(
    cleanSubtotal,
    Math.max(0, Math.round(discountAmount))
  );
  const taxableSubtotal = Math.max(0, cleanSubtotal - cleanDiscount);
  const tax = Math.round(taxableSubtotal * PB1_TAX_RATE);
  return {
    subtotal: cleanSubtotal,
    discountAmount: cleanDiscount,
    taxableSubtotal,
    tax,
    totalAmount: taxableSubtotal + tax,
  };
}

export function calculatePromoDiscount(
  promo: Pick<
    AppPromo,
    "discount_type" | "discount_value" | "min_subtotal" | "max_discount"
  >,
  subtotal: number
): number {
  const cleanSubtotal = Math.max(0, Math.round(subtotal));
  if (cleanSubtotal < (promo.min_subtotal || 0)) return 0;

  let discount = 0;
  if (promo.discount_type === "percentage") {
    discount = Math.round(
      cleanSubtotal * (Math.min(100, Math.max(0, promo.discount_value)) / 100)
    );
    if (promo.max_discount !== null && promo.max_discount > 0) {
      discount = Math.min(discount, promo.max_discount);
    }
  } else {
    discount = Math.max(0, Math.round(promo.discount_value));
  }

  return Math.min(cleanSubtotal, discount);
}

export function formatPromoBenefit(
  promo: Pick<AppPromo, "discount_type" | "discount_value" | "max_discount">
): string {
  if (promo.discount_type === "percentage") {
    const cap =
      promo.max_discount && promo.max_discount > 0
        ? ` (maks. ${formatRupiah(promo.max_discount)})`
        : "";
    return `Diskon ${promo.discount_value}%${cap}`;
  }
  return `Potongan ${formatRupiah(promo.discount_value)}`;
}

export function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  const numPart = String(Math.floor(100 + Math.random() * 900));
  return `MD-${y}${m}${d}-${numPart}${randomPart.slice(0, 2)}`;
}

export const SPICE_LEVELS = [
  { level: 0, label: "Level 0", desc: "Tidak Pedas (Gurih)", heat: 0 },
  { level: 1, label: "Level 1", desc: "Pedas Santai", heat: 1 },
  { level: 2, label: "Level 2", desc: "Pedas Hangat", heat: 1 },
  { level: 3, label: "Level 3", desc: "Pedas Sedang", heat: 2 },
  { level: 4, label: "Level 4", desc: "Pedas Nendang", heat: 2 },
  { level: 5, label: "Level 5", desc: "Pedas Jeletot", heat: 3 },
  { level: 6, label: "Level 6", desc: "Pedas Dower", heat: 3 },
  { level: 7, label: "Level 7", desc: "Super Dower", heat: 4 },
  { level: 8, label: "Level 8", desc: "Dower Ekstrem!", heat: 4 },
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Menunggu Pembayaran",
  waiting_cashier: "Menunggu Bayar di Kasir",
  confirmed: "Dikonfirmasi",
  cooking: "Sedang Dimasak",
  ready: "Siap Disajikan",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Belum Dibayar",
  paid: "Sudah Lunas",
  expired: "Kadaluarsa",
};
