import { describe, expect, it } from "vitest";
import { calculateBabyAge, formatDurationMinutes } from "@/lib/guides/ageCalculator";
import { getDevelopmentGuideForDay } from "@/lib/guides/developmentData";
import {
  computeDailySummary,
  getLastBreastSide,
  getMinutesSinceLastWake,
} from "@/lib/stats/statsCalculator";
import { estimateWhoPercentileLabel, getWhoCurve } from "@/lib/health/whoStandards";
import { BABY_TEETH_CATALOG, DEFAULT_VACCINE_SCHEDULE } from "@/lib/health/healthCatalog";
import { shouldDiscardStaleQueueItem } from "@/lib/sync/syncEngine";
import { isReminderDue } from "@/lib/reminders/dueEvaluator";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "@/lib/formatters/datetimeLocal";
import { predictNextFeeding, predictNextSleep } from "@/lib/stats/predictions";
import { isNightScheduleActive } from "@/lib/theme/nightSchedule";
import type { CareEvent } from "@/types/baby";

describe("ageCalculator & developmentData", () => {
  it("calculates newborn age in days and appropriate wake window", () => {
    const birth = "2026-12-01T09:00:00.000Z";
    const now = new Date("2026-12-11T12:00:00.000Z");
    const age = calculateBabyAge(birth, now);

    expect(age.totalDays).toBe(10);
    expect(age.wakeWindowMinMinutes).toBe(40);
    expect(age.wakeWindowMaxMinutes).toBe(60);
    expect(age.label).toContain("10 дней");
  });

  it("calculates months and remaining days for older infants", () => {
    const birth = "2026-09-01T09:00:00.000Z";
    const now = new Date("2026-12-14T12:00:00.000Z");
    const age = calculateBabyAge(birth, now);

    expect(age.months).toBe(3);
    expect(age.remainingDaysAfterMonths).toBe(13);
    expect(age.wakeWindowMinMinutes).toBeGreaterThanOrEqual(75);
  });

  it("returns growth spurt guide for 2nd week of life", () => {
    const guide = getDevelopmentGuideForDay(12);
    expect(guide.id).toBe("week-2");
    expect(guide.isGrowthSpurt).toBe(true);
    expect(guide.activityOfTheDay.title.length).toBeGreaterThan(0);
    expect(guide.momCareTip.length).toBeGreaterThan(0);
  });

  it("formats durations clearly", () => {
    expect(formatDurationMinutes(45)).toBe("45 мин");
    expect(formatDurationMinutes(120)).toBe("2 ч");
    expect(formatDurationMinutes(135)).toBe("2 ч 15 мин");
  });
});

describe("statsCalculator", () => {
  const baseDate = new Date("2026-12-14T14:00:00.000Z");
  const events: CareEvent[] = [
    {
      id: "1",
      familyId: "fam-1",
      babyId: "baby-1",
      type: "feeding",
      startedAt: "2026-12-14T08:00:00.000Z",
      endedAt: "2026-12-14T08:20:00.000Z",
      isActive: false,
      metadata: { method: "breast", side: "left" },
      updatedAt: "2026-12-14T08:20:00.000Z",
    },
    {
      id: "2",
      familyId: "fam-1",
      babyId: "baby-1",
      type: "feeding",
      startedAt: "2026-12-14T11:00:00.000Z",
      endedAt: "2026-12-14T11:15:00.000Z",
      isActive: false,
      metadata: { method: "bottle", bottleContent: "breast_milk", amountMl: 90 },
      updatedAt: "2026-12-14T11:15:00.000Z",
    },
    {
      id: "3",
      familyId: "fam-1",
      babyId: "baby-1",
      type: "diaper",
      startedAt: "2026-12-14T09:00:00.000Z",
      endedAt: "2026-12-14T09:00:00.000Z",
      isActive: false,
      metadata: { kind: "both" },
      updatedAt: "2026-12-14T09:00:00.000Z",
    },
    {
      id: "4",
      familyId: "fam-1",
      babyId: "baby-1",
      type: "sleep",
      startedAt: "2026-12-14T12:00:00.000Z",
      endedAt: "2026-12-14T13:15:00.000Z",
      isActive: false,
      metadata: { location: "crib" },
      updatedAt: "2026-12-14T13:15:00.000Z",
    },
  ];

  it("remembers last breast side accurately", () => {
    const last = getLastBreastSide(events);
    expect(last.side).toBe("left");
  });

  it("computes minutes awake since last sleep", () => {
    const wake = getMinutesSinceLastWake(events, baseDate);
    expect(wake.isSleeping).toBe(false);
    expect(wake.minutesAwake).toBe(45);
  });

  it("aggregates daily summary correctly", () => {
    const summary = computeDailySummary(events, baseDate, baseDate);
    expect(summary.feedingsCount).toBe(2);
    expect(summary.feedingMinutes).toBe(35);
    expect(summary.bottleMl).toBe(90);
    expect(summary.diapersCount).toBe(1);
    expect(summary.wetDiapers).toBe(1);
    expect(summary.dirtyDiapers).toBe(1);
    expect(summary.sleepMinutes).toBe(75);
    expect(summary.sleepSessions).toBe(1);
  });
});

