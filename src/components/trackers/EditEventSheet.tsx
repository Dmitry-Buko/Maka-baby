"use client";

import React, { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { deleteCareEvent, updateCareEvent } from "@/lib/db/actions";
import {
  fromDateTimeLocalValue,
  toDateTimeLocalValue,
} from "@/lib/formatters/datetimeLocal";
import { formatEventTitle } from "@/lib/formatters/eventFormatter";
import type {
  BottleContent,
  BreastSide,
  CareEvent,
  CareEventMetadata,
  DiaperKind,
  FeedingMethod,
  SleepMetadata,
} from "@/types/baby";

interface EditEventSheetProps {
  event: CareEvent | null;
  onClose: () => void;
}

export function EditEventSheet({ event, onClose }: EditEventSheetProps) {
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [notes, setNotes] = useState("");

  // Feeding
  const [method, setMethod] = useState<FeedingMethod>("breast");
  const [side, setSide] = useState<BreastSide>("left");
  const [bottleContent, setBottleContent] = useState<BottleContent>("breast_milk");
  const [amountMl, setAmountMl] = useState(60);

  // Diaper
  const [diaperKind, setDiaperKind] = useState<DiaperKind>("wet");
  const [rashCream, setRashCream] = useState(false);

  // Sleep
  const [sleepLocation, setSleepLocation] = useState<SleepMetadata["location"]>("crib");

  // Extra
  const [temperatureC, setTemperatureC] = useState("36.6");
  const [medicineName, setMedicineName] = useState("");
  const [dose, setDose] = useState("");

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!event) return;
    setStartedAt(toDateTimeLocalValue(event.startedAt));
    setEndedAt(event.endedAt ? toDateTimeLocalValue(event.endedAt) : "");
    setIsActive(Boolean(event.isActive));
    setNotes(event.notes ?? "");

    setMethod(event.metadata.method ?? "breast");
    setSide(event.metadata.side ?? "left");
    setBottleContent(event.metadata.bottleContent ?? "breast_milk");
    setAmountMl(event.metadata.amountMl ?? 60);

    setDiaperKind(event.metadata.kind ?? "wet");
    setRashCream(Boolean(event.metadata.rashCream));

    setSleepLocation(event.metadata.location ?? "crib");

    setTemperatureC(
      event.metadata.temperatureC !== undefined ? String(event.metadata.temperatureC) : "36.6"
    );
    setMedicineName(event.metadata.medicineName ?? "");
    setDose(event.metadata.dose ?? "");
  }, [event]);

  if (!event) return null;

  const hasDuration = event.type === "feeding" || event.type === "sleep";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const startIso = fromDateTimeLocalValue(startedAt);
    if (!startIso) return;

    let endIso: string | null = null;
    if (hasDuration) {
      if (!isActive) {
        const parsedEnd = fromDateTimeLocalValue(endedAt);
        if (parsedEnd && new Date(parsedEnd).getTime() >= new Date(startIso).getTime()) {
          endIso = parsedEnd;
        } else {
          endIso = startIso;
        }
      }
    } else {
      endIso = startIso;
    }

    const metadata: CareEventMetadata = { ...event.metadata };
    if (event.type === "feeding") {
      metadata.method = method;
      if (method === "breast") {
        metadata.side = side;
        delete metadata.bottleContent;
        delete metadata.amountMl;
      } else {
        metadata.bottleContent = bottleContent;
        metadata.amountMl = amountMl;
        delete metadata.side;
      }
    } else if (event.type === "diaper") {
      metadata.kind = diaperKind;
      metadata.rashCream = rashCream;
    } else if (event.type === "sleep") {
      metadata.location = sleepLocation;
    } else if (event.type === "pumping") {
      metadata.side = side;
      metadata.amountMl = amountMl;
    } else if (event.type === "temperature") {
      const val = Number(temperatureC.replace(",", "."));
      if (val >= 34 && val <= 42) metadata.temperatureC = val;
    } else if (event.type === "medicine") {
      metadata.medicineName = medicineName.trim() || undefined;
      metadata.dose = dose.trim() || undefined;
    }

    setSaving(true);
    try {
      await updateCareEvent(event.id, {
        startedAt: startIso,
        endedAt: endIso,
        isActive: hasDuration ? isActive : false,
        metadata,
        notes,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await deleteCareEvent(event.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={Boolean(event)} onClose={onClose} title={`Редактировать: ${formatEventTitle(event)}`}>
      <form onSubmit={handleSave} className="space-y-4">
        {/* Время начала и окончания */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              {hasDuration ? "Начало" : "Время события"}
            </label>
            <input
              type="datetime-local"
              required
              value={startedAt}
              onChange={(e) => setStartedAt(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
            />
          </div>

          {hasDuration && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Окончание
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const nextActive = !isActive;
                    setIsActive(nextActive);
                    if (!nextActive && !endedAt) {
                      setEndedAt(toDateTimeLocalValue(new Date()));
                    }
                  }}
                  className="text-xs font-semibold px-2.5 py-1 rounded-lg soft-surface"
                  style={{ color: isActive ? "var(--accent-primary)" : "var(--text-secondary)" }}
                >
                  {isActive ? "Идёт сейчас (активно)" : "Завершено"}
                </button>
              </div>
              {!isActive && (
                <input
                  type="datetime-local"
                  value={endedAt}
                  onChange={(e) => setEndedAt(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
                />
              )}
            </div>
          )}
        </div>

        {/* Поля по типу события */}
        {event.type === "feeding" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl soft-surface">
              {(
                [
                  { value: "breast", label: "Грудное (ГВ)" },
                  { value: "bottle", label: "Бутылочка" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMethod(opt.value)}
                  className="py-2 rounded-lg text-xs font-semibold"
                  style={{
                    backgroundColor: method === opt.value ? "var(--bg-surface)" : "transparent",
                    color: method === opt.value ? "var(--accent-feeding)" : "var(--text-secondary)",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {method === "breast" ? (
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "left", label: "Левая" },
                    { value: "right", label: "Правая" },
                    { value: "both", label: "Обе" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSide(s.value)}
                    className="py-2 rounded-xl text-xs font-semibold"
                    style={{
                      backgroundColor:
                        side === s.value ? "var(--accent-feeding)" : "var(--accent-feeding-soft)",
                      color: side === s.value ? "#fff" : "var(--accent-feeding)",
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: "breast_milk", label: "Сцеженное молоко" },
                      { value: "formula", label: "Смесь" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBottleContent(opt.value)}
                      className="py-2 rounded-xl text-xs font-semibold"
                      style={{
                        backgroundColor:
                          bottleContent === opt.value
                            ? "var(--accent-feeding-soft)"
                            : "var(--bg-surface-soft)",
                        color:
                          bottleContent === opt.value
                            ? "var(--accent-feeding)"
                            : "var(--text-secondary)",
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span>Объём</span>
                    <span>{amountMl} мл</span>
                  </div>
                  <input
                    type="number"
                    min={5}
                    max={350}
                    step={5}
                    value={amountMl}
                    onChange={(e) => setAmountMl(Number(e.target.value) || 0)}
                    className="w-full rounded-xl px-3.5 py-2 text-sm soft-surface outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {event.type === "diaper" && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "wet", label: "Мокрый" },
                  { value: "dirty", label: "Грязный" },
                  { value: "both", label: "Оба" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDiaperKind(opt.value)}
                  className="py-2.5 rounded-xl text-xs font-semibold"
                  style={{
                    backgroundColor:
                      diaperKind === opt.value ? "var(--accent-diaper)" : "var(--accent-diaper-soft)",
                    color: diaperKind === opt.value ? "#fff" : "var(--accent-diaper)",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRashCream((v) => !v)}
              className="w-full py-2.5 px-3.5 rounded-xl flex items-center justify-between text-xs font-medium soft-surface"
            >
              <span>Крем под подгузник</span>
              <span className="font-bold" style={{ color: rashCream ? "var(--accent-diaper)" : "var(--text-muted)" }}>
                {rashCream ? "Да" : "Нет"}
              </span>
            </button>
          </div>
        )}

        {event.type === "sleep" && (
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "crib", label: "В кроватке" },
                { value: "arms", label: "На руках" },
                { value: "stroller", label: "В коляске" },
                { value: "cosleep", label: "Совместный сон" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSleepLocation(opt.value)}
                className="py-2 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor:
                    sleepLocation === opt.value ? "var(--accent-sleep-soft)" : "var(--bg-surface-soft)",
                  color:
                    sleepLocation === opt.value ? "var(--accent-sleep)" : "var(--text-secondary)",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {event.type === "pumping" && (
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Объём сцеженного (мл)
            </label>
            <input
              type="number"
              min={5}
              max={350}
              step={5}
              value={amountMl}
              onChange={(e) => setAmountMl(Number(e.target.value) || 0)}
              className="w-full rounded-xl px-3.5 py-2 text-sm soft-surface outline-none"
            />
          </div>
        )}

        {event.type === "temperature" && (
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Температура (°C)
            </label>
            <input
              type="number"
              step="0.1"
              min="34"
              max="42"
              value={temperatureC}
              onChange={(e) => setTemperatureC(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2 text-sm soft-surface outline-none"
            />
          </div>
        )}

        {event.type === "medicine" && (
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Название лекарства"
              value={medicineName}
              onChange={(e) => setMedicineName(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
            />
            <input
              type="text"
              placeholder="Дозировка"
              value={dose}
              onChange={(e) => setDose(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
            />
          </div>
        )}

        {/* Заметка */}
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
            Заметка
          </label>
          <input
            type="text"
            placeholder="Комментарий (необязательно)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
          />
        </div>

        {/* Кнопки */}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={handleDelete}
            className="px-4 py-3 rounded-2xl text-xs font-semibold soft-surface flex items-center justify-center gap-1.5"
            style={{ color: "var(--accent-primary)" }}
          >
            <Trash2 className="w-4 h-4" />
            Удалить
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-3 rounded-2xl text-sm font-semibold text-white flex items-center justify-center gap-1.5"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Check className="w-4 h-4" />
            Сохранить
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
