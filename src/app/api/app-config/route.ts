import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { AppPromo, AppSettings } from "@/types/database";

const DEFAULT_SETTINGS: AppSettings = {
  id: 1,
  apk_download_url: "/downloads/miedower.apk",
  app_banner_enabled: true,
  app_banner_title: "Pasang Aplikasi Mie Dower",
  app_banner_subtitle:
    "Akses lebih cepat & nikmati promo khusus pengguna aplikasi Android.",
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get("outlet_id")?.trim() || null;

    const supabase = createAdminClient();

    let settings: AppSettings = DEFAULT_SETTINGS;
    let promos: AppPromo[] = [];
    let migrationReady = true;

    const { data: settingsData, error: settingsError } = await supabase
      .from("app_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (settingsError) {
      migrationReady = false;
    } else if (settingsData) {
      settings = settingsData as AppSettings;
    }

    const { data: promosData, error: promosError } = await supabase
      .from("app_promos")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (promosError) {
      migrationReady = false;
    } else if (promosData) {
      const nowMs = Date.now();
      promos = (promosData as AppPromo[]).filter((p) => {
        if (p.start_date && new Date(p.start_date).getTime() > nowMs) {
          return false;
        }
        if (p.end_date && new Date(p.end_date).getTime() < nowMs) {
          return false;
        }
        if (outletId && p.outlet_id && p.outlet_id !== outletId) {
          return false;
        }
        return true;
      });
    }

    return NextResponse.json({
      settings,
      promos,
      migration_ready: migrationReady,
    });
  } catch (err) {
    console.error("GET /api/app-config error:", err);
    return NextResponse.json({
      settings: DEFAULT_SETTINGS,
      promos: [],
      migration_ready: false,
    });
  }
}
