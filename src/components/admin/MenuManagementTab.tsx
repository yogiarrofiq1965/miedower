"use client";

import React, { useState } from "react";
import {
  Flame,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Category, MenuAddon, MenuItem } from "@/types/database";
import { formatRupiah } from "@/lib/format";

interface MenuManagementTabProps {
  categories: Category[];
  menuItems: MenuItem[];
  onRefreshData: () => Promise<void>;
}

export function MenuManagementTab({
  categories,
  menuItems,
  onRefreshData,
}: MenuManagementTabProps) {
  const [newCategoryName, setNewCategoryName] = useState("");
  const [catBusy, setCatBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Form states
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("15000");
  const [imageUrl, setImageUrl] = useState("");
  const [hasSpiceLevel, setHasSpiceLevel] = useState(false);
  const [isPopular, setIsPopular] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Addons editor states (when editing an item)
  const [addons, setAddons] = useState<MenuAddon[]>([]);
  const [addonName, setAddonName] = useState("");
  const [addonPrice, setAddonPrice] = useState("3000");
  const [addonBusy, setAddonBusy] = useState(false);

  const supabase = createClient();

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setCatBusy(true);
    try {
      const nextSort =
        categories.reduce((max, c) => Math.max(max, c.sort_order), 0) + 1;
      await supabase.from("categories").insert({
        name: newCategoryName.trim(),
        sort_order: nextSort,
      });
      setNewCategoryName("");
      await onRefreshData();
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm("Hapus kategori ini beserta seluruh menu di dalamnya?")) return;
    await supabase.from("categories").delete().eq("id", id);
    await onRefreshData();
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setCategoryId(categories[0]?.id ?? "");
    setName("");
    setDescription("");
    setPrice("15000");
    setImageUrl("");
    setHasSpiceLevel(false);
    setIsPopular(false);
    setIsAvailable(true);
    setAddons([]);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setCategoryId(item.category_id);
    setName(item.name);
    setDescription(item.description);
    setPrice(String(item.price));
    setImageUrl(item.image_url);
    setHasSpiceLevel(item.has_spice_level);
    setIsPopular(item.is_popular);
    setIsAvailable(item.is_available);
    setAddons(item.menu_addons ?? []);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMsg(null);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `menu-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("menu-images")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setErrorMsg(`Gagal upload foto: ${uploadError.message}`);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("menu-images")
        .getPublicUrl(filePath);

      setImageUrl(urlData.publicUrl);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setErrorMsg("Harga harus berupa angka valid.");
      setSaving(false);
      return;
    }

    const payload = {
      category_id: categoryId,
      name: name.trim(),
      description: description.trim(),
      price: Math.round(parsedPrice),
      image_url: imageUrl.trim(),
      has_spice_level: hasSpiceLevel,
      is_popular: isPopular,
      is_available: isAvailable,
    };

    try {
      if (editingItem) {
        const { error } = await supabase
          .from("menu_items")
          .update(payload)
          .eq("id", editingItem.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("menu_items").insert(payload);
        if (error) throw error;
      }
      setModalOpen(false);
      await onRefreshData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan data menu."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async (item: MenuItem) => {
    await supabase
      .from("menu_items")
      .update({ is_available: !item.is_available })
      .eq("id", item.id);
    await onRefreshData();
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    if (!confirm(`Hapus menu "${item.name}"?`)) return;
    await supabase.from("menu_items").delete().eq("id", item.id);
    await onRefreshData();
  };

  const handleAddAddon = async () => {
    if (!editingItem || !addonName.trim()) return;
    setAddonBusy(true);
    try {
      const { data, error } = await supabase
        .from("menu_addons")
        .insert({
          menu_item_id: editingItem.id,
          name: addonName.trim(),
          additional_price: Math.max(0, Math.round(Number(addonPrice) || 0)),
        })
        .select()
        .single();
      if (!error && data) {
        setAddons((prev) => [...prev, data as MenuAddon]);
        setAddonName("");
        await onRefreshData();
      }
    } finally {
      setAddonBusy(false);
    }
  };

  const handleDeleteAddon = async (addonId: string) => {
    await supabase.from("menu_addons").delete().eq("id", addonId);
    setAddons((prev) => prev.filter((a) => a.id !== addonId));
    await onRefreshData();
  };

  return (
    <div className="space-y-6">
      {/* Category Management */}
      <section className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900">
              Kategori Menu
            </h3>
            <p className="text-xs text-zinc-500">
              Kelola tab kategori yang tampil di halaman pelanggan
            </p>
          </div>

          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Kategori baru..."
              className="rounded-xl border border-zinc-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20"
            />
            <button
              type="submit"
              disabled={catBusy}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 text-xs font-bold text-zinc-800"
            >
              <span>{cat.name}</span>
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat.id)}
                className="text-zinc-400 hover:text-red-600 transition"
                title="Hapus kategori"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Menu List Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-extrabold text-zinc-900">
            Daftar Menu ({menuItems.length})
          </h3>
          <p className="text-xs text-zinc-500">
            Toggle status stok habis/tersedia secara instan
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D92D20] hover:bg-[#B42318] text-white text-xs font-bold shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          Tambah Menu
        </button>
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {menuItems.map((item) => {
          const catName =
            categories.find((c) => c.id === item.category_id)?.name ?? "-";

          return (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-3.5 flex gap-3"
            >
              <div className="w-20 h-20 rounded-xl bg-zinc-100 overflow-hidden shrink-0">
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
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-zinc-900 truncate">
                      {item.name}
                    </h4>
                    <span className="text-xs font-extrabold text-[#D92D20] font-mono shrink-0">
                      {formatRupiah(item.price)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[10px] font-semibold">
                      {catName}
                    </span>
                    {item.has_spice_level && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 text-[#D92D20] text-[10px] font-bold">
                        <Flame className="w-2.5 h-2.5" />
                        Pedas 0-8
                      </span>
                    )}
                    {item.is_popular && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">
                        Favorit
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => handleToggleAvailable(item)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      item.is_available
                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                        : "bg-red-100 text-red-700 hover:bg-red-200"
                    }`}
                  >
                    {item.is_available ? "Tersedia" : "Habis"}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMenu(item)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-600"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-zinc-200">
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-extrabold text-zinc-900">
                {editingItem ? "Edit Menu" : "Tambah Menu Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMenu} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Kategori
                  </label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Harga (IDR)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Nama Menu
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Mie Dower Iblis"
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Deskripsi
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Deskripsi singkat menu..."
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                />
              </div>

              {/* Image Upload to Supabase Storage */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-700">
                  Foto Menu (Upload Supabase Storage atau URL)
                </label>
                <div className="flex items-center gap-3">
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="w-14 h-14 rounded-xl object-cover border border-zinc-200 shrink-0"
                    />
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 shrink-0">
                    {uploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {uploading ? "Mengupload..." : "Upload Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasSpiceLevel}
                    onChange={(e) => setHasSpiceLevel(e.target.checked)}
                    className="rounded accent-[#D92D20]"
                  />
                  Punya Level Pedas (0-8)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPopular}
                    onChange={(e) => setIsPopular(e.target.checked)}
                    className="rounded accent-[#D92D20]"
                  />
                  Menu Favorit
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="rounded accent-[#D92D20]"
                  />
                  Stok Tersedia
                </label>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-[#D92D20] hover:bg-[#B42318] text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingItem ? "Simpan Perubahan" : "Tambah Menu"}
              </button>
            </form>

            {/* Add-ons Section when editing existing menu */}
            {editingItem && (
              <div className="px-5 pb-5 pt-2 border-t border-zinc-100 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">
                  Tambahan / Add-ons ({addons.length})
                </h4>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={addonName}
                    onChange={(e) => setAddonName(e.target.value)}
                    placeholder="Nama add-on (cth: Pangsit Ekstra)"
                    className="flex-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(e.target.value)}
                    placeholder="Harga"
                    className="w-24 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={addonBusy}
                    onClick={handleAddAddon}
                    className="px-3 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold"
                  >
                    + Add
                  </button>
                </div>

                {addons.length > 0 && (
                  <div className="space-y-1.5">
                    {addons.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between bg-zinc-50 rounded-xl px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-zinc-800">
                          {a.name}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-zinc-600">
                            +{formatRupiah(a.additional_price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteAddon(a.id)}
                            className="text-zinc-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
