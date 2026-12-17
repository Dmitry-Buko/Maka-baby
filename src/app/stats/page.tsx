"use client";

import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Droplets, Milk, Moon } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  computeDailySummary,
  computeLast7DaysSummaries,
} from "@/lib/stats/statsCalculator";
import { calculateBabyAge, formatDurationMinutes } from "@/lib/guides/ageCalculator";
import { getAllStagesOverview } from "@/lib/guides/developmentData";

export default function StatsPage() {
  const { baby, events, nowTick } = useApp();

  const today = useMemo(() => computeDailySummary(events, nowTick, nowTick), [events, nowTick]);
  const last7Days = useMemo(() => computeLast7DaysSummaries(events, nowTick), [events, nowTick]);

  if (!baby) return null;
  const age = calculateBabyAge(baby.birthDate, nowTick);
  const stages = getAllStagesOverview();

  const chartData = last7Days.map((d) => ({
    day: d.dayLabel,
    feedings: d.feedingsCount,
    diapers: d.diapersCount,
    sleepHours: Number((d.sleepMinutes / 60).toFixed(1)),
  }));

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Статистика и ритмы</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Сводка за сегодня и динамика за последние 7 дней
        </p>
      </header>

      {/* Today Cards */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="card-surface rounded-2xl p-3.5">
          <Milk className="w-5 h-5 mb-2" style={{ color: "var(--accent-feeding)" }} />
          <div className="text-xl font-bold">{today.feedingsCount}</div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Кормлений
          </div>
          {today.bottleMl > 0 && (
            <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
              {today.bottleMl} мл
            </div>
          )}
        </div>

        <div className="card-surface rounded-2xl p-3.5">
          <Droplets className="w-5 h-5 mb-2" style={{ color: "var(--accent-diaper)" }} />
          <div className="text-xl font-bold">{today.diapersCount}</div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Подгузников
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Мокр: {today.wetDiapers} • Грязн: {today.dirtyDiapers}
          </div>
        </div>

        <div className="card-surface rounded-2xl p-3.5">
          <Moon className="w-5 h-5 mb-2" style={{ color: "var(--accent-sleep)" }} />
          <div className="text-xl font-bold">{formatDurationMinutes(today.sleepMinutes)}</div>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Сон сегодня
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            Снов: {today.sleepSessions}
          </div>
        </div>
      </section>

      {/* Feedings & Diapers 7-day Chart */}
      <section className="card-surface rounded-3xl p-5">
        <h2 className="text-base font-bold mb-1">Кормления и подгузники (7 дней)</h2>
        <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
          Помогает быстро увидеть стабильность ритма и показать врачу
        </p>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} width={24} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="feedings" name="Кормления" fill="#d97b59" radius={[6, 6, 0, 0]} />
              <Bar dataKey="diapers" name="Подгузники" fill="#5b9a8b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Sleep 7-day Chart */}
      <section className="card-surface rounded-3xl p-5">
        <h2 className="text-base font-bold mb-1">Сон за сутки (часы)</h2>
        <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
          Сумма всех дневных и ночных снов за день
        </p>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis width={28} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="sleepHours" name="Часы сна" fill="#6d7eb8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Developmental Roadmap */}
      <section className="card-surface rounded-3xl p-5">
        <h2 className="text-base font-bold mb-3">Этапы развития первого года</h2>
        <div className="space-y-2">
          {stages.map((st) => {
            const isCurrent = age.totalDays >= st.minDay && age.totalDays <= st.maxDay;
            const isPast = age.totalDays > st.maxDay;
            return (
              <div
                key={st.id}
                className="p-3 rounded-2xl flex items-start justify-between gap-2"
                style={{
                  backgroundColor: isCurrent
                    ? "var(--accent-primary-soft)"
                    : "var(--bg-surface-soft)",
                  opacity: isPast ? 0.65 : 1,
                }}
              >
                <div>
                  <div className="text-xs font-bold" style={{ color: isCurrent ? "var(--accent-primary)" : "var(--text-primary)" }}>
                    {st.stageTitle} {isCurrent ? "• Сейчас" : isPast ? "• Пройдено" : ""}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {st.headline}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
