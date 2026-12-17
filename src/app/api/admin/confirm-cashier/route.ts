import { NextRequest, NextResponse } from "next/server";
import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    // 1. Verify Admin session via Supabase Auth
    const authClient = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized. Silakan login sebagai Admin/Kasir." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const orderCode = (body?.order_code as string | undefined)?.trim();

    if (!orderCode) {
      return NextResponse.json(
        { error: "order_code wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("order_code", orderCode)
      .maybeSingle();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: `Pesanan dengan kode ${orderCode} tidak ditemukan.` },
        { status: 404 }
      );
    }

    if (order.order_status === "cancelled") {
      return NextResponse.json(
        { error: "Pesanan ini sudah dibatalkan." },
        { status: 400 }
      );
    }

    if (order.payment_status === "paid") {
      return NextResponse.json({
        message: "Pesanan ini sudah berstatus lunas.",
        order,
      });
    }

    const nextOrderStatus =
      order.order_status === "waiting_cashier" ||
      order.order_status === "pending_payment"
        ? "confirmed"
        : order.order_status;

    const { data: updatedOrder, error: updateError } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        order_status: nextOrderStatus,
      })
      .eq("id", order.id)
      .select("*, order_items(*)")
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: "Gagal mengonfirmasi pembayaran." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Pembayaran kasir berhasil dikonfirmasi!",
      order: updatedOrder,
    });
  } catch (err) {
    console.error("POST /api/admin/confirm-cashier error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
