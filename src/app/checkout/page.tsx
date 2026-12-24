"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Gift,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  User,
} from "lucide-react";
import { useOrder } from "@/context/OrderContext";
import {
  calculatePromoDiscount,
  calculateTaxAndTotal,
  formatPromoBenefit,
  formatRupiah,
} from "@/lib/format";
import { isMieDowerAndroidApp } from "@/lib/app-detect";
import { saveRecentOrder } from "@/lib/recent-orders";
import { TableLockScreen } from "@/components/customer/TableLockScreen";
import { AppPromo, PaymentMethod } from "@/types/database";

const checkoutSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(100, "Nama terlalu panjang"),
  customer_phone: z
    .string()
    .trim()
    .regex(
      /^(\+62|62|0)8[1-9][0-9]{6,11}$/,
      "Masukkan nomor HP / WhatsApp Indonesia yang valid (contoh: 081234567890)"
    ),
  customer_email: z
    .string()
    .trim()
    .email("Masukkan alamat email yang valid"),
  payment_method: z.enum(["qris_online", "cashier"]),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export default function CheckoutPage() {
  const router = useRouter();
  const {
    tableSession,
    isHydrated,
    cart,
    orderMode,
    setOrderMode,
    updateCartQty,
    removeFromCart,
    clearCart,
    cartSubtotal,
  } = useOrder();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [availablePromos, setAvailablePromos] = useState<AppPromo[]>([]);
  const [selectedPromoCode, setSelectedPromoCode] = useState<string | null>(null);
  const [isAppUser, setIsAppUser] = useState(false);

  useEffect(() => {
    const insideApp = isMieDowerAndroidApp();
    if (!tableSession?.outlet_id) return;

    fetch(`/api/app-config?outlet_id=${encodeURIComponent(tableSession.outlet_id)}`)
      .then((res) => res.json())
      .then((data: { promos?: AppPromo[] }) => {
        setIsAppUser(insideApp);
        const usable = (data.promos ?? []).filter(
          (p) => p.is_active && (!p.app_only || insideApp)
        );
        setAvailablePromos(usable);
        // Auto-apply the best eligible promo if none chosen yet
        if (usable.length > 0 && insideApp) {
          let bestCode: string | null = null;
          let bestDiscount = 0;
          for (const p of usable) {
            const d = calculatePromoDiscount(p, cartSubtotal);
            if (d > bestDiscount) {
              bestDiscount = d;
              bestCode = p.code;
            }
          }
          if (bestCode) setSelectedPromoCode(bestCode);
        }
      })
      .catch(() => {
        // ignore promo fetch failures
      });
  }, [tableSession?.outlet_id, cartSubtotal]);

  const appliedPromo = useMemo(() => {
    if (!selectedPromoCode) return null;
    return (
      availablePromos.find(
        (p) => p.code.toUpperCase() === selectedPromoCode.toUpperCase()
      ) ?? null
    );
  }, [availablePromos, selectedPromoCode]);

  const discountAmount = useMemo(() => {
    if (!appliedPromo) return 0;
    return calculatePromoDiscount(appliedPromo, cartSubtotal);
  }, [appliedPromo, cartSubtotal]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customer_name: "",
      customer_phone: "",
      customer_email: "",
      payment_method: "qris_online",
    },
  });

  const selectedPayment: PaymentMethod = watch("payment_method");

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-[#D92D20] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!tableSession) {
    return <TableLockScreen />;
  }

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto px-5 py-12 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-[#D92D20] flex items-center justify-center mb-4">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="text-lg font-extrabold text-zinc-900">
          Keranjang Masih Kosong
        </h1>
        <p className="text-xs text-zinc-500 mt-1.5 max-w-xs">
          Pilih dulu mie pedas atau dimsum favoritmu sebelum melanjutkan ke
          pembayaran.
        </p>
        <Link
          href="/order"
          className="mt-6 px-5 py-3 rounded-xl bg-[#D92D20] text-white text-sm font-bold shadow-sm hover:bg-[#B42318] transition"
        >
          Kembali ke Menu
        </Link>
      </div>
    );
  }

  const { subtotal, tax, totalAmount } = calculateTaxAndTotal(
    cartSubtotal,
    discountAmount
  );
  const paddedTable = String(tableSession.table_number).padStart(2, "0");

  const onSubmit = async (values: CheckoutFormValues) => {
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outlet_id: tableSession.outlet_id,
          table_number: tableSession.table_number,
          qr_token: tableSession.qr_token,
          customer_name: values.customer_name,
          customer_phone: values.customer_phone,
          customer_email: values.customer_email,
          order_mode: orderMode,
          payment_method: values.payment_method,
          promo_code: discountAmount > 0 ? appliedPromo?.code ?? null : null,
          items: cart.map((item) => ({
            menu_item_id: item.menu_item_id,
            quantity: item.quantity,
            spice_level: item.spice_level,
            selected_addon_ids: item.selected_addons.map((a) => a.id),
            notes: item.notes,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setSubmitError(data.error || "Gagal membuat pesanan.");
        setIsSubmitting(false);
        return;
      }

      saveRecentOrder({
        order_code: data.order.order_code,
        outlet_name: tableSession.outlet_name,
        table_number: tableSession.table_number,
        total_amount: data.order.total_amount,
        created_at: data.order.created_at,
      });
      clearCart();
      router.push(`/order-status/${data.order.order_code}`);
    } catch {
      setSubmitError("Koneksi bermasalah. Silakan coba lagi.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto pb-28 shadow-sm">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-zinc-200/80 px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/order"
            className="w-9 h-9 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-700 hover:bg-zinc-200 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-base font-extrabold text-zinc-900">
              Checkout Pesanan
            </h1>
            <p className="text-[11px] text-zinc-500">
              {tableSession.outlet_name} &bull; Meja {paddedTable}
            </p>
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="px-4 pt-4 space-y-4">
        {/* Ringkasan Item */}
        <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-zinc-900">
              Ringkasan Pesanan
            </h2>
            <Link
              href="/order"
              className="text-xs font-bold text-[#D92D20] hover:underline"
            >
              + Tambah Menu
            </Link>
          </div>

          <div className="divide-y divide-zinc-100">
            {cart.map((item) => {
              const addonsSum = item.selected_addons.reduce(
                (sum, a) => sum + a.additional_price,
                0
              );
              const unitPrice = item.base_price + addonsSum;

              return (
                <div key={item.cartItemId} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-zinc-900">
                        {item.name}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {item.has_spice_level && item.spice_level !== null && (
                          <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#D92D20] text-[10px] font-bold">
                            Level {item.spice_level}
                          </span>
                        )}
                        {item.selected_addons.map((addon) => (
                          <span
                            key={addon.id}
                            className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 text-[10px] font-medium"
                          >
                            +{addon.name}
                          </span>
                        ))}
                      </div>
                      {item.notes && (
                        <p className="text-[11px] text-zinc-500 italic mt-1">
                          Catatan: &quot;{item.notes}&quot;
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.cartItemId)}
                      aria-label="Hapus item"
                      className="text-zinc-400 hover:text-red-600 p-1 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-2.5">
                    <span className="text-xs font-extrabold text-zinc-900 font-mono">
                      {formatRupiah(unitPrice * item.quantity)}
                    </span>

                    <div className="flex items-center gap-2 bg-zinc-100 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.cartItemId, -1)}
                        className="w-7 h-7 rounded-md bg-white text-zinc-700 shadow-xs flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold font-mono">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.cartItemId, 1)}
                        className="w-7 h-7 rounded-md bg-white text-zinc-700 shadow-xs flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rincian Biaya */}
          <div className="pt-3 border-t border-zinc-100 space-y-1.5 text-xs">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span className="font-mono font-semibold">
                {formatRupiah(subtotal)}
              </span>
            </div>
            {discountAmount > 0 && appliedPromo && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Diskon Promo ({appliedPromo.code})</span>
                <span className="font-mono">-{formatRupiah(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>Pajak PB1 (10%)</span>
              <span className="font-mono font-semibold">{formatRupiah(tax)}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-zinc-900 pt-1.5 border-t border-dashed border-zinc-200">
              <span>Total Bayar</span>
              <span className="font-mono text-[#D92D20]">
                {formatRupiah(totalAmount)}
              </span>
            </div>
          </div>
        </section>

        {/* Promo Aplikasi & Outlet */}
        {availablePromos.length > 0 && (
          <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#D92D20]" />
                <h2 className="text-sm font-extrabold text-zinc-900">
                  {isAppUser ? "Promo Khusus Aplikasi" : "Promo Tersedia"}
                </h2>
              </div>
              {selectedPromoCode && (
                <button
                  type="button"
                  onClick={() => setSelectedPromoCode(null)}
                  className="text-[11px] font-bold text-zinc-500 hover:text-zinc-900"
                >
                  Lepas Promo
                </button>
              )}
            </div>

            <div className="space-y-2">
              {availablePromos.map((promo) => {
                const eligible = subtotal >= (promo.min_subtotal || 0);
                const selected =
                  selectedPromoCode?.toUpperCase() === promo.code.toUpperCase();
                return (
                  <button
                    key={promo.id}
                    type="button"
                    disabled={!eligible}
                    onClick={() =>
                      setSelectedPromoCode(selected ? null : promo.code)
                    }
                    className={`w-full text-left rounded-xl border p-3 transition ${
                      selected
                        ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500"
                        : eligible
                        ? "border-zinc-200 bg-zinc-50 hover:border-[#D92D20]/40"
                        : "border-zinc-100 bg-zinc-50 opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-zinc-900">
                        {promo.title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-red-50 text-[#D92D20] text-[10px] font-mono font-extrabold">
                        {promo.code}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 mt-0.5">
                      {formatPromoBenefit(promo)}
                      {promo.min_subtotal > 0
                        ? ` • Min. belanja ${formatRupiah(promo.min_subtotal)}`
                        : ""}
                    </p>
                    {!eligible && (
                      <p className="text-[10px] font-bold text-amber-700 mt-1">
                        Tambah{" "}
                        {formatRupiah((promo.min_subtotal || 0) - subtotal)} lagi
                        untuk memakai promo ini.
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Data Pemesan */}
        <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-3.5">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#D92D20]" />
            <h2 className="text-sm font-extrabold text-zinc-900">
              Data Pemesan
            </h2>
          </div>

          {/* Read-only Outlet & Table */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-zinc-400">
                Lokasi Pemesanan
              </span>
              <div className="flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-[#EA580C] shrink-0" />
                <span className="text-xs font-bold text-zinc-800 truncate">
                  {tableSession.outlet_name}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-red-50/60 border border-red-200 px-3 py-2">
              <span className="block text-[10px] font-bold uppercase text-[#D92D20]/70">
                Nomor Meja
              </span>
              <span className="block text-xs font-extrabold text-[#D92D20] mt-0.5">
                Meja {paddedTable} (Terkunci QR)
              </span>
            </div>
          </div>

          {/* Mode Pesanan */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Tipe Pesanan
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrderMode("dinein")}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                  orderMode === "dinein"
                    ? "border-[#D92D20] bg-red-50 text-[#D92D20]"
                    : "border-zinc-200 text-zinc-600"
                }`}
              >
                Makan di Tempat (Dine-In)
              </button>
              <button
                type="button"
                onClick={() => setOrderMode("takeaway")}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                  orderMode === "takeaway"
                    ? "border-[#D92D20] bg-red-50 text-[#D92D20]"
                    : "border-zinc-200 text-zinc-600"
                }`}
              >
                Bungkus (Takeaway)
              </button>
            </div>
          </div>

          {/* Nama Lengkap */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Nama Lengkap <span className="text-[#D92D20]">*</span>
            </label>
            <input
              type="text"
              placeholder="Contoh: Budi Santoso"
              {...register("customer_name")}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
            />
            {errors.customer_name && (
              <p className="text-[11px] font-medium text-red-600 mt-1">
                {errors.customer_name.message}
              </p>
            )}
          </div>

          {/* Nomor HP / WhatsApp */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Nomor Ponsel / WhatsApp <span className="text-[#D92D20]">*</span>
            </label>
            <input
              type="tel"
              placeholder="Contoh: 081234567890"
              {...register("customer_phone")}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
            />
            {errors.customer_phone && (
              <p className="text-[11px] font-medium text-red-600 mt-1">
                {errors.customer_phone.message}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Email <span className="text-[#D92D20]">*</span>
            </label>
            <input
              type="email"
              placeholder="Contoh: budi@email.com"
              {...register("customer_email")}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
            />
            {errors.customer_email && (
              <p className="text-[11px] font-medium text-red-600 mt-1">
                {errors.customer_email.message}
              </p>
            )}
          </div>
        </section>

        {/* Metode Pembayaran */}
        <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold text-zinc-900">
            Pilih Metode Pembayaran
          </h2>

          <div className="space-y-2.5">
            {/* QRIS Online */}
            <button
              type="button"
              onClick={() => setValue("payment_method", "qris_online")}
              className={`w-full text-left p-3.5 rounded-2xl border flex items-start gap-3 transition ${
                selectedPayment === "qris_online"
                  ? "border-[#D92D20] bg-red-50/60 ring-1 ring-[#D92D20]"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedPayment === "qris_online"
                    ? "bg-[#D92D20] text-white"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                <QrCode className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-zinc-900">
                    QRIS (Bayar Online Otomatis)
                  </span>
                  {selectedPayment === "qris_online" && (
                    <CheckCircle2 className="w-4 h-4 text-[#D92D20]" />
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                  Scan QRIS pakai GoPay, OVO, DANA, ShopeePay, atau Mobile
                  Banking. Otomatis terverifikasi!
                </p>
              </div>
            </button>

            {/* Bayar di Kasir */}
            <button
              type="button"
              onClick={() => setValue("payment_method", "cashier")}
              className={`w-full text-left p-3.5 rounded-2xl border flex items-start gap-3 transition ${
                selectedPayment === "cashier"
                  ? "border-[#D92D20] bg-red-50/60 ring-1 ring-[#D92D20]"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedPayment === "cashier"
                    ? "bg-[#D92D20] text-white"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                <Banknote className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-zinc-900">
                    Bayar di Kasir
                  </span>
                  {selectedPayment === "cashier" && (
                    <CheckCircle2 className="w-4 h-4 text-[#D92D20]" />
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                  Dapatkan QR Pesanan lalu tunjukkan ke kasir untuk bayar Tunai
                  atau EDC/Debit.
                </p>
              </div>
            </button>
          </div>
        </section>

        {submitError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
            {submitError}
          </div>
        )}

        {/* Sticky Submit Bar */}
        <div className="fixed bottom-0 inset-x-0 z-40 max-w-md mx-auto bg-white border-t border-zinc-200 px-4 py-3.5">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#D92D20] hover:bg-[#B42318] disabled:opacity-60 text-white font-extrabold text-sm py-3.5 px-5 rounded-xl shadow-md flex items-center justify-between transition"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2 mx-auto">
                <Loader2 className="w-4 h-4 animate-spin" />
                Memproses Pesanan...
              </span>
            ) : (
              <>
                <span>
                  {selectedPayment === "qris_online"
                    ? "Bayar Sekarang via QRIS"
                    : "Buat Pesanan & Bayar di Kasir"}
                </span>
                <span className="font-mono">{formatRupiah(totalAmount)}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
