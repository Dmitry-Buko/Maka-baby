"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/dexie";
import { toggleThemeSetting } from "@/lib/db/actions";
import {
  flushSyncQueue,
  subscribeFamilyRealtime,
  type SyncStatus,
} from "@/lib/sync/syncEngine";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  BabyProfile,
  CareEvent,
  FamilySettings,
  Measurement,
  ReminderItem,
  ToothRecord,
  VaccinationRecord,
} from "@/types/baby";

interface AppContextValue {
  isReady: boolean;
  baby: BabyProfile | null;
  settings: FamilySettings | null;
  events: CareEvent[];
  reminders: ReminderItem[];
  measurements: Measurement[];
  vaccinations: VaccinationRecord[];
  teeth: ToothRecord[];
  syncStatus: SyncStatus;
  theme: "day" | "night";
  toggleTheme: () => Promise<void>;
  nowTick: Date;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isSupabaseConfigured() ? "syncing" : "local"
  );
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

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

  const isReady = babies !== undefined && settings !== undefined;
  const baby = babies && babies.length > 0 ? babies[0] : null;
  const theme: "day" | "night" = settings?.theme ?? "day";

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

  // Синхронизация и Realtime-подписка Supabase
  useEffect(() => {
    if (!settings?.familyId) return;

    const runSync = async () => {
      const status = await flushSyncQueue();
      setSyncStatus(status);
    };
    void runSync();

    const handleOnline = () => void runSync();
    const handleOffline = () => setSyncStatus("offline");
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const unsubscribe = subscribeFamilyRealtime(settings.familyId, setSyncStatus);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      unsubscribe();
    };
  }, [settings?.familyId]);

  const toggleTheme = async () => {
    await toggleThemeSetting();
  };

  const value = useMemo<AppContextValue>(
    () => ({
      isReady,
      baby,
      settings: settings ?? null,
      events: events ?? [],
      reminders: reminders ?? [],
      measurements: measurements ?? [],
      vaccinations: vaccinations ?? [],
      teeth: teeth ?? [],
      syncStatus,
      theme,
      toggleTheme,
      nowTick,
    }),
    [isReady, baby, settings, events, reminders, measurements, vaccinations, teeth, syncStatus, theme, nowTick]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
