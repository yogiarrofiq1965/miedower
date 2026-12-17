"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { Order } from "@/types/database";
import { formatRupiah, ORDER_STATUS_LABELS } from "@/lib/format";

interface CashierQrScannerModalProps {
  open: boolean;
  orders: Order[];
  onClose: () => void;
  onPaymentConfirmed: (updatedOrder: Order) => void;
}

export function CashierQrScannerModal(props: CashierQrScannerModalProps) {
  if (!props.open) return null;
  return <CashierQrScannerModalContent {...props} />;
}

function CashierQrScannerModalContent({
  orders,
  onClose,
  onPaymentConfirmed,
}: CashierQrScannerModalProps) {
  const [manualCode, setManualCode] = useState("");
  const [matchedOrder, setMatchedOrder] = useState<Order | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null
  );

  const findOrderByCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    setManualCode(clean);
    setActionError(null);
    setSuccessMsg(null);
    const found = orders.find((o) => o.order_code.toUpperCase() === clean);
    setMatchedOrder(found ?? null);
    if (!found && clean.length >= 6) {
      setActionError(`Pesanan dengan kode "${clean}" tidak ditemukan.`);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
      }
    };
  }, []);

  const handleCloseModal = () => {
    void stopCamera();
    onClose();
  };

  const startCamera = async () => {
    setCameraError(null);
    setActionError(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5QrCode = new Html5Qrcode("cashier-qr-reader");
      scannerRef.current = html5QrCode;
      setCameraActive(true);

      await html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          findOrderByCode(decodedText);
          void stopCamera();
        },
        () => {
          // ignore per-frame decode misses
        }
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Kamera tidak dapat diakses: ${err.message}`
          : "Kamera tidak tersedia. Gunakan input manual di bawah."
      );
    }
  };

  const handleConfirmPayment = async () => {
    if (!matchedOrder) return;
    setConfirming(true);
    setActionError(null);

    try {
      const res = await fetch("/api/admin/confirm-cashier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_code: matchedOrder.order_code }),
      });

      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Gagal mengonfirmasi pembayaran.");
      } else {
        setMatchedOrder(data.order);
        setSuccessMsg(data.message || "Pembayaran berhasil dikonfirmasi!");
        onPaymentConfirmed(data.order);
      }
    } catch {
      setActionError("Terjadi kesalahan jaringan.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="bg-white rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border border-zinc-200">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-zinc-900">
              Scan QR Pembayaran Kasir
            </h3>
            <p className="text-xs text-zinc-500">
              Scan QR pesanan pelanggan atau ketik kode pesanan
            </p>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 hover:bg-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Camera Region */}
          <div className="rounded-2xl bg-zinc-950 overflow-hidden">
            <div id="cashier-qr-reader" className="w-full min-h-[40px]" />
            {!cameraActive && (
              <div className="p-5 text-center space-y-2.5">
                <Camera className="w-8 h-8 text-zinc-400 mx-auto" />
                <p className="text-xs text-zinc-300">
                  Aktifkan kamera untuk memindai QR Code pesanan pelanggan
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-4 py-2 rounded-xl bg-[#D92D20] hover:bg-[#B42318] text-white text-xs font-bold transition"
                >
                  Buka Kamera Scanner
                </button>
              </div>
            )}
            {cameraActive && (
              <div className="p-2 text-center bg-zinc-900">
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="text-xs font-bold text-red-400 hover:text-red-300"
                >
                  Hentikan Kamera
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              {cameraError}
            </p>
          )}

          {/* Manual Code Input */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Atau Input Kode Pesanan Manual
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="Contoh: MD-20261218-123AB"
                className="flex-1 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
              />
              <button
                type="button"
                onClick={() => findOrderByCode(manualCode)}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-zinc-800"
              >
                <Search className="w-3.5 h-3.5" />
                Cari
              </button>
            </div>
          </div>

          {actionError && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Matched Order Preview */}
          {matchedOrder && (
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-extrabold font-mono text-zinc-900">
                    {matchedOrder.order_code}
                  </p>
                  <p className="text-xs text-zinc-600">
                    {matchedOrder.customer_name} &bull; Meja{" "}
                    {matchedOrder.table_number}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    matchedOrder.payment_status === "paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {matchedOrder.payment_status === "paid"
                    ? "Lunas"
                    : ORDER_STATUS_LABELS[matchedOrder.order_status]}
                </span>
              </div>

              <div className="border-t border-zinc-200 pt-2 space-y-1 text-xs">
                {(matchedOrder.order_items ?? []).map((it) => (
                  <div key={it.id} className="flex justify-between text-zinc-700">
                    <span>
                      {it.quantity}x {it.item_name}
                    </span>
                    <span className="font-mono font-semibold">
                      {formatRupiah(it.unit_price * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-zinc-200 pt-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-600">
                  Total Tagihan
                </span>
                <span className="text-lg font-extrabold text-[#D92D20] font-mono">
                  {formatRupiah(matchedOrder.total_amount)}
                </span>
              </div>

              {matchedOrder.payment_status !== "paid" &&
                matchedOrder.order_status !== "cancelled" && (
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={handleConfirmPayment}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-2 transition"
                  >
                    {confirming ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Terima Pembayaran
                  </button>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
