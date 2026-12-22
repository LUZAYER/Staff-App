"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLanguage } from "./LanguageProvider";
import { formatCurrency } from "@/lib/utils";

const PIE_COLORS = ["#14452f", "#1b365d", "#b45309", "#15803d", "#b91c1c", "#64748b"];

export function AdminCharts({
  monthlyTrend,
  welfareBreakdown,
}: {
  monthlyTrend: Array<{ month: string; income: number; expense: number }>;
  welfareBreakdown: Array<{ status: string; count: number }>;
}) {
  const { lang, dict } = useLanguage();
  const statusLabels = dict.status as Record<string, string>;

  const pieData = welfareBreakdown.map((w) => ({
    name: statusLabels[w.status] || w.status,
    value: w.count,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 card-surface p-5">
        <h3 className="text-sm font-bold text-[#14271e] mb-4">
          {dict.admin.chartIncomeExpense}
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e6ebe5" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#5b665f" }} />
              <YAxis tick={{ fontSize: 11, fill: "#5b665f" }} />
              <Tooltip
                formatter={(val: number) => formatCurrency(val, lang)}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="income"
                name={dict.status.income}
                fill="#14452f"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="expense"
                name={dict.status.expense}
                fill="#b91c1c"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card-surface p-5">
        <h3 className="text-sm font-bold text-[#14271e] mb-4">
          {dict.admin.chartAppStatus}
        </h3>
        <div className="h-64 w-full">
          {pieData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#5b665f]">
              {dict.common.noData}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  label
                >
                  {pieData.map((_entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
