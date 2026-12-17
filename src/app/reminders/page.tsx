"use client";

import React, { useState } from "react";
import { Bell, Plus, Send, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { createId } from "@/lib/db/dexie";
import { deleteReminder, upsertReminder } from "@/lib/db/actions";
import type { ReminderItem } from "@/types/baby";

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

export default function RemindersPage() {
  const { baby, reminders } = useApp();
  const [title, setTitle] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState("180");
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [tgMessage, setTgMessage] = useState<string | null>(null);

  if (!baby) return null;

  const handleToggle = async (item: ReminderItem) => {
    await upsertReminder({ ...item, enabled: !item.enabled });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertReminder({
      id: createId(),
      familyId: baby.familyId,
      babyId: baby.id,
      type: "custom",
      title: title.trim(),
      intervalMinutes: Number(intervalMinutes) || 180,
      dailyTime: null,
      enabled: true,
      notifyPush: true,
      notifyTelegram: false,
      updatedAt: new Date().toISOString(),
    });
    setTitle("");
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

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ familyId: baby.familyId, subscription: sub }),
      });

      if (res.ok) {
        setPushMessage("Web Push успешно подключены для этого устройства!");
      } else {
        setPushMessage("Не удалось сохранить подписку на сервере.");
      }
    } catch {
      setPushMessage("Ошибка при подключении Push-уведомлений.");
    }
  };

  const handleTestTelegram = async () => {
    setTgMessage(null);
    try {
      const res = await fetch("/api/telegram/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `Maka Baby: тестовое напоминание для семьи (${baby.name}).`,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setTgMessage("Тестовое сообщение отправлено в Telegram!");
      } else {
        setTgMessage(data.error || "Настройте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID в .env.local.");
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
          Мягкие подсказки о кормлении, витамине D и уходе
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
            className="p-3.5 rounded-2xl soft-surface flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{r.title}</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                {r.dailyTime
                  ? `Каждый день в ${r.dailyTime}`
                  : r.intervalMinutes
                  ? `Каждые ${Math.round(r.intervalMinutes / 60 * 10) / 10} ч`
                  : "По расписанию"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggle(r)}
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
                onClick={() => deleteReminder(r.id)}
                aria-label="Удалить напоминание"
                className="p-1.5 rounded-xl"
                style={{ color: "var(--text-muted)" }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Add Custom Reminder */}
      <form onSubmit={handleAdd} className="card-surface rounded-3xl p-5 space-y-3">
        <h2 className="text-sm font-bold">Добавить своё напоминание</h2>
        <input
          type="text"
          placeholder="Например: Дать капли от колик или массаж"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
        />
        <div className="flex items-center gap-3">
          <label className="text-xs shrink-0" style={{ color: "var(--text-secondary)" }}>
            Интервал (минут):
          </label>
          <input
            type="number"
            min={30}
            max={1440}
            step={30}
            value={intervalMinutes}
            onChange={(e) => setIntervalMinutes(e.target.value)}
            className="w-24 rounded-xl px-3 py-2 text-sm soft-surface outline-none"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="ml-auto px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-50"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Plus className="w-4 h-4" />
            Добавить
          </button>
        </div>
      </form>
    </div>
  );
}
