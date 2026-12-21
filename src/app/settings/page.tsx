"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Moon, Plus, Smartphone, Sun, Trash2, Upload, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  addBabyProfile,
  deleteBabyProfile,
  importBackupData,
  updateBabyProfile,
  updateFamilySettings,
  type BackupPayload,
} from "@/lib/db/actions";
import { db } from "@/lib/db/dexie";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { CloudSyncCard } from "@/components/settings/CloudSyncCard";
import type { Gender, ParentRole } from "@/types/baby";

export default function SettingsPage() {
  const { babies, baby, switchBaby, settings, theme, toggleTheme, syncStatus } = useApp();

  // Добавление и удаление малыша
  const [showAddBaby, setShowAddBaby] = useState(false);
  const [confirmDeleteBabyId, setConfirmDeleteBabyId] = useState<string | null>(null);
  const [babyDeleteError, setBabyDeleteError] = useState<string | null>(null);
  const [newBabyName, setNewBabyName] = useState("");
  const [newBabyGender, setNewBabyGender] = useState<Gender>("boy");
  const [newBabyBirthDate, setNewBabyBirthDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  // Профиль малыша
  const [name, setName] = useState(baby?.name ?? "");
  const [birthDate, setBirthDate] = useState(baby?.birthDate.slice(0, 10) ?? "");
  const [gender, setGender] = useState<Gender>(baby?.gender ?? "boy");
  const [birthWeightG, setBirthWeightG] = useState(
    baby?.birthWeightG ? String(baby.birthWeightG) : ""
  );
  const [birthHeightCm, setBirthHeightCm] = useState(
    baby?.birthHeightCm ? String(baby.birthHeightCm) : ""
  );
  const [savedNotice, setSavedNotice] = useState(false);

  // Профиль родителя
  const [parentName, setParentName] = useState(settings?.parentName ?? "");
  const [parentRole, setParentRole] = useState<ParentRole>(settings?.parentRole ?? "mom");
  const [parentSavedNotice, setParentSavedNotice] = useState(false);

  // Импорт JSON
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!baby) return;
    setName(baby.name);
    setBirthDate(baby.birthDate.slice(0, 10));
    setGender(baby.gender);
    setBirthWeightG(baby.birthWeightG ? String(baby.birthWeightG) : "");
    setBirthHeightCm(baby.birthHeightCm ? String(baby.birthHeightCm) : "");
  }, [baby]);

  useEffect(() => {
    if (!settings) return;
    setParentName(settings.parentName);
    setParentRole(settings.parentRole);
  }, [settings]);

  if (!baby || !settings) return null;

  const syncBadge = !isSupabaseConfigured()
    ? { label: "Локальный режим", bg: "var(--bg-surface-soft)", color: "var(--text-secondary)" }
    : syncStatus === "synced"
    ? { label: "Активна", bg: "var(--accent-diaper-soft)", color: "var(--accent-diaper)" }
    : syncStatus === "syncing"
    ? { label: "Синхронизация...", bg: "var(--bg-surface-soft)", color: "var(--text-secondary)" }
    : syncStatus === "offline"
    ? { label: "Оффлайн", bg: "var(--accent-extra-soft)", color: "var(--accent-extra)" }
    : syncStatus === "error"
    ? { label: "Ошибка связи", bg: "var(--accent-primary-soft)", color: "var(--accent-primary)" }
    : { label: "Не подключена", bg: "var(--bg-surface-soft)", color: "var(--text-muted)" };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await updateBabyProfile(baby.id, {
      name: name.trim(),
      gender,
      birthDate: new Date(`${birthDate}T09:00:00`).toISOString(),
      birthWeightG: birthWeightG ? Number(birthWeightG) : undefined,
      birthHeightCm: birthHeightCm ? Number(birthHeightCm.replace(",", ".")) : undefined,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentName.trim()) return;
    await updateFamilySettings({
      parentName: parentName.trim(),
      parentRole,
    });
    setParentSavedNotice(true);
    setTimeout(() => setParentSavedNotice(false), 2500);
  };

  const handleExportJson = async () => {
    const [babies, careEvents, reminders, measurements, vaccinations, teeth, solidFoods, milestones] =
      await Promise.all([
        db.babies.toArray(),
        db.careEvents.toArray(),
        db.reminders.toArray(),
        db.measurements.toArray(),
        db.vaccinations.toArray(),
        db.teeth.toArray(),
        db.solidFoods.toArray(),
        db.milestones.toArray(),
      ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      app: "Maka Baby",
      version: 3,
      babies,
      careEvents,
      reminders,
      measurements,
      vaccinations,
      teeth,
      solidFoods,
      milestones,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `maka-baby-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice(
      `Бэкап сохранён: ${careEvents.length} записей, ${measurements.length} замеров, ${solidFoods.length} прикормов, ${milestones.length} вех.`
    );
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== "object") {
        setBackupNotice("Некорректный файл бэкапа.");
        return;
      }
      const counts = await importBackupData(parsed);
      setBackupNotice(
        `Восстановлено: ${counts.careEvents} записей, ${counts.measurements} замеров, ${counts.vaccinations} прививок, ${counts.teeth} зубов, ${counts.solidFoods} прикормов, ${counts.milestones} вех, ${counts.reminders} напоминаний.`
      );
    } catch {
      setBackupNotice("Не удалось прочитать JSON-файл. Проверьте, что выбран бэкап Maka Baby.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddAnotherBaby = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBabyName.trim()) return;
    await addBabyProfile({
      familyId: settings.familyId,
      name: newBabyName.trim(),
      gender: newBabyGender,
      birthDate: new Date(`${newBabyBirthDate}T09:00:00`).toISOString(),
    });
    setNewBabyName("");
    setShowAddBaby(false);
  };

  const handleDeleteBaby = async (babyId: string) => {
    setBabyDeleteError(null);
    const res = await deleteBabyProfile(babyId);
    if (!res.ok) {
      setBabyDeleteError(res.error || "Не удалось удалить профиль");
      return;
    }
    setConfirmDeleteBabyId(null);
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Семья и настройки</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Профиль малыша, доступ для второго родителя и установка на телефон
        </p>
      </header>

      {/* Multi-Baby Switcher & Add Child */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Дети в семье</h2>
          <button
            type="button"
            onClick={() => setShowAddBaby((v) => !v)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold soft-surface flex items-center gap-1"
            style={{ color: "var(--accent-primary)" }}
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddBaby ? "Скрыть" : "Добавить малыша"}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {babies.map((b) => {
            const active = b.id === baby.id;
            const confirming = confirmDeleteBabyId === b.id;
            return (
              <div key={b.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteBabyId(null);
                    setBabyDeleteError(null);
                    void switchBaby(b.id);
                  }}
                  className="px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: active ? "var(--accent-primary)" : "var(--bg-surface-soft)",
                    color: active ? "#fff" : "var(--text-secondary)",
                  }}
                >
                  {b.name} {active ? "• Активен" : ""}
                </button>
                {babies.length > 1 && !confirming && (
                  <button
                    type="button"
                    aria-label={`Удалить профиль ${b.name}`}
                    onClick={() => {
                      setBabyDeleteError(null);
                      setConfirmDeleteBabyId(b.id);
                    }}
                    className="p-2 rounded-xl soft-surface"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                {confirming && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleDeleteBaby(b.id)}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-white"
                      style={{ backgroundColor: "#dc2626" }}
                    >
                      Удалить
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBabyId(null)}
                      className="px-2 py-1.5 rounded-xl text-[11px] font-semibold soft-surface"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Отмена
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {babyDeleteError && (
          <p className="text-xs px-3 py-2 rounded-xl soft-surface" style={{ color: "#dc2626" }}>
            {babyDeleteError}
          </p>
        )}

        {showAddBaby && (
          <form onSubmit={handleAddAnotherBaby} className="pt-2 border-t space-y-2.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="grid sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Имя малыша"
                value={newBabyName}
                onChange={(e) => setNewBabyName(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
              <input
                type="date"
                value={newBabyBirthDate}
                onChange={(e) => setNewBabyBirthDate(e.target.value)}
                className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
              />
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl soft-surface">
                {(
                  [
                    { value: "boy", label: "Мал." },
                    { value: "girl", label: "Дев." },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setNewBabyGender(g.value)}
                    className="py-1 rounded-lg text-xs font-semibold"
                    style={{
                      backgroundColor: newBabyGender === g.value ? "var(--bg-surface)" : "transparent",
                      color: newBabyGender === g.value ? "var(--accent-primary)" : "var(--text-secondary)",
                    }}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="submit"
              disabled={!newBabyName.trim()}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              Создать профиль малыша
            </button>
          </form>
        )}
      </section>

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

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Пол
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl soft-surface">
              {(
                [
                  { value: "boy", label: "Мал." },
                  { value: "girl", label: "Дев." },
                ] as const
              ).map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setGender(g.value)}
                  className="py-1.5 rounded-lg text-xs font-semibold"
                  style={{
                    backgroundColor: gender === g.value ? "var(--bg-surface)" : "transparent",
                    color: gender === g.value ? "var(--accent-primary)" : "var(--text-secondary)",
                  }}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Вес при рожд. (г)
            </label>
            <input
              type="number"
              inputMode="numeric"
              placeholder="3400"
              value={birthWeightG}
              onChange={(e) => setBirthWeightG(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm soft-surface outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Рост при рожд. (см)
            </label>
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              placeholder="52"
              value={birthHeightCm}
              onChange={(e) => setBirthHeightCm(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm soft-surface outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-2xl text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          {savedNotice ? "Сохранено ✓" : "Сохранить профиль малыша"}
        </button>
      </form>

      {/* Current Parent Profile */}
      <form onSubmit={handleSaveParent} className="card-surface rounded-3xl p-5 space-y-3.5">
        <h2 className="text-base font-bold">Ваш профиль на этом устройстве</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Ваше имя (подпись в записях)
            </label>
            <input
              type="text"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
              Роль в семье
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl soft-surface">
              {(
                [
                  { value: "mom", label: "Мама" },
                  { value: "dad", label: "Папа" },
                  { value: "caregiver", label: "Близкие" },
                ] as const
              ).map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setParentRole(r.value)}
                  className="py-1.5 rounded-lg text-xs font-semibold"
                  style={{
                    backgroundColor: parentRole === r.value ? "var(--bg-surface)" : "transparent",
                    color: parentRole === r.value ? "var(--accent-primary)" : "var(--text-secondary)",
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-2xl text-sm font-semibold soft-surface"
          style={{ color: "var(--accent-primary)" }}
        >
          {parentSavedNotice ? "Сохранено ✓" : "Обновить имя и роль"}
        </button>
      </form>

      {/* Family Room & Cloud Sync */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Users className="w-5 h-5" style={{ color: "var(--accent-primary)" }} />
            Семейная синхронизация
          </h2>
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0"
            style={{ backgroundColor: syncBadge.bg, color: syncBadge.color }}
          >
            {syncBadge.label}
          </span>
        </div>

        <CloudSyncCard settings={settings} />

        {!isSupabaseConfigured() && (
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Для облачной синхронизации между телефонами добавьте ключи Supabase в <code>.env.local</code> и примените SQL-миграции из <code>supabase/migrations/</code>.
          </p>
        )}
      </section>

      {/* Appearance & Backup */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <h2 className="text-base font-bold">Удобство и резервная копия</h2>
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full py-3 px-4 rounded-2xl text-sm font-semibold soft-surface flex items-center justify-center gap-2"
        >
          {theme === "night" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          {theme === "night" ? "Включить дневную тему" : "Включить ночной режим (3 часа ночи)"}
        </button>

        {/* Авто-ночной режим по расписанию */}
        <div className="p-3.5 rounded-2xl soft-surface space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold">Авто-ночной режим по расписанию</div>
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Мягкая тёмная тема включается сама вечером и отключается утром
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void updateFamilySettings({
                  autoNightMode: !settings.autoNightMode,
                  nightStartHour: settings.nightStartHour ?? 22,
                  nightEndHour: settings.nightEndHour ?? 7,
                })
              }
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors"
              style={{
                backgroundColor: settings.autoNightMode
                  ? "var(--accent-sleep)"
                  : "var(--border-subtle)",
                color: settings.autoNightMode ? "#fff" : "var(--text-secondary)",
              }}
            >
              {settings.autoNightMode ? "Вкл" : "Выкл"}
            </button>
          </div>

          {settings.autoNightMode && (
            <div className="flex items-center gap-2.5 text-xs pt-1">
              <label className="flex items-center gap-1.5">
                <span style={{ color: "var(--text-secondary)" }}>С</span>
                <select
                  value={settings.nightStartHour ?? 22}
                  onChange={(e) =>
                    void updateFamilySettings({ nightStartHour: Number(e.target.value) })
                  }
                  className="rounded-xl px-2.5 py-1.5 card-surface outline-none font-semibold"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span style={{ color: "var(--text-secondary)" }}>До</span>
                <select
                  value={settings.nightEndHour ?? 7}
                  onChange={(e) =>
                    void updateFamilySettings({ nightEndHour: Number(e.target.value) })
                  }
                  className="rounded-xl px-2.5 py-1.5 card-surface outline-none font-semibold"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="py-3 px-4 rounded-2xl text-sm font-semibold soft-surface flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            Скачать полный бэкап (JSON)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-3 px-4 rounded-2xl text-sm font-semibold soft-surface flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Восстановить из JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>

        {backupNotice && (
          <p className="text-xs px-3 py-2 rounded-xl soft-surface" style={{ color: "var(--text-secondary)" }}>
            {backupNotice}
          </p>
        )}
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
