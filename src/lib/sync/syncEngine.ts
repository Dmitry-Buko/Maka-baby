import { db } from "@/lib/db/dexie";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  BabyProfile,
  CareEvent,
  FamilySettings,
  Measurement,
  ParentRole,
  ReminderItem,
  ToothRecord,
  VaccinationRecord,
} from "@/types/baby";

export type SyncStatus = "local" | "synced" | "syncing" | "offline" | "error";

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

export async function flushSyncQueue(): Promise<SyncStatus> {
  if (!isSupabaseConfigured()) return "local";
  if (typeof navigator !== "undefined" && !navigator.onLine) return "offline";

  const supabase = getSupabaseClient();
  if (!supabase) return "local";

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return "local";

  const items = await db.syncQueue.orderBy("id").toArray();
  if (items.length === 0) return "synced";

  try {
    for (const item of items) {
      if (item.table === "care_events") {
        const remote = toRemoteEvent(item.payload as unknown as CareEvent);
        const { error } = await supabase.from("care_events").upsert(remote);
        if (error) throw error;
      } else if (item.table === "babies") {
        const b = item.payload as Record<string, unknown>;
        const { error } = await supabase.from("babies").upsert({
          id: b.id,
          family_id: b.familyId,
          name: b.name,
          gender: b.gender,
          birth_date: b.birthDate,
          birth_weight_g: b.birthWeightG ?? null,
          birth_height_cm: b.birthHeightCm ?? null,
          updated_at: b.updatedAt,
        });
        if (error) throw error;
      } else if (item.table === "reminders") {
        const r = item.payload as Record<string, unknown>;
        const { error } = await supabase.from("reminders").upsert({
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
        });
        if (error) throw error;
      } else if (item.table === "measurements") {
        const m = item.payload as unknown as Measurement;
        const { error } = await supabase.from("measurements").upsert({
          id: m.id,
          family_id: m.familyId,
          baby_id: m.babyId,
          measured_at: m.measuredAt,
          weight_g: m.weightG ?? null,
          height_cm: m.heightCm ?? null,
          head_cm: m.headCm ?? null,
          notes: m.notes ?? null,
          updated_at: m.updatedAt,
        });
        if (error) throw error;
      } else if (item.table === "vaccinations") {
        const v = item.payload as unknown as VaccinationRecord;
        const { error } = await supabase.from("vaccinations").upsert({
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
        });
        if (error) throw error;
      } else if (item.table === "teeth") {
        const t = item.payload as unknown as ToothRecord;
        const { error } = await supabase.from("teeth").upsert({
          id: t.id,
          family_id: t.familyId,
          baby_id: t.babyId,
          tooth_code: t.toothCode,
          erupted_at: t.eruptedAt,
          notes: t.notes ?? null,
          updated_at: t.updatedAt,
        });
        if (error) throw error;
      }

      if (item.id !== undefined) {
        await db.syncQueue.delete(item.id);
      }
    }
    return "synced";
  } catch {
    return "error";
  }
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

  // Ставим все текущие локальные данные в очередь на выгрузку в облако
  const [babies, events, reminders, measurements, vaccinations, teeth] = await Promise.all([
    db.babies.toArray(),
    db.careEvents.toArray(),
    db.reminders.toArray(),
    db.measurements.toArray(),
    db.vaccinations.toArray(),
    db.teeth.toArray(),
  ]);

  const now = new Date().toISOString();
  await db.syncQueue.bulkAdd([
    ...babies.map((b) => ({ table: "babies" as const, recordId: b.id, action: "upsert" as const, payload: b as unknown as Record<string, unknown>, createdAt: now })),
    ...events.map((e) => ({ table: "care_events" as const, recordId: e.id, action: "upsert" as const, payload: e as unknown as Record<string, unknown>, createdAt: now })),
    ...reminders.map((r) => ({ table: "reminders" as const, recordId: r.id, action: "upsert" as const, payload: r as unknown as Record<string, unknown>, createdAt: now })),
    ...measurements.map((m) => ({ table: "measurements" as const, recordId: m.id, action: "upsert" as const, payload: m as unknown as Record<string, unknown>, createdAt: now })),
    ...vaccinations.map((v) => ({ table: "vaccinations" as const, recordId: v.id, action: "upsert" as const, payload: v as unknown as Record<string, unknown>, createdAt: now })),
    ...teeth.map((t) => ({ table: "teeth" as const, recordId: t.id, action: "upsert" as const, payload: t as unknown as Record<string, unknown>, createdAt: now })),
  ]);

  const status = await flushSyncQueue();
  if (status === "error") {
    return { ok: false, error: "Семья создана, но не удалось выгрузить часть данных. Проверьте 002_phase2_health_and_family_rpc.sql." };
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

  // Подтягиваем все данные семьи из Supabase
  const [babiesRes, eventsRes, remRes, measRes, vacRes, teethRes] = await Promise.all([
    supabase.from("babies").select("*").eq("family_id", joined.family_id),
    supabase.from("care_events").select("*").eq("family_id", joined.family_id).is("deleted_at", null),
    supabase.from("reminders").select("*").eq("family_id", joined.family_id),
    supabase.from("measurements").select("*").eq("family_id", joined.family_id),
    supabase.from("vaccinations").select("*").eq("family_id", joined.family_id),
    supabase.from("teeth").select("*").eq("family_id", joined.family_id),
  ]);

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

  await db.transaction(
    "rw",
    [db.settings, db.babies, db.careEvents, db.reminders, db.measurements, db.vaccinations, db.teeth],
    async () => {
      await db.settings.put(nextSettings);

      if (babiesRes.data && babiesRes.data.length > 0) {
        await db.babies.clear();
        const mappedBabies: BabyProfile[] = babiesRes.data.map((b) => ({
          id: b.id,
          familyId: b.family_id,
          name: b.name,
          gender: b.gender,
          birthDate: b.birth_date,
          birthWeightG: b.birth_weight_g ?? undefined,
          birthHeightCm: b.birth_height_cm ? Number(b.birth_height_cm) : undefined,
          createdAt: b.created_at,
          updatedAt: b.updated_at,
        }));
        await db.babies.bulkPut(mappedBabies);
      }

      if (eventsRes.data) {
        await db.careEvents.bulkPut(
          (eventsRes.data as RemoteCareEventRow[]).map(fromRemoteEvent)
        );
      }

      if (remRes.data) {
        const mappedRem: ReminderItem[] = remRes.data.map((r) => ({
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
        }));
        await db.reminders.bulkPut(mappedRem);
      }

      if (measRes.data) {
        const mappedMeas: Measurement[] = measRes.data.map((m) => ({
          id: m.id,
          familyId: m.family_id,
          babyId: m.baby_id,
          measuredAt: m.measured_at,
          weightG: m.weight_g,
          heightCm: m.height_cm ? Number(m.height_cm) : null,
          headCm: m.head_cm ? Number(m.head_cm) : null,
          notes: m.notes ?? undefined,
          updatedAt: m.updated_at ?? m.created_at,
        }));
        await db.measurements.bulkPut(mappedMeas);
      }

      if (vacRes.data) {
        const mappedVac: VaccinationRecord[] = vacRes.data.map((v) => ({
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
        }));
        await db.vaccinations.bulkPut(mappedVac);
      }

      if (teethRes.data) {
        const mappedTeeth: ToothRecord[] = teethRes.data.map((t) => ({
          id: t.id,
          familyId: t.family_id,
          babyId: t.baby_id,
          toothCode: t.tooth_code,
          eruptedAt: t.erupted_at,
          notes: t.notes ?? undefined,
          updatedAt: t.updated_at,
        }));
        await db.teeth.bulkPut(mappedTeeth);
      }
    }
  );

  return { ok: true };
}

export function subscribeFamilyRealtime(
  familyId: string,
  onSyncChange?: (status: SyncStatus) => void
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  const channel = supabase
    .channel(`family:${familyId}`)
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
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
