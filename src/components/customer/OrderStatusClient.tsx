"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Download,
  Loader2,
  PackageCheck,
  RefreshCw,
  Store,
  Utensils,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Order, OrderStatus } from "@/types/database";
import { formatDateTimeID, formatRupiah, ORDER_STATUS_LABELS } from "@/lib/format";
import { BrandLogo } from "@/components/BrandLogo";

interface OrderStatusClientProps {
  initialOrder: Order;
  isSandboxMode: boolean;
}

const TRACKER_STEPS: Array<{
  key: string;
  label: string;
  statuses: OrderStatus[];
}> = [
  {
    key: "payment",
    label: "Menunggu Pembayaran",
    statuses: ["pending_payment", "waiting_cashier"],
  },
  {
    key: "confirmed",
    label: "Dikonfirmasi",
    statuses: ["confirmed"],
  },
  {
    key: "cooking",
    label: "Sedang Dimasak",
    statuses: ["cooking"],
  },
  {
    key: "ready",
    label: "Siap Disajikan / Selesai",
    statuses: ["ready", "completed"],
  },
];

function getActiveStepIndex(status: OrderStatus): number {
  if (status === "pending_payment" || status === "waiting_cashier") return 0;
  if (status === "confirmed") return 1;
  if (status === "cooking") return 2;
  if (status === "ready" || status === "completed") return 3;
  return -1;
}

