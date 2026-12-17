"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  LogIn,
  LogOut,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { enableCloudFamily, joinCloudFamily } from "@/lib/sync/syncEngine";
import { useApp } from "@/components/providers/AppProvider";
import type { FamilySettings, ParentRole } from "@/types/baby";

interface CloudSyncCardProps {
  settings: FamilySettings;
}

interface FamilyMemberInfo {
  display_name: string;
  role: ParentRole;
}

const ROLE_LABELS: Record<ParentRole, string> = {
  mom: "Мама",
  dad: "Папа",
  caregiver: "Близкие",
};

export function CloudSyncCard({ settings }: CloudSyncCardProps) {
  const { syncNow, syncStatus, lastSyncError } = useApp();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [members, setMembers] = useState<FamilyMemberInfo[]>([]);
  const [checkedMembership, setCheckedMembership] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [joinCode, setJoinCode] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const configured = isSupabaseConfigured();

  const loadFamilyMembers = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("family_members")
      .select("display_name, role")
      .eq("family_id", settings.familyId);
    if (!error && data) {
      setMembers(data as FamilyMemberInfo[]);
    } else {
      setMembers([]);
    }
    setCheckedMembership(true);
  }, [settings.familyId]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      const mail = data.user?.email ?? null;
      setUserEmail(mail);
      if (mail) {
        void loadFamilyMembers();
      } else {
        setMembers([]);
        setCheckedMembership(true);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_ev, session) => {
      const mail = session?.user?.email ?? null;
      setUserEmail(mail);
      if (mail) {
        void loadFamilyMembers();
      } else {
        setMembers([]);
        setCheckedMembership(true);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [loadFamilyMembers]);

  if (!configured) return null;

  const isCloudConnected = Boolean(userEmail) && (members.length > 0 || syncStatus === "synced");

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(settings.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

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
          setStatusMsg("Аккаунт создан! Теперь включите облако или введите код семьи.");
          await loadFamilyMembers();
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setStatusMsg(`Ошибка входа: ${error.message}`);
        } else {
          await loadFamilyMembers();
          setStatusMsg("Вы успешно вошли!");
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
        await loadFamilyMembers();
      }
      setStatusMsg(
        res.ok
          ? `Облако включено! Код для второго родителя: ${settings.inviteCode}`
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
        await loadFamilyMembers();
        setShowAdvanced(false);
        setJoinCode("");
      }
      setStatusMsg(
        res.ok
          ? "Вы присоединились к семье! Данные малыша синхронизированы."
          : `Ошибка подключения: ${res.error}`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setMembers([]);
    setShowAdvanced(false);
    setStatusMsg("Вы вышли из облачного аккаунта (локальные данные сохранены).");
  };

  return (
    <div className="space-y-3">
      {!userEmail ? (
        <form onSubmit={handleAuth} className="space-y-2.5">
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Войдите или создайте аккаунт, чтобы синхронизировать записи между телефонами мамы и папы в реальном времени.
          </p>
          <div className="flex items-center justify-between pt-1">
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
      ) : isCloudConnected ? (
        <div className="space-y-3">
          {/* Чёткий статус активной синхронизации */}
          <div
            className="rounded-2xl p-3.5 space-y-2"
            style={{ backgroundColor: "var(--accent-diaper-soft)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className="text-xs font-bold flex items-center gap-1.5"
                style={{ color: "var(--accent-diaper)" }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Облачная синхронизация работает
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center gap-1 text-[11px] font-semibold"
                style={{ color: "var(--text-muted)" }}
              >
                <LogOut className="w-3 h-3" />
                Выйти
              </button>
            </div>

            <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Аккаунт: <strong>{userEmail}</strong>
            </div>

            {members.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {members.map((m, idx) => (
                  <span
                    key={`${m.display_name}-${idx}`}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full card-surface"
                  >
                    {m.display_name} ({ROLE_LABELS[m.role] ?? m.role})
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={busy || syncStatus === "syncing"}
            onClick={() => void syncNow()}
            className="w-full py-2.5 rounded-xl text-xs font-semibold soft-surface flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
            {syncStatus === "syncing" ? "Синхронизация..." : "Синхронизировать сейчас"}
          </button>

          {/* Код семьи и смена семьи спрятаны под аккуратным спойлером */}
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full py-1.5 text-xs font-medium flex items-center justify-center gap-1"
            style={{ color: "var(--text-muted)" }}
          >
            <span>Пригласить близких или сменить семью</span>
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showAdvanced && (
            <div
              className="pt-3 border-t space-y-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center justify-between p-3 rounded-2xl soft-surface">
                <div>
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Код приглашения семьи
                  </div>
                  <div className="text-base font-mono font-bold tracking-wider">
                    {settings.inviteCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold card-surface flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Скопировано" : "Копировать"}
                </button>
              </div>

              <form onSubmit={handleJoinFamily} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Код другой семьи (MAKA-...)"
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
                  Войти
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* Пользователь вошёл в аккаунт, но ещё не подключил облако семьи */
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

          {checkedMembership && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleEnableCloud}
                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
                style={{ backgroundColor: "var(--accent-diaper)" }}
              >
                <Cloud className="w-4 h-4" />
                Включить облако для семьи ({settings.inviteCode})
              </button>

              <form onSubmit={handleJoinFamily} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Или введите код семьи (MAKA-...)"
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
            </>
          )}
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
