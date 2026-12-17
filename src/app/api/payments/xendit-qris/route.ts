import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { createXenditDynamicQris } from "@/lib/xendit";
import { QRIS_EXPIRY_MINUTES } from "@/lib/format";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const orderCode = body?.order_code as string | undefined;

    if (!orderCode) {
      return NextResponse.json(
        { error: "order_code wajib disertakan." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("*")
      .eq("order_code", orderCode)
      .maybeSingle();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (order.payment_method !== "qris_online") {
      return NextResponse.json(
        { error: "Pesanan ini menggunakan metode bayar di kasir." },
        { status: 400 }
      );
    }

    if (order.payment_status === "paid") {
      return NextResponse.json(
        {
          already_paid: true,
          qr_string: order.xendit_qr_string,
          external_id: order.xendit_external_id,
          expires_at: order.payment_expires_at,
          total_amount: order.total_amount,
        },
        { status: 200 }
      );
    }

    // Reuse existing active QRIS if still valid
    if (
      order.xendit_qr_string &&
      order.payment_expires_at &&
      new Date(order.payment_expires_at).getTime() > Date.now() + 10_000
    ) {
      return NextResponse.json({
        qr_string: order.xendit_qr_string,
        external_id: order.xendit_external_id,
        qr_id: order.xendit_qr_id,
        expires_at: order.payment_expires_at,
        total_amount: order.total_amount,
      });
    }

    const externalId = `${order.order_code}-${Date.now()}`;
    const expiresAt = new Date(
      Date.now() + QRIS_EXPIRY_MINUTES * 60 * 1000
    ).toISOString();

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "");
    const callbackUrl = baseUrl ? `${baseUrl}/api/webhooks/xendit` : undefined;

    const xenditQr = await createXenditDynamicQris({
      externalId,
      amount: order.total_amount,
      expiresAtIso: expiresAt,
      callbackUrl,
    });

    const { error: updateError } = await supabase
      .from("orders")
      .update({
        xendit_external_id: xenditQr.reference_id || xenditQr.external_id || externalId,
        xendit_qr_id: xenditQr.id,
        xendit_qr_string: xenditQr.qr_string,
        payment_expires_at: xenditQr.expires_at || expiresAt,
        payment_status: "unpaid",
      })
      .eq("id", order.id);

    if (updateError) {
      console.error("Failed to save Xendit QR to order:", updateError);
      return NextResponse.json(
        { error: "Gagal menyimpan data QRIS ke database." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      qr_string: xenditQr.qr_string,
      external_id: xenditQr.reference_id || xenditQr.external_id || externalId,
      qr_id: xenditQr.id,
      expires_at: xenditQr.expires_at || expiresAt,
      total_amount: order.total_amount,
    });
  } catch (err) {
    console.error("POST /api/payments/xendit-qris error:", err);
    const message =
      err instanceof Error ? err.message : "Gagal membuat QRIS Xendit.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
