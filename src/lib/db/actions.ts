import { createId, db, generateInviteCode, queueSync } from "@/lib/db/dexie";
import { flushSyncQueue } from "@/lib/sync/syncEngine";
import type {
  BabyProfile,
  CareEvent,
  CareEventMetadata,
  CareEventType,
  FamilySettings,
  FoodCategory,
  FoodReaction,
  Gender,
  Measurement,
  MilestoneRecord,
  ParentRole,
  ReminderItem,
  SolidFoodRecord,
  ToothRecord,
  VaccinationRecord,
  VaccinationStatus,
} from "@/types/baby";
import { DEFAULT_VACCINE_SCHEDULE } from "@/lib/health/healthCatalog";
import { DEFAULT_MILESTONES } from "@/lib/health/solidsAndMilestonesCatalog";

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
    activeBabyId: babyId,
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

export async function updateCareEvent(
  eventId: string,
  patch: {
    startedAt?: string;
    endedAt?: string | null;
    isActive?: boolean;
    metadata?: CareEventMetadata;
    notes?: string;
  }
): Promise<CareEvent | null> {
  const existing = await db.careEvents.get(eventId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const updated: CareEvent = {
    ...existing,
    startedAt: patch.startedAt ?? existing.startedAt,
    endedAt: patch.endedAt !== undefined ? patch.endedAt : existing.endedAt,
    isActive: patch.isActive !== undefined ? patch.isActive : existing.isActive,
    metadata: patch.metadata !== undefined ? { ...existing.metadata, ...patch.metadata } : existing.metadata,
    notes: patch.notes !== undefined ? patch.notes.trim() || undefined : existing.notes,
    updatedAt: now,
  };
  await db.careEvents.put(updated);
  await queueSync("care_events", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
  return updated;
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

export async function updateFamilySettings(
  patch: Partial<
    Pick<
      FamilySettings,
      | "parentName"
      | "parentRole"
      | "familyName"
      | "activeBabyId"
      | "theme"
      | "autoNightMode"
      | "nightStartHour"
      | "nightEndHour"
      | "telegramEnabled"
      | "telegramChatId"
      | "pushEnabled"
    >
  >
): Promise<FamilySettings | null> {
  const current = await db.settings.get("current");
  if (!current) return null;
  const updated: FamilySettings = {
    ...current,
    ...patch,
  };
  await db.settings.put(updated);
  return updated;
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
  const existing = await db.reminders.get(id);
  await db.reminders.delete(id);
  if (existing) {
    await queueSync("reminders", id, "delete", { familyId: existing.familyId });
    void flushSyncQueue();
  }
}

// --- Этап 2: Здоровье и рост (замеры, прививки, зубы) ---

export async function addMeasurement(input: {
  familyId: string;
  babyId: string;
  measuredAt: string;
  weightG?: number | null;
  heightCm?: number | null;
  headCm?: number | null;
  notes?: string;
}): Promise<Measurement> {
  const item: Measurement = {
    id: createId(),
    familyId: input.familyId,
    babyId: input.babyId,
    measuredAt: input.measuredAt,
    weightG: input.weightG ?? null,
    heightCm: input.heightCm ?? null,
    headCm: input.headCm ?? null,
    notes: input.notes?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  await db.measurements.put(item);
  await queueSync("measurements", item.id, "upsert", item as unknown as Record<string, unknown>);
  void flushSyncQueue();
  return item;
}

export async function deleteMeasurement(id: string): Promise<void> {
  const existing = await db.measurements.get(id);
  await db.measurements.delete(id);
  if (existing) {
    await queueSync("measurements", id, "delete", { familyId: existing.familyId });
    void flushSyncQueue();
  }
}

export async function ensureDefaultVaccinations(
  familyId: string,
  babyId: string
): Promise<void> {
  const existing = await db.vaccinations.where("babyId").equals(babyId).count();
  if (existing > 0) return;

  const now = new Date().toISOString();
  const records: VaccinationRecord[] = DEFAULT_VACCINE_SCHEDULE.map((v) => ({
    id: createId(),
    familyId,
    babyId,
    vaccineCode: v.code,
    title: v.title,
    recommendedAgeLabel: v.recommendedAgeLabel,
    recommendedMonth: v.recommendedMonth,
    status: "pending",
    administeredAt: null,
    updatedAt: now,
  }));

  await db.vaccinations.bulkPut(records);
  for (const rec of records) {
    await queueSync("vaccinations", rec.id, "upsert", rec as unknown as Record<string, unknown>);
  }
  void flushSyncQueue();
}

export async function updateVaccination(
  id: string,
  patch: { status?: VaccinationStatus; administeredAt?: string | null; brand?: string; notes?: string }
): Promise<void> {
  const existing = await db.vaccinations.get(id);
  if (!existing) return;
  const updated: VaccinationRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await db.vaccinations.put(updated);
  await queueSync("vaccinations", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export async function toggleToothRecord(input: {
  familyId: string;
  babyId: string;
  toothCode: string;
  eruptedAt?: string;
}): Promise<void> {
  const existing = await db.teeth
    .where("babyId")
    .equals(input.babyId)
    .filter((t) => t.toothCode === input.toothCode)
    .first();

  if (existing) {
    await db.teeth.delete(existing.id);
    await queueSync("teeth", existing.id, "delete", { familyId: existing.familyId });
    void flushSyncQueue();
    return;
  }

  const record: ToothRecord = {
    id: createId(),
    familyId: input.familyId,
    babyId: input.babyId,
    toothCode: input.toothCode,
    eruptedAt: input.eruptedAt ?? new Date().toISOString().slice(0, 10),
    updatedAt: new Date().toISOString(),
  };
  await db.teeth.put(record);
  await queueSync("teeth", record.id, "upsert", record as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export async function addBabyProfile(input: {
  familyId: string;
  name: string;
  gender: Gender;
  birthDate: string;
  birthWeightG?: number;
  birthHeightCm?: number;
}): Promise<BabyProfile> {
  const now = new Date().toISOString();
  const baby: BabyProfile = {
    id: createId(),
    familyId: input.familyId,
    name: input.name.trim(),
    gender: input.gender,
    birthDate: input.birthDate,
    birthWeightG: input.birthWeightG,
    birthHeightCm: input.birthHeightCm,
    createdAt: now,
    updatedAt: now,
  };
  await db.babies.put(baby);
  await updateFamilySettings({ activeBabyId: baby.id });
  await queueSync("babies", baby.id, "upsert", baby as unknown as Record<string, unknown>);
  void flushSyncQueue();
  return baby;
}

export async function setActiveBabyId(babyId: string): Promise<void> {
  await updateFamilySettings({ activeBabyId: babyId });
}

export async function deleteBabyProfile(
  babyId: string
): Promise<{ ok: boolean; error?: string }> {
  const allBabies = await db.babies.toArray();
  const target = allBabies.find((b) => b.id === babyId);
  if (!target) {
    return { ok: false, error: "Профиль малыша не найден" };
  }
  if (allBabies.length <= 1) {
    return { ok: false, error: "Нельзя удалить единственный профиль малыша" };
  }

  const remaining = allBabies.filter((b) => b.id !== babyId);
  const nextActiveId = remaining[0].id;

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
      db.settings,
    ],
    async () => {
      await db.babies.delete(babyId);
      await db.careEvents.where("babyId").equals(babyId).delete();
      await db.reminders.where("babyId").equals(babyId).delete();
      await db.measurements.where("babyId").equals(babyId).delete();
      await db.vaccinations.where("babyId").equals(babyId).delete();
      await db.teeth.where("babyId").equals(babyId).delete();
      await db.solidFoods.where("babyId").equals(babyId).delete();
      await db.milestones.where("babyId").equals(babyId).delete();

      const currentSettings = await db.settings.get("current");
      if (currentSettings && currentSettings.activeBabyId === babyId) {
        await db.settings.put({ ...currentSettings, activeBabyId: nextActiveId });
      }
    }
  );

  await queueSync("babies", babyId, "delete", { familyId: target.familyId });
  void flushSyncQueue();
  return { ok: true };
}

// --- Этап 3: Прикорм и вехи развития (Milestones) ---

export async function addSolidFood(input: {
  familyId: string;
  babyId: string;
  foodName: string;
  category: FoodCategory;
  triedAt: string;
  reaction: FoodReaction;
  portion?: string;
  notes?: string;
}): Promise<SolidFoodRecord> {
  const record: SolidFoodRecord = {
    id: createId(),
    familyId: input.familyId,
    babyId: input.babyId,
    foodName: input.foodName.trim(),
    category: input.category,
    triedAt: input.triedAt,
    reaction: input.reaction,
    portion: input.portion?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  await db.solidFoods.put(record);
  await queueSync("solid_foods", record.id, "upsert", record as unknown as Record<string, unknown>);
  void flushSyncQueue();
  return record;
}

export async function deleteSolidFood(id: string): Promise<void> {
  const existing = await db.solidFoods.get(id);
  await db.solidFoods.delete(id);
  if (existing) {
    await queueSync("solid_foods", id, "delete", { familyId: existing.familyId });
    void flushSyncQueue();
  }
}

export async function ensureDefaultMilestones(
  familyId: string,
  babyId: string
): Promise<void> {
  const existing = await db.milestones.where("babyId").equals(babyId).count();
  if (existing > 0) return;

  const now = new Date().toISOString();
  const records: MilestoneRecord[] = DEFAULT_MILESTONES.map((m) => ({
    id: createId(),
    familyId,
    babyId,
    milestoneCode: m.code,
    title: m.title,
    expectedMonth: m.expectedMonth,
    achievedAt: null,
    updatedAt: now,
  }));

  await db.milestones.bulkPut(records);
  for (const rec of records) {
    await queueSync("milestones", rec.id, "upsert", rec as unknown as Record<string, unknown>);
  }
  void flushSyncQueue();
}

export async function updateMilestone(
  id: string,
  patch: { achievedAt?: string | null; notes?: string }
): Promise<void> {
  const existing = await db.milestones.get(id);
  if (!existing) return;
  const updated: MilestoneRecord = {
    ...existing,
    achievedAt: patch.achievedAt !== undefined ? patch.achievedAt : existing.achievedAt,
    notes: patch.notes !== undefined ? patch.notes.trim() || undefined : existing.notes,
    updatedAt: new Date().toISOString(),
  };
  await db.milestones.put(updated);
  await queueSync("milestones", updated.id, "upsert", updated as unknown as Record<string, unknown>);
  void flushSyncQueue();
}

export interface BackupPayload {
  exportedAt?: string;
  app?: string;
  babies?: BabyProfile[];
  careEvents?: CareEvent[];
  reminders?: ReminderItem[];
  measurements?: Measurement[];
  vaccinations?: VaccinationRecord[];
  teeth?: ToothRecord[];
  solidFoods?: SolidFoodRecord[];
  milestones?: MilestoneRecord[];
}

export async function importBackupData(payload: BackupPayload): Promise<{
  babies: number;
  careEvents: number;
  reminders: number;
  measurements: number;
  vaccinations: number;
  teeth: number;
  solidFoods: number;
  milestones: number;
}> {
  const babies = Array.isArray(payload.babies) ? payload.babies : [];
  const careEvents = Array.isArray(payload.careEvents) ? payload.careEvents : [];
  const reminders = Array.isArray(payload.reminders) ? payload.reminders : [];
  const measurements = Array.isArray(payload.measurements) ? payload.measurements : [];
  const vaccinations = Array.isArray(payload.vaccinations) ? payload.vaccinations : [];
  const teeth = Array.isArray(payload.teeth) ? payload.teeth : [];
  const solidFoods = Array.isArray(payload.solidFoods) ? payload.solidFoods : [];
  const milestones = Array.isArray(payload.milestones) ? payload.milestones : [];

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
      if (babies.length > 0) await db.babies.bulkPut(babies);
      if (careEvents.length > 0) await db.careEvents.bulkPut(careEvents);
      if (reminders.length > 0) await db.reminders.bulkPut(reminders);
      if (measurements.length > 0) await db.measurements.bulkPut(measurements);
      if (vaccinations.length > 0) await db.vaccinations.bulkPut(vaccinations);
      if (teeth.length > 0) await db.teeth.bulkPut(teeth);
      if (solidFoods.length > 0) await db.solidFoods.bulkPut(solidFoods);
      if (milestones.length > 0) await db.milestones.bulkPut(milestones);
    }
  );

  for (const b of babies) {
    await queueSync("babies", b.id, "upsert", b as unknown as Record<string, unknown>);
  }
  for (const e of careEvents) {
    await queueSync("care_events", e.id, "upsert", e as unknown as Record<string, unknown>);
  }
  for (const r of reminders) {
    await queueSync("reminders", r.id, "upsert", r as unknown as Record<string, unknown>);
  }
  for (const m of measurements) {
    await queueSync("measurements", m.id, "upsert", m as unknown as Record<string, unknown>);
  }
  for (const v of vaccinations) {
    await queueSync("vaccinations", v.id, "upsert", v as unknown as Record<string, unknown>);
  }
  for (const t of teeth) {
    await queueSync("teeth", t.id, "upsert", t as unknown as Record<string, unknown>);
  }
  for (const sf of solidFoods) {
    await queueSync("solid_foods", sf.id, "upsert", sf as unknown as Record<string, unknown>);
  }
  for (const ms of milestones) {
    await queueSync("milestones", ms.id, "upsert", ms as unknown as Record<string, unknown>);
  }
  void flushSyncQueue();

  return {
    babies: babies.length,
    careEvents: careEvents.length,
    reminders: reminders.length,
    measurements: measurements.length,
    vaccinations: vaccinations.length,
    teeth: teeth.length,
    solidFoods: solidFoods.length,
    milestones: milestones.length,
  };
}
