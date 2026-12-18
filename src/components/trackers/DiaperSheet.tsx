"use client";

import React, { useState } from "react";
import { Droplets, Sparkles, Check } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EventTimePicker } from "@/components/trackers/EventTimePicker";
import { fromDateTimeLocalValue } from "@/lib/formatters/datetimeLocal";
import { logCareEvent } from "@/lib/db/actions";
import type { DiaperKind } from "@/types/baby";

interface DiaperSheetProps {
  open: boolean;
  onClose: () => void;
  babyId: string;
  familyId: string;
  authorName?: string;
}

export function DiaperSheet({
  open,
  onClose,
  babyId,
  familyId,
  authorName,
}: DiaperSheetProps) {
  const [kind, setKind] = useState<DiaperKind>("wet");
  const [rashCream, setRashCream] = useState(false);
  const [customTime, setCustomTime] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async (selectedKind: DiaperKind = kind) => {
    setSaving(true);
    try {
      const whenIso = fromDateTimeLocalValue(customTime) ?? new Date().toISOString();
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: "diaper",
        startedAt: whenIso,
        endedAt: whenIso,
        isActive: false,
        metadata: { kind: selectedKind, rashCream },
        notes,
      });
      setRashCream(false);
      setCustomTime("");
      setNotes("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Смена подгузника">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { value: "wet", label: "Мокрый", hint: "Пописал" },
              { value: "dirty", label: "Грязный", hint: "Покакал" },
              { value: "both", label: "Оба", hint: "Смешанный" },
            ] as const
          ).map((opt) => {
            const active = kind === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setKind(opt.value)}
                className="py-4 px-2 rounded-2xl flex flex-col items-center gap-1 transition-all"
                style={{
                  backgroundColor: active ? "var(--accent-diaper)" : "var(--accent-diaper-soft)",
                  color: active ? "#fff" : "var(--accent-diaper)",
                }}
              >
                <Droplets className="w-5 h-5" />
                <span className="text-sm font-semibold">{opt.label}</span>
                <span className="text-[11px] opacity-80">{opt.hint}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setRashCream((v) => !v)}
          className="w-full py-3 px-4 rounded-2xl flex items-center justify-between text-sm font-medium soft-surface"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: "var(--accent-diaper)" }} />
            Нанесли крем под подгузник
          </span>
          <span
            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs"
            style={{
              backgroundColor: rashCream ? "var(--accent-diaper)" : "var(--border-subtle)",
            }}
          >
            {rashCream && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>

        <EventTimePicker value={customTime} onChange={setCustomTime} />

        <input
          type="text"
          placeholder="Заметка (цвет, консистенция и т.д.)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
        />

        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(kind)}
          className="w-full py-3.5 rounded-2xl text-white font-semibold flex items-center justify-center gap-2"
          style={{ backgroundColor: "var(--accent-diaper)" }}
        >
          <Check className="w-5 h-5" />
          Записать подгузник
        </button>
      </div>
    </BottomSheet>
  );
}
