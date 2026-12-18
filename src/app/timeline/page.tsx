"use client";

import React, { useMemo, useState } from "react";
import { format, isSameDay, addDays, subDays } from "date-fns";
import { ru } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { deleteCareEvent } from "@/lib/db/actions";
import { EditEventSheet } from "@/components/trackers/EditEventSheet";
import {
  formatClockTime,
  formatEventSubtitle,
  formatEventTitle,
} from "@/lib/formatters/eventFormatter";
import type { CareEvent, CareEventType } from "@/types/baby";

const FILTERS: Array<{ value: CareEventType | "all"; label: string }> = [
  { value: "all", label: "Все" },
  { value: "feeding", label: "Кормление" },
  { value: "diaper", label: "Подгузник" },
  { value: "sleep", label: "Сон" },
  { value: "vitamin", label: "Витамин D" },
  { value: "pumping", label: "Сцеживание" },
  { value: "bath", label: "Купание" },
  { value: "walk", label: "Прогулка" },
  { value: "temperature", label: "Температура" },
  { value: "medicine", label: "Лекарства" },
  { value: "note", label: "Заметки" },
];

export default function TimelinePage() {
  const { events, nowTick } = useApp();
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [filter, setFilter] = useState<CareEventType | "all">("all");
  const [editingEvent, setEditingEvent] = useState<CareEvent | null>(null);

  const dayEvents = useMemo(() => {
    return events.filter((e) => {
      if (!isSameDay(new Date(e.startedAt), selectedDate)) return false;
      if (filter !== "all" && e.type !== filter) return false;
      return true;
    });
  }, [events, selectedDate, filter]);

  const isToday = isSameDay(selectedDate, nowTick);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Лента дня</h1>
        <div className="flex items-center gap-1.5 card-surface rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => subDays(d, 1))}
            aria-label="Предыдущий день"
            className="p-2 rounded-xl hover:opacity-80"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold px-2 min-w-[96px] text-center">
            {isToday ? "Сегодня" : format(selectedDate, "d MMM", { locale: ru })}
          </span>
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDays(d, 1))}
            disabled={isToday}
            aria-label="Следующий день"
            className="p-2 rounded-xl disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => {
          const active = filter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className="px-3.5 py-2 rounded-2xl text-xs font-semibold shrink-0 transition-all"
              style={{
                backgroundColor: active ? "var(--accent-primary)" : "var(--bg-surface)",
                color: active ? "#fff" : "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <section className="card-surface rounded-3xl p-4">
        {dayEvents.length === 0 ? (
          <div className="py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            За выбранный день записей нет.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {dayEvents.map((ev) => (
              <div key={ev.id} className="py-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEvent(ev)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <div
                    className="text-xs font-bold px-2.5 py-1.5 rounded-xl soft-surface shrink-0"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {formatClockTime(ev.startedAt)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{formatEventTitle(ev)}</div>
                    <div className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                      {formatEventSubtitle(ev, nowTick) || "Записано"}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingEvent(ev)}
                    aria-label="Редактировать запись"
                    className="p-2 rounded-xl soft-surface hover:opacity-80"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCareEvent(ev.id)}
                    aria-label="Удалить запись"
                    className="p-2 rounded-xl soft-surface hover:opacity-80"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <EditEventSheet event={editingEvent} onClose={() => setEditingEvent(null)} />
    </div>
  );
}
