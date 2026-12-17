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
});
