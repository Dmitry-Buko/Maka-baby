"use client";

import React, { useState } from "react";
import { Moon, Play, Clock } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { EventTimePicker } from "@/components/trackers/EventTimePicker";
import { fromDateTimeLocalValue } from "@/lib/formatters/datetimeLocal";
import { logCareEvent } from "@/lib/db/actions";
import type { SleepMetadata } from "@/types/baby";

interface SleepSheetProps {
  open: boolean;
  onClose: () => void;
  babyId: string;
  familyId: string;
  authorName?: string;
}

export function SleepSheet({
  open,
  onClose,
  babyId,
  familyId,
  authorName,
}: SleepSheetProps) {
  const [location, setLocation] = useState<SleepMetadata["location"]>("crib");
  const [manualDuration, setManualDuration] = useState(45);
  const [customEndTime, setCustomEndTime] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleStartSleep = async () => {
    setSaving(true);
    try {
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: "sleep",
        isActive: true,
        metadata: { location },
        notes,
      });
      setNotes("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleLogPastSleep = async () => {
    setSaving(true);
    try {
      const customEndIso = fromDateTimeLocalValue(customEndTime);
      const end = customEndIso ? new Date(customEndIso) : new Date();
      const start = new Date(end.getTime() - manualDuration * 60 * 1000);
      await logCareEvent({
        babyId,
        familyId,
        authorName,
        type: "sleep",
        startedAt: start.toISOString(),
        endedAt: end.toISOString(),
        isActive: false,
        metadata: { location },
        notes,
      });
      setNotes("");
      setCustomEndTime("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Сон малыша">
      <div className="space-y-4">
        <div>
          <div className="text-xs font-medium mb-2" style={{ color: "var(--text-secondary)" }}>
            Где спит?
          </div>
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
                onClick={() => setLocation(opt.value)}
                className="py-2.5 rounded-xl text-sm font-medium"
                style={{
                  backgroundColor:
                    location === opt.value ? "var(--accent-sleep-soft)" : "var(--bg-surface-soft)",
                  color:
                    location === opt.value ? "var(--accent-sleep)" : "var(--text-secondary)",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleStartSleep}
          className="w-full py-4 rounded-2xl text-white font-semibold flex items-center justify-center gap-2 transition-transform active:scale-95"
          style={{ backgroundColor: "var(--accent-sleep)" }}
        >
          <Play className="w-5 h-5" />
          Малыш уснул — запустить таймер
        </button>

        <div className="pt-3 border-t" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
              <Clock className="w-3.5 h-3.5" />
              Записать завершённый сон: {manualDuration} мин
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={240}
            step={15}
            value={manualDuration}
            onChange={(e) => setManualDuration(Number(e.target.value))}
            className="w-full accent-[#6d7eb8] mb-3"
          />
          <div className="mb-3">
            <EventTimePicker
              value={customEndTime}
              onChange={setCustomEndTime}
              label="Проснулся"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleLogPastSleep}
            className="w-full py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 soft-surface"
          >
            <Moon className="w-4 h-4" style={{ color: "var(--accent-sleep)" }} />
            Добавить сон ({manualDuration} мин)
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
