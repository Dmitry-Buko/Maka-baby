"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Baby,
  Bell,
  ChevronRight,
  Droplets,
  Heart,
  Milk,
  Moon,
  Plus,
  RefreshCw,
  Sparkles,
  Square,
  Sun,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { calculateBabyAge, formatDurationMinutes } from "@/lib/guides/ageCalculator";
import { getDevelopmentGuideForDay } from "@/lib/guides/developmentData";
import {
  computeDailySummary,
  getEventDurationMinutes,
  getLastBreastSide,
  getMinutesSinceLastWake,
} from "@/lib/stats/statsCalculator";
import { predictNextFeeding, predictNextSleep } from "@/lib/stats/predictions";
import { stopActiveEvent } from "@/lib/db/actions";
import {
  formatClockTime,
  formatEventSubtitle,
  formatEventTitle,
  formatRelativeTime,
} from "@/lib/formatters/eventFormatter";
import { FeedingSheet } from "@/components/trackers/FeedingSheet";
import { DiaperSheet } from "@/components/trackers/DiaperSheet";
import { SleepSheet } from "@/components/trackers/SleepSheet";
import { ExtraEventSheet } from "@/components/trackers/ExtraEventSheet";
import { EditEventSheet } from "@/components/trackers/EditEventSheet";
import { WhiteNoiseButton } from "@/components/today/WhiteNoiseButton";
import type { CareEvent } from "@/types/baby";

