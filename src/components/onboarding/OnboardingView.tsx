"use client";

import React, { useState } from "react";
import { Baby, Heart, Sparkles } from "lucide-react";
import { createInitialProfile } from "@/lib/db/actions";
import type { Gender, ParentRole } from "@/types/baby";

export function OnboardingView() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [babyName, setBabyName] = useState("");
  const [gender, setGender] = useState<Gender>("boy");
  const [birthDate, setBirthDate] = useState(todayIso);
  const [birthWeightG, setBirthWeightG] = useState("3450");
  const [birthHeightCm, setBirthHeightCm] = useState("52");
  const [parentRole, setParentRole] = useState<ParentRole>("mom");
  const [parentName, setParentName] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!babyName.trim()) return;
    setSaving(true);
    try {
      await createInitialProfile({
        babyName: babyName.trim(),
        gender,
        birthDate: new Date(`${birthDate}T09:00:00`).toISOString(),
        birthWeightG: birthWeightG ? Number(birthWeightG) : undefined,
        birthHeightCm: birthHeightCm ? Number(birthHeightCm) : undefined,
        parentName: parentName.trim() || (parentRole === "mom" ? "Мама" : "Папа"),
        parentRole,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md card-surface rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
            style={{ backgroundColor: "var(--accent-primary-soft)", color: "var(--accent-primary)" }}
          >
            <Baby className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Добро пожаловать в Maka Baby</h1>
          <p className="text-sm mt-2" style={{ color: "var(--text-secondary)" }}>
            Спокойный ежедневный помощник для мамы и папы с первого дня жизни малыша.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Как зовут малыша?</label>
            <input
              type="text"
              required
              placeholder="Например, Марк или Лев"
              value={babyName}
              onChange={(e) => setBabyName(e.target.value)}
              className="w-full rounded-2xl px-4 py-3 text-base soft-surface outline-none focus:ring-2"
              style={{ border: "1px solid var(--border-subtle)" }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">Пол</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: "boy", label: "Сын" },
                    { value: "girl", label: "Дочь" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setGender(opt.value)}
                    className="py-2.5 rounded-xl text-sm font-medium transition-all"
                    style={{
                      backgroundColor:
                        gender === opt.value ? "var(--accent-primary)" : "var(--bg-surface-soft)",
                      color: gender === opt.value ? "#fff" : "var(--text-primary)",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">Дата рождения</label>
              <input
                type="date"
                required
                value={birthDate}
                max={todayIso}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-sm soft-surface outline-none"
                style={{ border: "1px solid var(--border-subtle)" }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                Вес при рождении (г)
              </label>
              <input
                type="number"
                inputMode="numeric"
                placeholder="3450"
                value={birthWeightG}
                onChange={(e) => setBirthWeightG(e.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-sm soft-surface outline-none"
                style={{ border: "1px solid var(--border-subtle)" }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                Рост при рождении (см)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                placeholder="52"
                value={birthHeightCm}
                onChange={(e) => setBirthHeightCm(e.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-sm soft-surface outline-none"
                style={{ border: "1px solid var(--border-subtle)" }}
              />
            </div>
          </div>

          <div className="pt-2 border-t" style={{ borderColor: "var(--border-subtle)" }}>
            <label className="block text-sm font-medium mb-1.5">Кто сейчас настраивает?</label>
            <div className="grid grid-cols-3 gap-2 mb-2.5">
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
                  className="py-2 rounded-xl text-sm font-medium transition-all"
                  style={{
                    backgroundColor:
                      parentRole === r.value ? "var(--accent-primary)" : "var(--bg-surface-soft)",
                    color: parentRole === r.value ? "#fff" : "var(--text-primary)",
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Ваше имя (необязательно)"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm soft-surface outline-none"
              style={{ border: "1px solid var(--border-subtle)" }}
            />
          </div>

          <button
            type="submit"
            disabled={saving || !babyName.trim()}
            className="w-full py-3.5 rounded-2xl font-semibold text-base text-white flex items-center justify-center gap-2 transition-opacity disabled:opacity-50"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Sparkles className="w-5 h-5" />
            {saving ? "Создаём дневник..." : "Начать дневник малыша"}
          </button>

          <p className="text-xs text-center flex items-center justify-center gap-1.5" style={{ color: "var(--text-muted)" }}>
            <Heart className="w-3.5 h-3.5" />
            Работает оффлайн. Пригласить второго родителя можно в Настройках.
          </p>
        </form>
      </div>
    </div>
  );
}
