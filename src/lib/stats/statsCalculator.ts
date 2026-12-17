import { differenceInMinutes, format, isSameDay, subDays } from "date-fns";
import { ru } from "date-fns/locale";
import type { BreastSide, CareEvent } from "@/types/baby";

export interface DailySummary {
  dateKey: string;
  dayLabel: string;
  feedingsCount: number;
  feedingMinutes: number;
  bottleMl: number;
  diapersCount: number;
  wetDiapers: number;
  dirtyDiapers: number;
  sleepMinutes: number;
  sleepSessions: number;
}

export function getEventDurationMinutes(event: CareEvent, now: Date = new Date()): number {
  const start = new Date(event.startedAt);
  const end = event.endedAt ? new Date(event.endedAt) : event.isActive ? now : start;
  return Math.max(0, differenceInMinutes(end, start));
}

export function getLastBreastSide(events: CareEvent[]): {
  side: BreastSide | null;
  startedAt: string | null;
} {
  const breastFeedings = events
    .filter((e) => !e.deletedAt && e.type === "feeding" && e.metadata.method === "breast" && e.metadata.side)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  if (breastFeedings.length === 0) {
    return { side: null, startedAt: null };
  }
  return {
    side: breastFeedings[0].metadata.side ?? null,
    startedAt: breastFeedings[0].startedAt,
  };
}

export function getMinutesSinceLastWake(events: CareEvent[], now: Date = new Date()): {
  isSleeping: boolean;
  minutesAwake: number | null;
  lastSleepEndedAt: string | null;
} {
  const sleeps = events
    .filter((e) => !e.deletedAt && e.type === "sleep")
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  const activeSleep = sleeps.find((s) => s.isActive && !s.endedAt);
  if (activeSleep) {
    return { isSleeping: true, minutesAwake: null, lastSleepEndedAt: null };
  }

  const finishedSleeps = sleeps
    .filter((s) => Boolean(s.endedAt))
    .sort((a, b) => new Date(b.endedAt!).getTime() - new Date(a.endedAt!).getTime());

  if (finishedSleeps.length === 0) {
    return { isSleeping: false, minutesAwake: null, lastSleepEndedAt: null };
  }

  const lastEnded = finishedSleeps[0].endedAt!;
  return {
    isSleeping: false,
    minutesAwake: Math.max(0, differenceInMinutes(now, new Date(lastEnded))),
    lastSleepEndedAt: lastEnded,
  };
}

export function computeDailySummary(
  events: CareEvent[],
  targetDate: Date,
  now: Date = new Date()
): DailySummary {
  const activeEvents = events.filter(
    (e) => !e.deletedAt && isSameDay(new Date(e.startedAt), targetDate)
  );

  let feedingsCount = 0;
  let feedingMinutes = 0;
  let bottleMl = 0;
  let diapersCount = 0;
  let wetDiapers = 0;
  let dirtyDiapers = 0;
  let sleepMinutes = 0;
  let sleepSessions = 0;

  for (const ev of activeEvents) {
    if (ev.type === "feeding") {
      feedingsCount += 1;
      feedingMinutes += getEventDurationMinutes(ev, now);
      if (ev.metadata.amountMl) {
        bottleMl += ev.metadata.amountMl;
      }
    } else if (ev.type === "diaper") {
      diapersCount += 1;
      if (ev.metadata.kind === "wet") wetDiapers += 1;
      else if (ev.metadata.kind === "dirty") dirtyDiapers += 1;
      else if (ev.metadata.kind === "both") {
        wetDiapers += 1;
        dirtyDiapers += 1;
      }
    } else if (ev.type === "sleep") {
      sleepSessions += 1;
      sleepMinutes += getEventDurationMinutes(ev, now);
    }
  }

  return {
    dateKey: format(targetDate, "yyyy-MM-dd"),
    dayLabel: format(targetDate, "EEEEEE", { locale: ru }),
    feedingsCount,
    feedingMinutes,
    bottleMl,
    diapersCount,
    wetDiapers,
    dirtyDiapers,
    sleepMinutes,
    sleepSessions,
  };
}

export function computeLast7DaysSummaries(
  events: CareEvent[],
  now: Date = new Date()
): DailySummary[] {
  const result: DailySummary[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = subDays(now, i);
    result.push(computeDailySummary(events, day, now));
  }
  return result;
}
