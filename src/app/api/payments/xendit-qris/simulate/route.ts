import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { simulateXenditQrisPayment } from "@/lib/xendit";

export async function POST(request: NextRequest) {
  try {
    const secretKey = process.env.XENDIT_SECRET_KEY || "";
    if (!secretKey.startsWith("xnd_development_")) {
      return NextResponse.json(
        { error: "Simulasi hanya tersedia pada mode Xendit Sandbox." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const orderCode = body?.order_code as string | undefined;

    if (!orderCode) {
      return NextResponse.json(
        { error: "order_code wajib disertakan." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: order } = await supabase
      .from("orders")
      .select("id, xendit_qr_id, total_amount, payment_status")
      .eq("order_code", orderCode)
      .maybeSingle();

    if (!order || !order.xendit_qr_id) {
      return NextResponse.json(
        { error: "QRIS belum dibuat untuk pesanan ini." },
        { status: 404 }
      );
    }

    if (order.payment_status === "paid") {
      return NextResponse.json({ simulated: true, already_paid: true });
    }

    const simResult = await simulateXenditQrisPayment(
      order.xendit_qr_id,
      order.total_amount
    );

    return NextResponse.json({ simulated: true, result: simResult });
  } catch (err) {
    console.error("Simulate QRIS error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Simulasi gagal." },
      { status: 500 }
    );
  }
}
