import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletParam = searchParams.get("outlet")?.trim();
    const tableParam = searchParams.get("table")?.trim();
    const tokenParam = searchParams.get("token")?.trim();

    if (!outletParam || !tableParam || !tokenParam) {
      return NextResponse.json(
        {
          valid: false,
          error: "Parameter outlet, table, dan token QR wajib disertakan.",
        },
        { status: 400 }
      );
    }

    const tableNumber = Number(tableParam);
    if (!Number.isInteger(tableNumber) || tableNumber <= 0) {
      return NextResponse.json(
        { valid: false, error: "Nomor meja tidak valid." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Support matching outlet by slug (e.g. 'janti') or UUID
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        outletParam
      );

    const outletQuery = supabase
      .from("outlets")
      .select("id, slug, name, address, is_active")
      .eq("is_active", true);

    const { data: outlet, error: outletError } = isUuid
      ? await outletQuery.eq("id", outletParam).maybeSingle()
      : await outletQuery.eq("slug", outletParam).maybeSingle();

    if (outletError || !outlet) {
      return NextResponse.json(
        { valid: false, error: "Outlet tidak ditemukan atau sedang nonaktif." },
        { status: 404 }
      );
    }

    const { data: table, error: tableError } = await supabase
      .from("tables")
      .select("id, table_number, qr_token, status")
      .eq("outlet_id", outlet.id)
      .eq("table_number", tableNumber)
      .eq("qr_token", tokenParam)
      .maybeSingle();

    if (tableError || !table) {
      return NextResponse.json(
        {
          valid: false,
          error:
            "QR Code meja tidak valid atau sudah diperbarui. Silakan scan ulang QR di meja Anda.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      valid: true,
      session: {
        outlet_id: outlet.id,
        outlet_slug: outlet.slug,
        outlet_name: outlet.name,
        outlet_address: outlet.address,
        table_number: table.table_number,
        qr_token: table.qr_token,
      },
    });
  } catch (err) {
    console.error("Validate table error:", err);
    return NextResponse.json(
      { valid: false, error: "Terjadi kesalahan saat memvalidasi meja." },
      { status: 500 }
    );
  }
}
