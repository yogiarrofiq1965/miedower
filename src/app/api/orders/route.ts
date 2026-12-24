import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import {
  calculatePromoDiscount,
  calculateTaxAndTotal,
  generateOrderCode,
} from "@/lib/format";
import { MIEDOWER_APP_UA_TOKEN } from "@/lib/app-detect";
import { AppPromo, SelectedAddon } from "@/types/database";

const createOrderSchema = z.object({
  outlet_id: z.string().uuid(),
  table_number: z.number().int().positive(),
  qr_token: z.string().min(4),
  customer_name: z.string().trim().min(2).max(100),
  customer_phone: z
    .string()
    .trim()
    .regex(/^(\+62|62|0)8[1-9][0-9]{6,11}$/, "Nomor HP Indonesia tidak valid"),
  customer_email: z.string().trim().email("Format email tidak valid"),
  order_mode: z.enum(["dinein", "takeaway"]).default("dinein"),
  payment_method: z.enum(["qris_online", "cashier"]),
  promo_code: z.string().trim().max(40).nullable().optional(),
  items: z
    .array(
      z.object({
        menu_item_id: z.string().uuid(),
        quantity: z.number().int().min(1).max(99),
        spice_level: z.number().int().min(0).max(8).nullable().optional(),
        selected_addon_ids: z.array(z.string().uuid()).default([]),
        notes: z.string().trim().max(250).default(""),
      })
    )
    .min(1, "Keranjang tidak boleh kosong"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pesanan tidak valid.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const supabase = createAdminClient();

    // 1. Verify outlet & table QR token
    const { data: outlet } = await supabase
      .from("outlets")
      .select("id, name, is_active")
      .eq("id", data.outlet_id)
      .eq("is_active", true)
      .maybeSingle();

    if (!outlet) {
      return NextResponse.json(
        { error: "Outlet tidak valid atau sedang tutup." },
        { status: 404 }
      );
    }

    const { data: table } = await supabase
      .from("tables")
      .select("id, table_number")
      .eq("outlet_id", data.outlet_id)
      .eq("table_number", data.table_number)
      .eq("qr_token", data.qr_token)
      .maybeSingle();

    if (!table) {
      return NextResponse.json(
        { error: "Sesi QR meja tidak valid. Silakan scan ulang QR di meja Anda." },
        { status: 403 }
      );
    }

    // 2. Load authoritative menu items and addons from DB
    const itemIds = [...new Set(data.items.map((item) => item.menu_item_id))];
    const { data: dbMenuItems, error: menuError } = await supabase
      .from("menu_items")
      .select("id, name, price, is_available, has_spice_level")
      .in("id", itemIds);

    if (menuError || !dbMenuItems) {
      return NextResponse.json(
        { error: "Gagal memuat data menu." },
        { status: 500 }
      );
    }

    const menuMap = new Map(dbMenuItems.map((m) => [m.id, m]));

    const allAddonIds = [
      ...new Set(data.items.flatMap((i) => i.selected_addon_ids)),
    ];
    let addonMap = new Map<
      string,
      { id: string; menu_item_id: string; name: string; additional_price: number }
    >();

    if (allAddonIds.length > 0) {
      const { data: dbAddons } = await supabase
        .from("menu_addons")
        .select("id, menu_item_id, name, additional_price")
        .in("id", allAddonIds);

      if (dbAddons) {
        addonMap = new Map(dbAddons.map((a) => [a.id, a]));
      }
    }

    // 3. Calculate prices server-side
    let subtotal = 0;
    const preparedItems: Array<{
      menu_item_id: string;
      item_name: string;
      quantity: number;
      unit_price: number;
      selected_addons: SelectedAddon[];
      notes: string;
    }> = [];

    for (const item of data.items) {
      const dbMenu = menuMap.get(item.menu_item_id);
      if (!dbMenu) {
        return NextResponse.json(
          { error: "Salah satu menu tidak ditemukan." },
          { status: 400 }
        );
      }
      if (!dbMenu.is_available) {
        return NextResponse.json(
          { error: `Maaf, menu "${dbMenu.name}" sedang habis.` },
          { status: 400 }
        );
      }

      const selectedAddons: SelectedAddon[] = [];
      if (dbMenu.has_spice_level && item.spice_level !== null && item.spice_level !== undefined) {
        selectedAddons.push({
          id: `spice-${item.spice_level}`,
          name: `Level ${item.spice_level}`,
          additional_price: 0,
        });
      }

      let addonSum = 0;
      for (const addonId of item.selected_addon_ids) {
        const dbAddon = addonMap.get(addonId);
        if (dbAddon && dbAddon.menu_item_id === dbMenu.id) {
          selectedAddons.push({
            id: dbAddon.id,
            name: dbAddon.name,
            additional_price: dbAddon.additional_price,
          });
          addonSum += dbAddon.additional_price;
        }
      }

      const unitPrice = dbMenu.price + addonSum;
      subtotal += unitPrice * item.quantity;

      preparedItems.push({
        menu_item_id: dbMenu.id,
        item_name: dbMenu.name,
        quantity: item.quantity,
        unit_price: unitPrice,
        selected_addons: selectedAddons,
        notes: item.notes,
      });
    }

    // 3b. Validate optional promo code server-side
    const userAgent = request.headers.get("user-agent") || "";
    const isFromAndroidApp = userAgent.includes(MIEDOWER_APP_UA_TOKEN);
    let appliedPromoCode: string | null = null;
    let discountAmount = 0;

    if (data.promo_code) {
      const cleanCode = data.promo_code.trim().toUpperCase();
      const { data: promoRows, error: promoErr } = await supabase
        .from("app_promos")
        .select("*")
        .eq("is_active", true);

      if (!promoErr && promoRows) {
        const nowMs = Date.now();
        const matchedPromo = (promoRows as AppPromo[]).find((p) => {
          if (p.code.toUpperCase() !== cleanCode) return false;
          if (p.outlet_id && p.outlet_id !== outlet.id) return false;
          if (p.app_only && !isFromAndroidApp) return false;
          if (p.start_date && new Date(p.start_date).getTime() > nowMs) {
            return false;
          }
          if (p.end_date && new Date(p.end_date).getTime() < nowMs) {
            return false;
          }
          return true;
        });

        if (matchedPromo) {
          const computed = calculatePromoDiscount(matchedPromo, subtotal);
          if (computed > 0) {
            discountAmount = computed;
            appliedPromoCode = matchedPromo.code.toUpperCase();
          }
        }
      }
    }

    const { tax, totalAmount } = calculateTaxAndTotal(subtotal, discountAmount);
    const orderCode = generateOrderCode();
    const initialOrderStatus =
      data.payment_method === "qris_online"
        ? "pending_payment"
        : "waiting_cashier";

    // 4. Insert Order (with safe fallback if promo columns are not yet migrated)
    const baseOrderInsert = {
      order_code: orderCode,
      outlet_id: outlet.id,
      table_number: table.table_number,
      customer_name: data.customer_name,
      customer_phone: data.customer_phone,
      customer_email: data.customer_email,
      order_mode: data.order_mode,
      payment_method: data.payment_method,
      payment_status: "unpaid" as const,
      order_status: initialOrderStatus,
      subtotal,
      tax,
      total_amount: totalAmount,
    };

    let { data: createdOrder, error: orderError } = await supabase
      .from("orders")
      .insert({
        ...baseOrderInsert,
        promo_code: appliedPromoCode,
        discount_amount: discountAmount,
      })
      .select()
      .single();

    if (
      orderError &&
      (orderError.message.includes("promo_code") ||
        orderError.message.includes("discount_amount"))
    ) {
      const retry = await supabase
        .from("orders")
        .insert(baseOrderInsert)
        .select()
        .single();
      createdOrder = retry.data;
      orderError = retry.error;
    }

    if (orderError || !createdOrder) {
      console.error("Insert order error:", orderError);
      return NextResponse.json(
        { error: "Gagal membuat pesanan. Silakan coba lagi." },
        { status: 500 }
      );
    }

    // 5. Insert Order Items
    const { error: itemsError } = await supabase.from("order_items").insert(
      preparedItems.map((item) => ({
        order_id: createdOrder.id,
        ...item,
      }))
    );

    if (itemsError) {
      console.error("Insert order_items error:", itemsError);
      await supabase.from("orders").delete().eq("id", createdOrder.id);
      return NextResponse.json(
        { error: "Gagal menyimpan detail item pesanan." },
        { status: 500 }
      );
    }

    // 6. Mark table as occupied
    await supabase
      .from("tables")
      .update({ status: "occupied" })
      .eq("id", table.id);

    return NextResponse.json(
      {
        order: createdOrder,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
