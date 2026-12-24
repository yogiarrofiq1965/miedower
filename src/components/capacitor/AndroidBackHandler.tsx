"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { parseTableQrPayload } from "@/lib/qr-parser";

export function AndroidBackHandler() {
  const router = useRouter();

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    const initNativeListeners = async () => {
      try {
        const { Capacitor } = await import("@capacitor/core");
        if (!Capacitor.isNativePlatform()) return;

        const { App } = await import("@capacitor/app");

        const backListener = await App.addListener(
          "backButton",
          ({ canGoBack }) => {
            if (document.body.dataset.qrScannerOpen === "true") {
              window.dispatchEvent(new CustomEvent("miedower:close-scanner"));
              return;
            }

            const path = window.location.pathname;
            const atRoot = path === "/" || path === "/scan";

            if (canGoBack && !atRoot) {
              window.history.back();
            } else {
              void App.minimizeApp();
            }
          }
        );

        const urlListener = await App.addListener("appUrlOpen", (event) => {
          const parsed = parseTableQrPayload(event.url);
          if (parsed.valid) {
            router.push(parsed.path);
          }
        });

        cleanup = () => {
          void backListener.remove();
          void urlListener.remove();
        };
      } catch {
        // Not running in Capacitor native environment
      }
    };

    void initNativeListeners();

    return () => {
      cleanup?.();
    };
  }, [router]);

  return null;
}
