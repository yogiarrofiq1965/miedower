"use client";

import React, { useMemo, useState } from "react";
import { Download, Filter } from "lucide-react";
import { Order, Outlet } from "@/types/database";
import { formatDateTimeID, formatRupiah } from "@/lib/format";

export function IncomeReportTab({
  orders,
  outlets,
}: {
  orders: Order[];
  outlets: Outlet[];
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<
    "all" | "qris_online" | "cashier"
  >("all");
  const [outletFilter, setOutletFilter] = useState<string>("all");

  const paidOrders = useMemo(() => {
    return orders.filter((order) => {
      if (order.payment_status !== "paid") return false;
      if (paymentFilter !== "all" && order.payment_method !== paymentFilter)
        return false;
      if (outletFilter !== "all" && order.outlet_id !== outletFilter)
        return false;

      const orderDay = order.created_at.slice(0, 10);
      if (startDate && orderDay < startDate) return false;
      if (endDate && orderDay > endDate) return false;
      return true;
    });
  }, [orders, startDate, endDate, paymentFilter, outletFilter]);

  const summary = useMemo(() => {
    return paidOrders.reduce(
      (acc, o) => {
        acc.subtotal += o.subtotal;
        acc.tax += o.tax;
        acc.total += o.total_amount;
        return acc;
      },
      { subtotal: 0, tax: 0, total: 0 }
    );
  }, [paidOrders]);

  const outletNameMap = useMemo(
    () => new Map(outlets.map((o) => [o.id, o.name])),
    [outlets]
  );

  const handleExportCsv = () => {
    const headers = [
      "Kode Pesanan",
      "Tanggal",
      "Outlet",
      "Meja",
      "Nama Pelanggan",
      "No HP",
      "Metode Bayar",
      "Subtotal",
      "PB1 (10%)",
      "Total Bayar",
    ];

    const rows = paidOrders.map((o) => [
      o.order_code,
      formatDateTimeID(o.created_at),
      outletNameMap.get(o.outlet_id) ?? o.outlets?.name ?? "-",
      `Meja ${o.table_number}`,
      o.customer_name,
      o.customer_phone,
      o.payment_method === "qris_online" ? "QRIS Online" : "Kasir",
      o.subtotal,
      o.tax,
      o.total_amount,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) =>
          row
            .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
            .join(",")
        )
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-pendapatan-miedower-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-zinc-200/80 shadow-xs flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 mb-1">
              Metode Bayar
            </label>
            <select
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(
                  e.target.value as "all" | "qris_online" | "cashier"
                )
              }
              className="rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-800 bg-white"
            >
              <option value="all">Semua Metode</option>
              <option value="qris_online">QRIS Online</option>
              <option value="cashier">Bayar di Kasir</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 mb-1">
              Outlet
            </label>
            <select
              value={outletFilter}
              onChange={(e) => setOutletFilter(e.target.value)}
              className="rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-800 bg-white"
            >
              <option value="all">Semua Outlet</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={paidOrders.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold transition"
        >
          <Download className="w-4 h-4" />
          Export CSV ({paidOrders.length})
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-zinc-200/80">
          <p className="text-[11px] font-bold text-zinc-500">Total Transaksi</p>
          <p className="text-xl font-extrabold text-zinc-900 font-mono mt-1">
            {paidOrders.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-zinc-200/80">
          <p className="text-[11px] font-bold text-zinc-500">Total Pajak PB1 (10%)</p>
          <p className="text-xl font-extrabold text-zinc-900 font-mono mt-1">
            {formatRupiah(summary.tax)}
          </p>
        </div>
        <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200">
          <p className="text-[11px] font-bold text-emerald-700">
            Total Pendapatan Terbayar
          </p>
          <p className="text-xl font-extrabold text-emerald-900 font-mono mt-1">
            {formatRupiah(summary.total)}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-bold">
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Meja</th>
                <th className="py-3 px-4">Metode</th>
                <th className="py-3 px-4 text-right">Subtotal</th>
                <th className="py-3 px-4 text-right">PB1</th>
                <th className="py-3 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {paidOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    <div className="flex flex-col items-center gap-1">
                      <Filter className="w-5 h-5" />
                      <span>Belum ada transaksi terbayar sesuai filter.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paidOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-zinc-900">
                      {order.order_code}
                    </td>
                    <td className="py-3 px-4 text-zinc-500 whitespace-nowrap">
                      {formatDateTimeID(order.created_at)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-zinc-900">
                        {order.customer_name}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {order.customer_phone}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-semibold text-zinc-700">
                      Meja {order.table_number}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          order.payment_method === "qris_online"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {order.payment_method === "qris_online"
                          ? "QRIS Online"
                          : "Kasir"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-zinc-600">
                      {formatRupiah(order.subtotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-zinc-600">
                      {formatRupiah(order.tax)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-extrabold text-zinc-900">
                      {formatRupiah(order.total_amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