export default function TodayPage() {
  const { babies, baby, switchBaby, settings, events, theme, toggleTheme, syncStatus, syncNow, nowTick } =
    useApp();
  const [openSheet, setOpenSheet] = useState<"feeding" | "diaper" | "sleep" | "extra" | null>(null);
  const [editingEvent, setEditingEvent] = useState<CareEvent | null>(null);

  if (!baby || !settings) return null;

  const age = calculateBabyAge(baby.birthDate, nowTick);
  const guide = getDevelopmentGuideForDay(age.totalDays);
  const todaySummary = computeDailySummary(events, nowTick, nowTick);
  const activeEvents = events.filter((e) => e.isActive && !e.endedAt);
  const lastBreast = getLastBreastSide(events);
  const wakeInfo = getMinutesSinceLastWake(events, nowTick);
  const sleepPrediction = predictNextSleep(events, age, nowTick);
  const feedingPrediction = predictNextFeeding(events, age, nowTick);

  const lastFeeding = events.find((e) => e.type === "feeding");
  const lastDiaper = events.find((e) => e.type === "diaper");
  const recentEvents = events.slice(0, 5);

  const wakeProgress =
    wakeInfo.minutesAwake !== null
      ? Math.min(100, Math.round((wakeInfo.minutesAwake / age.wakeWindowMaxMinutes) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight">{baby.name}</h1>
            <span
              className="text-xs font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0"
              style={{
                backgroundColor: "var(--accent-primary-soft)",
                color: "var(--accent-primary)",
              }}
            >
              {age.shortLabel}
            </span>
          </div>
          <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
            {age.label}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0 md:flex-row md:items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void syncNow()}
              aria-label="Синхронизировать"
              title="Синхронизировать с телефоном второго родителя"
              className="p-2.5 rounded-xl soft-surface transition-transform active:scale-95"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncStatus === "syncing" ? "animate-spin" : ""}`}
                style={{
                  color:
                    syncStatus === "synced"
                      ? "var(--accent-diaper)"
                      : syncStatus === "error"
                      ? "var(--accent-primary)"
                      : "var(--text-secondary)",
                }}
              />
            </button>
            <WhiteNoiseButton />
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <Link
              href="/reminders"
              aria-label="Напоминания"
              className="p-2.5 rounded-xl soft-surface transition-transform active:scale-95"
            >
              <Bell className="w-4 h-4" style={{ color: "var(--text-secondary)" }} />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Переключить ночной режим"
              className="p-2.5 rounded-xl soft-surface transition-transform active:scale-95"
              title={theme === "night" ? "Дневной режим" : "Ночной режим (3 часа ночи)"}
            >
              {theme === "night" ? (
                <Sun className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
              ) : (
                <Moon className="w-4 h-4" style={{ color: "var(--accent-sleep)" }} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Переключатель детей (если в семье 2+ малыша) */}
      {babies.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {babies.map((b) => {
            const active = b.id === baby.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => void switchBaby(b.id)}
                className="px-3.5 py-1.5 rounded-2xl text-xs font-semibold shrink-0 transition-all"
                style={{
                  backgroundColor: active ? "var(--accent-primary)" : "var(--bg-surface)",
                  color: active ? "#fff" : "var(--text-secondary)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                {b.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Timers Banner */}
      {activeEvents.length > 0 && (
        <section className="space-y-2.5">
          {activeEvents.map((ev) => {
            const mins = getEventDurationMinutes(ev, nowTick);
            const isSleep = ev.type === "sleep";
            const accent = isSleep ? "var(--accent-sleep)" : "var(--accent-feeding)";
            return (
              <div
                key={ev.id}
                className="rounded-3xl p-4 text-white flex items-center justify-between gap-3"
                style={{ backgroundColor: accent }}
              >
                <div>
                  <div className="text-xs uppercase tracking-wider opacity-85 font-semibold">
                    Идёт сейчас • с {formatClockTime(ev.startedAt)}
                  </div>
                  <div className="text-lg font-bold mt-0.5">
                    {formatEventTitle(ev)} — {formatDurationMinutes(mins)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => stopActiveEvent(ev.id)}
                  className="px-4 py-2.5 rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur-sm text-sm font-semibold flex items-center gap-1.5 transition-transform active:scale-95"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Завершить
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Quick Action Dock (1-2 taps, thumb friendly) */}
      <section aria-label="Быстрые действия">
        <div className="grid grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => setOpenSheet("feeding")}
            className="card-surface rounded-2xl py-3.5 px-2 flex flex-col items-center gap-2 transition-transform active:scale-95"
          >
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{
                backgroundColor: "var(--accent-feeding-soft)",
                color: "var(--accent-feeding)",
              }}
            >
              <Milk className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold">Кормить</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenSheet("diaper")}
            className="card-surface rounded-2xl py-3.5 px-2 flex flex-col items-center gap-2 transition-transform active:scale-95"
          >
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{
                backgroundColor: "var(--accent-diaper-soft)",
                color: "var(--accent-diaper)",
              }}
            >
              <Droplets className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold">Подгузник</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenSheet("sleep")}
            className="card-surface rounded-2xl py-3.5 px-2 flex flex-col items-center gap-2 transition-transform active:scale-95"
          >
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{
                backgroundColor: "var(--accent-sleep-soft)",
                color: "var(--accent-sleep)",
              }}
            >
              <Moon className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold">Сон</span>
          </button>

          <button
            type="button"
            onClick={() => setOpenSheet("extra")}
            className="card-surface rounded-2xl py-3.5 px-2 flex flex-col items-center gap-2 transition-transform active:scale-95"
          >
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{
                backgroundColor: "var(--accent-extra-soft)",
                color: "var(--accent-extra)",
              }}
            >
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold">Ещё</span>
          </button>
        </div>
      </section>

      {/* Live Status Strip: Last Feeding, Diaper & Wake Window */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="card-surface rounded-2xl p-3">
          <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Кормление
          </div>
          <div className="text-sm font-bold mt-1">
            {lastFeeding ? formatClockTime(lastFeeding.startedAt) : "—"}
          </div>
          <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
            {lastFeeding ? formatRelativeTime(lastFeeding.startedAt) : "Пока нет"}
          </div>
        </div>

        <div className="card-surface rounded-2xl p-3">
          <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Подгузник
          </div>
          <div className="text-sm font-bold mt-1">
            {lastDiaper ? formatClockTime(lastDiaper.startedAt) : "—"}
          </div>
          <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
            Сегодня: {todaySummary.diapersCount} шт
          </div>
        </div>

        <div className="card-surface rounded-2xl p-3">
          <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Бодрствует
          </div>
          <div className="text-sm font-bold mt-1">
            {wakeInfo.isSleeping
              ? "Спит"
              : wakeInfo.minutesAwake !== null
              ? formatDurationMinutes(wakeInfo.minutesAwake)
              : "—"}
          </div>
          <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--text-secondary)" }}>
            Норма {age.wakeWindowMinMinutes}–{age.wakeWindowMaxMinutes}м
          </div>
          {!wakeInfo.isSleeping && wakeInfo.minutesAwake !== null && (
            <div className="h-1.5 w-full rounded-full soft-surface mt-1.5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${wakeProgress}%`,
                  backgroundColor:
                    wakeProgress >= 90 ? "var(--accent-primary)" : "var(--accent-sleep)",
                }}
              />
            </div>
          )}
        </div>
      </section>

      {/* Smart Rhythm Predictions */}
      {(sleepPrediction.state === "predicted" || feedingPrediction.state === "predicted") && (
        <section className="card-surface rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Ориентир ритма
            </span>
            <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Подсказка, не строгое правило
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="soft-surface rounded-2xl p-3">
              <div className="text-[11px] font-medium flex items-center gap-1" style={{ color: "var(--accent-sleep)" }}>
                <Moon className="w-3.5 h-3.5" />
                Следующий сон
              </div>
              {sleepPrediction.state === "sleeping" ? (
                <div className="text-sm font-bold mt-1">Сейчас спит</div>
              ) : sleepPrediction.state === "predicted" &&
                sleepPrediction.earliestAt &&
                sleepPrediction.latestAt ? (
                <>
                  <div className="text-sm font-bold mt-1">
                    {formatClockTime(sleepPrediction.earliestAt.toISOString())}–
                    {formatClockTime(sleepPrediction.latestAt.toISOString())}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {sleepPrediction.urgency === "overdue"
                      ? "Окно сна уже подошло"
                      : sleepPrediction.urgency === "now"
                      ? "Идеальное время укладывать"
                      : sleepPrediction.minutesUntilIdeal !== undefined &&
                        sleepPrediction.minutesUntilIdeal > 0
                      ? `Через ~${formatDurationMinutes(sleepPrediction.minutesUntilIdeal)}`
                      : "Скоро пора спать"}
                  </div>
                </>
              ) : (
                <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                  Отметьте сон
                </div>
              )}
            </div>

            <div className="soft-surface rounded-2xl p-3">
              <div className="text-[11px] font-medium flex items-center gap-1" style={{ color: "var(--accent-feeding)" }}>
                <Milk className="w-3.5 h-3.5" />
                Следующее кормление
              </div>
              {feedingPrediction.state === "feeding" ? (
                <div className="text-sm font-bold mt-1">Идёт сейчас</div>
              ) : feedingPrediction.state === "predicted" && feedingPrediction.nextAt ? (
                <>
                  <div className="text-sm font-bold mt-1">
                    ~{formatClockTime(feedingPrediction.nextAt.toISOString())}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {feedingPrediction.urgency === "due"
                      ? "Пора предложить еду"
                      : feedingPrediction.minutesUntil !== undefined &&
                        feedingPrediction.minutesUntil > 0
                      ? `Через ~${formatDurationMinutes(feedingPrediction.minutesUntil)}`
                      : "Скоро кормление"}
                  </div>
                </>
              ) : (
                <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                  Отметьте кормление
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Today's Development Card ("Что происходит с малышом сегодня") */}
      <section className="card-surface rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--accent-primary)" }}
              >
                {guide.stageTitle}
              </span>
              {guide.isGrowthSpurt && (
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: "var(--accent-sleep-soft)",
                    color: "var(--accent-sleep)",
                  }}
                >
                  Скачок роста
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold mt-1 leading-snug">{guide.headline}</h2>
          </div>
          <Baby className="w-6 h-6 shrink-0" style={{ color: "var(--accent-primary)" }} />
        </div>

        <ul className="space-y-2 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {guide.whatHappens.map((point, idx) => (
            <li key={idx} className="flex gap-2">
              <span style={{ color: "var(--accent-primary)" }}>•</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>

        {/* Gentle Age Norms */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="soft-surface rounded-2xl p-3">
            <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Кормления (ориентир)
            </div>
            <div className="text-xs font-semibold mt-0.5">{guide.norms.feedingsPerDay}</div>
          </div>
          <div className="soft-surface rounded-2xl p-3">
            <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Мокрые подгузники
            </div>
            <div className="text-xs font-semibold mt-0.5">{guide.norms.wetDiapersPerDay}</div>
          </div>
          <div className="soft-surface rounded-2xl p-3">
            <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Сон за сутки
            </div>
            <div className="text-xs font-semibold mt-0.5">{guide.norms.sleepPerDay}</div>
          </div>
          <div className="soft-surface rounded-2xl p-3">
            <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Окно бодрствования
            </div>
            <div className="text-xs font-semibold mt-0.5">{guide.norms.wakeWindow}</div>
          </div>
        </div>

        {/* Activity of the Day */}
        <div
          className="rounded-2xl p-3.5"
          style={{ backgroundColor: "var(--accent-diaper-soft)" }}
        >
          <div
            className="text-xs font-bold flex items-center gap-1.5 mb-1"
            style={{ color: "var(--accent-diaper)" }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Идея дня: {guide.activityOfTheDay.title}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {guide.activityOfTheDay.description}
          </p>
        </div>

        {/* Mom Care Tip */}
        <div
          className="rounded-2xl p-3.5"
          style={{ backgroundColor: "var(--accent-primary-soft)" }}
        >
          <div
            className="text-xs font-bold flex items-center gap-1.5 mb-1"
            style={{ color: "var(--accent-primary)" }}
          >
            <Heart className="w-3.5 h-3.5" />
            Забота о маме
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {guide.momCareTip}
          </p>
        </div>
      </section>

      {/* Recent Events */}
      <section className="card-surface rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold">Последние записи</h3>
          <Link
            href="/timeline"
            className="text-xs font-semibold flex items-center gap-0.5"
            style={{ color: "var(--accent-primary)" }}
          >
            Вся лента
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {recentEvents.length === 0 ? (
          <p className="text-sm py-4 text-center" style={{ color: "var(--text-muted)" }}>
            Записей пока нет. Нажмите на любую кнопку выше, чтобы отметить кормление, подгузник или сон.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
            {recentEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setEditingEvent(ev)}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{formatEventTitle(ev)}</div>
                  <div className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
                    {formatEventSubtitle(ev, nowTick) || "Без заметок"}
                  </div>
                </div>
                <div className="text-xs font-semibold shrink-0" style={{ color: "var(--text-muted)" }}>
                  {formatClockTime(ev.startedAt)}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Sheets */}
      <FeedingSheet
        open={openSheet === "feeding"}
        onClose={() => setOpenSheet(null)}
        babyId={baby.id}
        familyId={baby.familyId}
        authorName={settings.parentName}
        lastBreastSide={lastBreast.side}
      />
      <DiaperSheet
        open={openSheet === "diaper"}
        onClose={() => setOpenSheet(null)}
        babyId={baby.id}
        familyId={baby.familyId}
        authorName={settings.parentName}
      />
      <SleepSheet
        open={openSheet === "sleep"}
        onClose={() => setOpenSheet(null)}
        babyId={baby.id}
        familyId={baby.familyId}
        authorName={settings.parentName}
      />
      <ExtraEventSheet
        open={openSheet === "extra"}
        onClose={() => setOpenSheet(null)}
        babyId={baby.id}
        familyId={baby.familyId}
        authorName={settings.parentName}
      />
      <EditEventSheet event={editingEvent} onClose={() => setEditingEvent(null)} />
    </div>
  );
}
