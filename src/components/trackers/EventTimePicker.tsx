"use client";

import React from "react";
import { Clock } from "lucide-react";
import { toDateTimeLocalValue } from "@/lib/formatters/datetimeLocal";

interface EventTimePickerProps {
  /** Пустая строка означает «сейчас». Иначе формат datetime-local (YYYY-MM-DDTHH:mm). */
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export function EventTimePicker({
  value,
  onChange,
  label = "Время записи",
}: EventTimePickerProps) {
  const isCustom = value.length > 0;

  const setMinutesAgo = (mins: number) => {
    const d = new Date(Date.now() - mins * 60 * 1000);
    onChange(toDateTimeLocalValue(d));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-xs font-medium flex items-center gap-1.5"
          style={{ color: "var(--text-secondary)" }}
        >
          <Clock className="w-3.5 h-3.5" />
          {label}: <strong>{isCustom ? "указано вручную" : "сейчас"}</strong>
        </span>
        <button
          type="button"
          onClick={() => onChange(isCustom ? "" : toDateTimeLocalValue(new Date()))}
          className="text-xs font-semibold px-2.5 py-1 rounded-lg soft-surface"
          style={{ color: "var(--accent-primary)" }}
        >
          {isCustom ? "Сбросить на «сейчас»" : "Задним числом"}
        </button>
      </div>

      {isCustom && (
        <div className="space-y-2">
          <div className="flex gap-1.5">
            {[
              { mins: 15, text: "-15 мин" },
              { mins: 30, text: "-30 мин" },
              { mins: 60, text: "-1 час" },
            ].map((chip) => (
              <button
                key={chip.mins}
                type="button"
                onClick={() => setMinutesAgo(chip.mins)}
                className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold soft-surface"
                style={{ color: "var(--text-secondary)" }}
              >
                {chip.text}
              </button>
            ))}
          </div>
          <input
            type="datetime-local"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-xl px-3.5 py-2 text-sm soft-surface outline-none"
          />
        </div>
      )}
    </div>
  );
}
