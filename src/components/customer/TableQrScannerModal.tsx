"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Flashlight,
  FlashlightOff,
  Loader2,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import { parseTableQrPayload } from "@/lib/qr-parser";

interface TableQrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanSuccess?: (path: string) => void;
}

export function TableQrScannerModal(props: TableQrScannerModalProps) {
  if (!props.open || typeof document === "undefined") return null;
  return createPortal(<TableQrScannerOverlay {...props} />, document.body);
}

function TableQrScannerOverlay({
  onClose,
  onScanSuccess,
}: TableQrScannerModalProps) {
  const router = useRouter();
  const [status, setStatus] = useState<
    "initializing" | "scanning" | "permission_denied" | "error"
  >("initializing");
  const [isNative, setIsNative] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const webScannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const nativeActiveRef = useRef(false);
  const handledRef = useRef(false);

  const cleanupScanner = useCallback(async () => {
    document.documentElement.classList.remove("barcode-scanner-active");
    document.body.classList.remove("barcode-scanner-active");
    delete document.body.dataset.qrScannerOpen;

    if (nativeActiveRef.current) {
      nativeActiveRef.current = false;
      try {
        const { BarcodeScanner } = await import(
          "@capacitor-mlkit/barcode-scanning"
        );
        await BarcodeScanner.removeAllListeners();
        await BarcodeScanner.stopScan();
      } catch {
        // Ignore cleanup errors
      }
    }

    if (webScannerRef.current) {
      const instance = webScannerRef.current;
      webScannerRef.current = null;
      try {
        await instance.stop();
        instance.clear();
      } catch {
        // Ignore cleanup errors
      }
    }
  }, []);

  const handleClose = useCallback(async () => {
    await cleanupScanner();
    onClose();
  }, [cleanupScanner, onClose]);

  const processQrText = useCallback(
    async (rawText: string) => {
      if (handledRef.current) return;
      handledRef.current = true;

      const parsed = parseTableQrPayload(rawText);
      if (!parsed.valid) {
        setScanError(parsed.error);
        return;
      }

      await cleanupScanner();
      if (onScanSuccess) {
        onScanSuccess(parsed.path);
      } else {
        onClose();
        router.push(parsed.path);
      }
    },
    [cleanupScanner, onClose, onScanSuccess, router]
  );

  const startScanner = useCallback(async () => {
    handledRef.current = false;
    setScanError(null);
    setErrorText(null);
    setStatus("initializing");

    try {
      const { Capacitor } = await import("@capacitor/core");
      const nativePlatform = Capacitor.isNativePlatform();
      setIsNative(nativePlatform);

      if (nativePlatform) {
        const { BarcodeScanner, BarcodeFormat, LensFacing } = await import(
          "@capacitor-mlkit/barcode-scanning"
        );

        let perm = await BarcodeScanner.checkPermissions();
        if (perm.camera !== "granted") {
          perm = await BarcodeScanner.requestPermissions();
        }

        if (perm.camera !== "granted") {
          setStatus("permission_denied");
          return;
        }

        document.documentElement.classList.add("barcode-scanner-active");
        document.body.classList.add("barcode-scanner-active");
        nativeActiveRef.current = true;

        await BarcodeScanner.removeAllListeners();
        await BarcodeScanner.addListener("barcodesScanned", (event) => {
          const first = event.barcodes?.[0];
          const value = first?.rawValue || first?.displayValue;
          if (value) {
            void processQrText(value);
          }
        });

        await BarcodeScanner.startScan({
          formats: [BarcodeFormat.QrCode],
          lensFacing: LensFacing.Back,
        });

        setStatus("scanning");

        try {
          const { available } = await BarcodeScanner.isTorchAvailable();
          setTorchSupported(available);
        } catch {
          setTorchSupported(false);
        }
        return;
      }

      // Web browser fallback using html5-qrcode
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("miedower-web-qr-reader");
      webScannerRef.current = qr;

      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          void processQrText(decodedText);
        },
        () => {
          // ignore frame miss
        }
      );

      setStatus("scanning");
    } catch (err) {
      await cleanupScanner();
      setStatus("error");
      setErrorText(
        err instanceof Error
          ? err.message
          : "Kamera tidak dapat dibuka. Pastikan izin kamera telah diberikan."
      );
    }
  }, [cleanupScanner, processQrText]);

  useEffect(() => {
    document.body.dataset.qrScannerOpen = "true";
    const timer = setTimeout(() => {
      void startScanner();
    }, 0);

    const handleHardwareBack = () => {
      void handleClose();
    };
    window.addEventListener("miedower:close-scanner", handleHardwareBack);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("miedower:close-scanner", handleHardwareBack);
      void cleanupScanner();
    };
  }, [cleanupScanner, handleClose, startScanner]);

  const handleToggleTorch = async () => {
    if (!isNative || !torchSupported) return;
    try {
      const { BarcodeScanner } = await import(
        "@capacitor-mlkit/barcode-scanning"
      );
      await BarcodeScanner.toggleTorch();
      const { enabled } = await BarcodeScanner.isTorchEnabled();
      setTorchOn(enabled);
    } catch {
      // ignore torch toggle errors
    }
  };

  const handleOpenSettings = async () => {
    try {
      const { BarcodeScanner } = await import(
        "@capacitor-mlkit/barcode-scanning"
      );
      await BarcodeScanner.openSettings();
    } catch {
      // ignore on web
    }
  };

  const handleRetryScan = () => {
    handledRef.current = false;
    setScanError(null);
    if (status !== "scanning") {
      void startScanner();
    }
  };

  return (
    <div
      className={`scanner-overlay-root fixed inset-0 z-[100] flex flex-col justify-between ${
        isNative && status === "scanning" ? "bg-transparent" : "bg-zinc-950"
      }`}
    >
      {/* Web viewfinder element (hidden behind overlay on native) */}
      {!isNative && (
        <div
          id="miedower-web-qr-reader"
          className="absolute inset-0 w-full h-full object-cover [&>video]:w-full [&>video]:h-full [&>video]:object-cover"
        />
      )}

      {/* Top Controls Bar */}
      <div className="relative z-10 px-4 pt-6 pb-4 bg-gradient-to-b from-black/80 via-black/45 to-transparent flex items-center justify-between text-white">
        <button
          type="button"
          onClick={() => void handleClose()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-xs font-bold hover:bg-black/70 transition"
        >
          <X className="w-4 h-4" />
          Batal
        </button>

        <span className="text-xs font-extrabold tracking-wide uppercase text-white/95">
          Scan QR Meja
        </span>

        {torchSupported ? (
          <button
            type="button"
            onClick={() => void handleToggleTorch()}
            aria-label="Toggle Flash"
            className={`w-10 h-10 rounded-full flex items-center justify-center border transition ${
              torchOn
                ? "bg-amber-400 text-zinc-950 border-amber-300"
                : "bg-black/50 text-white border-white/20"
            }`}
          >
            {torchOn ? (
              <Flashlight className="w-4 h-4" />
            ) : (
              <FlashlightOff className="w-4 h-4" />
            )}
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* Center Viewfinder Guide */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6">
        {status === "initializing" && (
          <div className="rounded-2xl bg-black/75 backdrop-blur-md px-6 py-5 text-center text-white space-y-2.5">
            <Loader2 className="w-8 h-8 animate-spin text-[#EA580C] mx-auto" />
            <p className="text-xs font-semibold">Menyiapkan kamera...</p>
          </div>
        )}

        {status === "permission_denied" && (
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-[#D92D20] flex items-center justify-center mx-auto">
              <Camera className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-zinc-900">
                Izin Kamera Diperlukan
              </h3>
              <p className="text-xs text-zinc-600 mt-1.5 leading-relaxed">
                Mie Dower membutuhkan akses kamera untuk memindai QR Code yang
                ada di meja Anda.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {isNative && (
                <button
                  type="button"
                  onClick={() => void handleOpenSettings()}
                  className="w-full py-2.5 rounded-xl bg-[#D92D20] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Settings className="w-4 h-4" />
                  Buka Pengaturan Izin
                </button>
              )}
              <button
                type="button"
                onClick={() => void startScanner()}
                className="w-full py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-bold"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-zinc-900">
                Kamera Gagal Dibuka
              </h3>
              <p className="text-xs text-zinc-600 mt-1.5">{errorText}</p>
            </div>
            <button
              type="button"
              onClick={() => void startScanner()}
              className="w-full py-2.5 rounded-xl bg-[#D92D20] text-white text-xs font-bold"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {status === "scanning" && (
          <div className="relative w-64 h-64">
            {/* Viewfinder Frame Corners */}
            <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-[#EA580C] rounded-tl-2xl" />
            <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-[#EA580C] rounded-tr-2xl" />
            <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-[#EA580C] rounded-bl-2xl" />
            <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-[#EA580C] rounded-br-2xl" />
            <div className="absolute inset-x-4 top-1/2 h-0.5 bg-[#D92D20]/80 shadow-[0_0_12px_#D92D20] animate-pulse" />
          </div>
        )}
      </div>

      {/* Bottom Guide & Scan Error */}
      <div className="relative z-10 px-5 pb-10 pt-5 bg-gradient-to-t from-black/85 via-black/55 to-transparent text-center space-y-3">
        {scanError ? (
          <div className="max-w-sm mx-auto rounded-2xl bg-red-600/95 text-white p-4 shadow-xl space-y-2.5">
            <p className="text-xs font-bold leading-relaxed">{scanError}</p>
            <button
              type="button"
              onClick={handleRetryScan}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-red-700 text-xs font-extrabold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Scan Ulang
            </button>
          </div>
        ) : (
          <p className="text-xs font-medium text-white/90 max-w-xs mx-auto leading-relaxed">
            Arahkan kamera ke QR Code yang ada di meja Anda (Meja 1, 2, dst.)
          </p>
        )}
      </div>
    </div>
  );
}
