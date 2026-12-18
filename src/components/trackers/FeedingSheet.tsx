"use client";

import React, { useState } from "react";
import { Play, Milk, Check } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EventTimePicker } from "@/components/trackers/EventTimePicker";
import { fromDateTimeLocalValue } from "@/lib/formatters/datetimeLocal";
import { logCareEvent } from "@/lib/db/actions";
import type { BottleContent, BreastSide, FeedingMethod } from "@/types/baby";

interface FeedingSheetProps {
  open: boolean;
  onClose: () => void;
  babyId: string;
  familyId: string;
  authorName?: string;
  lastBreastSide: BreastSide | null;
}

const ML_PRESETS = [30, 60, 90, 120, 150];

export function FeedingSheet({
  open,
  onClose,
  babyId,
  familyId,
  authorName,
  lastBreastSide,
}: FeedingSheetProps) {
  const [method, setMethod] = useState<FeedingMethod>("breast");
  const [bottleContent, setBottleContent] = useState<BottleContent>("breast_milk");
  const [amountMl, setAmountMl] = useState<number>(60);
  const [manualMinutes, setManualMinutes] = useState<number>(15);
  const [customTime, setCustomTime] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const recommendedSide: BreastSide = lastBreastSide === "left" ? "right" : "left";

  const handleStartBreastTimer = async (side: BreastSide) => {
    setSaving(true);
    try {
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: "feeding",
        isActive: true,
        metadata: { method: "breast", side },
        notes,
      });
      setNotes("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickManualBreast = async (side: BreastSide) => {
    setSaving(true);
    try {
      const customIso = fromDateTimeLocalValue(customTime);
      const end = customIso ? new Date(customIso) : new Date();
      const start = new Date(end.getTime() - manualMinutes * 60 * 1000);
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: "feeding",
        startedAt: start.toISOString(),
        endedAt: end.toISOString(),
        isActive: false,
        metadata: { method: "breast", side },
        notes,
      });
      setNotes("");
      setCustomTime("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleLogBottle = async () => {
    setSaving(true);
    try {
      const whenIso = fromDateTimeLocalValue(customTime) ?? new Date().toISOString();
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: "feeding",
        startedAt: whenIso,
        endedAt: whenIso,
        isActive: false,
        metadata: { method: "bottle", bottleContent, amountMl },
        notes,
      });
      setNotes("");
      setCustomTime("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Кормление">
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl soft-surface mb-4">
        <button
          type="button"
          onClick={() => setMethod("breast")}
          className="py-2.5 rounded-xl text-sm font-semibold transition-all"
          style={{
            backgroundColor: method === "breast" ? "var(--bg-surface)" : "transparent",
            color: method === "breast" ? "var(--accent-feeding)" : "var(--text-secondary)",
          }}
        >
          Грудное (ГВ)
        </button>
        <button
          type="button"
          onClick={() => setMethod("bottle")}
          className="py-2.5 rounded-xl text-sm font-semibold transition-all"
          style={{
            backgroundColor: method === "bottle" ? "var(--bg-surface)" : "transparent",
            color: method === "bottle" ? "var(--accent-feeding)" : "var(--text-secondary)",
          }}
        >
          Бутылочка
        </button>
      </div>

      {method === "breast" ? (
        <div className="space-y-4">
          {lastBreastSide && (
            <div
              className="text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between"
              style={{
                backgroundColor: "var(--accent-feeding-soft)",
                color: "var(--accent-feeding)",
              }}
            >
              <span>
                Последний раз:{" "}
                <strong>{lastBreastSide === "left" ? "Левая" : "Правая"}</strong>
              </span>
              <span>
                Сейчас лучше: <strong>{recommendedSide === "left" ? "Левая" : "Правая"}</strong>
              </span>
            </div>
          )}

          <div>
            <div className="text-xs font-medium mb-2" style={{ color: "var(--text-secondary)" }}>
              Запустить таймер сейчас
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { side: "left", label: "Левая грудь" },
                  { side: "right", label: "Правая грудь" },
                ] as const
              ).map((item) => {
                const isRec = lastBreastSide !== null && recommendedSide === item.side;
                return (
                  <button
                    key={item.side}
                    type="button"
                    disabled={saving}
                    onClick={() => handleStartBreastTimer(item.side)}
                    className="py-4 px-3 rounded-2xl font-semibold text-sm flex flex-col items-center gap-1.5 transition-transform active:scale-95"
                    style={{
                      backgroundColor: isRec ? "var(--accent-feeding)" : "var(--accent-feeding-soft)",
                      color: isRec ? "#fff" : "var(--accent-feeding)",
                    }}
                  >
                    <Play className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                Или записать уже завершённое: {manualMinutes} мин
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={manualMinutes}
              onChange={(e) => setManualMinutes(Number(e.target.value))}
              className="w-full accent-[#d97b59] mb-2.5"
            />
            <div className="mb-3">
              <EventTimePicker value={customTime} onChange={setCustomTime} label="Завершено" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleQuickManualBreast("left")}
                className="py-2.5 rounded-xl text-xs font-semibold soft-surface"
              >
                + Левая ({manualMinutes} мин)
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleQuickManualBreast("right")}
                className="py-2.5 rounded-xl text-xs font-semibold soft-surface"
              >
                + Правая ({manualMinutes} мин)
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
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
                className="py-2.5 px-3 rounded-xl text-sm font-medium"
                style={{
                  backgroundColor:
                    bottleContent === opt.value
                      ? "var(--accent-feeding-soft)"
                      : "var(--bg-surface-soft)",
                  color:
                    bottleContent === opt.value ? "var(--accent-feeding)" : "var(--text-secondary)",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Объём</span>
              <span className="text-lg font-bold" style={{ color: "var(--accent-feeding)" }}>
                {amountMl} мл
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 mb-3">
              {ML_PRESETS.map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => setAmountMl(ml)}
                  className="py-2 rounded-xl text-xs font-semibold"
                  style={{
                    backgroundColor:
                      amountMl === ml ? "var(--accent-feeding)" : "var(--bg-surface-soft)",
                    color: amountMl === ml ? "#fff" : "var(--text-primary)",
                  }}
                >
                  {ml}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={10}
              max={240}
              step={10}
              value={amountMl}
              onChange={(e) => setAmountMl(Number(e.target.value))}
              className="w-full accent-[#d97b59]"
            />
          </div>

          <EventTimePicker value={customTime} onChange={setCustomTime} />

          <input
            type="text"
            placeholder="Заметка (необязательно)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
          />

          <button
            type="button"
            disabled={saving}
            onClick={handleLogBottle}
            className="w-full py-3.5 rounded-2xl text-white font-semibold flex items-center justify-center gap-2"
            style={{ backgroundColor: "var(--accent-feeding)" }}
          >
            <Milk className="w-4 h-4" />
            Сохранить ({amountMl} мл)
            <Check className="w-4 h-4" />
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
