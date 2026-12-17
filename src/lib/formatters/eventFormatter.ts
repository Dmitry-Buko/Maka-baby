import { format, formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import type { CareEvent } from "@/types/baby";
import { formatDurationMinutes } from "@/lib/guides/ageCalculator";
import { getEventDurationMinutes } from "@/lib/stats/statsCalculator";

export function formatEventTitle(event: CareEvent): string {
  switch (event.type) {
    case "feeding": {
      if (event.metadata.method === "bottle") {
        const content =
          event.metadata.bottleContent === "formula"
            ? "Смесь"
            : event.metadata.bottleContent === "water"
            ? "Вода"
            : "Сцеженное молоко";
        return `Бутылочка (${content})`;
      }
      const sideLabel =
        event.metadata.side === "left"
          ? "левая грудь"
          : event.metadata.side === "right"
          ? "правая грудь"
          : "обе груди";
      return `ГВ — ${sideLabel}`;
    }
    case "diaper": {
      const kind =
        event.metadata.kind === "wet"
          ? "Мокрый"
          : event.metadata.kind === "dirty"
          ? "Грязный"
          : "Мокрый + грязный";
      return `Подгузник: ${kind}`;
    }
    case "sleep":
      return event.isActive ? "Сон (спит сейчас)" : "Сон";
    case "pumping":
      return "Сцеживание";
    case "vitamin":
      return event.metadata.vitaminName || "Витамин D3";
    case "bath":
      return "Купание";
    case "walk":
      return "Прогулка";
    case "temperature":
      return event.metadata.temperatureC
        ? `Температура: ${event.metadata.temperatureC.toFixed(1)} °C`
        : "Измерение температуры";
    case "medicine":
      return event.metadata.medicineName || "Лекарство";
    case "note":
      return event.metadata.label || "Заметка";
    default:
      return "Событие";
  }
}

export function formatEventSubtitle(event: CareEvent, now: Date = new Date()): string {
  const parts: string[] = [];
  if (event.type === "feeding") {
    if (event.metadata.amountMl) {
      parts.push(`${event.metadata.amountMl} мл`);
    }
    const mins = getEventDurationMinutes(event, now);
    if (mins > 0) parts.push(formatDurationMinutes(mins));
  } else if (event.type === "sleep") {
    const mins = getEventDurationMinutes(event, now);
    parts.push(event.isActive ? `спит ${formatDurationMinutes(mins)}` : formatDurationMinutes(mins));
    if (event.metadata.location) {
      const locMap = {
        crib: "в кроватке",
        arms: "на руках",
        stroller: "в коляске",
        cosleep: "вместе",
      };
      parts.push(locMap[event.metadata.location]);
    }
  } else if (event.type === "diaper") {
    if (event.metadata.rashCream) parts.push("с кремом");
  } else if (event.type === "pumping" && event.metadata.amountMl) {
    parts.push(`${event.metadata.amountMl} мл`);
  }

  if (event.notes) parts.push(event.notes);
  if (event.authorName) parts.push(`• ${event.authorName}`);
  return parts.join(" ");
}

export function formatClockTime(iso: string): string {
  return format(new Date(iso), "HH:mm", { locale: ru });
}

export function formatRelativeTime(iso: string): string {
  return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ru });
}
