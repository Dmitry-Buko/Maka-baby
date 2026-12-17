"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Clock,
  HeartPulse,
  Home,
  Moon,
  Settings,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { OnboardingView } from "@/components/onboarding/OnboardingView";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Сегодня", icon: Home },
  { href: "/timeline", label: "Лента", icon: Clock },
  { href: "/health", label: "Здоровье", icon: HeartPulse },
  { href: "/stats", label: "Статистика", icon: BarChart3 },
  { href: "/reminders", label: "Напоминания", icon: Bell },
  { href: "/settings", label: "Семья", icon: Settings },
];

const MOBILE_NAV_ITEMS = [
  { href: "/", label: "Сегодня", icon: Home },
  { href: "/timeline", label: "Лента", icon: Clock },
  { href: "/health", label: "Здоровье", icon: HeartPulse },
  { href: "/stats", label: "Статистика", icon: BarChart3 },
  { href: "/settings", label: "Семья", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isReady, baby, theme, toggleTheme, syncStatus } = useApp();

  if (!isReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="text-sm animate-pulse" style={{ color: "var(--text-muted)" }}>
          Загружаем дневник малыша...
        </div>
      </div>
    );
  }

  if (!baby) {
    return <OnboardingView />;
  }

  const syncBadge =
    syncStatus === "synced"
      ? { label: "Синхронизировано", icon: Wifi, color: "var(--accent-diaper)" }
      : syncStatus === "offline"
      ? { label: "Оффлайн", icon: WifiOff, color: "var(--accent-extra)" }
      : { label: "Локально", icon: Wifi, color: "var(--text-muted)" };

  const SyncIcon = syncBadge.icon;

  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 p-5 justify-between border-r"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="text-lg font-bold tracking-tight">Maka Baby</div>
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                Дневник: {baby.name}
              </div>
            </div>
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

          <nav className="space-y-1.5">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: active ? "var(--accent-primary-soft)" : "transparent",
                    color: active ? "var(--accent-primary)" : "var(--text-secondary)",
                  }}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs soft-surface"
          style={{ color: syncBadge.color }}
        >
          <SyncIcon className="w-3.5 h-3.5" />
          <span>{syncBadge.label}</span>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-8">
        <div className="max-w-2xl mx-auto px-4 pt-4 sm:px-6 sm:pt-6 safe-top">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t safe-bottom print:hidden"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="grid grid-cols-5 px-2 pt-2">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-center py-1 gap-1 rounded-xl transition-colors"
                style={{
                  color: active ? "var(--accent-primary)" : "var(--text-muted)",
                }}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.8} />
                <span className="text-[11px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
