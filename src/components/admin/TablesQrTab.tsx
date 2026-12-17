"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  Download,
  ExternalLink,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Outlet, RestaurantTable } from "@/types/database";

interface TablesQrTabProps {
  outlets: Outlet[];
  tables: RestaurantTable[];
  onRefreshData: () => Promise<void>;
}

export function TablesQrTab({
  outlets,
  tables,
  onRefreshData,
}: TablesQrTabProps) {
  const supabase = createClient();
  const [selectedOutletId, setSelectedOutletId] = useState<string>(
    outlets[0]?.id ?? ""
  );
  const clientOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "http://localhost:3000"
  );
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || clientOrigin;

  // Add outlet form
  const [outletName, setOutletName] = useState("");
  const [outletSlug, setOutletSlug] = useState("");
  const [outletAddress, setOutletAddress] = useState("");
  const [outletBusy, setOutletBusy] = useState(false);

  // Add table form
  const [newTableNumber, setNewTableNumber] = useState("");
  const [tableBusy, setTableBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const qrRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const activeOutlet = useMemo(
    () => outlets.find((o) => o.id === selectedOutletId) ?? outlets[0],
    [outlets, selectedOutletId]
  );

  const outletTables = useMemo(
    () =>
      tables
        .filter((t) => t.outlet_id === activeOutlet?.id)
        .sort((a, b) => a.table_number - b.table_number),
    [tables, activeOutlet]
  );

  const buildTableUrl = (outlet: Outlet, table: RestaurantTable) => {
    const cleanBase = baseUrl.replace(/\/$/, "");
    return `${cleanBase}/order?outlet=${encodeURIComponent(
      outlet.slug
    )}&table=${table.table_number}&token=${encodeURIComponent(table.qr_token)}`;
  };

  const handleAddOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outletName.trim() || !outletSlug.trim()) return;
    setOutletBusy(true);
    setErrorMsg(null);
    try {
      const cleanSlug = outletSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-");
      const { data, error } = await supabase
        .from("outlets")
        .insert({
          name: outletName.trim(),
          slug: cleanSlug,
          address: outletAddress.trim(),
          is_active: true,
        })
        .select()
        .single();
      if (error) {
        setErrorMsg(error.message);
      } else if (data) {
        setOutletName("");
        setOutletSlug("");
        setOutletAddress("");
        setSelectedOutletId(data.id);
        await onRefreshData();
      }
    } finally {
      setOutletBusy(false);
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOutlet) return;
    const num = Number(newTableNumber);
    if (!Number.isInteger(num) || num <= 0) {
      setErrorMsg("Nomor meja harus bilangan bulat positif.");
      return;
    }

    setTableBusy(true);
    setErrorMsg(null);
    try {
      const token = `md-${activeOutlet.slug}-t${String(num).padStart(
        2,
        "0"
      )}-${crypto.randomUUID().slice(0, 8)}`;

      const { error } = await supabase.from("tables").insert({
        outlet_id: activeOutlet.id,
        table_number: num,
        qr_token: token,
        status: "available",
      });
      if (error) {
        setErrorMsg(
          error.message.includes("duplicate")
            ? `Meja ${num} sudah ada di outlet ini.`
            : error.message
        );
      } else {
        setNewTableNumber("");
        await onRefreshData();
      }
    } finally {
      setTableBusy(false);
    }
  };

  const handleRegenerateToken = async (table: RestaurantTable) => {
    if (!activeOutlet) return;
    if (
      !confirm(
        `Perbarui token QR Meja ${table.table_number}? Stiker QR lama tidak akan berlaku lagi.`
      )
    ) {
      return;
    }
    const nextToken = `md-${activeOutlet.slug}-t${String(
      table.table_number
    ).padStart(2, "0")}-${crypto.randomUUID().slice(0, 8)}`;
    await supabase
      .from("tables")
      .update({ qr_token: nextToken })
      .eq("id", table.id);
    await onRefreshData();
  };

  const handleDeleteTable = async (table: RestaurantTable) => {
    if (!confirm(`Hapus Meja ${table.table_number}?`)) return;
    await supabase.from("tables").delete().eq("id", table.id);
    await onRefreshData();
  };

  const handleToggleTableStatus = async (table: RestaurantTable) => {
    const nextStatus = table.status === "available" ? "occupied" : "available";
    await supabase
      .from("tables")
      .update({ status: nextStatus })
      .eq("id", table.id);
    await onRefreshData();
  };

  const handleDownloadTableQrPng = (table: RestaurantTable) => {
    if (!activeOutlet) return;
    const container = qrRefs.current[table.id];
    const qrCanvas = container?.querySelector("canvas");
    if (!qrCanvas) return;

    // Compose printable branded sticker PNG
    const outCanvas = document.createElement("canvas");
    outCanvas.width = 480;
    outCanvas.height = 600;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    // Header bar
    ctx.fillStyle = "#D92D20";
    ctx.fillRect(0, 0, outCanvas.width, 100);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MIE DOWER", 240, 48);

    ctx.font = "600 16px sans-serif";
    ctx.fillText(activeOutlet.name, 240, 78);

    // Table badge
    ctx.fillStyle = "#18181B";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(`MEJA ${String(table.table_number).padStart(2, "0")}`, 240, 152);

    // QR Code
    ctx.drawImage(qrCanvas, 90, 180, 300, 300);

    // Footer instruction
    ctx.fillStyle = "#52525B";
    ctx.font = "600 16px sans-serif";
    ctx.fillText("Scan QR untuk pesan & bayar dari meja", 240, 530);
    ctx.fillStyle = "#A1A1AA";
    ctx.font = "12px monospace";
    ctx.fillText(`Token: ${table.qr_token}`, 240, 560);

    const dataUrl = outCanvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `QR-MieDower-${activeOutlet.slug}-Meja-${String(
      table.table_number
    ).padStart(2, "0")}.png`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Outlet Management */}
      <section className="no-print bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900">
              Outlet & Lokasi Restoran
            </h3>
            <p className="text-xs text-zinc-500">
              Pilih outlet untuk mengelola meja & QR Code-nya
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {outlets.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelectedOutletId(o.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  activeOutlet?.id === o.id
                    ? "bg-[#D92D20] text-white border-[#D92D20]"
                    : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100"
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {o.name}
              </button>
            ))}
          </div>
        </div>

        {/* Add New Outlet Form */}
        <form
          onSubmit={handleAddOutlet}
          className="pt-3 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-4 gap-2"
        >
          <input
            type="text"
            value={outletName}
            onChange={(e) => setOutletName(e.target.value)}
            placeholder="Nama Outlet (cth: Mie Dower - Jakal)"
            className="rounded-xl border border-zinc-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={outletSlug}
            onChange={(e) => setOutletSlug(e.target.value)}
            placeholder="Slug URL (cth: jakal)"
            className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono"
          />
          <input
            type="text"
            value={outletAddress}
            onChange={(e) => setOutletAddress(e.target.value)}
            placeholder="Alamat lengkap outlet"
            className="rounded-xl border border-zinc-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={outletBusy}
            className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Outlet
          </button>
        </form>
      </section>

      {/* Table Add + Print Toolbar */}
      {activeOutlet && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleAddTable} className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={newTableNumber}
              onChange={(e) => setNewTableNumber(e.target.value)}
              placeholder="No. Meja baru (cth: 11)"
              className="w-44 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs font-mono"
            />
            <button
              type="submit"
              disabled={tableBusy}
              className="px-4 py-2.5 rounded-xl bg-[#D92D20] hover:bg-[#B42318] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Tambah Meja
            </button>
          </form>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
          >
            <Printer className="w-4 h-4" />
            Print / Simpan PDF Semua QR Meja
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="no-print rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* QR Table Cards Grid (Print Friendly!) */}
      {activeOutlet && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {outletTables.map((table) => {
            const qrUrl = buildTableUrl(activeOutlet, table);
            const padded = String(table.table_number).padStart(2, "0");

            return (
              <div
                key={table.id}
                className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs overflow-hidden flex flex-col justify-between break-inside-avoid"
              >
                <div className="bg-[#D92D20] text-white px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                      {activeOutlet.name}
                    </p>
                    <h4 className="text-base font-extrabold font-mono">
                      MEJA {padded}
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleTableStatus(table)}
                    className={`no-print px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      table.status === "available"
                        ? "bg-emerald-400 text-zinc-950"
                        : "bg-amber-300 text-zinc-950"
                    }`}
                  >
                    {table.status === "available" ? "Kosong" : "Terisi"}
                  </button>
                </div>

                <div className="p-4 flex flex-col items-center text-center">
                  <div
                    ref={(el) => {
                      qrRefs.current[table.id] = el;
                    }}
                    className="p-2.5 bg-white rounded-xl border border-zinc-200"
                  >
                    <QRCodeCanvas
                      value={qrUrl}
                      size={160}
                      level="M"
                      includeMargin
                    />
                  </div>
                  <p className="text-[11px] font-bold text-zinc-700 mt-2">
                    Scan QR untuk pesan makanan
                  </p>
                  <p className="text-[9px] font-mono text-zinc-400 mt-1 break-all line-clamp-2">
                    {qrUrl}
                  </p>
                </div>

                <div className="no-print px-3 pb-3 pt-2 border-t border-zinc-100 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadTableQrPng(table)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PNG
                  </button>
                  <a
                    href={qrUrl}
                    target="_blank"
                    rel="noreferrer"
                    title="Buka link meja"
                    className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRegenerateToken(table)}
                    title="Regenerate QR Token"
                    className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTable(table)}
                    title="Hapus meja"
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