describe("WHO growth standards & health catalog", () => {
  it("provides 13 monthly WHO points (0..12 months) for boys and girls", () => {
    expect(getWhoCurve("weightKg", "boy")).toHaveLength(13);
    expect(getWhoCurve("heightCm", "girl")).toHaveLength(13);
    expect(getWhoCurve("headCm", "boy")).toHaveLength(13);
  });

  it("classifies median weight within normal 15-85 percentile band", () => {
    const label = estimateWhoPercentileLabel("weightKg", "boy", 3, 6.4);
    expect(label).toContain("15–85");
  });

  it("has complete 20 baby teeth and default vaccine schedule", () => {
    expect(BABY_TEETH_CATALOG).toHaveLength(20);
    expect(DEFAULT_VACCINE_SCHEDULE.length).toBeGreaterThanOrEqual(10);
  });

  it("discards stale sync queue items belonging to a different familyId", () => {
    expect(shouldDiscardStaleQueueItem("old-family", "new-family")).toBe(true);
    expect(shouldDiscardStaleQueueItem("same-family", "same-family")).toBe(false);
    expect(shouldDiscardStaleQueueItem(undefined, "new-family")).toBe(false);
  });

  it("evaluates daily-time and interval reminders accurately", () => {
    // 09:35 Europe/Moscow = 06:35 UTC
    const now = new Date("2026-12-18T06:35:00.000Z");
    expect(
      isReminderDue({
        reminder: { type: "vitamin", intervalMinutes: null, dailyTime: "09:30", lastSentAt: null },
        now,
        lastEventAtIso: null,
        timeZone: "Europe/Moscow",
      })
    ).toBe(true);

    // Already sent today -> should not fire again
    expect(
      isReminderDue({
        reminder: {
          type: "vitamin",
          intervalMinutes: null,
          dailyTime: "09:30",
          lastSentAt: "2026-12-18T06:31:00.000Z",
        },
        now,
        lastEventAtIso: null,
        timeZone: "Europe/Moscow",
      })
    ).toBe(false);

    // Interval 180 min: last feeding 200 min ago -> due
    expect(
      isReminderDue({
        reminder: { type: "feeding", intervalMinutes: 180, dailyTime: null, lastSentAt: null },
        now,
        lastEventAtIso: new Date(now.getTime() - 200 * 60 * 1000).toISOString(),
      })
    ).toBe(true);

    // Interval 180 min: last feeding 60 min ago -> not due
    expect(
      isReminderDue({
        reminder: { type: "feeding", intervalMinutes: 180, dailyTime: null, lastSentAt: null },
        now,
        lastEventAtIso: new Date(now.getTime() - 60 * 60 * 1000).toISOString(),
      })
    ).toBe(false);
  });

  it("round-trips datetime-local formatting cleanly", () => {
    const sample = new Date(2026, 11, 18, 14, 30, 0, 0);
    const formatted = toDateTimeLocalValue(sample);
    expect(formatted).toBe("2026-12-18T14:30");
    const parsed = fromDateTimeLocalValue(formatted);
    expect(parsed).not.toBeNull();
    expect(new Date(parsed!).getHours()).toBe(14);
    expect(new Date(parsed!).getMinutes()).toBe(30);
  });

  it("predicts next sleep window and feeding interval accurately", () => {
    const now = new Date("2026-12-18T12:00:00.000Z");
    const age = calculateBabyAge("2026-11-18T09:00:00.000Z", now); // 30 days
    const events: CareEvent[] = [
      {
        id: "s1",
        familyId: "f1",
        babyId: "b1",
        type: "sleep",
        startedAt: "2026-12-18T10:30:00.000Z",
        endedAt: "2026-12-18T11:30:00.000Z",
        isActive: false,
        metadata: {},
        updatedAt: now.toISOString(),
      },
      {
        id: "f1",
        familyId: "f1",
        babyId: "b1",
        type: "feeding",
        startedAt: "2026-12-18T11:00:00.000Z",
        endedAt: "2026-12-18T11:15:00.000Z",
        isActive: false,
        metadata: { method: "breast", side: "left" },
        updatedAt: now.toISOString(),
      },
      {
        id: "f2",
        familyId: "f1",
        babyId: "b1",
        type: "feeding",
        startedAt: "2026-12-18T08:00:00.000Z",
        endedAt: "2026-12-18T08:15:00.000Z",
        isActive: false,
        metadata: { method: "breast", side: "right" },
        updatedAt: now.toISOString(),
      },
      {
        id: "f3",
        familyId: "f1",
        babyId: "b1",
        type: "feeding",
        startedAt: "2026-12-18T05:00:00.000Z",
        endedAt: "2026-12-18T05:15:00.000Z",
        isActive: false,
        metadata: { method: "breast", side: "left" },
        updatedAt: now.toISOString(),
      },
    ];

    const sleepPred = predictNextSleep(events, age, now);
    expect(sleepPred.state).toBe("predicted");
    expect(sleepPred.earliestAt).toBeDefined();
    expect(sleepPred.latestAt).toBeDefined();

    const feedPred = predictNextFeeding(events, age, now);
    expect(feedPred.state).toBe("predicted");
    expect(feedPred.averageIntervalMinutes).toBe(180);
    expect(feedPred.minutesUntil).toBe(120);
  });

  it("evaluates overnight and daytime auto-night schedule ranges", () => {
    expect(isNightScheduleActive(new Date(2026, 11, 18, 23, 15), 22, 7)).toBe(true);
    expect(isNightScheduleActive(new Date(2026, 11, 18, 3, 30), 22, 7)).toBe(true);
    expect(isNightScheduleActive(new Date(2026, 11, 18, 14, 0), 22, 7)).toBe(false);
    expect(isNightScheduleActive(new Date(2026, 11, 18, 7, 0), 22, 7)).toBe(false);
  });
});
