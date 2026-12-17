import React from "react";
import { redirect } from "next/navigation";
import {
  createAdminClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import {
  Category,
  MenuItem,
  Order,
  Outlet,
  RestaurantTable,
} from "@/types/database";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authClient = await createServerSupabaseClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const supabase = createAdminClient();

  const [
    { data: ordersData },
    { data: outletsData },
    { data: tablesData },
    { data: categoriesData },
    { data: menuItemsData },
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("*, outlets(*), order_items(*)")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("outlets").select("*").order("name", { ascending: true }),
    supabase
      .from("tables")
      .select("*")
      .order("table_number", { ascending: true }),
    supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select("*, menu_addons(*)")
      .order("name", { ascending: true }),
  ]);

  return (
    <AdminDashboardClient
      userEmail={user.email ?? "Admin"}
      initialOrders={(ordersData ?? []) as Order[]}
      initialOutlets={(outletsData ?? []) as Outlet[]}
      initialTables={(tablesData ?? []) as RestaurantTable[]}
      initialCategories={(categoriesData ?? []) as Category[]}
      initialMenuItems={(menuItemsData ?? []) as MenuItem[]}
    />
  );
}
