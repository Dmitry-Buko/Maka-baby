"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, Plus, Trash2, Utensils } from "lucide-react";
import { addSolidFood, deleteSolidFood } from "@/lib/db/actions";
import {
  COMMON_SOLID_FOODS,
  FOOD_CATEGORY_LABELS,
  FOOD_REACTION_META,
} from "@/lib/health/solidsAndMilestonesCatalog";
import type { FoodCategory, FoodReaction, SolidFoodRecord } from "@/types/baby";

interface SolidsTabProps {
  familyId: string;
  babyId: string;
  solidFoods: SolidFoodRecord[];
}

export function SolidsTab({ familyId, babyId, solidFoods }: SolidsTabProps) {
  const [foodName, setFoodName] = useState("");
  const [category, setCategory] = useState<FoodCategory>("vegetable");
  const [triedAt, setTriedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [reaction, setReaction] = useState<FoodReaction>("none");
  const [portion, setPortion] = useState("");
  const [notes, setNotes] = useState("");

  const triedNames = new Set(solidFoods.map((s) => s.foodName.toLowerCase()));
  const flaggedCount = solidFoods.filter(
    (s) => s.reaction === "mild_rash" || s.reaction === "allergy"
  ).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName.trim()) return;
    await addSolidFood({
      familyId,
      babyId,
      foodName: foodName.trim(),
      category,
      triedAt,
      reaction,
      portion,
      notes,
    });
    setFoodName("");
    setPortion("");
    setNotes("");
    setReaction("none");
  };

  return (
    <div className="space-y-4">
      {/* Сводка */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="card-surface rounded-2xl p-3.5">
          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Введено продуктов
          </div>
          <div className="text-xl font-bold mt-0.5">{solidFoods.length}</div>
        </div>
        <div className="card-surface rounded-2xl p-3.5">
          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Отмечены реакции
          </div>
          <div
            className="text-xl font-bold mt-0.5"
            style={{ color: flaggedCount > 0 ? "var(--accent-primary)" : "var(--accent-diaper)" }}
          >
            {flaggedCount}
          </div>
        </div>
      </div>

      {/* Быстрый выбор первых продуктов */}
      <section className="card-surface rounded-3xl p-5 space-y-3">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Utensils className="w-4 h-4" style={{ color: "var(--accent-feeding)" }} />
            Популярные первые продукты
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
            Нажмите на продукт, чтобы быстро подставить его в форму
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_SOLID_FOODS.map((item) => {
            const tried = triedNames.has(item.name.toLowerCase());
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => {
                  setFoodName(item.name);
                  setCategory(item.category);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-all"
                style={{
                  backgroundColor: tried
                    ? "var(--accent-diaper-soft)"
                    : "var(--bg-surface-soft)",
                  color: tried ? "var(--accent-diaper)" : "var(--text-secondary)",
                }}
              >
                {tried && <Check className="w-3 h-3" />}
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Форма добавления */}
      <form onSubmit={handleAdd} className="card-surface rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-bold">Записать прикорм</h3>
        <div className="grid sm:grid-cols-2 gap-2">
          <input
            type="text"
            required
            placeholder="Продукт (напр. Кабачок)"
            value={foodName}
            onChange={(e) => setFoodName(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as FoodCategory)}
            className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
          >
            {(Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {FOOD_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={triedAt}
            onChange={(e) => setTriedAt(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
          />
          <input
            type="text"
            placeholder="Порция (напр. 1 ч.л. или 40 г)"
            value={portion}
            onChange={(e) => setPortion(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
          />
        </div>

        <div>
          <div className="text-[11px] font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
            Реакция малыша
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(FOOD_REACTION_META) as FoodReaction[]).map((r) => {
              const active = reaction === r;
              const isAlert = r === "mild_rash" || r === "allergy";
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReaction(r)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all"
                  style={{
                    backgroundColor: active
                      ? isAlert
                        ? "var(--accent-primary)"
                        : "var(--accent-diaper)"
                      : "var(--bg-surface-soft)",
                    color: active ? "#fff" : "var(--text-secondary)",
                  }}
                >
                  {FOOD_REACTION_META[r].label}
                </button>
              );
            })}
          </div>
        </div>

        <input
          type="text"
          placeholder="Заметка (необязательно)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl px-3 py-2 text-xs soft-surface outline-none"
        />

        <button
          type="submit"
          disabled={!foodName.trim()}
          className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          <Plus className="w-4 h-4" />
          Добавить продукт
        </button>
      </form>

      {/* Список введённых продуктов */}
      <section className="card-surface rounded-3xl p-4 space-y-2">
        <h3 className="text-sm font-bold px-1">Дневник прикорма</h3>
        {solidFoods.length === 0 ? (
          <p className="text-xs py-6 text-center" style={{ color: "var(--text-muted)" }}>
            Когда начнёте прикорм (обычно с 4–6 мес), отмечайте здесь новые продукты и реакцию.
          </p>
        ) : (
          <div className="space-y-2">
            {solidFoods.map((item) => {
              const meta = FOOD_REACTION_META[item.reaction];
              const isAlert = item.reaction === "mild_rash" || item.reaction === "allergy";
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl soft-surface flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">{item.foodName}</span>
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
                        style={{
                          backgroundColor: isAlert
                            ? "var(--accent-primary-soft)"
                            : "var(--accent-diaper-soft)",
                          color: isAlert ? "var(--accent-primary)" : "var(--accent-diaper)",
                        }}
                      >
                        {isAlert && <AlertTriangle className="w-3 h-3" />}
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                      {FOOD_CATEGORY_LABELS[item.category]} • {item.triedAt}
                      {item.portion ? ` • ${item.portion}` : ""}
                    </div>
                    {item.notes && (
                      <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                        {item.notes}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteSolidFood(item.id)}
                    aria-label="Удалить продукт"
                    className="p-1.5 shrink-0"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
