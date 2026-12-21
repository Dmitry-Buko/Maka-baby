import { db } from "@/lib/db/dexie";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  BabyProfile,
  CareEvent,
  FamilySettings,
  Measurement,
  MilestoneRecord,
  ParentRole,
  ReminderItem,
  SolidFoodRecord,
  ToothRecord,
  VaccinationRecord,
} from "@/types/baby";

export type SyncStatus = "local" | "synced" | "syncing" | "offline" | "error";

export interface SyncResult {
  status: SyncStatus;
  error?: string;
}

interface RemoteCareEventRow {
  id: string;
  family_id: string;
  baby_id: string;
  author_name: string | null;
  type: CareEvent["type"];
  started_at: string;
  ended_at: string | null;
  is_active: boolean;
  metadata: CareEvent["metadata"];
  notes: string | null;
  updated_at: string;
  deleted_at: string | null;
}

function toRemoteEvent(event: CareEvent): RemoteCareEventRow {
  return {
    id: event.id,
    family_id: event.familyId,
    baby_id: event.babyId,
    author_name: event.authorName ?? null,
    type: event.type,
    started_at: event.startedAt,
    ended_at: event.endedAt ?? null,
    is_active: event.isActive,
    metadata: event.metadata ?? {},
    notes: event.notes ?? null,
    updated_at: event.updatedAt,
    deleted_at: event.deletedAt ?? null,
  };
}

