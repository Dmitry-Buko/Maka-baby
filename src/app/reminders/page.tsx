"use client";

import React, { useEffect, useState } from "react";
import { Bell, Check, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { createId } from "@/lib/db/dexie";
import {
  deleteReminder,
  updateFamilySettings,
  upsertReminder,
} from "@/lib/db/actions";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { ReminderItem, ReminderType } from "@/types/baby";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const REMINDER_TYPES: Array<{ value: ReminderType; label: string }> = [
  { value: "feeding", label: "Кормление" },
  { value: "vitamin", label: "Витамин D" },
  { value: "sleep", label: "Сон" },
  { value: "diaper", label: "Подгузник" },
  { value: "custom", label: "Своё" },
];

export default function RemindersPage() {
  const { baby, settings, reminders } = useApp();

  // Форма создания / редактирования напоминания
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<ReminderType>("custom");
  const [scheduleMode, setScheduleMode] = useState<"interval" | "daily">("interval");
  const [intervalMinutes, setIntervalMinutes] = useState("180");
  const [dailyTime, setDailyTime] = useState("09:30");
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifyTelegram, setNotifyTelegram] = useState(false);

  // Telegram Chat ID семьи
  const [telegramChatId, setTelegramChatId] = useState(settings?.telegramChatId ?? "");
  const [tgSaved, setTgSaved] = useState(false);

  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [tgMessage, setTgMessage] = useState<string | null>(null);

  useEffect(() => {
    setTelegramChatId(settings?.telegramChatId ?? "");
  }, [settings?.telegramChatId]);

  if (!baby || !settings) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setType("custom");
    setScheduleMode("interval");
    setIntervalMinutes("180");
    setDailyTime("09:30");
    setNotifyPush(true);
    setNotifyTelegram(false);
  };

  const startEdit = (item: ReminderItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setType(item.type);
    if (item.dailyTime) {
      setScheduleMode("daily");
      setDailyTime(item.dailyTime);
    } else {
      setScheduleMode("interval");
      setIntervalMinutes(String(item.intervalMinutes ?? 180));
    }
    setNotifyPush(item.notifyPush);
    setNotifyTelegram(item.notifyTelegram);
  };

  const handleToggleEnabled = async (item: ReminderItem) => {
    await upsertReminder({ ...item, enabled: !item.enabled });
  };

  const handleToggleChannel = async (
    item: ReminderItem,
    channel: "notifyPush" | "notifyTelegram"
  ) => {
    await upsertReminder({ ...item, [channel]: !item[channel] });
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const existing = editingId ? reminders.find((r) => r.id === editingId) : null;
    await upsertReminder({
      id: existing?.id ?? createId(),
      familyId: baby.familyId,
      babyId: baby.id,
      type,
      title: title.trim(),
      intervalMinutes: scheduleMode === "interval" ? Math.max(15, Number(intervalMinutes) || 180) : null,
      dailyTime: scheduleMode === "daily" ? dailyTime : null,
      enabled: existing ? existing.enabled : true,
      notifyPush,
      notifyTelegram,
      updatedAt: new Date().toISOString(),
    });
    resetForm();
  };

  const handleEnablePush = async () => {
    setPushMessage(null);
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
      setPushMessage("Ваш браузер не поддерживает Web Push уведомления.");
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setPushMessage("Разрешение на уведомления не выдано.");
      return;
    }

    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setPushMessage(
        "Локальные уведомления разрешены! Для фоновых Push добавьте VAPID-ключи в .env.local."
      );
      return;
    }

    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const supabase = getSupabaseClient();
      if (supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers,
        body: JSON.stringify({ familyId: baby.familyId, subscription: sub }),
      });
      const data = (await res.json()) as { ok?: boolean; persisted?: boolean; error?: string };

      if (res.ok && data.ok) {
        await updateFamilySettings({ pushEnabled: true });
        setPushMessage(
          data.persisted
            ? "Web Push подключены и сохранены в облаке для фоновых напоминаний!"
            : "Web Push подключены локально (для фоновой отправки подключите облако Supabase)."
        );
      } else {
        setPushMessage(data.error || "Не удалось сохранить подписку на сервере.");
      }
    } catch {
      setPushMessage("Ошибка при подключении Push-уведомлений.");
    }
  };

  const handleSaveTelegramChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = telegramChatId.trim();
    await updateFamilySettings({
      telegramChatId: cleaned || undefined,
      telegramEnabled: Boolean(cleaned),
    });

    const supabase = getSupabaseClient();
    if (supabase) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        await supabase
          .from("families")
          .update({ telegram_chat_id: cleaned || null })
          .eq("id", settings.familyId);
      }
    }

    setTgSaved(true);
    setTimeout(() => setTgSaved(false), 2000);
  };

  const handleTestTelegram = async () => {
    setTgMessage(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const supabase = getSupabaseClient();
      if (supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
      }

      const res = await fetch("/api/telegram/notify", {
        method: "POST",
        headers,
        body: JSON.stringify({
          text: `🔔 Maka Baby: тестовое напоминание для семьи (${baby.name}).`,
          chatId: telegramChatId.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setTgMessage("Тестовое сообщение отправлено в Telegram!");
      } else {
        setTgMessage(data.error || "Настройте TELEGRAM_BOT_TOKEN в .env.local и Chat ID семьи.");
      }
    } catch {
      setTgMessage("Не удалось связаться с API Telegram.");
    }
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Умные напоминания</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Мягкие подсказки о кормлении, витамине D и уходе через Push или Telegram
        </p>
      </header>

      {/* Push & Telegram Controls */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleEnablePush}
            className="flex-1 py-3 px-4 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Bell className="w-4 h-4" />
            Включить Push-уведомления
          </button>
          <button
            type="button"
            onClick={handleTestTelegram}
            className="flex-1 py-3 px-4 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 soft-surface"
          >
            <Send className="w-4 h-4" />
            Проверить Telegram
          </button>
        </div>

        <form onSubmit={handleSaveTelegramChat} className="flex gap-2">
          <input
            type="text"
            placeholder="Telegram Chat ID семьи (необязательно)"
            value={telegramChatId}
            onChange={(e) => setTelegramChatId(e.target.value)}
            className="flex-1 rounded-xl px-3.5 py-2 text-xs soft-surface outline-none"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold soft-surface flex items-center gap-1"
            style={{ color: "var(--accent-diaper)" }}
          >
            {tgSaved && <Check className="w-3.5 h-3.5" />}
            {tgSaved ? "Сохранено" : "Сохранить ID"}
          </button>
        </form>

        {pushMessage && (
          <p className="text-xs px-3 py-2 rounded-xl soft-surface" style={{ color: "var(--text-secondary)" }}>
            {pushMessage}
          </p>
        )}
        {tgMessage && (
          <p className="text-xs px-3 py-2 rounded-xl soft-surface" style={{ color: "var(--text-secondary)" }}>
            {tgMessage}
          </p>
        )}
        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
          На iPhone (iOS 16.4+) Push-уведомления работают после добавления сайта на экран «Домой» в Safari.
        </p>
      </section>

      {/* Reminders List */}
      <section className="card-surface rounded-3xl p-4 space-y-2.5">
        {reminders.map((r) => (
          <div
            key={r.id}
            className="p-3.5 rounded-2xl soft-surface space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{r.title}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  {r.dailyTime
                    ? `Каждый день в ${r.dailyTime}`
                    : r.intervalMinutes
                    ? `Каждые ${Math.round((r.intervalMinutes / 60) * 10) / 10} ч (${r.intervalMinutes} мин)`
                    : "По расписанию"}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleEnabled(r)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: r.enabled ? "var(--accent-diaper)" : "var(--border-subtle)",
                    color: r.enabled ? "#fff" : "var(--text-secondary)",
                  }}
                >
                  {r.enabled ? "Вкл" : "Выкл"}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(r)}
                  aria-label="Редактировать напоминание"
                  className="p-1.5 rounded-xl"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteReminder(r.id)}
                  aria-label="Удалить напоминание"
                  className="p-1.5 rounded-xl"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleToggleChannel(r, "notifyPush")}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor: r.notifyPush ? "var(--accent-primary-soft)" : "var(--bg-surface)",
                  color: r.notifyPush ? "var(--accent-primary)" : "var(--text-muted)",
                }}
              >
                Push {r.notifyPush ? "✓" : ""}
              </button>
              <button
                type="button"
                onClick={() => handleToggleChannel(r, "notifyTelegram")}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor: r.notifyTelegram ? "var(--accent-sleep-soft)" : "var(--bg-surface)",
                  color: r.notifyTelegram ? "var(--accent-sleep)" : "var(--text-muted)",
                }}
              >
                Telegram {r.notifyTelegram ? "✓" : ""}
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Add / Edit Reminder Form */}
      <form onSubmit={handleSubmitForm} className="card-surface rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">
            {editingId ? "Редактировать напоминание" : "Добавить напоминание"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold flex items-center gap-1"
              style={{ color: "var(--text-muted)" }}
            >
              <X className="w-3.5 h-3.5" />
              Отмена
            </button>
          )}
        </div>

        <input
          type="text"
          placeholder="Например: Дать витамин D3 или капли от колик"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
        />

        <div className="flex flex-wrap gap-1.5">
          {REMINDER_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor:
                  type === t.value ? "var(--accent-primary)" : "var(--bg-surface-soft)",
                color: type === t.value ? "#fff" : "var(--text-secondary)",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl soft-surface">
          <button
            type="button"
            onClick={() => setScheduleMode("interval")}
            className="py-2 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: scheduleMode === "interval" ? "var(--bg-surface)" : "transparent",
              color: scheduleMode === "interval" ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            По интервалу
          </button>
          <button
            type="button"
            onClick={() => setScheduleMode("daily")}
            className="py-2 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: scheduleMode === "daily" ? "var(--bg-surface)" : "transparent",
              color: scheduleMode === "daily" ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            В точное время дня
          </button>
        </div>

        {scheduleMode === "interval" ? (
          <div className="flex items-center gap-3">
            <label className="text-xs shrink-0" style={{ color: "var(--text-secondary)" }}>
              Интервал (минут):
            </label>
            <input
              type="number"
              min={15}
              max={1440}
              step={15}
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(e.target.value)}
              className="w-28 rounded-xl px-3 py-2 text-sm soft-surface outline-none"
            />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <label className="text-xs shrink-0" style={{ color: "var(--text-secondary)" }}>
              Каждый день в:
            </label>
            <input
              type="time"
              value={dailyTime}
              onChange={(e) => setDailyTime(e.target.value)}
              className="w-32 rounded-xl px-3 py-2 text-sm soft-surface outline-none"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNotifyPush((v) => !v)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor: notifyPush ? "var(--accent-primary-soft)" : "var(--bg-surface-soft)",
                color: notifyPush ? "var(--accent-primary)" : "var(--text-muted)",
              }}
            >
              Push {notifyPush ? "✓" : ""}
            </button>
            <button
              type="button"
              onClick={() => setNotifyTelegram((v) => !v)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor: notifyTelegram ? "var(--accent-sleep-soft)" : "var(--bg-surface-soft)",
                color: notifyTelegram ? "var(--accent-sleep)" : "var(--text-muted)",
              }}
            >
              Telegram {notifyTelegram ? "✓" : ""}
            </button>
          </div>

          <button
            type="submit"
            disabled={!title.trim()}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-50"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingId ? "Сохранить" : "Добавить"}
          </button>
        </div>
      </form>
    </div>
  );
}
