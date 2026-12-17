"use client";

import React from "react";
import { differenceInDays } from "date-fns";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BabyProfile, Measurement } from "@/types/baby";
import { getWhoCurve, type GrowthMetric } from "@/lib/health/whoStandards";

interface WhoGrowthChartProps {
  baby: BabyProfile;
  measurements: Measurement[];
  metric: GrowthMetric;
}

export function WhoGrowthChart({ baby, measurements, metric }: WhoGrowthChartProps) {
  const curve = getWhoCurve(metric, baby.gender);
  const birth = new Date(baby.birthDate);

  // Сопоставляем замеры малыша с ближайшим месяцем (0..12)
  const babyPointsByMonth = new Map<number, number>();

  if (metric === "weightKg" && baby.birthWeightG) {
    babyPointsByMonth.set(0, Number((baby.birthWeightG / 1000).toFixed(2)));
  } else if (metric === "heightCm" && baby.birthHeightCm) {
    babyPointsByMonth.set(0, Number(baby.birthHeightCm));
  }

  for (const m of measurements) {
    const days = Math.max(0, differenceInDays(new Date(m.measuredAt), birth));
    const monthBucket = Math.min(12, Math.round(days / 30.4375));
    if (metric === "weightKg" && m.weightG) {
      babyPointsByMonth.set(monthBucket, Number((m.weightG / 1000).toFixed(2)));
    } else if (metric === "heightCm" && m.heightCm) {
      babyPointsByMonth.set(monthBucket, Number(m.heightCm));
    } else if (metric === "headCm" && m.headCm) {
      babyPointsByMonth.set(monthBucket, Number(m.headCm));
    }
  }

  const chartData = curve.map((pt) => ({
    month: `${pt.month}м`,
    p3: pt.p3,
    p50: pt.p50,
    p97: pt.p97,
    baby: babyPointsByMonth.get(pt.month) ?? null,
  }));

  const unit = metric === "weightKg" ? "кг" : "см";

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            domain={["auto", "auto"]}
          />
          <Tooltip
            formatter={(val: number, name: string) => [`${val} ${unit}`, name]}
          />
          <Line
            type="monotone"
            dataKey="p97"
            name="ВОЗ 97%"
            stroke="#9b8c82"
            strokeDasharray="4 4"
            dot={false}
            strokeWidth={1.2}
          />
          <Line
            type="monotone"
            dataKey="p50"
            name="ВОЗ 50% (медиана)"
            stroke="#5b9a8b"
            dot={false}
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="p3"
            name="ВОЗ 3%"
            stroke="#9b8c82"
            strokeDasharray="4 4"
            dot={false}
            strokeWidth={1.2}
          />
          <Line
            type="monotone"
            dataKey="baby"
            name={baby.name}
            stroke="#d97b59"
            strokeWidth={3}
            connectNulls
            dot={{ r: 5, fill: "#d97b59", strokeWidth: 2, stroke: "#fff" }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