function fromRemoteEvent(row: RemoteCareEventRow): CareEvent {
  return {
    id: row.id,
    familyId: row.family_id,
    babyId: row.baby_id,
    authorName: row.author_name ?? undefined,
    type: row.type,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    isActive: row.is_active,
    metadata: row.metadata ?? {},
    notes: row.notes ?? undefined,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export function shouldDiscardStaleQueueItem(
  payloadFamilyId: unknown,
  activeFamilyId: string | undefined
): boolean {
  if (!activeFamilyId || typeof payloadFamilyId !== "string") return false;
  return payloadFamilyId !== activeFamilyId;
}

export async function flushSyncQueue(): Promise<SyncResult> {
  if (!isSupabaseConfigured()) return { status: "local" };
  if (typeof navigator !== "undefined" && !navigator.onLine) return { status: "offline" };

  const supabase = getSupabaseClient();
  if (!supabase) return { status: "local" };

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { status: "local" };

  const activeSettings = await db.settings.get("current");
  const activeFamilyId = activeSettings?.familyId;

  const items = await db.syncQueue.orderBy("id").toArray();
  if (items.length === 0) return { status: "synced" };

  let lastError: string | undefined;

  for (const item of items) {
    // Отбрасываем устаревшие элементы от временной семьи (до входа по коду)
    if (shouldDiscardStaleQueueItem(item.payload.familyId, activeFamilyId)) {
      if (item.id !== undefined) await db.syncQueue.delete(item.id);
      continue;
    }

    try {
      let error: { message: string; code?: string } | null = null;

      if (item.action === "delete") {
        ({ error } = await supabase.from(item.table).delete().eq("id", item.recordId));
      } else if (item.table === "care_events") {
        const remote = toRemoteEvent(item.payload as unknown as CareEvent);
        ({ error } = await supabase.from("care_events").upsert(remote));
      } else if (item.table === "babies") {
        const b = item.payload as Record<string, unknown>;
        ({ error } = await supabase.from("babies").upsert({
          id: b.id,
          family_id: b.familyId,
          name: b.name,
          gender: b.gender,
          birth_date: b.birthDate,
          birth_weight_g: b.birthWeightG ?? null,
          birth_height_cm: b.birthHeightCm ?? null,
          updated_at: b.updatedAt,
        }));
      } else if (item.table === "reminders") {
        const r = item.payload as Record<string, unknown>;
        ({ error } = await supabase.from("reminders").upsert({
          id: r.id,
          family_id: r.familyId,
          baby_id: r.babyId,
          type: r.type,
          title: r.title,
          interval_minutes: r.intervalMinutes ?? null,
          daily_time: r.dailyTime ?? null,
          enabled: r.enabled,
          notify_push: r.notifyPush,
          notify_telegram: r.notifyTelegram,
          updated_at: r.updatedAt,
        }));
      } else if (item.table === "measurements") {
        const m = item.payload as unknown as Measurement;
        ({ error } = await supabase.from("measurements").upsert({
          id: m.id,
          family_id: m.familyId,
          baby_id: m.babyId,
          measured_at: m.measuredAt,
          weight_g: m.weightG ?? null,
          height_cm: m.heightCm ?? null,
          head_cm: m.headCm ?? null,
          notes: m.notes ?? null,
          updated_at: m.updatedAt,
        }));
      } else if (item.table === "vaccinations") {
        const v = item.payload as unknown as VaccinationRecord;
        ({ error } = await supabase.from("vaccinations").upsert({
          id: v.id,
          family_id: v.familyId,
          baby_id: v.babyId,
          vaccine_code: v.vaccineCode,
          title: v.title,
          recommended_age_label: v.recommendedAgeLabel,
          recommended_month: v.recommendedMonth,
          status: v.status,
          administered_at: v.administeredAt ?? null,
          brand: v.brand ?? null,
          notes: v.notes ?? null,
          updated_at: v.updatedAt,
        }));
      } else if (item.table === "teeth") {
        const t = item.payload as unknown as ToothRecord;
        ({ error } = await supabase.from("teeth").upsert({
          id: t.id,
          family_id: t.familyId,
          baby_id: t.babyId,
          tooth_code: t.toothCode,
          erupted_at: t.eruptedAt,
          notes: t.notes ?? null,
          updated_at: t.updatedAt,
        }));
      } else if (item.table === "solid_foods") {
        const sf = item.payload as unknown as SolidFoodRecord;
        ({ error } = await supabase.from("solid_foods").upsert({
          id: sf.id,
          family_id: sf.familyId,
          baby_id: sf.babyId,
          food_name: sf.foodName,
          category: sf.category,
          tried_at: sf.triedAt,
          reaction: sf.reaction,
          portion: sf.portion ?? null,
          notes: sf.notes ?? null,
          updated_at: sf.updatedAt,
        }));
      } else if (item.table === "milestones") {
        const ms = item.payload as unknown as MilestoneRecord;
        ({ error } = await supabase.from("milestones").upsert({
          id: ms.id,
          family_id: ms.familyId,
          baby_id: ms.babyId,
          milestone_code: ms.milestoneCode,
          title: ms.title,
          expected_month: ms.expectedMonth,
          achieved_at: ms.achievedAt ?? null,
          notes: ms.notes ?? null,
          updated_at: ms.updatedAt,
        }));
      }

      if (error) {
        // Если таблица solid_foods/milestones ещё не создана (миграция 004 не применена), не блокируем остальную очередь, но сохраняем ошибку
        if (error.code === "42P01" || error.code === "PGRST205") {
          lastError = `${item.table}: таблица не найдена в Supabase (проверьте миграции)`;
          if (item.id !== undefined) await db.syncQueue.delete(item.id);
          continue;
        }
        lastError = `${item.table}: ${error.message}`;
        // Если ошибка прав RLS / некорректных данных (42501 / 23503), убираем «отравленный» элемент, чтобы не блокировал очередь
        if (error.code === "42501" || error.code === "23503" || error.code === "22P02") {
          if (item.id !== undefined) await db.syncQueue.delete(item.id);
        }
        continue;
      }

      if (item.id !== undefined) {
        await db.syncQueue.delete(item.id);
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Ошибка сети при синхронизации";
      return { status: "error", error: lastError };
    }
  }

  return lastError ? { status: "error", error: lastError } : { status: "synced" };
}

export async function pullFamilyData(familyId: string): Promise<SyncResult> {
  if (!isSupabaseConfigured()) return { status: "local" };
  if (typeof navigator !== "undefined" && !navigator.onLine) return { status: "offline" };

  const supabase = getSupabaseClient();
  if (!supabase) return { status: "local" };

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { status: "local" };

  try {
    const [babiesRes, eventsRes, remRes, measRes, vacRes, teethRes, solidsRes, milestonesRes] =
      await Promise.all([
        supabase.from("babies").select("*").eq("family_id", familyId),
        supabase.from("care_events").select("*").eq("family_id", familyId),
        supabase.from("reminders").select("*").eq("family_id", familyId),
        supabase.from("measurements").select("*").eq("family_id", familyId),
        supabase.from("vaccinations").select("*").eq("family_id", familyId),
        supabase.from("teeth").select("*").eq("family_id", familyId),
        supabase.from("solid_foods").select("*").eq("family_id", familyId),
        supabase.from("milestones").select("*").eq("family_id", familyId),
      ]);

    const firstErr =
      babiesRes.error ||
      eventsRes.error ||
      remRes.error ||
      measRes.error ||
      vacRes.error ||
      teethRes.error;
    if (firstErr) {
      return { status: "error", error: firstErr.message };
    }

    await db.transaction(
      "rw",
      [
        db.babies,
        db.careEvents,
        db.reminders,
        db.measurements,
        db.vaccinations,
        db.teeth,
        db.solidFoods,
        db.milestones,
      ],
      async () => {
        if (babiesRes.data && babiesRes.data.length > 0) {
          for (const b of babiesRes.data) {
            const local = await db.babies.get(b.id);
            if (!local || new Date(b.updated_at) >= new Date(local.updatedAt)) {
              await db.babies.put({
                id: b.id,
                familyId: b.family_id,
                name: b.name,
                gender: b.gender,
                birthDate: b.birth_date,
                birthWeightG: b.birth_weight_g ?? undefined,
                birthHeightCm: b.birth_height_cm ? Number(b.birth_height_cm) : undefined,
                createdAt: b.created_at,
                updatedAt: b.updated_at,
              });
            }
          }
        }

        if (eventsRes.data) {
          for (const row of eventsRes.data as RemoteCareEventRow[]) {
            const remote = fromRemoteEvent(row);
            const local = await db.careEvents.get(remote.id);
            if (!local || new Date(remote.updatedAt) >= new Date(local.updatedAt)) {
              await db.careEvents.put(remote);
            }
          }
        }

        if (remRes.data) {
          for (const r of remRes.data) {
            const local = await db.reminders.get(r.id);
            if (!local || new Date(r.updated_at) >= new Date(local.updatedAt)) {
              await db.reminders.put({
                id: r.id,
                familyId: r.family_id,
                babyId: r.baby_id,
                type: r.type,
                title: r.title,
                intervalMinutes: r.interval_minutes,
                dailyTime: r.daily_time,
                enabled: r.enabled,
                notifyPush: r.notify_push,
                notifyTelegram: r.notify_telegram,
                updatedAt: r.updated_at,
              });
            }
          }
        }

        if (measRes.data) {
          for (const m of measRes.data) {
            const updatedAt = m.updated_at ?? m.created_at;
            const local = await db.measurements.get(m.id);
            if (!local || new Date(updatedAt) >= new Date(local.updatedAt)) {
              await db.measurements.put({
                id: m.id,
                familyId: m.family_id,
                babyId: m.baby_id,
                measuredAt: m.measured_at,
                weightG: m.weight_g,
                heightCm: m.height_cm ? Number(m.height_cm) : null,
                headCm: m.head_cm ? Number(m.head_cm) : null,
                notes: m.notes ?? undefined,
                updatedAt,
              });
            }
          }
        }

        if (vacRes.data) {
          for (const v of vacRes.data) {
            const local = await db.vaccinations.get(v.id);
            if (!local || new Date(v.updated_at) >= new Date(local.updatedAt)) {
              await db.vaccinations.put({
                id: v.id,
                familyId: v.family_id,
                babyId: v.baby_id,
                vaccineCode: v.vaccine_code,
                title: v.title,
                recommendedAgeLabel: v.recommended_age_label,
                recommendedMonth: v.recommended_month,
                status: v.status,
                administeredAt: v.administered_at,
                brand: v.brand ?? undefined,
                notes: v.notes ?? undefined,
                updatedAt: v.updated_at,
              });
            }
          }
        }

        if (teethRes.data) {
          for (const t of teethRes.data) {
            const local = await db.teeth.get(t.id);
            if (!local || new Date(t.updated_at) >= new Date(local.updatedAt)) {
              await db.teeth.put({
                id: t.id,
                familyId: t.family_id,
                babyId: t.baby_id,
                toothCode: t.tooth_code,
                eruptedAt: t.erupted_at,
                notes: t.notes ?? undefined,
                updatedAt: t.updated_at,
              });
            }
          }
        }

        if (!solidsRes.error && solidsRes.data) {
          for (const sf of solidsRes.data) {
            const local = await db.solidFoods.get(sf.id);
            if (!local || new Date(sf.updated_at) >= new Date(local.updatedAt)) {
              await db.solidFoods.put({
                id: sf.id,
                familyId: sf.family_id,
                babyId: sf.baby_id,
                foodName: sf.food_name,
                category: sf.category,
                triedAt: sf.tried_at,
                reaction: sf.reaction,
                portion: sf.portion ?? undefined,
                notes: sf.notes ?? undefined,
                updatedAt: sf.updated_at,
              });
            }
          }
        }

        if (!milestonesRes.error && milestonesRes.data) {
          for (const ms of milestonesRes.data) {
            const local = await db.milestones.get(ms.id);
            if (!local || new Date(ms.updated_at) >= new Date(local.updatedAt)) {
              await db.milestones.put({
                id: ms.id,
                familyId: ms.family_id,
                babyId: ms.baby_id,
                milestoneCode: ms.milestone_code,
                title: ms.title,
                expectedMonth: ms.expected_month,
                achievedAt: ms.achieved_at,
                notes: ms.notes ?? undefined,
                updatedAt: ms.updated_at,
              });
            }
          }
        }
      }
    );

    return { status: "synced" };
  } catch (err) {
    return {
      status: "error",
      error: err instanceof Error ? err.message : "Ошибка загрузки данных семьи",
    };
  }
}

export async function syncFamilyFull(familyId: string): Promise<SyncResult> {
  const pushRes = await flushSyncQueue();
  if (pushRes.status === "local" || pushRes.status === "offline") {
    return pushRes;
  }
  const pullRes = await pullFamilyData(familyId);
  if (pushRes.status === "error") return pushRes;
  return pullRes;
}

export async function enableCloudFamily(settings: FamilySettings): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: "Supabase не настроен" };

  const { error: rpcError } = await supabase.rpc("create_family_with_member", {
    p_family_id: settings.familyId,
    p_family_name: settings.familyName,
    p_invite_code: settings.inviteCode,
    p_role: settings.parentRole,
    p_display_name: settings.parentName,
  });

  if (rpcError) {
    return { ok: false, error: rpcError.message };
  }

  const [babies, events, reminders, measurements, vaccinations, teeth, solidFoods, milestones] =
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

  const now = new Date().toISOString();
  await db.syncQueue.clear();
  await db.syncQueue.bulkAdd([
    ...babies.map((b) => ({ table: "babies" as const, recordId: b.id, action: "upsert" as const, payload: b as unknown as Record<string, unknown>, createdAt: now })),
    ...events.map((e) => ({ table: "care_events" as const, recordId: e.id, action: "upsert" as const, payload: e as unknown as Record<string, unknown>, createdAt: now })),
    ...reminders.map((r) => ({ table: "reminders" as const, recordId: r.id, action: "upsert" as const, payload: r as unknown as Record<string, unknown>, createdAt: now })),
    ...measurements.map((m) => ({ table: "measurements" as const, recordId: m.id, action: "upsert" as const, payload: m as unknown as Record<string, unknown>, createdAt: now })),
    ...vaccinations.map((v) => ({ table: "vaccinations" as const, recordId: v.id, action: "upsert" as const, payload: v as unknown as Record<string, unknown>, createdAt: now })),
    ...teeth.map((t) => ({ table: "teeth" as const, recordId: t.id, action: "upsert" as const, payload: t as unknown as Record<string, unknown>, createdAt: now })),
    ...solidFoods.map((sf) => ({ table: "solid_foods" as const, recordId: sf.id, action: "upsert" as const, payload: sf as unknown as Record<string, unknown>, createdAt: now })),
    ...milestones.map((ms) => ({ table: "milestones" as const, recordId: ms.id, action: "upsert" as const, payload: ms as unknown as Record<string, unknown>, createdAt: now })),
  ]);

  const res = await flushSyncQueue();
  if (res.status === "error") {
    return { ok: false, error: res.error || "Не удалось выгрузить данные в облако" };
  }
  return { ok: true };
}

export async function joinCloudFamily(input: {
  inviteCode: string;
  role: ParentRole;
  displayName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: "Supabase не настроен" };

  const { data, error } = await supabase.rpc("join_family_by_code", {
    p_invite_code: input.inviteCode.trim().toUpperCase(),
    p_role: input.role,
    p_display_name: input.displayName.trim() || "Родитель",
  });

  if (error || !data) {
    return { ok: false, error: error?.message || "Не удалось присоединиться к семье" };
  }

  const joined = data as { family_id: string; family_name: string; invite_code: string };
  const currentSettings = await db.settings.get("current");

  const nextSettings: FamilySettings = {
    id: "current",
    familyId: joined.family_id,
    familyName: joined.family_name,
    inviteCode: joined.invite_code,
    parentRole: input.role,
    parentName: input.displayName.trim() || "Родитель",
    theme: currentSettings?.theme ?? "day",
    telegramEnabled: currentSettings?.telegramEnabled ?? false,
    pushEnabled: currentSettings?.pushEnabled ?? false,
  };

  // Полностью очищаем временные локальные записи и очередь старой семьи перед загрузкой реальной
  await db.transaction(
    "rw",
    [
      db.settings,
      db.syncQueue,
      db.babies,
      db.careEvents,
      db.reminders,
      db.measurements,
      db.vaccinations,
      db.teeth,
      db.solidFoods,
      db.milestones,
    ],
    async () => {
      await db.syncQueue.clear();
      await db.babies.clear();
      await db.careEvents.clear();
      await db.reminders.clear();
      await db.measurements.clear();
      await db.vaccinations.clear();
      await db.teeth.clear();
      await db.solidFoods.clear();
      await db.milestones.clear();
      await db.settings.put(nextSettings);
    }
  );

  const pullRes = await pullFamilyData(joined.family_id);
  if (pullRes.status === "error") {
    return { ok: false, error: pullRes.error };
  }

  return { ok: true };
}

export function subscribeFamilyRealtime(
  familyId: string,
  accessToken: string,
  onSyncChange?: (status: SyncStatus) => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  // Передаём актуальный JWT авторизованного пользователя в Realtime-сокет
  supabase.realtime.setAuth(accessToken);

  const channel = supabase
    .channel(`family:${familyId}:${Date.now()}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "care_events",
        filter: `family_id=eq.${familyId}`,
      },
      async (payload) => {
        if (payload.new && typeof payload.new === "object" && "id" in payload.new) {
          const event = fromRemoteEvent(payload.new as RemoteCareEventRow);
          const local = await db.careEvents.get(event.id);
          if (!local || new Date(event.updatedAt) >= new Date(local.updatedAt)) {
            await db.careEvents.put(event);
          }
          onSyncChange?.("synced");
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "measurements",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "vaccinations",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "teeth",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "babies",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "reminders",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "solid_foods",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "milestones",
        filter: `family_id=eq.${familyId}`,
      },
      async () => {
        await pullFamilyData(familyId);
        onSyncChange?.("synced");
      }
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void pullFamilyData(familyId).then((r) => onSyncChange?.(r.status));
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
