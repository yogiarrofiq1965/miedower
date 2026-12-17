"use client";

import React, { useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  ChefHat,
  Clock,
  Loader2,
  PackageCheck,
  QrCode,
  XCircle,
} from "lucide-react";
import { Order, OrderStatus } from "@/types/database";
import {
  formatDateTimeID,
  formatRupiah,
  ORDER_STATUS_LABELS,
} from "@/lib/format";
import { CashierQrScannerModal } from "@/components/admin/CashierQrScannerModal";

type OrderFilterTab = "waiting_cashier" | "kitchen" | "done";

interface OrdersRealtimeTabProps {
  orders: Order[];
  onOrderUpdated: (order: Order) => void;
}

export function OrdersRealtimeTab({
  orders,
  onOrderUpdated,
}: OrdersRealtimeTabProps) {
  const [activeSubTab, setActiveSubTab] =
    useState<OrderFilterTab>("waiting_cashier");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const counts = useMemo(() => {
    const waiting = orders.filter(
      (o) =>
        o.order_status === "waiting_cashier" ||
        o.order_status === "pending_payment"
    ).length;
    const kitchen = orders.filter((o) =>
      ["confirmed", "cooking", "ready"].includes(o.order_status)
    ).length;
    const done = orders.filter((o) =>
      ["completed", "cancelled"].includes(o.order_status)
    ).length;
    return { waiting, kitchen, done };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeSubTab === "waiting_cashier") {
      return orders.filter(
        (o) =>
          o.order_status === "waiting_cashier" ||
          o.order_status === "pending_payment"
      );
    }
    if (activeSubTab === "kitchen") {
      return orders.filter((o) =>
        ["confirmed", "cooking", "ready"].includes(o.order_status)
      );
    }
    return orders.filter((o) =>
      ["completed", "cancelled"].includes(o.order_status)
    );
  }, [orders, activeSubTab]);

  const handleConfirmCashier = async (orderCode: string, orderId: string) => {
    setBusyOrderId(orderId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/confirm-cashier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_code: orderCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengonfirmasi pembayaran.");
      } else if (data.order) {
        onOrderUpdated(data.order);
      }
    } catch {
      setErrorMsg("Koneksi error saat konfirmasi pembayaran.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleUpdateStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyOrderId(orderId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengubah status.");
      } else if (data.order) {
        onOrderUpdated(data.order);
      }
    } catch {
      setErrorMsg("Koneksi error saat mengubah status.");
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab("waiting_cashier")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              activeSubTab === "waiting_cashier"
                ? "bg-[#D92D20] text-white shadow-xs"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Menunggu Bayar Kasir / QRIS
            <span className="px-1.5 py-0.5 rounded-full bg-black/15 text-[10px] font-mono">
              {counts.waiting}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("kitchen")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              activeSubTab === "kitchen"
                ? "bg-[#D92D20] text-white shadow-xs"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            Perlu Dimasak
            <span className="px-1.5 py-0.5 rounded-full bg-black/15 text-[10px] font-mono">
              {counts.kitchen}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("done")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              activeSubTab === "done"
                ? "bg-[#D92D20] text-white shadow-xs"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            <PackageCheck className="w-3.5 h-3.5" />
            Selesai
            <span className="px-1.5 py-0.5 rounded-full bg-black/15 text-[10px] font-mono">
              {counts.done}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold shadow-xs transition"
        >
          <QrCode className="w-4 h-4 text-amber-400" />
          Scan QR Kasir
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200/80 py-14 text-center">
          <p className="text-sm font-bold text-zinc-700">
            Tidak ada pesanan di tab ini
          </p>
          <p className="text-xs text-zinc-400 mt-1">
            Pesanan baru akan muncul secara otomatis secara realtime.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOrders.map((order) => {
            const isBusy = busyOrderId === order.id;
            const isPaid = order.payment_status === "paid";

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-zinc-900">
                          {order.order_code}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#D92D20] text-[10px] font-extrabold">
                          Meja {String(order.table_number).padStart(2, "0")}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-zinc-700 mt-1">
                        {order.customer_name} &bull;{" "}
                        <span className="text-zinc-400 font-normal">
                          {order.customer_phone}
                        </span>
                      </p>
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        {formatDateTimeID(order.created_at)} &bull;{" "}
                        {order.order_mode === "dinein" ? "Dine-In" : "Takeaway"}
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isPaid
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {isPaid ? "LUNAS" : "BELUM BAYAR"}
                      </span>
                      <p className="text-[10px] font-semibold text-zinc-500">
                        {order.payment_method === "qris_online"
                          ? "QRIS Online"
                          : "Kasir"}
                      </p>
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {(order.order_items ?? []).map((item) => (
                      <div
                        key={item.id}
                        className="text-xs bg-zinc-50 rounded-xl p-2.5 border border-zinc-100"
                      >
                        <div className="flex justify-between font-bold text-zinc-900">
                          <span>
                            {item.quantity}x {item.item_name}
                          </span>
                          <span className="font-mono">
                            {formatRupiah(item.unit_price * item.quantity)}
                          </span>
                        </div>
                        {Array.isArray(item.selected_addons) &&
                          item.selected_addons.length > 0 && (
                            <p className="text-[11px] text-[#D92D20] font-medium mt-0.5">
                              {item.selected_addons.map((a) => a.name).join(", ")}
                            </p>
                          )}
                        {item.notes && (
                          <p className="text-[11px] text-zinc-500 italic mt-0.5">
                            Catatan: {item.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer & Actions */}
                <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500">
                      Status:{" "}
                      <strong className="text-zinc-900">
                        {ORDER_STATUS_LABELS[order.order_status]}
                      </strong>
                    </span>
                    <span className="text-base font-extrabold text-[#D92D20] font-mono">
                      {formatRupiah(order.total_amount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!isPaid && order.order_status !== "cancelled" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleConfirmCashier(order.order_code, order.id)
                        }
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Banknote className="w-3.5 h-3.5" />
                        )}
                        Terima Pembayaran
                      </button>
                    )}

                    {order.order_status === "confirmed" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateStatus(order.id, "cooking")}
                        className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <ChefHat className="w-3.5 h-3.5" />
                        Mulai Masak
                      </button>
                    )}

                    {order.order_status === "cooking" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateStatus(order.id, "ready")}
                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Siap Disajikan
                      </button>
                    )}

                    {order.order_status === "ready" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateStatus(order.id, "completed")
                        }
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        Selesaikan
                      </button>
                    )}

                    {order.order_status !== "completed" &&
                      order.order_status !== "cancelled" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateStatus(order.id, "cancelled")
                          }
                          title="Batalkan pesanan"
                          className="py-2 px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center justify-center gap-1 transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Batal
                        </button>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CashierQrScannerModal
        open={scannerOpen}
        orders={orders}
        onClose={() => setScannerOpen(false)}
        onPaymentConfirmed={(updated) => onOrderUpdated(updated)}
      />
    </div>
  );
}
