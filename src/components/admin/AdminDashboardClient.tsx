"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BellOff,
  ClipboardList,
  Gift,
  LayoutDashboard,
  LogOut,
  QrCode,
  RefreshCw,
  UtensilsCrossed,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  Category,
  MenuItem,
  Order,
  Outlet,
  RestaurantTable,
} from "@/types/database";
import { BrandLogo } from "@/components/BrandLogo";
import { OverviewTab } from "@/components/admin/OverviewTab";
import { OrdersRealtimeTab } from "@/components/admin/OrdersRealtimeTab";
import { MenuManagementTab } from "@/components/admin/MenuManagementTab";
import { TablesQrTab } from "@/components/admin/TablesQrTab";
import { IncomeReportTab } from "@/components/admin/IncomeReportTab";
import { AppPromoTab } from "@/components/admin/AppPromoTab";

type AdminTab =
  | "overview"
  | "orders"
  | "menu"
  | "tables"
  | "promos"
  | "reports";

interface AdminDashboardClientProps {
  userEmail: string;
  initialOrders: Order[];
  initialOutlets: Outlet[];
  initialTables: RestaurantTable[];
  initialCategories: Category[];
  initialMenuItems: MenuItem[];
}

function playPingSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.setValueAtTime(1174.66, now + 0.12);

    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);
  } catch {
    // Ignore autoplay blocks before user gesture
  }
}

export function AdminDashboardClient({
  userEmail,
  initialOrders,
  initialOutlets,
  initialTables,
  initialCategories,
  initialMenuItems,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<AdminTab>("orders");
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [outlets, setOutlets] = useState<Outlet[]>(initialOutlets);
  const [tables, setTables] = useState<RestaurantTable[]>(initialTables);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialMenuItems);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const [refreshing, setRefreshing] = useState(false);

  const refreshAllData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [
        { data: ordData },
        { data: outData },
        { data: tabData },
        { data: catData },
        { data: menuData },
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

      if (ordData) setOrders(ordData as Order[]);
      if (outData) setOutlets(outData as Outlet[]);
      if (tabData) setTables(tabData as RestaurantTable[]);
      if (catData) setCategories(catData as Category[]);
      if (menuData) setMenuItems(menuData as MenuItem[]);
    } finally {
      setRefreshing(false);
    }
  }, [supabase]);

  // Realtime subscription for incoming and updated orders
  useEffect(() => {
    const channel = supabase
      .channel("admin-realtime-orders")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        async (payload) => {
          const inserted = payload.new as Order;
          const { data: fullOrder } = await supabase
            .from("orders")
            .select("*, outlets(*), order_items(*)")
            .eq("id", inserted.id)
            .maybeSingle();

          if (fullOrder) {
            setOrders((prev) => {
              if (prev.some((o) => o.id === fullOrder.id)) return prev;
              return [fullOrder as Order, ...prev];
            });
            if (soundEnabledRef.current) {
              playPingSound();
            }
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) =>
            prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tables" },
        async () => {
          const { data } = await supabase
            .from("tables")
            .select("*")
            .order("table_number", { ascending: true });
          if (data) setTables(data as RestaurantTable[]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleOrderUpdated = useCallback((updatedOrder: Order) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o
      )
    );
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "orders", label: "Pesanan Realtime", icon: ClipboardList },
    { id: "menu", label: "Menu & Stok", icon: UtensilsCrossed },
    { id: "tables", label: "Meja & QR", icon: QrCode },
    { id: "promos", label: "Promo & Aplikasi", icon: Gift },
    { id: "reports", label: "Laporan Pendapatan", icon: BarChart3 },
  ];

  const pendingBadgeCount = orders.filter((o) =>
    ["waiting_cashier", "confirmed", "cooking"].includes(o.order_status)
  ).length;

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-zinc-200/80 p-4 justify-between shrink-0 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="px-2 pt-1">
            <BrandLogo size="md" subtitle="Admin & Kasir" />
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    active
                      ? "bg-[#D92D20] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.id === "orders" && pendingBadgeCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                        active
                          ? "bg-white/25 text-white"
                          : "bg-red-100 text-[#D92D20]"
                      }`}
                    >
                      {pendingBadgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-zinc-100 pt-4 space-y-3">
          <div className="px-2">
            <p className="text-[10px] font-bold uppercase text-zinc-400">
              Masuk sebagai
            </p>
            <p className="text-xs font-bold text-zinc-800 truncate">
              {userEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-100 hover:bg-red-50 text-zinc-700 hover:text-red-700 text-xs font-bold transition"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-zinc-200/80 px-4 lg:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <BrandLogo size="sm" />
            </div>
            <h1 className="hidden sm:block text-base font-extrabold text-zinc-900">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playPingSound();
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                soundEnabled
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-zinc-100 border-zinc-200 text-zinc-500"
              }`}
            >
              {soundEnabled ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? "Suara Aktif" : "Suara Mati"}
              </span>
            </button>

            <button
              type="button"
              onClick={refreshAllData}
              disabled={refreshing}
              className="px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="lg:hidden p-2 rounded-xl bg-zinc-100 text-zinc-700"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher */}
        <div className="no-print lg:hidden bg-white border-b border-zinc-200 px-4 py-2 flex gap-2 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                  active
                    ? "bg-[#D92D20] text-white"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <main className="flex-1 p-4 lg:p-6">
          {activeTab === "overview" && <OverviewTab orders={orders} />}
          {activeTab === "orders" && (
            <OrdersRealtimeTab
              orders={orders}
              onOrderUpdated={handleOrderUpdated}
            />
          )}
          {activeTab === "menu" && (
            <MenuManagementTab
              categories={categories}
              menuItems={menuItems}
              onRefreshData={refreshAllData}
            />
          )}
          {activeTab === "tables" && (
            <TablesQrTab
              outlets={outlets}
              tables={tables}
              onRefreshData={refreshAllData}
            />
          )}
          {activeTab === "promos" && <AppPromoTab outlets={outlets} />}
          {activeTab === "reports" && (
            <IncomeReportTab orders={orders} outlets={outlets} />
          )}
        </main>
      </div>
    </div>
  );
}
