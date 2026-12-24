"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Flame, Minus, Plus, X, Check } from "lucide-react";
import { MenuItem, SelectedAddon } from "@/types/database";
import { formatRupiah, SPICE_LEVELS } from "@/lib/format";

interface MenuCustomizeSheetProps {
  item: MenuItem | null;
  onClose: () => void;
  onAddToCart: (payload: {
    menu_item_id: string;
    name: string;
    image_url: string;
    base_price: number;
    quantity: number;
    has_spice_level: boolean;
    spice_level: number | null;
    selected_addons: SelectedAddon[];
    notes: string;
  }) => void;
}

export function MenuCustomizeSheet({
  item,
  onClose,
  onAddToCart,
}: MenuCustomizeSheetProps) {
  if (!item || typeof document === "undefined") return null;

  return createPortal(
    <MenuCustomizeSheetBody
      key={item.id}
      item={item}
      onClose={onClose}
      onAddToCart={onAddToCart}
    />,
    document.body
  );
}

function MenuCustomizeSheetBody({
  item,
  onClose,
  onAddToCart,
}: {
  item: MenuItem;
  onClose: () => void;
  onAddToCart: MenuCustomizeSheetProps["onAddToCart"];
}) {
  const [spiceLevel, setSpiceLevel] = useState<number>(
    item.has_spice_level ? 1 : 0
  );
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const addons = useMemo(() => item.menu_addons ?? [], [item]);

  const selectedAddons = useMemo(
    () => addons.filter((a) => selectedAddonIds.includes(a.id)),
    [addons, selectedAddonIds]
  );

  const unitTotal = useMemo(() => {
    const addonSum = selectedAddons.reduce(
      (sum, a) => sum + a.additional_price,
      0
    );
    return item.price + addonSum;
  }, [item.price, selectedAddons]);

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    onAddToCart({
      menu_item_id: item.id,
      name: item.name,
      image_url: item.image_url,
      base_price: item.price,
      quantity,
      has_spice_level: item.has_spice_level,
      spice_level: item.has_spice_level ? spiceLevel : null,
      selected_addons: selectedAddons.map((a) => ({
        id: a.id,
        name: a.name,
        additional_price: a.additional_price,
      })),
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 9998,
        display: "flex",
        justifyContent: "center",
      }}
      className="items-end sm:items-center"
    >
      {/* Solid translucent scrim without backdrop-filter (compatible with all Android WebViews) */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 9998,
          backgroundColor: "rgba(0, 0, 0, 0.6)",
        }}
        className="miedower-sheet-backdrop"
      />

      {/* Bottom Sheet Panel */}
      <div
        style={{
          position: "relative",
          zIndex: 9999,
          width: "100%",
          maxWidth: "28rem",
          maxHeight: "88vh",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#ffffff",
          overflow: "hidden",
          opacity: 1,
          visibility: "visible",
          transform: "none",
        }}
        className="miedower-sheet-panel rounded-t-3xl sm:rounded-3xl shadow-2xl"
      >
        {/* Drag handle indicator for mobile */}
        <div className="absolute top-2.5 inset-x-0 flex justify-center pointer-events-none z-10 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-white/80 shadow-xs" />
        </div>

        {/* Header Image */}
        <div
          style={{ flexShrink: 0, height: "192px", position: "relative" }}
          className="w-full bg-zinc-100"
        >
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-400 text-sm">
              Mie Dower
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            style={{ zIndex: 20 }}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/95 text-zinc-800 shadow-md flex items-center justify-center hover:bg-white transition"
          >
            <X className="w-5 h-5" />
          </button>
          {item.is_popular && (
            <span className="absolute bottom-3 left-4 px-2.5 py-1 rounded-full bg-[#D92D20] text-white text-[11px] font-bold shadow">
              Menu Favorit
            </span>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: "1 1 0%",
            minHeight: 0,
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
          }}
          className="overscroll-contain px-5 py-4 space-y-5"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-extrabold text-zinc-900">
                {item.name}
              </h2>
              <span className="text-base font-extrabold text-[#D92D20] shrink-0 font-mono">
                {formatRupiah(item.price)}
              </span>
            </div>
            {item.description && (
              <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                {item.description}
              </p>
            )}
          </div>

          {/* Spice Level 0 - 8 */}
          {item.has_spice_level && (
            <div className="pt-4 border-t border-zinc-100">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#D92D20]" />
                  <span className="text-sm font-bold text-zinc-900">
                    Pilih Level Kepedasan
                  </span>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-[#D92D20]">
                  Wajib
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {SPICE_LEVELS.map((sp) => {
                  const active = spiceLevel === sp.level;
                  return (
                    <button
                      key={sp.level}
                      type="button"
                      onClick={() => setSpiceLevel(sp.level)}
                      className={`rounded-xl p-2.5 text-left border transition-all ${
                        active
                          ? "border-[#D92D20] bg-red-50/80 ring-1 ring-[#D92D20]"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-extrabold ${
                            active ? "text-[#D92D20]" : "text-zinc-900"
                          }`}
                        >
                          {sp.label}
                        </span>
                        {sp.heat > 0 && (
                          <span className="flex">
                            {Array.from({ length: sp.heat }).map((_, i) => (
                              <Flame
                                key={i}
                                className="w-2.5 h-2.5 text-[#D92D20] fill-[#D92D20]"
                              />
                            ))}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-0.5 line-clamp-1">
                        {sp.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {addons.length > 0 && (
            <div className="pt-4 border-t border-zinc-100">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-sm font-bold text-zinc-900">
                  Tambahan / Topping
                </span>
                <span className="text-[11px] font-medium text-zinc-400">
                  Opsional
                </span>
              </div>
              <div className="space-y-2">
                {addons.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition ${
                        checked
                          ? "border-[#D92D20] bg-red-50/60"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            checked
                              ? "bg-[#D92D20] border-[#D92D20] text-white"
                              : "border-zinc-300 bg-white"
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span className="text-xs font-semibold text-zinc-800">
                          {addon.name}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-zinc-600 font-mono">
                        +{formatRupiah(addon.additional_price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="pt-4 border-t border-zinc-100">
            <label className="block text-sm font-bold text-zinc-900 mb-1.5">
              Catatan Khusus
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              placeholder="Contoh: tidak pakai bawang goreng, pangsit dipisah"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20]"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div
          style={{ flexShrink: 0, backgroundColor: "#ffffff" }}
          className="border-t border-zinc-100 px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] flex items-center gap-3"
        >
          <div className="flex items-center gap-2 bg-zinc-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Kurangi jumlah"
              className="w-8 h-8 rounded-lg bg-white text-zinc-800 shadow-xs flex items-center justify-center active:scale-95 transition"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-7 text-center text-sm font-extrabold text-zinc-900 font-mono">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(99, q + 1))}
              aria-label="Tambah jumlah"
              className="w-8 h-8 rounded-lg bg-white text-zinc-800 shadow-xs flex items-center justify-center active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 bg-[#D92D20] hover:bg-[#B42318] text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm active:scale-[0.99] transition flex items-center justify-between"
          >
            <span>Tambah Pesanan</span>
            <span className="font-mono">
              {formatRupiah(unitTotal * quantity)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
