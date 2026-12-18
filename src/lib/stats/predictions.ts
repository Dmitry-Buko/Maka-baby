import type { CareEvent } from "@/types/baby";
import type { BabyAgeInfo } from "@/lib/guides/ageCalculator";

export interface SleepPrediction {
  state: "sleeping" | "no_data" | "predicted";
  earliestAt?: Date;
  latestAt?: Date;
  idealAt?: Date;
  minutesUntilIdeal?: number;
  urgency?: "upcoming" | "soon" | "now" | "overdue";
}

export interface FeedingPrediction {
  state: "feeding" | "no_data" | "predicted";
  nextAt?: Date;
  averageIntervalMinutes?: number;
  minutesUntil?: number;
  urgency?: "upcoming" | "soon" | "due";
}

/**
 * Прогноз следующего сна на основе последнего пробуждения и возрастного окна бодрствования.
 */
export function predictNextSleep(
  events: CareEvent[],
  age: BabyAgeInfo,
  now: Date
): SleepPrediction {
  const activeSleep = events.find((e) => !e.deletedAt && e.type === "sleep" && e.isActive);
  if (activeSleep) {
    return { state: "sleeping" };
  }

  const lastCompletedSleep = events.find(
    (e) => !e.deletedAt && e.type === "sleep" && !e.isActive && e.endedAt
  );
  if (!lastCompletedSleep?.endedAt) {
    return { state: "no_data" };
  }

  const wakeTimeMs = new Date(lastCompletedSleep.endedAt).getTime();
  const minMs = age.wakeWindowMinMinutes * 60 * 1000;
  const maxMs = age.wakeWindowMaxMinutes * 60 * 1000;
  const idealMs = Math.round(((age.wakeWindowMinMinutes + age.wakeWindowMaxMinutes) / 2) * 60 * 1000);

  const earliestAt = new Date(wakeTimeMs + minMs);
  const latestAt = new Date(wakeTimeMs + maxMs);
  const idealAt = new Date(wakeTimeMs + idealMs);

  const minutesUntilIdeal = Math.round((idealAt.getTime() - now.getTime()) / 60000);
  const minutesUntilEarliest = Math.round((earliestAt.getTime() - now.getTime()) / 60000);
  const minutesUntilLatest = Math.round((latestAt.getTime() - now.getTime()) / 60000);

  let urgency: SleepPrediction["urgency"] = "upcoming";
  if (minutesUntilLatest < 0) {
    urgency = "overdue";
  } else if (minutesUntilEarliest <= 0) {
    urgency = "now";
  } else if (minutesUntilEarliest <= 20) {
    urgency = "soon";
  }

  return {
    state: "predicted",
    earliestAt,
    latestAt,
    idealAt,
    minutesUntilIdeal,
    urgency,
  };
}

/**
 * Прогноз следующего кормления на основе среднего интервала за последние 72 часа
 * (или возрастного ориентира, если записей пока мало).
 */
export function predictNextFeeding(
  events: CareEvent[],
  age: BabyAgeInfo,
  now: Date
): FeedingPrediction {
  const activeFeeding = events.find((e) => !e.deletedAt && e.type === "feeding" && e.isActive);
  if (activeFeeding) {
    return { state: "feeding" };
  }

  const feedings = events
    .filter((e) => !e.deletedAt && e.type === "feeding")
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  if (feedings.length === 0) {
    return { state: "no_data" };
  }

  const defaultInterval =
    age.totalDays < 30 ? 150 : age.totalDays < 120 ? 180 : 210;

  // Считаем интервалы за последние 72 часа (исключая аномальные < 45 мин и > 6 ч)
  const cutoffMs = now.getTime() - 72 * 60 * 60 * 1000;
  const recent = feedings.filter((f) => new Date(f.startedAt).getTime() >= cutoffMs);
  const intervals: number[] = [];
  for (let i = 0; i < recent.length - 1; i++) {
    const diffMin =
      (new Date(recent[i].startedAt).getTime() - new Date(recent[i + 1].startedAt).getTime()) /
      60000;
    if (diffMin >= 45 && diffMin <= 360) {
      intervals.push(diffMin);
    }
  }

  const averageIntervalMinutes =
    intervals.length >= 2
      ? Math.round(
          Math.min(
            270,
            Math.max(
              90,
              intervals.reduce((acc, v) => acc + v, 0) / intervals.length
            )
          )
        )
      : defaultInterval;

  const lastStartMs = new Date(feedings[0].startedAt).getTime();
  const nextAt = new Date(lastStartMs + averageIntervalMinutes * 60 * 1000);
  const minutesUntil = Math.round((nextAt.getTime() - now.getTime()) / 60000);

  const urgency: FeedingPrediction["urgency"] =
    minutesUntil <= 0 ? "due" : minutesUntil <= 20 ? "soon" : "upcoming";

  return {
    state: "predicted",
    nextAt,
    averageIntervalMinutes,
    minutesUntil,
    urgency,
  };
}
