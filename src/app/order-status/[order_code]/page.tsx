import React from "react";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/server";
import { Order } from "@/types/database";
import { OrderStatusClient } from "@/components/customer/OrderStatusClient";

export const dynamic = "force-dynamic";

export default async function OrderStatusPage({
  params,
}: {
  params: Promise<{ order_code: string }>;
}) {
  const { order_code } = await params;
  const supabase = createAdminClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, outlets(*), order_items(*)")
    .eq("order_code", order_code)
    .maybeSingle();

  if (!order) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto px-5 py-16 flex flex-col items-center justify-center text-center">
        <h1 className="text-lg font-extrabold text-zinc-900">
          Pesanan Tidak Ditemukan
        </h1>
        <p className="text-xs text-zinc-500 mt-1.5">
          Kode pesanan <span className="font-mono font-bold">{order_code}</span>{" "}
          tidak terdaftar di sistem.
        </p>
        <Link
          href="/order"
          className="mt-5 px-5 py-2.5 rounded-xl bg-[#D92D20] text-white text-xs font-bold"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const isSandboxMode = (process.env.XENDIT_SECRET_KEY || "").startsWith(
    "xnd_development_"
  );

  return (
    <OrderStatusClient
      initialOrder={order as Order}
      isSandboxMode={isSandboxMode}
    />
  );
}
