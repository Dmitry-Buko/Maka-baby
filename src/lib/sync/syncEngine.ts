import { db } from "@/lib/db/dexie";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { CareEvent } from "@/types/baby";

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
