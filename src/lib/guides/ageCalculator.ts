import { differenceInCalendarDays, differenceInMonths, differenceInWeeks } from "date-fns";

export interface BabyAgeInfo {
  totalDays: number;
  totalWeeks: number;
  months: number;
  remainingDaysAfterMonths: number;
  weekNumber: number; // 1-based week of life
  label: string;
  shortLabel: string;
  wakeWindowMinMinutes: number;
  wakeWindowMaxMinutes: number;
}

function pluralizeRu(n: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(n) % 10;
  const mod100 = Math.abs(n) % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

export function getWakeWindowForDays(totalDays: number): { min: number; max: number } {
  if (totalDays <= 14) return { min: 40, max: 60 };
  if (totalDays <= 30) return { min: 45, max: 65 };
  if (totalDays <= 60) return { min: 60, max: 85 };
  if (totalDays <= 90) return { min: 75, max: 105 };
  if (totalDays <= 120) return { min: 90, max: 120 };
  if (totalDays <= 150) return { min: 110, max: 140 };
  if (totalDays <= 180) return { min: 120, max: 165 };
  if (totalDays <= 240) return { min: 150, max: 195 };
  if (totalDays <= 300) return { min: 180, max: 225 };
  return { min: 210, max: 270 };
}

export function calculateBabyAge(birthDateIso: string, now: Date = new Date()): BabyAgeInfo {
  const birth = new Date(birthDateIso);
  const rawDays = differenceInCalendarDays(now, birth);
  const totalDays = Math.max(0, rawDays);
  const totalWeeks = Math.max(0, differenceInWeeks(now, birth));
  const weekNumber = Math.floor(totalDays / 7) + 1;

  const months = Math.max(0, differenceInMonths(now, birth));
  const monthAnchor = new Date(birth);
  monthAnchor.setMonth(monthAnchor.getMonth() + months);
  const remainingDaysAfterMonths = Math.max(0, differenceInCalendarDays(now, monthAnchor));

  let label: string;
  let shortLabel: string;

  if (totalDays === 0) {
    label = "День рождения! 1-й день жизни";
    shortLabel = "1-й день";
  } else if (totalDays < 14) {
    label = `${pluralizeRu(totalDays, "день", "дня", "дней")} со дня рождения`;
    shortLabel = pluralizeRu(totalDays, "день", "дня", "дней");
  } else if (months < 1) {
    const remDays = totalDays % 7;
    label =
      remDays > 0
        ? `${pluralizeRu(totalWeeks, "неделя", "недели", "недель")} и ${pluralizeRu(remDays, "день", "дня", "дней")}`
        : `${pluralizeRu(totalWeeks, "неделя", "недели", "недель")} (${pluralizeRu(totalDays, "день", "дня", "дней")})`;
    shortLabel = `${totalWeeks} нед. ${remDays > 0 ? `${remDays} дн.` : ""}`.trim();
  } else {
    label =
      remainingDaysAfterMonths > 0
        ? `${pluralizeRu(months, "месяц", "месяца", "месяцев")} и ${pluralizeRu(remainingDaysAfterMonths, "день", "дня", "дней")}`
        : pluralizeRu(months, "месяц", "месяца", "месяцев");
    shortLabel = `${months} мес. ${remainingDaysAfterMonths > 0 ? `${remainingDaysAfterMonths} дн.` : ""}`.trim();
  }

  const wake = getWakeWindowForDays(totalDays);

  return {
    totalDays,
    totalWeeks,
    months,
    remainingDaysAfterMonths,
    weekNumber,
    label,
    shortLabel,
    wakeWindowMinMinutes: wake.min,
    wakeWindowMaxMinutes: wake.max,
  };
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} мин`;
  if (m === 0) return `${h} ч`;
  return `${h} ч ${m} мин`;
}
