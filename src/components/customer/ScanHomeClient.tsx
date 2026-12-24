"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Clock,
  QrCode,
  Receipt,
  UtensilsCrossed,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useOrder } from "@/context/OrderContext";
import { getRecentOrders, RecentOrderSummary } from "@/lib/recent-orders";
import { formatDateTimeID, formatRupiah } from "@/lib/format";
import { TableQrScannerModal } from "@/components/customer/TableQrScannerModal";

const EMPTY_ORDERS: RecentOrderSummary[] = [];
let cachedOrdersRaw: string | null = null;
let cachedOrdersSnapshot: RecentOrderSummary[] = EMPTY_ORDERS;

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getRecentOrdersSnapshot(): RecentOrderSummary[] {
  if (typeof window === "undefined") return EMPTY_ORDERS;
  const raw = localStorage.getItem("mie_dower_recent_orders");
  if (raw === cachedOrdersRaw) return cachedOrdersSnapshot;
  cachedOrdersRaw = raw;
  cachedOrdersSnapshot = getRecentOrders();
  return cachedOrdersSnapshot;
}

export function ScanHomeClient() {
  const { tableSession } = useOrder();
  const [scannerOpen, setScannerOpen] = useState(false);

  const recentOrders = useSyncExternalStore(
    subscribeStorage,
    getRecentOrdersSnapshot,
    () => EMPTY_ORDERS
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-between px-5 py-8 max-w-md mx-auto">
      <div className="space-y-6">
        <div className="flex justify-center pt-1">
          <BrandLogo size="lg" subtitle="Self-Ordering App" />
        </div>

        {/* Main Scan CTA Card */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-zinc-200/80 text-center space-y-5">
          <div className="mx-auto w-20 h-20 rounded-3xl bg-red-50 border border-red-100 flex items-center justify-center relative">
            <QrCode className="w-10 h-10 text-[#D92D20]" strokeWidth={1.8} />
            <span className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <UtensilsCrossed className="w-4 h-4" />
            </span>
          </div>

          <div>
            <h1 className="text-xl font-extrabold text-zinc-900">
              Mie Dower - Scan QR Meja
            </h1>
            <p className="text-xs text-zinc-600 mt-2 leading-relaxed">
              Arahkan kamera ke QR Code yang ada di meja Anda (Meja 1, 2, dst.)
              untuk mulai memesan menu.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#D92D20] hover:bg-[#B42318] active:scale-[0.99] text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2.5 transition"
          >
            <Camera className="w-5 h-5" />
            <span>Buka Kamera Scan QR</span>
          </button>

          {tableSession && (
            <Link
              href="/order"
              className="w-full py-3 px-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between hover:bg-emerald-100/70 transition"
            >
              <span>
                Lanjutkan Meja{" "}
                {String(tableSession.table_number).padStart(2, "0")} (
                {tableSession.outlet_name})
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
        </div>

        {/* Recent Orders History */}
        {recentOrders.length > 0 && (
          <section className="bg-white rounded-3xl p-5 shadow-xs border border-zinc-200/80 space-y-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#D92D20]" />
              <h2 className="text-sm font-extrabold text-zinc-900">
                Riwayat Pesanan Terakhir
              </h2>
            </div>

            <div className="space-y-2">
              {recentOrders.map((ord) => (
                <Link
                  key={ord.order_code}
                  href={`/order-status/${ord.order_code}`}
                  className="block rounded-2xl border border-zinc-200/80 bg-zinc-50 hover:bg-zinc-100/80 p-3 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-zinc-900">
                      {ord.order_code}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-[#D92D20]">
                      {formatRupiah(ord.total_amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[11px] text-zinc-500">
                    <span>
                      {ord.outlet_name} &bull; Meja{" "}
                      {String(ord.table_number).padStart(2, "0")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDateTimeID(ord.created_at)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="pt-8 text-center space-y-2">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 transition-colors"
        >
          <span>Panel Admin & Kasir</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <p className="text-[11px] text-zinc-400">
          &copy; {new Date().getFullYear()} Mie Dower Indonesia
        </p>
      </div>

      <TableQrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}
