import React from "react";
import { createAdminClient } from "@/lib/supabase/server";
import { Category, MenuItem, TableSession } from "@/types/database";
import { OrderCatalogClient } from "@/components/customer/OrderCatalogClient";

export const dynamic = "force-dynamic";

interface OrderPageProps {
  searchParams: Promise<{
    outlet?: string;
    table?: string;
    token?: string;
  }>;
}

export default async function OrderPage({ searchParams }: OrderPageProps) {
  const params = await searchParams;
  const outletParam = params.outlet?.trim();
  const tableParam = params.table?.trim();
  const tokenParam = params.token?.trim();

  const supabase = createAdminClient();

  let verifiedSession: TableSession | null = null;
  let validationError: string | undefined;

  const hasAnyParam = Boolean(outletParam || tableParam || tokenParam);

  if (hasAnyParam) {
    if (!outletParam || !tableParam || !tokenParam) {
      validationError =
        "Parameter QR meja tidak lengkap. Silakan scan ulang QR Code yang ada di meja Anda.";
    } else {
      const tableNum = Number(tableParam);
      if (!Number.isInteger(tableNum) || tableNum <= 0) {
        validationError = "Nomor meja pada QR Code tidak valid.";
      } else {
        const isUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            outletParam
          );

        const outletQuery = supabase
          .from("outlets")
          .select("id, slug, name, address, is_active")
          .eq("is_active", true);

        const { data: outlet } = isUuid
          ? await outletQuery.eq("id", outletParam).maybeSingle()
          : await outletQuery.eq("slug", outletParam).maybeSingle();

        if (!outlet) {
          validationError =
            "Outlet tidak ditemukan atau sedang tidak aktif.";
        } else {
          const { data: table } = await supabase
            .from("tables")
            .select("table_number, qr_token")
            .eq("outlet_id", outlet.id)
            .eq("table_number", tableNum)
            .eq("qr_token", tokenParam)
            .maybeSingle();

          if (!table) {
            validationError =
              "Token QR meja tidak valid atau sudah diganti. Silakan scan ulang QR Code di meja Anda.";
          } else {
            verifiedSession = {
              outlet_id: outlet.id,
              outlet_slug: outlet.slug,
              outlet_name: outlet.name,
              outlet_address: outlet.address,
              table_number: table.table_number,
              qr_token: table.qr_token,
            };
          }
        }
      }
    }
  }

  // Fetch catalog data
  const [{ data: categoriesData }, { data: menuData }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select("*, menu_addons(*)")
      .order("is_popular", { ascending: false })
      .order("name", { ascending: true }),
  ]);

  const categories = (categoriesData ?? []) as Category[];
  const menuItems = (menuData ?? []) as MenuItem[];

  return (
    <OrderCatalogClient
      verifiedSession={verifiedSession}
      validationError={validationError}
      categories={categories}
      menuItems={menuItems}
    />
  );
}
