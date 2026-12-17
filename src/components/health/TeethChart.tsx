"use client";

import React from "react";
import { BABY_TEETH_CATALOG } from "@/lib/health/healthCatalog";
import type { ToothRecord } from "@/types/baby";

interface TeethChartProps {
  teeth: ToothRecord[];
  onToggleTooth: (toothCode: string) => void;
}

export function TeethChart({ teeth, onToggleTooth }: TeethChartProps) {
  const eruptedMap = new Map(teeth.map((t) => [t.toothCode, t]));
  const upper = BABY_TEETH_CATALOG.filter((t) => t.jaw === "upper");
  const lower = BABY_TEETH_CATALOG.filter((t) => t.jaw === "lower");

  const renderRow = (list: typeof upper, title: string) => (
    <div className="space-y-2">
      <div className="text-[11px] font-semibold text-center uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
        {title}
      </div>
      <div className="grid grid-cols-10 gap-1">
        {list.map((tooth) => {
          const rec = eruptedMap.get(tooth.code);
          const isErupted = Boolean(rec);
          return (
            <button
              key={tooth.code}
              type="button"
              onClick={() => onToggleTooth(tooth.code)}
              title={`${tooth.label} (${tooth.expectedMonths})`}
              className="h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-bold transition-all active:scale-95"
              style={{
                backgroundColor: isErupted ? "var(--accent-primary)" : "var(--bg-surface-soft)",
                color: isErupted ? "#fff" : "var(--text-muted)",
                border: isErupted ? "1px solid var(--accent-primary)" : "1px solid var(--border-subtle)",
              }}
            >
              <span>{isErupted ? "✓" : "•"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {renderRow(upper, "Верхняя челюсть")}
      <div className="border-t border-dashed" style={{ borderColor: "var(--border-subtle)" }} />
      {renderRow(lower, "Нижняя челюсть")}
      <p className="text-[11px] text-center" style={{ color: "var(--text-muted)" }}>
        Нажмите на любой зубик, чтобы отметить его появление (или снять отметку).
      </p>
    </div>
  );
}
