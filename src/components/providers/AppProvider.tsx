"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/dexie";
import { setActiveBabyId, toggleThemeSetting } from "@/lib/db/actions";
import { isNightScheduleActive } from "@/lib/theme/nightSchedule";
import { WhiteNoiseProvider } from "@/components/providers/WhiteNoiseProvider";
import {
  subscribeFamilyRealtime,
  syncFamilyFull,
  type SyncStatus,
} from "@/lib/sync/syncEngine";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  BabyProfile,
  CareEvent,
  FamilySettings,
  Measurement,
  MilestoneRecord,
  ReminderItem,
  SolidFoodRecord,
  ToothRecord,
  VaccinationRecord,
} from "@/types/baby";

interface AppContextValue {
  isReady: boolean;
  babies: BabyProfile[];
  baby: BabyProfile | null;
  switchBaby: (babyId: string) => Promise<void>;
  settings: FamilySettings | null;
  events: CareEvent[];
  reminders: ReminderItem[];
  measurements: Measurement[];
  vaccinations: VaccinationRecord[];
  teeth: ToothRecord[];
  solidFoods: SolidFoodRecord[];
  milestones: MilestoneRecord[];
  syncStatus: SyncStatus;
  lastSyncError: string | null;
  syncNow: () => Promise<void>;
  theme: "day" | "night";
  toggleTheme: () => Promise<void>;
  nowTick: Date;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured() ? "syncing" : "local"
  );
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [manualOverride, setManualOverride] = useState<{
    period: "day" | "night";
    theme: "day" | "night";
  } | null>(null);

  const babies = useLiveQuery(() => db.babies.toArray(), [], undefined);
  const settings = useLiveQuery(
    async () => (await db.settings.get("current")) ?? null,
    [],
    undefined
  );
  const events = useLiveQuery(
    () =>
      db.careEvents
        .orderBy("startedAt")
        .reverse()
        .filter((e) => !e.deletedAt)
        .toArray(),
    [],
    []
  );
  const reminders = useLiveQuery(() => db.reminders.toArray(), [], []);
  const measurements = useLiveQuery(
    () => db.measurements.orderBy("measuredAt").toArray(),
    [],
    []
  );
  const vaccinations = useLiveQuery(() => db.vaccinations.toArray(), [], []);
  const teeth = useLiveQuery(() => db.teeth.toArray(), [], []);
  const solidFoods = useLiveQuery(
    () => db.solidFoods.orderBy("triedAt").reverse().toArray(),
    [],
    []
  );
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], []);

  const isReady = babies !== undefined && settings !== undefined;
  const allBabies = useMemo(() => babies ?? [], [babies]);
  const baby = useMemo(() => {
    if (allBabies.length === 0) return null;
    if (settings?.activeBabyId) {
      const found = allBabies.find((b) => b.id === settings.activeBabyId);
      if (found) return found;
    }
    return allBabies[0];
  }, [allBabies, settings?.activeBabyId]);

  const activeBabyId = baby?.id;
  const filteredEvents = useMemo(
    () => (activeBabyId ? (events ?? []).filter((e) => e.babyId === activeBabyId) : []),
    [events, activeBabyId]
  );
  const filteredReminders = useMemo(
    () => (activeBabyId ? (reminders ?? []).filter((r) => r.babyId === activeBabyId) : []),
    [reminders, activeBabyId]
  );
  const filteredMeasurements = useMemo(
    () => (activeBabyId ? (measurements ?? []).filter((m) => m.babyId === activeBabyId) : []),
    [measurements, activeBabyId]
  );
  const filteredVaccinations = useMemo(
    () => (activeBabyId ? (vaccinations ?? []).filter((v) => v.babyId === activeBabyId) : []),
    [vaccinations, activeBabyId]
  );
  const filteredTeeth = useMemo(
    () => (activeBabyId ? (teeth ?? []).filter((t) => t.babyId === activeBabyId) : []),
    [teeth, activeBabyId]
  );
  const filteredSolidFoods = useMemo(
    () => (activeBabyId ? (solidFoods ?? []).filter((s) => s.babyId === activeBabyId) : []),
    [solidFoods, activeBabyId]
  );
  const filteredMilestones = useMemo(
    () => (activeBabyId ? (milestones ?? []).filter((m) => m.babyId === activeBabyId) : []),
    [milestones, activeBabyId]
  );

  const switchBaby = useCallback(async (babyId: string) => {
    await setActiveBabyId(babyId);
  }, []);
  const autoNightEnabled = Boolean(settings?.autoNightMode);
  const scheduledPeriod: "day" | "night" = isNightScheduleActive(
    nowTick,
    settings?.nightStartHour ?? 22,
    settings?.nightEndHour ?? 7
  )
    ? "night"
    : "day";
  const theme: "day" | "night" = autoNightEnabled
    ? manualOverride && manualOverride.period === scheduledPeriod
      ? manualOverride.theme
      : scheduledPeriod
    : settings?.theme ?? "day";

  // Обновляем тик раз в 15 секунд для плавного обновления таймеров и "сколько прошло"
  useEffect(() => {
    const interval = setInterval(() => setNowTick(new Date()), 15000);
    return () => clearInterval(interval);
  }, []);

  // Применяем тему на <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "night" ? "#120f0d" : "#FAF7F2");
    }
  }, [theme]);

  // Регистрация Service Worker для PWA и Web Push
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Отслеживаем авторизацию Supabase, чтобы переподключать Realtime сразу после входа
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setAuthToken(data.session?.access_token ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthToken(session?.access_token ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const familyId = settings?.familyId;

  const syncNow = useCallback(async () => {
    if (!familyId) return;
    if (!isSupabaseConfigured()) {
      setSyncStatus("local");
      return;
    }
    setSyncStatus("syncing");
    const res = await syncFamilyFull(familyId);
    setSyncStatus(res.status);
    setLastSyncError(res.error ?? null);
  }, [familyId]);

  // Двусторонняя синхронизация, авторизованный Realtime, возврат из фона (iOS PWA) и резервный опрос
  useEffect(() => {
    if (!familyId) return;

    if (!authToken) {
      setSyncStatus("local");
      return;
    }

    void syncNow();

    const handleOnline = () => void syncNow();
    const handleOffline = () => setSyncStatus("offline");
    const handleFocus = () => void syncNow();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncNow();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    // Мягкий резервный опрос каждые 20 сек пока приложение открыто (страховка для iOS WebSocket)
    const pollTimer = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void syncNow();
      }
    }, 20000);

    const unsubscribe = subscribeFamilyRealtime(familyId, authToken, setSyncStatus);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(pollTimer);
      unsubscribe();
    };
  }, [familyId, authToken, syncNow]);

  const toggleTheme = useCallback(async () => {
    if (autoNightEnabled) {
      const next: "day" | "night" = theme === "night" ? "day" : "night";
      setManualOverride({ period: scheduledPeriod, theme: next });
      return;
    }
    await toggleThemeSetting();
  }, [autoNightEnabled, scheduledPeriod, theme]);

  const value = useMemo<AppContextValue>(
    () => ({
      isReady,
      babies: allBabies,
      baby,
      switchBaby,
      settings: settings ?? null,
      events: filteredEvents,
      reminders: filteredReminders,
      measurements: filteredMeasurements,
      vaccinations: filteredVaccinations,
      teeth: filteredTeeth,
      solidFoods: filteredSolidFoods,
      milestones: filteredMilestones,
      syncStatus,
      lastSyncError,
      syncNow,
      theme,
      toggleTheme,
      nowTick,
    }),
    [
      isReady,
      allBabies,
      baby,
      switchBaby,
      settings,
      filteredEvents,
      filteredReminders,
      filteredMeasurements,
      filteredVaccinations,
      filteredTeeth,
      filteredSolidFoods,
      filteredMilestones,
      syncStatus,
      lastSyncError,
      syncNow,
      theme,
      toggleTheme,
      nowTick,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      <WhiteNoiseProvider>{children}</WhiteNoiseProvider>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
