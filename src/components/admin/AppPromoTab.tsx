"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  Loader2,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  AppPromo,
  AppSettings,
  Outlet,
  PromoDiscountType,
} from "@/types/database";
import { formatPromoBenefit, formatRupiah } from "@/lib/format";

export function AppPromoTab({ outlets }: { outlets: Outlet[] }) {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [migrationMissing, setMigrationMissing] = useState(false);

  // Banner / APK Settings state
  const [bannerEnabled, setBannerEnabled] = useState(true);
  const [bannerTitle, setBannerTitle] = useState("Pasang Aplikasi Mie Dower");
  const [bannerSubtitle, setBannerSubtitle] = useState(
    "Akses lebih cepat & nikmati promo khusus pengguna aplikasi Android."
  );
  const [apkUrl, setApkUrl] = useState("/downloads/miedower.apk");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  // Promos list state
  const [promos, setPromos] = useState<AppPromo[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<AppPromo | null>(null);

  // Promo form fields
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [outletId, setOutletId] = useState<string>("");
  const [discountType, setDiscountType] =
    useState<PromoDiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minSubtotal, setMinSubtotal] = useState("25000");
  const [maxDiscount, setMaxDiscount] = useState("10000");
  const [appOnly, setAppOnly] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [savingPromo, setSavingPromo] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [{ data: setData, error: setErr }, { data: prData, error: prErr }] =
        await Promise.all([
          supabase.from("app_settings").select("*").eq("id", 1).maybeSingle(),
          supabase
            .from("app_promos")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

      if (setErr || prErr) {
        setMigrationMissing(true);
      } else {
        setMigrationMissing(false);
        if (setData) {
          const s = setData as AppSettings;
          setBannerEnabled(s.app_banner_enabled);
          setBannerTitle(s.app_banner_title);
          setBannerSubtitle(s.app_banner_subtitle);
          setApkUrl(s.apk_download_url);
        }
        if (prData) {
          setPromos(prData as AppPromo[]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    setErrorMsg(null);
    try {
      const { error } = await supabase.from("app_settings").upsert({
        id: 1,
        apk_download_url: apkUrl.trim() || "/downloads/miedower.apk",
        app_banner_enabled: bannerEnabled,
        app_banner_title: bannerTitle.trim() || "Pasang Aplikasi Mie Dower",
        app_banner_subtitle: bannerSubtitle.trim(),
      });
      if (error) {
        setErrorMsg(`Gagal menyimpan pengaturan aplikasi: ${error.message}`);
      } else {
        setSettingsMsg("Pengaturan banner download APK berhasil disimpan.");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const openCreateModal = () => {
    setEditingPromo(null);
    setCode("APP10");
    setTitle("");
    setDescription("");
    setOutletId("");
    setDiscountType("percentage");
    setDiscountValue("10");
    setMinSubtotal("25000");
    setMaxDiscount("10000");
    setAppOnly(true);
    setIsActive(true);
    setStartDate("");
    setEndDate("");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (promo: AppPromo) => {
    setEditingPromo(promo);
    setCode(promo.code);
    setTitle(promo.title);
    setDescription(promo.description);
    setOutletId(promo.outlet_id ?? "");
    setDiscountType(promo.discount_type);
    setDiscountValue(String(promo.discount_value));
    setMinSubtotal(String(promo.min_subtotal));
    setMaxDiscount(promo.max_discount ? String(promo.max_discount) : "");
    setAppOnly(promo.app_only);
    setIsActive(promo.is_active);
    setStartDate(promo.start_date ? promo.start_date.slice(0, 10) : "");
    setEndDate(promo.end_date ? promo.end_date.slice(0, 10) : "");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPromo(true);
    setErrorMsg(null);

    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    const val = Math.round(Number(discountValue) || 0);
    const min = Math.max(0, Math.round(Number(minSubtotal) || 0));
    const maxCap = maxDiscount.trim()
      ? Math.max(1, Math.round(Number(maxDiscount) || 0))
      : null;

    if (!cleanCode || !title.trim() || val <= 0) {
      setErrorMsg("Kode promo, judul, dan nilai diskon wajib diisi dengan benar.");
      setSavingPromo(false);
      return;
    }

    if (discountType === "percentage" && val > 100) {
      setErrorMsg("Diskon persen tidak boleh melebihi 100%.");
      setSavingPromo(false);
      return;
    }

    const payload = {
      outlet_id: outletId || null,
      code: cleanCode,
      title: title.trim(),
      description: description.trim(),
      discount_type: discountType,
      discount_value: val,
      min_subtotal: min,
      max_discount: discountType === "percentage" ? maxCap : null,
      app_only: appOnly,
      is_active: isActive,
      start_date: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : null,
      end_date: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : null,
    };

    try {
      const { error } = editingPromo
        ? await supabase
            .from("app_promos")
            .update(payload)
            .eq("id", editingPromo.id)
        : await supabase.from("app_promos").insert(payload);

      if (error) {
        setErrorMsg(error.message);
      } else {
        setModalOpen(false);
        await loadData();
      }
    } finally {
      setSavingPromo(false);
    }
  };

  const handleToggleActive = async (promo: AppPromo) => {
    await supabase
      .from("app_promos")
      .update({ is_active: !promo.is_active })
      .eq("id", promo.id);
    await loadData();
  };

  const handleDeletePromo = async (promo: AppPromo) => {
    if (!confirm(`Hapus promo "${promo.code} - ${promo.title}"?`)) return;
    await supabase.from("app_promos").delete().eq("id", promo.id);
    await loadData();
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#D92D20] mx-auto" />
        <p className="text-xs text-zinc-500 mt-2">
          Memuat pengaturan promo & aplikasi...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {migrationMissing && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-extrabold">
              Tabel Database Promo & Aplikasi Belum Dibuat
            </p>
            <p>
              Silakan jalankan file SQL{" "}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono font-bold">
                supabase_migration_app_promos.sql
              </code>{" "}
              di <strong>Supabase SQL Editor</strong> lalu tekan tombol Refresh
              agar pengaturan banner APK dan promo aplikasi aktif sepenuhnya.
            </p>
          </div>
        </div>
      )}

      {/* App Download Pop-up Settings */}
      <section className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-red-50 text-[#D92D20] flex items-center justify-center">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900">
              Pop-up Download Aplikasi (Browser HP)
            </h3>
            <p className="text-xs text-zinc-500">
              Muncul otomatis di bagian bawah saat pelanggan membuka link dari
              browser HP (otomatis disembunyikan di dalam Aplikasi Android).
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-3.5">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={bannerEnabled}
              onChange={(e) => setBannerEnabled(e.target.checked)}
              className="rounded accent-[#D92D20]"
            />
            Aktifkan Pop-up Download Aplikasi di Website HP
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                Judul Pop-up
              </label>
              <input
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="Pasang Aplikasi Mie Dower"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                Link Download APK
              </label>
              <input
                type="text"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder="https://... atau /downloads/miedower.apk"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-zinc-600 mb-1">
              Deskripsi Singkat
            </label>
            <input
              type="text"
              value={bannerSubtitle}
              onChange={(e) => setBannerSubtitle(e.target.value)}
              placeholder="Akses lebih cepat & nikmati promo khusus pengguna aplikasi Android."
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
            />
          </div>

          {settingsMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{settingsMsg}</span>
            </div>
          )}

          {errorMsg && !modalOpen && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={savingSettings || migrationMissing}
            className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2"
          >
            {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Simpan Pengaturan Banner
          </button>
        </form>
      </section>

      {/* Promos CRUD */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-[#D92D20]" />
            <div>
              <h3 className="text-base font-extrabold text-zinc-900">
                Daftar Promo Pengguna Aplikasi ({promos.length})
              </h3>
              <p className="text-xs text-zinc-500">
                Atur diskon khusus bagi pelanggan yang memesan lewat aplikasi
                Android Mie Dower.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={migrationMissing}
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D92D20] hover:bg-[#B42318] disabled:opacity-50 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Promo
          </button>
        </div>

        {promos.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200/80 py-12 text-center">
            <p className="text-sm font-bold text-zinc-700">
              Belum ada promo yang diatur
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Tambahkan promo pertama Anda untuk menarik pelanggan menggunakan
              aplikasi Mie Dower.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {promos.map((promo) => {
              const outletName = promo.outlet_id
                ? outlets.find((o) => o.id === promo.outlet_id)?.name ??
                  "Outlet Tertentu"
                : "Semua Outlet";

              return (
                <div
                  key={promo.id}
                  className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs p-4 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded bg-red-50 text-[#D92D20] font-mono text-[11px] font-extrabold">
                          {promo.code}
                        </span>
                        <h4 className="text-sm font-extrabold text-zinc-900 mt-1.5">
                          {promo.title}
                        </h4>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          promo.app_only
                            ? "bg-purple-100 text-purple-800"
                            : "bg-zinc-100 text-zinc-600"
                        }`}
                      >
                        {promo.app_only ? "Khusus App" : "App & Web"}
                      </span>
                    </div>

                    {promo.description && (
                      <p className="text-xs text-zinc-500 leading-relaxed">
                        {promo.description}
                      </p>
                    )}

                    <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-2.5 text-[11px] space-y-1 text-zinc-700">
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Benefit</span>
                        <span className="font-bold text-emerald-700">
                          {formatPromoBenefit(promo)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Min. Belanja</span>
                        <span className="font-mono font-bold">
                          {formatRupiah(promo.min_subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Berlaku Di</span>
                        <span className="font-bold">{outletName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(promo)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        promo.is_active
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                          : "bg-zinc-200 text-zinc-600 hover:bg-zinc-300"
                      }`}
                    >
                      {promo.is_active ? "Aktif" : "Nonaktif"}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(promo)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        title="Edit promo"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePromo(promo)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus promo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Promo Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-zinc-200">
            <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-extrabold text-zinc-900">
                {editingPromo ? "Edit Promo" : "Tambah Promo Aplikasi"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePromo} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Kode Promo
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="APP10"
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Outlet
                  </label>
                  <select
                    value={outletId}
                    onChange={(e) => setOutletId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs bg-white"
                  >
                    <option value="">Semua Outlet</option>
                    {outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Judul Promo
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Diskon 10% Khusus Pengguna Aplikasi!"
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
                  placeholder="Syarat & ketentuan singkat promo..."
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Tipe Diskon
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as PromoDiscountType)
                    }
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs bg-white"
                  >
                    <option value="percentage">Persentase (%)</option>
                    <option value="fixed">Potongan Tetap (Rp)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Nilai Diskon {discountType === "percentage" ? "(%)" : "(Rp)"}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discountType === "percentage" ? 100 : undefined}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Min. Subtotal (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={minSubtotal}
                    onChange={(e) => setMinSubtotal(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                {discountType === "percentage" && (
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">
                      Maks. Diskon (Rp, opsional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={maxDiscount}
                      onChange={(e) => setMaxDiscount(e.target.value)}
                      placeholder="10000"
                      className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Mulai (opsional)
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Berakhir (opsional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={appOnly}
                    onChange={(e) => setAppOnly(e.target.checked)}
                    className="rounded accent-[#D92D20]"
                  />
                  Khusus Pengguna Aplikasi Android
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded accent-[#D92D20]"
                  />
                  Promo Aktif
                </label>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={savingPromo}
                className="w-full py-3 rounded-xl bg-[#D92D20] hover:bg-[#B42318] text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {savingPromo && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingPromo ? "Simpan Perubahan" : "Simpan Promo"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
