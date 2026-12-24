"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Flame,
  Gift,
  MapPin,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { AppPromo, Category, MenuItem, TableSession } from "@/types/database";
import { useOrder } from "@/context/OrderContext";
import { formatPromoBenefit, formatRupiah } from "@/lib/format";
import { isMieDowerAndroidApp } from "@/lib/app-detect";
import { BrandLogo } from "@/components/BrandLogo";
import { TableLockScreen } from "@/components/customer/TableLockScreen";
import { MenuCustomizeSheet } from "@/components/customer/MenuCustomizeSheet";
import { TableQrScannerModal } from "@/components/customer/TableQrScannerModal";

interface OrderCatalogClientProps {
  verifiedSession: TableSession | null;
  validationError?: string;
  categories: Category[];
  menuItems: MenuItem[];
}

export function OrderCatalogClient({
  verifiedSession,
  validationError,
  categories,
  menuItems,
}: OrderCatalogClientProps) {
  const {
    tableSession,
    isHydrated,
    setTableSession,
    orderMode,
    setOrderMode,
    addToCart,
    cartCount,
    cartSubtotal,
  } = useOrder();

  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id ?? ""
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isAppUser, setIsAppUser] = useState(false);
  const [appPromos, setAppPromos] = useState<AppPromo[]>([]);

  useEffect(() => {
    if (verifiedSession) {
      setTableSession(verifiedSession);
    }
  }, [verifiedSession, setTableSession]);

  const activeSession = verifiedSession ?? tableSession;

  useEffect(() => {
    const insideApp = isMieDowerAndroidApp();
    if (!activeSession?.outlet_id) return;

    fetch(`/api/app-config?outlet_id=${encodeURIComponent(activeSession.outlet_id)}`)
      .then((res) => res.json())
      .then((data: { promos?: AppPromo[] }) => {
        setIsAppUser(insideApp);
        const list = (data.promos ?? []).filter(
          (p) => p.is_active && (!p.app_only || insideApp)
        );
        setAppPromos(list);
      })
      .catch(() => {
        // ignore promo fetch failures
      });
  }, [activeSession?.outlet_id]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return menuItems;
    return menuItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [menuItems, searchQuery]);

  const popularItems = useMemo(
    () => filteredItems.filter((item) => item.is_popular && item.is_available),
    [filteredItems]
  );

  const groupedByCategory = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: filteredItems.filter((item) => item.category_id === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filteredItems]);

  const handleCategoryClick = (categoryId: string) => {
    setActiveCategoryId(categoryId);
    const el = document.getElementById(`cat-${categoryId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (validationError) {
    return <TableLockScreen errorMessage={validationError} />;
  }

  if (!verifiedSession && !isHydrated) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-3 border-[#D92D20] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-zinc-500">
            Memverifikasi meja Anda...
          </p>
        </div>
      </div>
    );
  }

  if (!activeSession) {
    return <TableLockScreen />;
  }

  const paddedTable = String(activeSession.table_number).padStart(2, "0");

  return (
    <div className="min-h-screen bg-[#FAF8F5] max-w-md mx-auto pb-28 shadow-sm relative">
      {/* Sticky Header + Category Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-zinc-200/80">
        <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-2">
          <BrandLogo size="sm" subtitle={activeSession.outlet_name} />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              title="Ganti Meja / Scan Ulang QR"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-[#D92D20] text-xs font-extrabold hover:bg-red-100 transition"
            >
              <span>Meja {paddedTable}</span>
              <QrCode className="w-3.5 h-3.5 opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-bold transition"
            >
              Ganti Meja
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                if (searchOpen) setSearchQuery("");
              }}
              aria-label="Cari menu"
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition ${
                searchOpen
                  ? "bg-[#D92D20] text-white border-[#D92D20]"
                  : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100"
              }`}
            >
              {searchOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Outlet Info & Dine-in / Takeaway Bar */}
        <div className="px-4 pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-[11px] text-zinc-500 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
            <span className="truncate font-medium">
              {activeSession.outlet_name}
            </span>
          </div>

          <div className="inline-flex bg-zinc-100 p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setOrderMode("dinein")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                orderMode === "dinein"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-500"
              }`}
            >
              Dine-In
            </button>
            <button
              type="button"
              onClick={() => setOrderMode("takeaway")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                orderMode === "takeaway"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-500"
              }`}
            >
              Takeaway
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden px-4 pb-2.5"
            >
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari mie pedas, dimsum, es..."
                  className="w-full rounded-xl bg-zinc-100 pl-9 pr-8 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Horizontal Category Tabs */}
        <nav className="px-4 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => {
            const isActive = activeCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  isActive
                    ? "bg-[#D92D20] text-white shadow-xs"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="px-4 pt-4 space-y-6">
        {/* Hero Promo Banner */}
        {!searchQuery && (
          <div className="rounded-2xl bg-gradient-to-r from-[#D92D20] to-[#EA580C] p-4 text-white shadow-sm flex items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                Pesan Cepat di Meja {paddedTable}
              </span>
              <h1 className="text-base font-extrabold mt-1.5 leading-snug">
                Pilih Level Pedasmu, Siap Antar!
              </h1>
              <p className="text-[11px] text-white/90 mt-0.5">
                Bayar praktis via QRIS langsung atau di Kasir.
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Utensils className="w-6 h-6 text-white" />
            </div>
          </div>
        )}

        {/* Active App-Exclusive / Outlet Promo Banner */}
        {!searchQuery && appPromos.length > 0 && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-zinc-950 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                  {appPromos[0].app_only && isAppUser
                    ? "Promo Khusus Aplikasi"
                    : "Promo Aktif"}
                </span>
                <span className="text-[10px] font-mono font-extrabold text-[#D92D20]">
                  {appPromos[0].code}
                </span>
              </div>
              <p className="text-xs font-extrabold text-zinc-900 mt-1">
                {appPromos[0].title}
              </p>
              <p className="text-[11px] text-amber-900/80 mt-0.5 leading-snug">
                {formatPromoBenefit(appPromos[0])}
                {appPromos[0].min_subtotal > 0
                  ? ` • Min. belanja ${formatRupiah(appPromos[0].min_subtotal)}`
                  : ""}
              </p>
            </div>
          </div>
        )}

        {/* Popular Highlights */}
        {!searchQuery && popularItems.length > 0 && (
          <section>
            <div className="flex items-center gap-1.5 mb-3">
              <Flame className="w-4 h-4 text-[#D92D20] fill-[#D92D20]" />
              <h2 className="text-sm font-extrabold text-zinc-900">
                Paling Laris di Mie Dower
              </h2>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {popularItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="w-36 shrink-0 bg-white rounded-2xl border border-zinc-200/80 overflow-hidden text-left shadow-xs hover:border-[#D92D20]/40 transition active:scale-[0.98]"
                >
                  <div className="h-24 w-full bg-zinc-100 relative">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {item.has_spice_level && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[9px] font-bold">
                        Lv 0-8
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-bold text-zinc-900 line-clamp-1">
                      {item.name}
                    </p>
                    <p className="text-xs font-extrabold text-[#D92D20] mt-1 font-mono">
                      {formatRupiah(item.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Menu Sections by Category */}
        {groupedByCategory.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-zinc-200/70">
            <p className="text-sm font-bold text-zinc-700">
              Menu tidak ditemukan
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Coba kata kunci lain seperti &quot;Dower&quot; atau &quot;Dimsum&quot;.
            </p>
          </div>
        ) : (
          groupedByCategory.map(({ category, items }) => (
            <section
              key={category.id}
              id={`cat-${category.id}`}
              className="scroll-mt-40 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-zinc-900">
                  {category.name}
                </h2>
                <span className="text-[11px] font-semibold text-zinc-400">
                  {items.length} menu
                </span>
              </div>

              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => item.is_available && setSelectedItem(item)}
                    className={`bg-white rounded-2xl p-3 border border-zinc-200/80 shadow-xs flex gap-3 transition ${
                      item.is_available
                        ? "cursor-pointer hover:border-[#D92D20]/40 active:scale-[0.99]"
                        : "opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <div className="w-24 h-24 rounded-xl bg-zinc-100 overflow-hidden shrink-0 relative">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-400">
                          No Foto
                        </div>
                      )}
                      {!item.is_available && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                          <span className="px-2 py-0.5 rounded bg-white text-zinc-900 text-[10px] font-extrabold uppercase">
                            Habis
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-bold text-zinc-900 leading-snug">
                            {item.name}
                          </h3>
                          {item.has_spice_level && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-[#D92D20] text-[10px] font-bold">
                              <Flame className="w-2.5 h-2.5" />
                              Lv 0-8
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-extrabold text-zinc-900 font-mono">
                          {formatRupiah(item.price)}
                        </span>

                        <button
                          type="button"
                          disabled={!item.is_available}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (item.is_available) setSelectedItem(item);
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                            item.is_available
                              ? "bg-[#D92D20] text-white hover:bg-[#B42318] shadow-xs"
                              : "bg-zinc-200 text-zinc-500"
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{item.is_available ? "Tambah" : "Habis"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </main>

      {/* Floating Cart Bar (pure CSS animation for Android WebView reliability) */}
      {cartCount > 0 && (
        <div className="miedower-sheet-panel fixed bottom-4 inset-x-0 z-40 max-w-md mx-auto px-4">
          <Link
            href="/checkout"
            className="w-full bg-[#18181B] hover:bg-zinc-800 text-white rounded-2xl p-3.5 shadow-xl flex items-center justify-between transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D92D20] flex items-center justify-center relative">
                <ShoppingBag className="w-5 h-5 text-white" />
                <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-extrabold flex items-center justify-center">
                  {cartCount}
                </span>
              </div>
              <div>
                <p className="text-[11px] text-zinc-300 font-medium">
                  {cartCount} item dipilih &bull;{" "}
                  {orderMode === "dinein" ? "Dine-In" : "Takeaway"}
                </p>
                <p className="text-sm font-extrabold font-mono">
                  {formatRupiah(cartSubtotal)}
                </p>
              </div>
            </div>

            <span className="px-4 py-2 rounded-xl bg-[#D92D20] text-white text-xs font-extrabold">
              Lihat Pesanan
            </span>
          </Link>
        </div>
      )}

      {/* Customization Bottom Sheet */}
      <MenuCustomizeSheet
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onAddToCart={addToCart}
      />

      {/* In-App Table QR Rescan Modal */}
      <TableQrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}