export function OrderStatusClient({
  initialOrder,
  isSandboxMode,
}: OrderStatusClientProps) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [qrisLoading, setQrisLoading] = useState(false);
  const [qrisError, setQrisError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const qrisCanvasWrapRef = useRef<HTMLDivElement>(null);

  const generateOrLoadQris = useCallback(async () => {
    if (order.payment_method !== "qris_online" || order.payment_status === "paid") {
      return;
    }

    setQrisLoading(true);
    setQrisError(null);

    try {
      const res = await fetch("/api/payments/xendit-qris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_code: order.order_code }),
      });

      const data = await res.json();
      if (!res.ok) {
        setQrisError(data.error || "Gagal memuat kode QRIS.");
      } else {
        setOrder((prev) => ({
          ...prev,
          xendit_qr_string: data.qr_string ?? prev.xendit_qr_string,
          xendit_external_id: data.external_id ?? prev.xendit_external_id,
          xendit_qr_id: data.qr_id ?? prev.xendit_qr_id,
          payment_expires_at: data.expires_at ?? prev.payment_expires_at,
          payment_status: data.already_paid ? "paid" : prev.payment_status,
        }));
      }
    } catch {
      setQrisError("Gagal menghubungi server pembayaran QRIS.");
    } finally {
      setQrisLoading(false);
    }
  }, [order.order_code, order.payment_method, order.payment_status]);

  // Trigger QRIS generation on initial mount if needed
  useEffect(() => {
    if (
      order.payment_method === "qris_online" &&
      order.payment_status === "unpaid" &&
      !order.xendit_qr_string
    ) {
      const timer = setTimeout(() => {
        void generateOrLoadQris();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [
    order.payment_method,
    order.payment_status,
    order.xendit_qr_string,
    generateOrLoadQris,
  ]);

  // Countdown tick for QRIS expiry
  useEffect(() => {
    if (!order.payment_expires_at || order.payment_status !== "unpaid") {
      return;
    }

    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [order.payment_expires_at, order.payment_status]);

  const secondsLeft = useMemo(() => {
    if (!order.payment_expires_at || order.payment_status !== "unpaid") {
      return 0;
    }
    return Math.max(
      0,
      Math.floor((new Date(order.payment_expires_at).getTime() - nowMs) / 1000)
    );
  }, [order.payment_expires_at, order.payment_status, nowMs]);

  // Supabase Realtime subscription for live payment & kitchen updates
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`order-live-${order.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${order.id}`,
        },
        (payload) => {
          const updated = payload.new as Order;
          setOrder((prev) => ({
            ...prev,
            ...updated,
          }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order.id]);

  // Lightweight fallback refresh while waiting for payment or active cooking
  useEffect(() => {
    if (order.order_status === "completed" || order.order_status === "cancelled") {
      return;
    }

    const supabase = createClient();
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("id", order.id)
        .maybeSingle();
      if (data) {
        setOrder((prev) => ({ ...prev, ...(data as Order) }));
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [order.id, order.order_status]);

  const handleDownloadQris = () => {
    const canvas = qrisCanvasWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `QRIS-${order.order_code}.png`;
    a.click();
  };

  const handleSimulateSandbox = async () => {
    setSimulating(true);
    setQrisError(null);
    try {
      const res = await fetch("/api/payments/xendit-qris/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_code: order.order_code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQrisError(data.error || "Simulasi gagal.");
      }
    } catch {
      setQrisError("Gagal memanggil simulator Xendit.");
    } finally {
      setSimulating(false);
    }
  };

  const countdownText = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const activeStepIdx = getActiveStepIndex(order.order_status);
  const isPaid = order.payment_status === "paid";
  const isCancelled = order.order_status === "cancelled";

  return (
    <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto pb-16 shadow-sm">
      {/* Top Bar */}
      <header className="bg-white border-b border-zinc-200/80 px-4 py-3.5 flex items-center justify-between">
        <BrandLogo size="sm" subtitle={order.outlets?.name ?? "Mie Dower"} />
        <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-bold font-mono">
          Meja {String(order.table_number).padStart(2, "0")}
        </span>
      </header>

      <main className="px-4 pt-4 space-y-4">
        {/* Status Banner */}
        {isCancelled ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-3">
            <XCircle className="w-8 h-8 text-red-600 shrink-0" />
            <div>
              <h1 className="text-sm font-extrabold text-red-900">
                Pesanan Dibatalkan
              </h1>
              <p className="text-xs text-red-700 mt-0.5">
                Silakan hubungi kasir atau buat pesanan baru.
              </p>
            </div>
          </div>
        ) : isPaid ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
            <div>
              <h1 className="text-sm font-extrabold text-emerald-900">
                Pembayaran Berhasil! Pesanan Sedang Diproses Dapur
              </h1>
              <p className="text-xs text-emerald-700 mt-1">
                Status saat ini:{" "}
                <span className="font-bold">
                  {ORDER_STATUS_LABELS[order.order_status]}
                </span>
              </p>
            </div>
          </div>
        ) : null}

        {/* Live Tracker Stepper */}
        {!isCancelled && (
          <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  Kode Pesanan
                </p>
                <p className="text-base font-extrabold text-zinc-900 font-mono">
                  {order.order_code}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  isPaid
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {ORDER_STATUS_LABELS[order.order_status]}
              </span>
            </div>

            {/* Progress Steps */}
            <div className="grid grid-cols-4 gap-1.5 pt-2">
              {TRACKER_STEPS.map((step, idx) => {
                const done = activeStepIdx > idx || (idx === 3 && order.order_status === "completed");
                const current = activeStepIdx === idx && order.order_status !== "completed";

                const Icon =
                  idx === 0
                    ? Clock
                    : idx === 1
                    ? CheckCircle2
                    : idx === 2
                    ? ChefHat
                    : PackageCheck;

                return (
                  <div key={step.key} className="flex flex-col items-center text-center">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
                        done
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : current
                          ? "bg-[#D92D20] border-[#D92D20] text-white ring-4 ring-red-100"
                          : "bg-zinc-50 border-zinc-200 text-zinc-400"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[10px] mt-1.5 leading-tight font-semibold ${
                        done
                          ? "text-emerald-700"
                          : current
                          ? "text-[#D92D20] font-bold"
                          : "text-zinc-400"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Payment Card (When Unpaid) */}
        {!isPaid && !isCancelled && order.payment_method === "qris_online" && (
          <section className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs text-center space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="text-left">
                <p className="text-xs font-extrabold text-zinc-900">
                  Pembayaran QRIS (Xendit)
                </p>
                <p className="text-[11px] text-zinc-500">
                  Scan menggunakan e-wallet atau m-banking
                </p>
              </div>
              {order.payment_expires_at && (
                <div className="px-2.5 py-1 rounded-lg bg-red-50 text-[#D92D20] font-mono text-xs font-extrabold">
                  {countdownText}
                </div>
              )}
            </div>

            <div>
              <p className="text-xs text-zinc-500">Total yang harus dibayar</p>
              <p className="text-2xl font-extrabold text-[#D92D20] font-mono mt-0.5">
                {formatRupiah(order.total_amount)}
              </p>
            </div>

            {qrisLoading ? (
              <div className="py-12 flex flex-col items-center gap-2 text-zinc-500">
                <Loader2 className="w-8 h-8 animate-spin text-[#D92D20]" />
                <p className="text-xs font-medium">Membuat kode QRIS dinamis...</p>
              </div>
            ) : order.xendit_qr_string ? (
              <div className="flex flex-col items-center">
                <div
                  ref={qrisCanvasWrapRef}
                  className="p-4 bg-white rounded-2xl border-2 border-zinc-900/10 shadow-xs inline-block"
                >
                  <QRCodeCanvas
                    value={order.xendit_qr_string}
                    size={210}
                    level="M"
                    includeMargin
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={handleDownloadQris}
                    className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition"
                  >
                    <Download className="w-4 h-4" />
                    Download QRIS
                  </button>

                  {isSandboxMode && order.xendit_qr_id && (
                    <button
                      type="button"
                      disabled={simulating}
                      onClick={handleSimulateSandbox}
                      className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition disabled:opacity-60"
                    >
                      {simulating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      Simulasi Bayar (Sandbox)
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-6">
                <button
                  type="button"
                  onClick={generateOrLoadQris}
                  className="px-4 py-2.5 rounded-xl bg-[#D92D20] text-white text-xs font-bold"
                >
                  Muat Ulang QRIS
                </button>
              </div>
            )}

            {qrisError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 font-medium text-left">
                {qrisError}
              </div>
            )}

            <div className="bg-zinc-50 rounded-xl p-3.5 text-left space-y-1.5 text-[11px] text-zinc-600">
              <p className="font-bold text-zinc-800">Petunjuk Pembayaran:</p>
              <p>1. Buka aplikasi GoPay, OVO, DANA, ShopeePay, atau Mobile Banking.</p>
              <p>2. Pilih menu Scan / Bayar QRIS, lalu scan kode QR di atas (atau upload dari galeri setelah Download QRIS).</p>
              <p>3. Halaman ini akan otomatis berubah setelah pembayaran berhasil.</p>
            </div>
          </section>
        )}

        {/* Cashier Payment QR Card */}
        {!isPaid && !isCancelled && order.payment_method === "cashier" && (
          <section className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold">
              <Store className="w-3.5 h-3.5" />
              Bayar di Kasir
            </div>

            <div>
              <p className="text-xs text-zinc-500">Total Tagihan</p>
              <p className="text-2xl font-extrabold text-[#D92D20] font-mono mt-0.5">
                {formatRupiah(order.total_amount)}
              </p>
            </div>

            <div className="p-4 bg-white rounded-2xl border-2 border-zinc-900/10 inline-block">
              <QRCodeSVG
                value={order.order_code}
                size={200}
                level="H"
                includeMargin
              />
            </div>

            <p className="font-mono text-sm font-extrabold text-zinc-900 tracking-wide">
              {order.order_code}
            </p>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs font-medium text-amber-900 leading-relaxed">
              Tunjukkan QR Code ini kepada Kasir untuk menyelesaikan pembayaran.
              Status pesanan akan ter-update otomatis setelah dikonfirmasi kasir.
            </div>
          </section>
        )}

        {/* Order Receipt Details */}
        <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
            <h2 className="text-sm font-extrabold text-zinc-900">
              Detail Pesanan
            </h2>
            <span className="text-[11px] text-zinc-400">
              {formatDateTimeID(order.created_at)}
            </span>
          </div>

          <div className="text-xs text-zinc-600 space-y-1">
            <div className="flex justify-between">
              <span>Pemesan</span>
              <span className="font-bold text-zinc-900">
                {order.customer_name}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Tipe Pesanan</span>
              <span className="font-bold text-zinc-900 uppercase">
                {order.order_mode === "dinein" ? "Dine-In" : "Takeaway"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Metode Bayar</span>
              <span className="font-bold text-zinc-900">
                {order.payment_method === "qris_online"
                  ? "QRIS Online"
                  : "Bayar di Kasir"}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 divide-y divide-zinc-100">
            {(order.order_items ?? []).map((item) => (
              <div key={item.id} className="py-2.5 flex justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900">
                    {item.quantity}x {item.item_name}
                  </p>
                  {Array.isArray(item.selected_addons) &&
                    item.selected_addons.length > 0 && (
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {item.selected_addons.map((a) => a.name).join(", ")}
                      </p>
                    )}
                  {item.notes && (
                    <p className="text-[11px] text-zinc-400 italic mt-0.5">
                      Catatan: {item.notes}
                    </p>
                  )}
                </div>
                <span className="text-xs font-bold text-zinc-900 font-mono shrink-0">
                  {formatRupiah(item.unit_price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2.5 border-t border-zinc-100 space-y-1 text-xs">
            <div className="flex justify-between text-zinc-500">
              <span>Subtotal</span>
              <span className="font-mono">{formatRupiah(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-zinc-500">
              <span>Pajak PB1 (10%)</span>
              <span className="font-mono">{formatRupiah(order.tax)}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-zinc-900 pt-1">
              <span>Total</span>
              <span className="font-mono text-[#D92D20]">
                {formatRupiah(order.total_amount)}
              </span>
            </div>
          </div>
        </section>

        <div className="pt-2 text-center">
          <Link
            href="/order"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50 transition"
          >
            <Utensils className="w-3.5 h-3.5 text-[#D92D20]" />
            Pesan Menu Lainnya
          </Link>
        </div>
      </main>
    </div>
  );
}
