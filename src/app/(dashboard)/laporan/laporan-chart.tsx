"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatRupiah } from "@/lib/utils";

export function LaporanChart({ data }: { data: { nama: string; total: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e5e4" vertical={false} />
          <XAxis dataKey="nama" tick={{ fontSize: 12, fill: "#5b6672" }} axisLine={{ stroke: "#e2e5e4" }} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: "#5b6672" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}jt` : v)}
          />
          <Tooltip
            formatter={(value) => formatRupiah(Number(Array.isArray(value) ? value[0] : value) || 0)}
            contentStyle={{ borderRadius: 8, borderColor: "#e2e5e4", fontSize: 12 }}
          />
          <Bar dataKey="total" fill="#0b7285" radius={[6, 6, 0, 0]} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
