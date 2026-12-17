"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Clock,
  CreditCard,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { Order } from "@/types/database";
import { formatRupiah } from "@/lib/format";

export function OverviewTab({ orders }: { orders: Order[] }) {
  const stats = useMemo(() => {
    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);

    const todayOrders = orders.filter(
      (o) => o.created_at.slice(0, 10) === todayKey && o.order_status !== "cancelled"
    );

    const todayIncome = todayOrders
      .filter((o) => o.payment_status === "paid")
      .reduce((sum, o) => sum + o.total_amount, 0);

    const pendingOrCooking = orders.filter((o) =>
      [
        "pending_payment",
        "waiting_cashier",
        "confirmed",
        "cooking",
        "ready",
      ].includes(o.order_status)
    ).length;

    const validPaidOrActive = orders.filter((o) => o.order_status !== "cancelled");
    const qrisCount = validPaidOrActive.filter(
      (o) => o.payment_method === "qris_online"
    ).length;
    const cashierCount = validPaidOrActive.filter(
      (o) => o.payment_method === "cashier"
    ).length;

    const topMethod =
      qrisCount === 0 && cashierCount === 0
        ? "Belum ada data"
        : qrisCount >= cashierCount
        ? `QRIS (${qrisCount}x)`
        : `Kasir (${cashierCount}x)`;

    // Last 7 days chart data
    const chartData: Array<{ dateLabel: string; income: number; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const isoDate = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
      }).format(d);

      const dayPaid = orders.filter(
        (o) =>
          o.created_at.slice(0, 10) === isoDate && o.payment_status === "paid"
      );

      chartData.push({
        dateLabel: label,
        income: dayPaid.reduce((s, o) => s + o.total_amount, 0),
        count: dayPaid.length,
      });
    }

    return {
      todayIncome,
      todayOrderCount: todayOrders.length,
      pendingOrCooking,
      topMethod,
      chartData,
    };
  }, [orders]);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500">
              Pendapatan Hari Ini
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-zinc-900 font-mono mt-3">
            {formatRupiah(stats.todayIncome)}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            Dari pesanan berstatus lunas
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500">
              Pesanan Masuk Hari Ini
            </span>
            <div className="w-9 h-9 rounded-xl bg-red-50 text-[#D92D20] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-zinc-900 font-mono mt-3">
            {stats.todayOrderCount}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            Total pesanan aktif hari ini
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500">
              Pesanan Pending / Masak
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-zinc-900 font-mono mt-3">
            {stats.pendingOrCooking}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            Perlu diproses kasir & dapur
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-500">
              Metode Bayar Populer
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-extrabold text-zinc-900 mt-3">
            {stats.topMethod}
          </p>
          <p className="text-[11px] text-zinc-400 mt-1">
            QRIS Online vs Bayar di Kasir
          </p>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs">
        <div className="mb-4">
          <h3 className="text-sm font-extrabold text-zinc-900">
            Grafik Pendapatan 7 Hari Terakhir
          </h3>
          <p className="text-xs text-zinc-500">
            Total pemasukan harian dari transaksi terbayar (termasuk PB1 10%)
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="dateLabel"
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) =>
                  val >= 1000 ? `${Math.round(val / 1000)}rb` : String(val)
                }
              />
              <Tooltip
                formatter={(value) => [
                  formatRupiah(Number(value ?? 0)),
                  "Pendapatan",
                ]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e4e4e7",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="income"
                fill="#D92D20"
                radius={[8, 8, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
