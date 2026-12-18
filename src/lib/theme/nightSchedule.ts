/**
 * Определяет, попадает ли текущее время в интервал ночного режима [startHour, endHour).
 * Поддерживает переход через полночь (например, 22 -> 7) и дневные интервалы (например, 13 -> 15).
 */
export function isNightScheduleActive(
  now: Date,
  startHour = 22,
  endHour = 7
): boolean {
  const hour = now.getHours();
  if (startHour === endHour) return false;
  if (startHour > endHour) {
    // Например, 22:00 .. 07:00
    return hour >= startHour || hour < endHour;
  }
  // Например, 01:00 .. 06:00
  return hour >= startHour && hour < endHour;
}
