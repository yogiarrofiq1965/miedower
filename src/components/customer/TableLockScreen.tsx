"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  QrCode,
  ShieldAlert,
  UtensilsCrossed,
  ArrowRight,
  Camera,
  Receipt,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { TableQrScannerModal } from "@/components/customer/TableQrScannerModal";
import { getRecentOrders, RecentOrderSummary } from "@/lib/recent-orders";
import { formatRupiah } from "@/lib/format";

const EMPTY_ORDERS: RecentOrderSummary[] = [];
let cachedRaw: string | null = null;
let cachedSnap: RecentOrderSummary[] = EMPTY_ORDERS;

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getRecentSnapshot(): RecentOrderSummary[] {
  if (typeof window === "undefined") return EMPTY_ORDERS;
  const raw = localStorage.getItem("mie_dower_recent_orders");
  if (raw === cachedRaw) return cachedSnap;
  cachedRaw = raw;
  cachedSnap = getRecentOrders();
  return cachedSnap;
}

export function TableLockScreen({
  errorMessage,
}: {
  errorMessage?: string;
}) {
  const [scannerOpen, setScannerOpen] = useState(false);

  const recentOrders = useSyncExternalStore(
    subscribeStorage,
    getRecentSnapshot,
    () => EMPTY_ORDERS
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-between px-5 py-10 max-w-md mx-auto">
      <div className="w-full flex justify-center pt-2">
        <BrandLogo size="lg" subtitle="Self-Ordering QR System" />
      </div>

      <div className="w-full space-y-4 my-6">
        <div className="w-full bg-white rounded-3xl p-7 shadow-sm border border-zinc-200/80 text-center">
          <div className="mx-auto w-20 h-20 rounded-3xl bg-red-50 border border-red-100 flex items-center justify-center mb-5 relative">
            <QrCode className="w-10 h-10 text-[#D92D20]" strokeWidth={1.8} />
            <span className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <UtensilsCrossed className="w-4 h-4" />
            </span>
          </div>

          <h1 className="text-xl font-extrabold text-zinc-900 leading-snug">
            Scan QR Meja untuk Memesan
          </h1>

          <p className="mt-3 text-sm text-zinc-600 leading-relaxed">
            Silakan scan QR Code yang tersedia di meja Anda untuk mulai memesan.
          </p>

          {errorMessage && (
            <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-left flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-amber-800 leading-relaxed">
                {errorMessage}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="mt-5 w-full py-3.5 px-5 rounded-2xl bg-[#D92D20] hover:bg-[#B42318] active:scale-[0.99] text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2 transition"
          >
            <Camera className="w-5 h-5" />
            <span>Buka Kamera Scan QR</span>
          </button>

          <div className="mt-6 pt-5 border-t border-zinc-100 text-left space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Cara Memesan
            </p>
            <div className="flex items-start gap-2.5 text-xs text-zinc-600">
              <span className="w-5 h-5 rounded-full bg-red-100 text-[#D92D20] font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <span>Tekan tombol Buka Kamera Scan QR di atas.</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-zinc-600">
              <span className="w-5 h-5 rounded-full bg-red-100 text-[#D92D20] font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Arahkan ke stiker QR Code yang tertempel di meja restoran (Meja
                1, 2, dst.).
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-zinc-600">
              <span className="w-5 h-5 rounded-full bg-red-100 text-[#D92D20] font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                Pilih menu favorit, tentukan level pedas, lalu bayar via QRIS
                atau di Kasir.
              </span>
            </div>
          </div>
        </div>

        {recentOrders.length > 0 && (
          <Link
            href={`/order-status/${recentOrders[0].order_code}`}
            className="w-full bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs flex items-center justify-between hover:border-[#D92D20]/40 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-50 text-[#D92D20] flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p className="text-xs font-extrabold text-zinc-900">
                  Lihat Pesanan Terakhir
                </p>
                <p className="text-[11px] text-zinc-500 font-mono">
                  {recentOrders[0].order_code} &bull;{" "}
                  {formatRupiah(recentOrders[0].total_amount)}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-zinc-400" />
          </Link>
        )}
      </div>

      <div className="w-full text-center space-y-3">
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
