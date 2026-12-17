import { createId, db, generateInviteCode, queueSync } from "@/lib/db/dexie";
import { flushSyncQueue } from "@/lib/sync/syncEngine";
import type {
  BabyProfile,
  CareEvent,
  CareEventMetadata,
  CareEventType,
  FamilySettings,
  Gender,
  ParentRole,
  ReminderItem,
} from "@/types/baby";

export async function createInitialProfile(input: {
  babyName: string;
  gender: Gender;
  birthDate: string;
  birthWeightG?: number;
  birthHeightCm?: number;
  parentName: string;
  parentRole: ParentRole;
  familyName?: string;
}): Promise<{ baby: BabyProfile; settings: FamilySettings }> {
  const now = new Date().toISOString();
  const familyId = createId();
  const babyId = createId();

  const settings: FamilySettings = {
    id: "current",
    familyId,
    familyName: input.familyName?.trim() || `Семья ${input.babyName}`,
    inviteCode: generateInviteCode(),
    parentRole: input.parentRole,
    parentName: input.parentName.trim() || (input.parentRole === "mom" ? "Мама" : "Папа"),
    theme: "day",
    telegramEnabled: false,
    pushEnabled: false,
  };

  const baby: BabyProfile = {
    id: babyId,
    familyId,
    name: input.babyName.trim(),
    gender: input.gender,
    birthDate: input.birthDate,
    birthWeightG: input.birthWeightG,
    birthHeightCm: input.birthHeightCm,
    createdAt: now,
    updatedAt: now,
  };

  const defaultReminders: ReminderItem[] = [
    {
      id: createId(),
      familyId,
      babyId,
      type: "feeding",
      title: "Пора предложить кормление",
      intervalMinutes: 180,
      dailyTime: null,
      enabled: true,
      notifyPush: true,
      notifyTelegram: false,
      updatedAt: now,
    },
    {
      id: createId(),
      familyId,
      babyId,
      type: "vitamin",
      title: "Витамин D3 (ежедневно утром)",
      intervalMinutes: null,
      dailyTime: "09:30",
      enabled: true,
      notifyPush: true,
      notifyTelegram: false,
      updatedAt: now,
    },
    {
      id: createId(),
      familyId,
      babyId,
      type: "diaper",
      title: "Проверить подгузник",
      intervalMinutes: 180,
      dailyTime: null,
      enabled: false,
      notifyPush: true,
      notifyTelegram: false,
      updatedAt: now,
    },
  ];

  await db.transaction("rw", [db.settings, db.babies, db.reminders], async () => {
    await db.settings.put(settings);
    await db.babies.put(baby);
    await db.reminders.bulkPut(defaultReminders);
  });

  await queueSync("babies", baby.id, "upsert", baby as unknown as Record<string, unknown>);
  for (const r of defaultReminders) {
    await queueSync("reminders", r.id, "upsert", r as unknown as Record<string, unknown>);
  }
  void flushSyncQueue();

  return { baby, settings };
}

export async function logCareEvent(input: {
  babyId: string;
  familyId: string;
  authorName?: string;
  type: CareEventType;
  startedAt?: string;
  endedAt?: string | null;
  isActive?: boolean;
  metadata?: CareEventMetadata;
  notes?: string;
}): Promise<CareEvent> {
  const now = new Date().toISOString();
  const event: CareEvent = {
    id: createId(),
    familyId: input.familyId,
    babyId: input.babyId,
    authorName: input.authorName,
    type: input.type,
    startedAt: input.startedAt ?? now,
    endedAt: input.endedAt ?? null,
    isActive: Boolean(input.isActive),
    metadata: input.metadata ?? {},
    notes: input.notes?.trim() || undefined,
    updatedAt: now,
    deletedAt: null,
  };

  await db.careEvents.put(event);
  await queueSync("care_events", event.id, "upsert", event as unknown as Record<string, unknown>);
  void flushSyncQueue();
  return event;
}

export async function stopActiveEvent(
  eventId: string,
  extraMetadata?: CareEventMetadata,
  notes?: string
): Promise<void> {
  const existing = await db.careEvents.get(eventId);
  if (!existing) return;
  const now = new Date().toISOString();
  const updated: CareEvent = {
    ...existing,
    endedAt: now,
    isActive: false,
    metadata: { ...existing.metadata, ...(extraMetadata ?? {}) },
    notes: notes !== undefined ? notes.trim() || undefined : existing.notes,
    updatedAt: now,
  };
  await db.careEvents.put(updated);
  await queueSync("care_events", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export async function deleteCareEvent(eventId: string): Promise<void> {
  const existing = await db.careEvents.get(eventId);
  if (!existing) return;
  const now = new Date().toISOString();
  const updated: CareEvent = {
    ...existing,
    isActive: false,
    deletedAt: now,
    updatedAt: now,
  };
  await db.careEvents.put(updated);
  await queueSync("care_events", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export async function updateBabyProfile(
  babyId: string,
  patch: Partial<Pick<BabyProfile, "name" | "gender" | "birthDate" | "birthWeightG" | "birthHeightCm">>
): Promise<void> {
  const existing = await db.babies.get(babyId);
  if (!existing) return;
  const updated: BabyProfile = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await db.babies.put(updated);
  await queueSync("babies", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export async function toggleThemeSetting(): Promise<"day" | "night"> {
  const current = await db.settings.get("current");
  const next: "day" | "night" = current?.theme === "night" ? "day" : "night";
  if (current) {
    await db.settings.put({ ...current, theme: next });
  }
  return next;
}

export async function upsertReminder(item: ReminderItem): Promise<void> {
  const updated = { ...item, updatedAt: new Date().toISOString() };
  await db.reminders.put(updated);
  await queueSync("reminders", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export async function deleteReminder(id: string): Promise<void> {
  await db.reminders.delete(id);
}
