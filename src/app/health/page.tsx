"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import {
  Award,
  Check,
  FileText,
  Pill,
  Plus,
  Ruler,
  ShieldCheck,
  Smile,
  Thermometer,
  Trash2,
  Utensils,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  addMeasurement,
  deleteMeasurement,
  ensureDefaultMilestones,
  ensureDefaultVaccinations,
  logCareEvent,
  toggleToothRecord,
  updateVaccination,
} from "@/lib/db/actions";
import { calculateBabyAge } from "@/lib/guides/ageCalculator";
import { estimateWhoPercentileLabel, type GrowthMetric } from "@/lib/health/whoStandards";
import { BABY_TEETH_CATALOG } from "@/lib/health/healthCatalog";
import { WhoGrowthChart } from "@/components/health/WhoGrowthChart";
import { TeethChart } from "@/components/health/TeethChart";
import { SolidsTab } from "@/components/health/SolidsTab";
import { MilestonesTab } from "@/components/health/MilestonesTab";
import { formatClockTime, formatEventTitle } from "@/lib/formatters/eventFormatter";

type HealthTab = "growth" | "vaccines" | "teeth" | "solids" | "milestones" | "medical";

export default function HealthPage() {
  const { baby, settings, measurements, vaccinations, teeth, solidFoods, milestones, events, nowTick } =
    useApp();
  const [tab, setTab] = useState<HealthTab>("growth");
  const [metric, setMetric] = useState<GrowthMetric>("weightKg");

  // Форма замера
  const [weightG, setWeightG] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [headCm, setHeadCm] = useState("");
  const [measuredDate, setMeasuredDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Форма медкарты
  const [tempC, setTempC] = useState("36.6");
  const [medName, setMedName] = useState("");
  const [medDose, setMedDose] = useState("");

  useEffect(() => {
    if (baby) {
      void ensureDefaultVaccinations(baby.familyId, baby.id);
      void ensureDefaultMilestones(baby.familyId, baby.id);
    }
  }, [baby]);

  if (!baby || !settings) return null;

  const age = calculateBabyAge(baby.birthDate, nowTick);
  const babyMeasurements = measurements.filter((m) => m.babyId === baby.id);
  const babyVaccines = vaccinations
    .filter((v) => v.babyId === baby.id)
    .sort((a, b) => a.recommendedMonth - b.recommendedMonth);
  const babyTeeth = teeth.filter((t) => t.babyId === baby.id);
  const medicalEvents = events.filter(
    (e) => e.type === "temperature" || e.type === "medicine"
  );

  const latestWeightG =
    [...babyMeasurements].reverse().find((m) => m.weightG)?.weightG ?? baby.birthWeightG ?? null;
  const latestHeightCm =
    [...babyMeasurements].reverse().find((m) => m.heightCm)?.heightCm ?? baby.birthHeightCm ?? null;
  const latestHeadCm =
    [...babyMeasurements].reverse().find((m) => m.headCm)?.headCm ?? null;

  const ageMonthsFloat = age.totalDays / 30.4375;
  const percentileHint =
    metric === "weightKg" && latestWeightG
      ? estimateWhoPercentileLabel("weightKg", baby.gender, ageMonthsFloat, latestWeightG / 1000)
      : metric === "heightCm" && latestHeightCm
      ? estimateWhoPercentileLabel("heightCm", baby.gender, ageMonthsFloat, latestHeightCm)
      : metric === "headCm" && latestHeadCm
      ? estimateWhoPercentileLabel("headCm", baby.gender, ageMonthsFloat, latestHeadCm)
      : "Добавьте первый замер, чтобы увидеть ориентир ВОЗ";

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightG && !heightCm && !headCm) return;
    await addMeasurement({
      familyId: baby.familyId,
      babyId: baby.id,
      measuredAt: new Date(`${measuredDate}T10:00:00`).toISOString(),
      weightG: weightG ? Number(weightG) : null,
      heightCm: heightCm ? Number(heightCm.replace(",", ".")) : null,
      headCm: headCm ? Number(headCm.replace(",", ".")) : null,
    });
    setWeightG("");
    setHeightCm("");
    setHeadCm("");
  };

  const handleLogTemp = async () => {
    const val = Number(tempC.replace(",", "."));
    if (!val || val < 34 || val > 42) return;
    await logCareEvent({
      babyId: baby.id,
      familyId: baby.familyId,
      authorName: settings.parentName,
      type: "temperature",
      endedAt: new Date().toISOString(),
      metadata: { temperatureC: val },
    });
  };

  const handleLogMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    await logCareEvent({
      babyId: baby.id,
      familyId: baby.familyId,
      authorName: settings.parentName,
      type: "medicine",
      endedAt: new Date().toISOString(),
      metadata: { medicineName: medName.trim(), dose: medDose.trim() || undefined },
      notes: medDose.trim() ? `Доза: ${medDose.trim()}` : undefined,
    });
    setMedName("");
    setMedDose("");
  };

  const doneVaccinesCount = babyVaccines.filter((v) => v.status === "done").length;

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Здоровье и рост</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Нормы ВОЗ, прививки, зубки и медкарта
          </p>
        </div>
        <Link
          href="/doctor-report"
          className="px-3.5 py-2 rounded-2xl text-xs font-semibold text-white flex items-center gap-1.5 shrink-0"
          style={{ backgroundColor: "var(--accent-diaper)" }}
        >
          <FileText className="w-4 h-4" />
          Педиатру
        </Link>
      </header>

      {/* Tabs */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-1 rounded-2xl soft-surface">
        {(
          [
            { id: "growth", label: "Рост", icon: Ruler },
            { id: "vaccines", label: "Прививки", icon: ShieldCheck },
            { id: "teeth", label: "Зубки", icon: Smile },
            { id: "solids", label: "Прикорм", icon: Utensils },
            { id: "milestones", label: "Умелки", icon: Award },
            { id: "medical", label: "Медкарта", icon: Thermometer },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="py-2 px-1 rounded-xl text-xs font-semibold flex flex-col items-center gap-1 transition-all"
              style={{
                backgroundColor: active ? "var(--bg-surface)" : "transparent",
                color: active ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GROWTH & WHO */}
      {tab === "growth" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setMetric("weightKg")}
              className="card-surface rounded-2xl p-3 text-left"
              style={{
                borderColor: metric === "weightKg" ? "var(--accent-primary)" : "var(--border-subtle)",
              }}
            >
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>Вес</div>
              <div className="text-lg font-bold mt-0.5">
                {latestWeightG ? `${(latestWeightG / 1000).toFixed(2)} кг` : "—"}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMetric("heightCm")}
              className="card-surface rounded-2xl p-3 text-left"
              style={{
                borderColor: metric === "heightCm" ? "var(--accent-primary)" : "var(--border-subtle)",
              }}
            >
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>Рост</div>
              <div className="text-lg font-bold mt-0.5">
                {latestHeightCm ? `${latestHeightCm} см` : "—"}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMetric("headCm")}
              className="card-surface rounded-2xl p-3 text-left"
              style={{
                borderColor: metric === "headCm" ? "var(--accent-primary)" : "var(--border-subtle)",
              }}
            >
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>Голова</div>
              <div className="text-lg font-bold mt-0.5">
                {latestHeadCm ? `${latestHeadCm} см` : "—"}
              </div>
            </button>
          </div>

          <section className="card-surface rounded-3xl p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold">
                Кривая ВОЗ ({baby.gender === "boy" ? "мальчики" : "девочки"}, 0–12 мес)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "var(--accent-diaper)" }}>
                {percentileHint}
              </p>
            </div>
            <WhoGrowthChart baby={baby} measurements={babyMeasurements} metric={metric} />
          </section>

          <form onSubmit={handleAddMeasurement} className="card-surface rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold">Добавить замер</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="date"
                value={measuredDate}
                onChange={(e) => setMeasuredDate(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                placeholder="Вес (г), напр 4200"
                value={weightG}
                onChange={(e) => setWeightG(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
              <input
                type="number"
                step="0.5"
                inputMode="decimal"
                placeholder="Рост (см)"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
              <input
                type="number"
                step="0.1"
                inputMode="decimal"
                placeholder="Голова (см)"
                value={headCm}
                onChange={(e) => setHeadCm(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!weightG && !heightCm && !headCm}
              className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              <Plus className="w-4 h-4" />
              Сохранить замер
            </button>
          </form>

          {babyMeasurements.length > 0 && (
            <section className="card-surface rounded-3xl p-4 space-y-2">
              <h3 className="text-sm font-bold px-1">История замеров</h3>
              {[...babyMeasurements].reverse().map((m) => (
                <div key={m.id} className="p-3 rounded-2xl soft-surface flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold">
                      {format(new Date(m.measuredAt), "d MMMM yyyy", { locale: ru })}
                    </div>
                    <div style={{ color: "var(--text-secondary)" }}>
                      {[
                        m.weightG ? `Вес: ${m.weightG} г` : null,
                        m.heightCm ? `Рост: ${m.heightCm} см` : null,
                        m.headCm ? `Голова: ${m.headCm} см` : null,
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMeasurement(m.id)}
                    aria-label="Удалить замер"
                    className="p-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      )}

      {/* TAB 2: VACCINES */}
      {tab === "vaccines" && (
        <section className="card-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Календарь прививок (0–12 мес)</h2>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Выполнено: {doneVaccinesCount} из {babyVaccines.length}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {babyVaccines.map((v) => {
              const isDone = v.status === "done";
              return (
                <div
                  key={v.id}
                  className="p-3.5 rounded-2xl soft-surface flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{v.title}</div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      Рекомендуется: {v.recommendedAgeLabel}
                      {v.administeredAt
                        ? ` • Сделана ${format(new Date(v.administeredAt), "d MMM yyyy", { locale: ru })}`
                        : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateVaccination(v.id, {
                        status: isDone ? "pending" : "done",
                        administeredAt: isDone ? null : new Date().toISOString(),
                      })
                    }
                    className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
                    style={{
                      backgroundColor: isDone ? "var(--accent-diaper)" : "var(--bg-surface)",
                      color: isDone ? "#fff" : "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {isDone && <Check className="w-3.5 h-3.5" />}
                    {isDone ? "Сделана" : "Отметить"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: TEETH */}
      {tab === "teeth" && (
        <section className="card-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Прорезывание зубов</h2>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Появилось: {babyTeeth.length} из 20 молочных зубов
              </p>
            </div>
          </div>

          <TeethChart
            teeth={babyTeeth}
            onToggleTooth={(toothCode) =>
              toggleToothRecord({ familyId: baby.familyId, babyId: baby.id, toothCode })
            }
          />

          {babyTeeth.length > 0 && (
            <div className="pt-2 border-t space-y-1.5" style={{ borderColor: "var(--border-subtle)" }}>
              {babyTeeth.map((t) => {
                const meta = BABY_TEETH_CATALOG.find((c) => c.code === t.toothCode);
                return (
                  <div key={t.id} className="text-xs flex justify-between py-1">
                    <span className="font-medium">{meta?.label ?? t.toothCode}</span>
                    <span style={{ color: "var(--text-muted)" }}>{t.eruptedAt}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: SOLIDS */}
      {tab === "solids" && (
        <SolidsTab familyId={baby.familyId} babyId={baby.id} solidFoods={solidFoods} />
      )}

      {/* TAB 5: MILESTONES */}
      {tab === "milestones" && <MilestonesTab milestones={milestones} />}

      {/* TAB 6: MEDICAL LOG */}
      {tab === "medical" && (
        <div className="space-y-4">
          <div className="card-surface rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Thermometer className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
              Записать температуру
            </h2>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.1"
                min="34"
                max="42"
                value={tempC}
                onChange={(e) => setTempC(e.target.value)}
                className="w-28 rounded-xl px-3 py-2 text-sm soft-surface outline-none"
              />
              <button
                type="button"
                onClick={handleLogTemp}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                Сохранить °C
              </button>
            </div>
          </div>

          <form onSubmit={handleLogMedicine} className="card-surface rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Pill className="w-4 h-4" style={{ color: "var(--accent-diaper)" }} />
              Записать лекарство / витамины
            </h2>
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Название (напр. Эспумизан, Нурофен)"
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
              <input
                type="text"
                placeholder="Дозировка (напр. 2.5 мл или 10 капель)"
                value={medDose}
                onChange={(e) => setMedDose(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!medName.trim()}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: "var(--accent-diaper)" }}
            >
              Записать приём
            </button>
          </form>

          <section className="card-surface rounded-3xl p-4">
            <h3 className="text-sm font-bold mb-2">История температуры и лекарств</h3>
            {medicalEvents.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: "var(--text-muted)" }}>
                Записей пока нет — и пусть они требуются как можно реже!
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {medicalEvents.slice(0, 15).map((ev) => (
                  <div key={ev.id} className="py-2.5 flex justify-between text-xs">
                    <div>
                      <div className="font-semibold">{formatEventTitle(ev)}</div>
                      {ev.notes && <div style={{ color: "var(--text-secondary)" }}>{ev.notes}</div>}
                    </div>
                    <div style={{ color: "var(--text-muted)" }}>
                      {format(new Date(ev.startedAt), "d MMM", { locale: ru })}, {formatClockTime(ev.startedAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
