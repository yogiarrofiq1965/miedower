import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createServerSupabaseClient } from "@/lib/supabase/server";

const updateStatusSchema = z.object({
  order_status: z.enum([
    "pending_payment",
    "waiting_cashier",
    "confirmed",
    "cooking",
    "ready",
    "completed",
    "cancelled",
  ]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ order_id: string }> }
) {
  try {
    const authClient = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { order_id } = await context.params;
    const body = await request.json();
    const parsed = updateStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status pesanan tidak valid." },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: updated, error } = await supabase
      .from("orders")
      .update({ order_status: parsed.data.order_status })
      .eq("id", order_id)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Gagal memperbarui status pesanan." },
        { status: 500 }
      );
    }

    // If order is completed or cancelled, check if table has other active orders; if not, mark table available
    if (
      parsed.data.order_status === "completed" ||
      parsed.data.order_status === "cancelled"
    ) {
      const { count } = await supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("outlet_id", updated.outlet_id)
        .eq("table_number", updated.table_number)
        .in("order_status", [
          "pending_payment",
          "waiting_cashier",
          "confirmed",
          "cooking",
          "ready",
        ]);

      if ((count ?? 0) === 0) {
        await supabase
          .from("tables")
          .update({ status: "available" })
          .eq("outlet_id", updated.outlet_id)
          .eq("table_number", updated.table_number);
      }
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/admin/orders/[order_id] error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
