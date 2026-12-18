"use client";

import React, { useState } from "react";
import { Award, Check } from "lucide-react";
import { updateMilestone } from "@/lib/db/actions";
import type { MilestoneRecord } from "@/types/baby";

interface MilestonesTabProps {
  milestones: MilestoneRecord[];
}

export function MilestonesTab({ milestones }: MilestonesTabProps) {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const sorted = [...milestones].sort((a, b) => a.expectedMonth - b.expectedMonth);
  const achievedCount = sorted.filter((m) => Boolean(m.achievedAt)).length;

  const handleToggle = async (m: MilestoneRecord) => {
    const today = new Date().toISOString().slice(0, 10);
    await updateMilestone(m.id, {
      achievedAt: m.achievedAt ? null : today,
    });
  };

  const handleSaveNote = async (id: string) => {
    await updateMilestone(id, { notes: noteDraft });
    setEditingNoteId(null);
    setNoteDraft("");
  };

  return (
    <section className="card-surface rounded-3xl p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold flex items-center gap-1.5">
            <Award className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
            Вехи развития (0–12 мес)
          </h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Отмечено: {achievedCount} из {sorted.length} • каждый малыш развивается в своём темпе
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {sorted.map((m) => {
          const done = Boolean(m.achievedAt);
          return (
            <div key={m.id} className="p-3.5 rounded-2xl soft-surface space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{m.title}</div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Ориентир: ~{m.expectedMonth} мес
                    {m.achievedAt ? ` • Освоено ${m.achievedAt}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggle(m)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
                  style={{
                    backgroundColor: done ? "var(--accent-diaper)" : "var(--bg-surface)",
                    color: done ? "#fff" : "var(--text-secondary)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {done && <Check className="w-3.5 h-3.5" />}
                  {done ? "Есть" : "Отметить"}
                </button>
              </div>

              {done && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="date"
                    value={m.achievedAt ?? ""}
                    onChange={(e) =>
                      void updateMilestone(m.id, { achievedAt: e.target.value || null })
                    }
                    className="rounded-lg px-2 py-1 text-[11px] card-surface outline-none"
                  />
                  {editingNoteId === m.id ? (
                    <div className="flex-1 flex gap-1.5 min-w-[180px]">
                      <input
                        type="text"
                        placeholder="Памятная заметка..."
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        className="flex-1 rounded-lg px-2.5 py-1 text-xs card-surface outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveNote(m.id)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white"
                        style={{ backgroundColor: "var(--accent-primary)" }}
                      >
                        Ок
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(m.id);
                        setNoteDraft(m.notes ?? "");
                      }}
                      className="text-[11px] font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {m.notes ? `«${m.notes}» (изменить)` : "+ Добавить заметку"}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
