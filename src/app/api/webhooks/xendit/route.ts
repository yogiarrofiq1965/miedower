import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

function safeTokenMatch(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  try {
    const callbackToken = request.headers.get("x-callback-token");
    const expectedToken = process.env.XENDIT_WEBHOOK_TOKEN;

    if (!safeTokenMatch(callbackToken, expectedToken)) {
      return NextResponse.json(
        { error: "Unauthorized: invalid x-callback-token" },
        { status: 401 }
      );
    }

    const payload = await request.json();

    // Support Xendit QR API 2022-07-31 (`event: "qr.payment"`, `data: { ... }`)
    // as well as legacy QR / Invoice webhook payload shapes.
    const eventName = typeof payload?.event === "string" ? payload.event : "";
    const dataObj = payload?.data ?? payload;

    const rawStatus: string = (
      dataObj?.status ||
      payload?.status ||
      ""
    ).toUpperCase();

    const externalId: string | undefined =
      dataObj?.reference_id ||
      dataObj?.external_id ||
      payload?.external_id ||
      payload?.qr_code?.external_id;

    if (!externalId) {
      return NextResponse.json(
        { received: true, ignored: "No reference_id/external_id in payload" },
        { status: 200 }
      );
    }

    const supabase = createAdminClient();

    // Match by xendit_external_id, or fallback to order_code prefix (MD-YYYYMMDD-XXXXX)
    let { data: order } = await supabase
      .from("orders")
      .select("id, order_code, payment_status, order_status")
      .eq("xendit_external_id", externalId)
      .maybeSingle();

    if (!order) {
      const orderCodePrefix = externalId.split("-").slice(0, 3).join("-");
      const fallback = await supabase
        .from("orders")
        .select("id, order_code, payment_status, order_status")
        .eq("order_code", orderCodePrefix)
        .maybeSingle();
      order = fallback.data;
    }

    if (!order) {
      return NextResponse.json(
        { received: true, ignored: "Order not found" },
        { status: 200 }
      );
    }

    const isPaid =
      rawStatus === "SUCCEEDED" ||
      rawStatus === "PAID" ||
      rawStatus === "COMPLETED" ||
      (eventName === "qr.payment" && rawStatus === "SUCCEEDED");

    if (isPaid) {
      if (order.payment_status !== "paid") {
        await supabase
          .from("orders")
          .update({
            payment_status: "paid",
            order_status:
              order.order_status === "pending_payment"
                ? "confirmed"
                : order.order_status,
          })
          .eq("id", order.id);
      }
      return NextResponse.json({ received: true, status: "paid" });
    }

    if (rawStatus === "EXPIRED" && order.payment_status === "unpaid") {
      await supabase
        .from("orders")
        .update({ payment_status: "expired" })
        .eq("id", order.id);
      return NextResponse.json({ received: true, status: "expired" });
    }

    return NextResponse.json({ received: true, status: rawStatus || "ignored" });
  } catch (err) {
    console.error("Xendit webhook error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
