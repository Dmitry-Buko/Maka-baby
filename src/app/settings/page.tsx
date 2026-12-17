"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Moon, Smartphone, Sun, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { updateBabyProfile } from "@/lib/db/actions";
import { db } from "@/lib/db/dexie";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { CloudSyncCard } from "@/components/settings/CloudSyncCard";

export default function SettingsPage() {
  const { baby, settings, theme, toggleTheme, syncStatus } = useApp();
  const [name, setName] = useState(baby?.name ?? "");
  const [birthDate, setBirthDate] = useState(baby?.birthDate.slice(0, 10) ?? "");
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!baby || !settings) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await updateBabyProfile(baby.id, {
      name: name.trim(),
      birthDate: new Date(`${birthDate}T09:00:00`).toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(settings.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportJson = async () => {
    const [babies, careEvents, reminders] = await Promise.all([
      db.babies.toArray(),
      db.careEvents.toArray(),
      db.reminders.toArray(),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      app: "Maka Baby",
      babies,
      careEvents,
      reminders,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `maka-baby-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Семья и настройки</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Профиль малыша, доступ для второго родителя и установка на телефон
        </p>
      </header>

      {/* Baby Profile */}
      <form onSubmit={handleSaveProfile} className="card-surface rounded-3xl p-5 space-y-3.5">
        <h2 className="text-base font-bold">Профиль малыша</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Имя
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Дата рождения
            </label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-2xl text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          {savedNotice ? "Сохранено ✓" : "Сохранить изменения"}
        </button>
      </form>

      {/* Family Room & Cloud Sync */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Users className="w-5 h-5" style={{ color: "var(--accent-primary)" }} />
            Семейная синхронизация
          </h2>
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full soft-surface"
            style={{ color: "var(--text-secondary)" }}
          >
            {isSupabaseConfigured() ? `Облако: ${syncStatus}` : "Локальный режим"}
          </span>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          Передайте этот код приглашения второму родителю (маме или папе), чтобы видеть все кормления, подгузники и сны в реальном времени.
        </p>

        <div className="flex items-center justify-between p-3.5 rounded-2xl soft-surface">
          <div>
            <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Код семьи
            </div>
            <div className="text-lg font-mono font-bold tracking-wider">{settings.inviteCode}</div>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold card-surface flex items-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Скопировано" : "Копировать"}
          </button>
        </div>

        <CloudSyncCard settings={settings} />

        {!isSupabaseConfigured() && (
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Для облачной синхронизации между телефонами добавьте ключи Supabase в <code>.env.local</code> и примените SQL-миграцию из <code>supabase/migrations/001_initial_schema.sql</code>.
          </p>
        )}
      </section>

      {/* Appearance & Backup */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <h2 className="text-base font-bold">Удобство и резервная копия</h2>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex-1 py-3 px-4 rounded-2xl text-sm font-semibold soft-surface flex items-center justify-center gap-2"
          >
            {theme === "night" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === "night" ? "Включить дневную тему" : "Включить ночной режим (3 часа ночи)"}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="flex-1 py-3 px-4 rounded-2xl text-sm font-semibold soft-surface flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            Скачать бэкап (JSON)
          </button>
        </div>
      </section>

      {/* PWA Install Guide */}
      <section className="card-surface rounded-3xl p-5 space-y-2.5">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Smartphone className="w-5 h-5" style={{ color: "var(--accent-diaper)" }} />
          Установка на iPhone и Android
        </h2>
        <div className="text-xs space-y-2 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          <p>
            <strong>iPhone (Safari):</strong> нажмите кнопку «Поделиться» (квадрат со стрелкой вверх) внизу экрана → выберите <strong>«На экран "Домой"»</strong>. Приложение откроется на весь экран и сможет присылать Push-уведомления.
          </p>
          <p>
            <strong>Android (Chrome):</strong> нажмите меню ⋮ справа вверху → выберите <strong>«Установить приложение»</strong> или «Добавить на главный экран».
          </p>
        </div>
      </section>
    </div>
  );
}
