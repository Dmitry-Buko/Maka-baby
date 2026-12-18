export interface EvaluableReminder {
  type: "feeding" | "vitamin" | "sleep" | "diaper" | "custom";
  intervalMinutes: number | null;
  dailyTime: string | null; // "HH:MM"
  lastSentAt: string | null;
}

/**
 * Возвращает текущие дату (YYYY-MM-DD) и минуты от начала суток в указанном часовом поясе.
 */
export function getLocalTimeParts(now: Date, timeZone: string): { dateKey: string; minutesOfDay: number } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const dateKey = `${get("year")}-${get("month")}-${get("day")}`;
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  return { dateKey, minutesOfDay: hour * 60 + minute };
}

/**
 * Определяет, пора ли отправлять напоминание прямо сейчас.
 * - Для `dailyTime`: срабатывает в окно [target, target + windowMinutes), если сегодня ещё не отправлялось.
 * - Для `intervalMinutes`: срабатывает, если с последнего соответствующего события и с последней отправки прошло >= intervalMinutes.
 */
export function isReminderDue(params: {
  reminder: EvaluableReminder;
  now: Date;
  lastEventAtIso: string | null;
  timeZone?: string;
  dailyWindowMinutes?: number;
}): boolean {
  const { reminder, now, lastEventAtIso, timeZone = "Europe/Moscow", dailyWindowMinutes = 15 } = params;

  if (reminder.dailyTime) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(reminder.dailyTime.trim());
    if (!match) return false;
    const targetMinutes = Number(match[1]) * 60 + Number(match[2]);
    const current = getLocalTimeParts(now, timeZone);

    // Уже отправляли сегодня?
    if (reminder.lastSentAt) {
      const sentLocal = getLocalTimeParts(new Date(reminder.lastSentAt), timeZone);
      if (sentLocal.dateKey === current.dateKey) return false;
    }

    const diff = current.minutesOfDay - targetMinutes;
    return diff >= 0 && diff < dailyWindowMinutes;
  }

  if (reminder.intervalMinutes && reminder.intervalMinutes > 0) {
    const intervalMs = reminder.intervalMinutes * 60 * 1000;
    const nowMs = now.getTime();

    if (reminder.lastSentAt) {
      const sinceSent = nowMs - new Date(reminder.lastSentAt).getTime();
      if (sinceSent < intervalMs) return false;
    }

    if (lastEventAtIso) {
      const sinceEvent = nowMs - new Date(lastEventAtIso).getTime();
      return sinceEvent >= intervalMs;
    }

    // Если событий данного типа ещё не было — срабатываем только если давно не отправляли
    return !reminder.lastSentAt || nowMs - new Date(reminder.lastSentAt).getTime() >= intervalMs;
  }

  return false;
}
