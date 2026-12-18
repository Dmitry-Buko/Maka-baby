"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { format, subDays } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowLeft, Check, Copy, Printer } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { calculateBabyAge, formatDurationMinutes } from "@/lib/guides/ageCalculator";
import { computeDailySummary } from "@/lib/stats/statsCalculator";
import { estimateWhoPercentileLabel } from "@/lib/health/whoStandards";
import { formatClockTime, formatEventTitle } from "@/lib/formatters/eventFormatter";
import { FOOD_REACTION_META } from "@/lib/health/solidsAndMilestonesCatalog";

export default function DoctorReportPage() {
  const { baby, events, measurements, vaccinations, teeth, solidFoods, milestones, nowTick } =
    useApp();
  const [daysWindow, setDaysWindow] = useState<7 | 14 | 30>(7);
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => {
    if (!baby) return null;
    const age = calculateBabyAge(baby.birthDate, nowTick);

    let totalFeedings = 0;
    let totalBottleMl = 0;
    let totalWet = 0;
    let totalDirty = 0;
    let totalSleepMin = 0;

    for (let i = 0; i < daysWindow; i++) {
      const s = computeDailySummary(events, subDays(nowTick, i), nowTick);
      totalFeedings += s.feedingsCount;
      totalBottleMl += s.bottleMl;
      totalWet += s.wetDiapers;
      totalDirty += s.dirtyDiapers;
      totalSleepMin += s.sleepMinutes;
    }

    const babyMeas = measurements.filter((m) => m.babyId === baby.id);
    const latestWeightG =
      [...babyMeas].reverse().find((m) => m.weightG)?.weightG ?? baby.birthWeightG ?? null;
    const latestHeightCm =
      [...babyMeas].reverse().find((m) => m.heightCm)?.heightCm ?? baby.birthHeightCm ?? null;
    const weightGainFromBirth =
      latestWeightG && baby.birthWeightG ? latestWeightG - baby.birthWeightG : null;

    const whoWeight =
      latestWeightG
        ? estimateWhoPercentileLabel("weightKg", baby.gender, age.totalDays / 30.4375, latestWeightG / 1000)
        : null;

    const doneVaccines = vaccinations.filter((v) => v.babyId === baby.id && v.status === "done");
    const eruptedTeeth = teeth.filter((t) => t.babyId === baby.id).length;
    const recentMeds = events
      .filter((e) => e.type === "temperature" || e.type === "medicine")
      .slice(0, 5);
    const introducedSolids = solidFoods.length;
    const foodReactions = solidFoods.filter(
      (s) => s.reaction === "mild_rash" || s.reaction === "allergy"
    );
    const achievedMilestones = milestones.filter((m) => Boolean(m.achievedAt)).length;

    return {
      age,
      avgFeedings: (totalFeedings / daysWindow).toFixed(1),
      avgBottleMl: Math.round(totalBottleMl / daysWindow),
      avgWet: (totalWet / daysWindow).toFixed(1),
      avgDirty: (totalDirty / daysWindow).toFixed(1),
      avgSleepMin: Math.round(totalSleepMin / daysWindow),
      latestWeightG,
      latestHeightCm,
      weightGainFromBirth,
      whoWeight,
      doneVaccines,
      eruptedTeeth,
      recentMeds,
      introducedSolids,
      foodReactions,
      achievedMilestones,
    };
  }, [baby, events, measurements, vaccinations, teeth, solidFoods, milestones, daysWindow, nowTick]);

  if (!baby || !report) return null;

  const plainTextSummary = [
    `Сводка для педиатра — ${baby.name} (${report.age.label})`,
    `Дата отчёта: ${format(nowTick, "d MMMM yyyy", { locale: ru })}`,
    `Вес: ${report.latestWeightG ? `${report.latestWeightG} г` : "нет данных"}${
      report.weightGainFromBirth !== null ? ` (${report.weightGainFromBirth >= 0 ? "+" : ""}${report.weightGainFromBirth} г от рождения)` : ""
    }`,
    `Рост: ${report.latestHeightCm ? `${report.latestHeightCm} см` : "нет данных"}`,
    report.whoWeight ? `Оценка ВОЗ (вес): ${report.whoWeight}` : "",
    ``,
    `Среднее за последние ${daysWindow} дн.:`,
    `• Кормлений в сутки: ${report.avgFeedings}${report.avgBottleMl > 0 ? ` (из бутылочки ~${report.avgBottleMl} мл/сут)` : ""}`,
    `• Мокрых подгузников: ${report.avgWet}/сут • Грязных: ${report.avgDirty}/сут`,
    `• Сон в сутки: ~${formatDurationMinutes(report.avgSleepMin)}`,
    `• Прививок выполнено: ${report.doneVaccines.length}`,
    `• Зубов: ${report.eruptedTeeth}`,
    report.introducedSolids > 0 ? `• Прикорм: введено продуктов — ${report.introducedSolids}` : "",
    report.foodReactions.length > 0
      ? `• Реакции на прикорм: ${report.foodReactions
          .map((f) => `${f.foodName} (${FOOD_REACTION_META[f.reaction].label})`)
          .join(", ")}`
      : "",
    report.achievedMilestones > 0 ? `• Отмечено вех развития: ${report.achievedMilestones}` : "",
    ...(report.recentMeds.length > 0
      ? [
          ``,
          `Недавние замеры температуры и лекарства:`,
          ...report.recentMeds.map(
            (m) =>
              `• ${format(new Date(m.startedAt), "d MMM", { locale: ru })}, ${formatClockTime(
                m.startedAt
              )} — ${formatEventTitle(m)}${m.notes ? ` (${m.notes})` : ""}`
          ),
        ]
      : []),
  ]
    .filter(Boolean)
    .join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainTextSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between print:hidden">
        <Link
          href="/health"
          className="text-sm font-semibold flex items-center gap-1.5"
          style={{ color: "var(--text-secondary)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          Назад в Здоровье
        </Link>
        <div className="flex gap-1.5">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDaysWindow(d)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor: daysWindow === d ? "var(--accent-primary)" : "var(--bg-surface)",
                color: daysWindow === d ? "#fff" : "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {d} дней
            </button>
          ))}
        </div>
      </div>

      <article className="card-surface rounded-3xl p-6 space-y-5">
        <div className="border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="text-xs uppercase tracking-wider font-semibold" style={{ color: "var(--accent-diaper)" }}>
            Сводка для педиатра • Maka Baby
          </div>
          <h1 className="text-2xl font-bold mt-1">{baby.name}</h1>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {report.age.label} • Отчёт от {format(nowTick, "d MMMM yyyy", { locale: ru })}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="soft-surface rounded-2xl p-3.5">
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>Вес</div>
            <div className="text-lg font-bold mt-0.5">
              {report.latestWeightG ? `${report.latestWeightG} г` : "—"}
            </div>
            {report.weightGainFromBirth !== null && (
              <div className="text-xs" style={{ color: "var(--accent-diaper)" }}>
                {report.weightGainFromBirth >= 0 ? "+" : ""}
                {report.weightGainFromBirth} г от рождения
              </div>
            )}
          </div>
          <div className="soft-surface rounded-2xl p-3.5">
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>Рост</div>
            <div className="text-lg font-bold mt-0.5">
              {report.latestHeightCm ? `${report.latestHeightCm} см` : "—"}
            </div>
            <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Зубов: {report.eruptedTeeth} • Прививок: {report.doneVaccines.length}
            </div>
          </div>
        </div>

        {report.whoWeight && (
          <div className="text-xs px-3.5 py-2.5 rounded-2xl soft-surface" style={{ color: "var(--text-secondary)" }}>
            <strong>Ориентир ВОЗ (вес):</strong> {report.whoWeight}
          </div>
        )}

        <div className="space-y-2">
          <h2 className="text-sm font-bold">Средние показатели за последние {daysWindow} дней</h2>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="soft-surface rounded-2xl p-3">
              <div className="text-base font-bold">{report.avgFeedings}</div>
              <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                кормл./сут
              </div>
            </div>
            <div className="soft-surface rounded-2xl p-3">
              <div className="text-base font-bold">{report.avgWet} / {report.avgDirty}</div>
              <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                мокр./грязн.
              </div>
            </div>
            <div className="soft-surface rounded-2xl p-3">
              <div className="text-base font-bold">{formatDurationMinutes(report.avgSleepMin)}</div>
              <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                сон/сут
              </div>
            </div>
          </div>
        </div>

        {report.recentMeds.length > 0 && (
          <div>
            <h2 className="text-sm font-bold mb-1.5">Недавняя температура и лекарства</h2>
            <ul className="text-xs space-y-1" style={{ color: "var(--text-secondary)" }}>
              {report.recentMeds.map((m) => (
                <li key={m.id}>
                  • {format(new Date(m.startedAt), "d MMM", { locale: ru })},{" "}
                  {formatClockTime(m.startedAt)} — <strong>{formatEventTitle(m)}</strong>
                  {m.notes ? ` (${m.notes})` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}

        {report.foodReactions.length > 0 && (
          <div>
            <h2 className="text-sm font-bold mb-1.5" style={{ color: "var(--accent-primary)" }}>
              Реакции на прикорм
            </h2>
            <ul className="text-xs space-y-1" style={{ color: "var(--text-secondary)" }}>
              {report.foodReactions.map((f) => (
                <li key={f.id}>
                  • <strong>{f.foodName}</strong> — {FOOD_REACTION_META[f.reaction].label} ({f.triedAt})
                  {f.notes ? ` · ${f.notes}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}

        {report.doneVaccines.length > 0 && (
          <div>
            <h2 className="text-sm font-bold mb-1.5">Сделанные прививки</h2>
            <ul className="text-xs space-y-1" style={{ color: "var(--text-secondary)" }}>
              {report.doneVaccines.map((v) => (
                <li key={v.id}>
                  • {v.title}
                  {v.administeredAt
                    ? ` (${format(new Date(v.administeredAt), "d MMM yyyy", { locale: ru })})`
                    : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>

      <div className="flex flex-col sm:flex-row gap-2.5 print:hidden">
        <button
          type="button"
          onClick={handleCopy}
          className="flex-1 py-3.5 px-4 rounded-2xl text-sm font-semibold text-white flex items-center justify-center gap-2"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? "Текст скопирован!" : "Скопировать текст для врача"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 py-3.5 px-4 rounded-2xl text-sm font-semibold soft-surface flex items-center justify-center gap-2"
        >
          <Printer className="w-4 h-4" />
          Печать / Сохранить PDF
        </button>
      </div>
    </div>
  );
}
