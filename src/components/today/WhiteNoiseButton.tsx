"use client";

import React, { useState } from "react";
import { CloudRain, Play, Square, Timer, Volume2, VolumeX, Waves, Wind } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  useWhiteNoise,
  type WhiteNoiseSound,
  type WhiteNoiseTimerMinutes,
} from "@/components/providers/WhiteNoiseProvider";

const SOUND_OPTIONS: Array<{
  id: WhiteNoiseSound;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "brown", label: "Тёплый шум", hint: "Глубокий, как в животике", icon: Waves },
  { id: "pink", label: "Розовый шум", hint: "Ровный и мягкий", icon: Volume2 },
  { id: "rain", label: "Мягкий дождь", hint: "Плавный шелест", icon: CloudRain },
  { id: "shush", label: "Ш-ш-ш", hint: "Ритмичное шипение", icon: Wind },
];

const TIMER_OPTIONS: Array<{ value: WhiteNoiseTimerMinutes; label: string }> = [
  { value: null, label: "Без таймера" },
  { value: 15, label: "15 мин" },
  { value: 30, label: "30 мин" },
  { value: 60, label: "60 мин" },
];

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function WhiteNoiseButton() {
  const {
    playing,
    sound,
    volume,
    timerMinutes,
    remainingSeconds,
    toggle,
    setSound,
    setVolume,
    setTimerMinutes,
  } = useWhiteNoise();
  const [open, setOpen] = useState(false);

  const badgeLabel = playing
    ? remainingSeconds !== null
      ? `${Math.ceil(remainingSeconds / 60)}м`
      : "Вкл"
    : "Шум";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-95"
        style={{
          backgroundColor: playing ? "var(--accent-sleep)" : "var(--bg-surface-soft)",
          color: playing ? "#fff" : "var(--text-secondary)",
        }}
        title="Белый шум для укладывания"
      >
        {playing ? <Volume2 className="w-4 h-4 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
        <span>{badgeLabel}</span>
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title="Белый шум для сна">
        <div className="space-y-4">
          {/* Play / Stop */}
          <button
            type="button"
            onClick={toggle}
            className="w-full py-3.5 rounded-2xl text-white font-semibold flex items-center justify-center gap-2 transition-transform active:scale-95"
            style={{
              backgroundColor: playing ? "var(--accent-primary)" : "var(--accent-sleep)",
            }}
          >
            {playing ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4" />}
            {playing
              ? remainingSeconds !== null
                ? `Остановить (${formatCountdown(remainingSeconds)})`
                : "Остановить шум"
              : "Включить шум"}
          </button>

          {/* Звуки */}
          <div>
            <div className="text-xs font-medium mb-2" style={{ color: "var(--text-secondary)" }}>
              Выберите звук
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SOUND_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = sound === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSound(opt.id)}
                    className="p-3 rounded-2xl text-left flex items-start gap-2.5 transition-all"
                    style={{
                      backgroundColor: active
                        ? "var(--accent-sleep-soft)"
                        : "var(--bg-surface-soft)",
                      color: active ? "var(--accent-sleep)" : "var(--text-primary)",
                    }}
                  >
                    <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div
                        className="text-[11px] mt-0.5 leading-snug"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {opt.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Громкость */}
          <div>
            <div className="flex items-center justify-between text-xs font-medium mb-1.5">
              <span style={{ color: "var(--text-secondary)" }}>Громкость</span>
              <span>{Math.round((volume / 0.8) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.8}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full accent-[#6d7eb8]"
            />
          </div>

          {/* Таймер автоотключения */}
          <div>
            <div
              className="text-xs font-medium mb-2 flex items-center gap-1.5"
              style={{ color: "var(--text-secondary)" }}
            >
              <Timer className="w-3.5 h-3.5" />
              Автоотключение
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TIMER_OPTIONS.map((opt) => {
                const active = timerMinutes === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => setTimerMinutes(opt.value)}
                    className="py-2 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      backgroundColor: active
                        ? "var(--accent-sleep)"
                        : "var(--bg-surface-soft)",
                      color: active ? "#fff" : "var(--text-secondary)",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Шум продолжает играть при переходе между вкладками приложения.
          </p>
        </div>
      </BottomSheet>
    </>
  );
}
