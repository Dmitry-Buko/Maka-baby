"use client";

import React, { useEffect, useState } from "react";
import { Cloud, LogIn, LogOut, RefreshCw, UserPlus } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { enableCloudFamily, joinCloudFamily } from "@/lib/sync/syncEngine";
import { useApp } from "@/components/providers/AppProvider";
import type { FamilySettings } from "@/types/baby";

interface CloudSyncCardProps {
  settings: FamilySettings;
}

export function CloudSyncCard({ settings }: CloudSyncCardProps) {
  const { syncNow, syncStatus, lastSyncError } = useApp();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [joinCode, setJoinCode] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const configured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_ev, session) => {
      setUserEmail(session?.user?.email ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (!configured) return null;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !email.trim() || password.length < 6) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setStatusMsg(`Ошибка регистрации: ${error.message}`);
        } else {
          setStatusMsg("Аккаунт создан! Если включено подтверждение почты в Supabase — проверьте Email.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setStatusMsg(`Ошибка входа: ${error.message}`);
        } else {
          setStatusMsg("Вы успешно вошли! Теперь нажмите «Включить облако» или введите код семьи.");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEnableCloud = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await enableCloudFamily(settings);
      if (res.ok) {
        await syncNow();
      }
      setStatusMsg(
        res.ok
          ? `Облако включено! Передайте код ${settings.inviteCode} второму родителю.`
          : `Не удалось включить облако: ${res.error}`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await joinCloudFamily({
        inviteCode: joinCode.trim(),
        role: settings.parentRole,
        displayName: settings.parentName,
      });
      if (res.ok) {
        await syncNow();
      }
      setStatusMsg(
        res.ok
          ? "Вы присоединились к семье! Данные малыша синхронизированы."
          : `Ошибка подключения: ${res.error}`
      );
      if (res.ok) setJoinCode("");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setStatusMsg("Вы вышли из облачного аккаунта (локальные данные сохранены).");
  };

  return (
    <div className="pt-3 border-t space-y-3" style={{ borderColor: "var(--border-subtle)" }}>
      {!userEmail ? (
        <form onSubmit={handleAuth} className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">
              {authMode === "signin" ? "Вход в облако семьи" : "Регистрация родителя"}
            </span>
            <button
              type="button"
              onClick={() => setAuthMode((m) => (m === "signin" ? "signup" : "signin"))}
              className="text-xs font-semibold"
              style={{ color: "var(--accent-primary)" }}
            >
              {authMode === "signin" ? "Создать аккаунт" : "Уже есть аккаунт"}
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Пароль (от 6 символов)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs soft-surface outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <LogIn className="w-4 h-4" />
            {authMode === "signin" ? "Войти" : "Зарегистрироваться"}
          </button>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: "var(--text-secondary)" }}>
              Аккаунт: <strong>{userEmail}</strong>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-1 font-semibold"
              style={{ color: "var(--text-muted)" }}
            >
              <LogOut className="w-3.5 h-3.5" />
              Выйти
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleEnableCloud}
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
            style={{ backgroundColor: "var(--accent-diaper)" }}
          >
            <Cloud className="w-4 h-4" />
            Выгрузить и включить облако для семьи ({settings.inviteCode})
          </button>

          <button
            type="button"
            disabled={busy || syncStatus === "syncing"}
            onClick={() => void syncNow()}
            className="w-full py-2.5 rounded-xl text-xs font-semibold soft-surface flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
            {syncStatus === "syncing" ? "Синхронизация..." : "Синхронизировать сейчас"}
          </button>

          <form onSubmit={handleJoinFamily} className="flex gap-2">
            <input
              type="text"
              placeholder="Код семьи (напр. MAKA-7K2P)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 rounded-xl px-3 py-2 text-xs font-mono soft-surface outline-none"
            />
            <button
              type="submit"
              disabled={busy || !joinCode.trim()}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold soft-surface flex items-center gap-1.5 disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              Войти по коду
            </button>
          </form>
        </div>
      )}

      {(statusMsg || lastSyncError) && (
        <p className="text-xs px-3 py-2 rounded-xl soft-surface" style={{ color: "var(--text-secondary)" }}>
          {statusMsg || `Ошибка синхронизации: ${lastSyncError}`}
        </p>
      )}
    </div>
  );
}
