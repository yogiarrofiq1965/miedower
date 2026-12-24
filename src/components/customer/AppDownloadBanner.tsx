"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, Sparkles, X } from "lucide-react";
import { isMieDowerAndroidApp, isMobileBrowser } from "@/lib/app-detect";
import { formatPromoBenefit } from "@/lib/format";
import { AppPromo, AppSettings } from "@/types/database";

const DISMISS_KEY = "mie_dower_app_banner_dismissed";

export function AppDownloadBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [topAppPromo, setTopAppPromo] = useState<AppPromo | null>(null);

  useEffect(() => {
    if (!pathname) return;
    // Never show on Admin panel or inside the native Android app WebView
    if (pathname.startsWith("/admin")) return;
    if (isMieDowerAndroidApp()) return;
    if (!isMobileBrowser()) return;

    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch("/api/app-config")
      .then((res) => res.json())
      .then((data: { settings?: AppSettings; promos?: AppPromo[] }) => {
        if (cancelled) return;
        const cfg = data.settings;
        if (!cfg || !cfg.app_banner_enabled || !cfg.apk_download_url) return;

        setSettings(cfg);
        const appPromo =
          (data.promos ?? []).find((p) => p.app_only && p.is_active) ?? null;
        setTopAppPromo(appPromo);
        setVisible(true);
      })
      .catch(() => {
        // Silently skip if config fetch fails
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleDismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  if (!visible || !settings || !pathname || pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <div
      className={`miedower-sheet-panel fixed inset-x-0 z-[60] max-w-md mx-auto px-3 ${
        pathname === "/order" ? "bottom-24" : "bottom-3"
      }`}
    >
      <div className="bg-[#110D1B] text-white rounded-2xl border border-white/15 shadow-2xl px-4 py-3.5 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="text-[13px] font-extrabold text-white leading-tight truncate">
              {settings.app_banner_title}
            </h3>
            {topAppPromo && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-400/20 text-amber-300 text-[9px] font-bold shrink-0">
                <Sparkles className="w-2.5 h-2.5" />
                {formatPromoBenefit(topAppPromo)}
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-300 mt-0.5 line-clamp-2 leading-snug">
            {topAppPromo
              ? `${topAppPromo.title} — ${settings.app_banner_subtitle}`
              : settings.app_banner_subtitle}
          </p>
        </div>

        <a
          href={settings.apk_download_url}
          download
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#D8B4FE] hover:bg-[#C084FC] text-[#18181B] text-xs font-extrabold whitespace-nowrap shrink-0 transition active:scale-95"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Pasang</span>
        </a>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup banner aplikasi"
          className="p-1 text-zinc-400 hover:text-white shrink-0 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
