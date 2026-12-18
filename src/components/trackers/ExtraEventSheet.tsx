"use client";

import React, { useState } from "react";
import { Bath, Footprints, Pill, Thermometer, FileText, Droplet } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EventTimePicker } from "@/components/trackers/EventTimePicker";
import { fromDateTimeLocalValue } from "@/lib/formatters/datetimeLocal";
import { logCareEvent } from "@/lib/db/actions";
import type { CareEventType } from "@/types/baby";

interface ExtraEventSheetProps {
  open: boolean;
  onClose: () => void;
  babyId: string;
  familyId: string;
  authorName?: string;
}

const EXTRA_OPTIONS: Array<{
  type: CareEventType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: "vitamin", label: "Витамин D3", icon: Pill },
  { type: "pumping", label: "Сцеживание", icon: Droplet },
  { type: "bath", label: "Купание", icon: Bath },
  { type: "walk", label: "Прогулка", icon: Footprints },
  { type: "temperature", label: "Температура", icon: Thermometer },
  { type: "note", label: "Заметка", icon: FileText },
];

export function ExtraEventSheet({
  open,
  onClose,
  babyId,
  familyId,
  authorName,
}: ExtraEventSheetProps) {
  const [selected, setSelected] = useState<CareEventType>("vitamin");
  const [amountMl, setAmountMl] = useState(60);
  const [temperatureC, setTemperatureC] = useState("36.6");
  const [customTime, setCustomTime] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const metadata =
        selected === "pumping"
          ? { side: "both" as const, amountMl }
          : selected === "temperature"
          ? { temperatureC: Number(temperatureC.replace(",", ".")) || 36.6 }
          : selected === "vitamin"
          ? { vitaminName: "Витамин D3" }
          : {};

      const whenIso = fromDateTimeLocalValue(customTime) ?? new Date().toISOString();
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: selected,
        startedAt: whenIso,
        endedAt: whenIso,
        isActive: false,
        metadata,
        notes,
      });
      setCustomTime("");
      setNotes("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Другое событие">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {EXTRA_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = selected === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => setSelected(opt.type)}
                className="py-3 px-2 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: active ? "var(--accent-extra)" : "var(--accent-extra-soft)",
                  color: active ? "#fff" : "var(--accent-extra)",
                }}
              >
                <Icon className="w-5 h-5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {selected === "pumping" && (
          <div>
            <div className="flex justify-between text-sm font-medium mb-1">
              <span>Объём сцеженного</span>
              <span>{amountMl} мл</span>
            </div>
            <input
              type="range"
              min={10}
              max={220}
              step={10}
              value={amountMl}
              onChange={(e) => setAmountMl(Number(e.target.value))}
              className="w-full accent-[#b5835a]"
            />
          </div>
        )}

        {selected === "temperature" && (
          <div>
            <label className="block text-sm font-medium mb-1">Температура (°C)</label>
            <input
              type="number"
              step="0.1"
              min="34"
              max="42"
              value={temperatureC}
              onChange={(e) => setTemperatureC(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-base soft-surface outline-none"
            />
          </div>
        )}

        <EventTimePicker value={customTime} onChange={setCustomTime} />

        <input
          type="text"
          placeholder="Комментарий или заметка..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
        />

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="w-full py-3.5 rounded-2xl text-white font-semibold"
          style={{ backgroundColor: "var(--accent-extra)" }}
        >
          Сохранить запись
        </button>
      </div>
    </BottomSheet>
  );
}
