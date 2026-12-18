import Dexie, { type EntityTable } from "dexie";
import type {
  BabyProfile,
  CareEvent,
  FamilySettings,
  Measurement,
  MilestoneRecord,
  ReminderItem,
  SolidFoodRecord,
  SyncQueueItem,
  ToothRecord,
  VaccinationRecord,
} from "@/types/baby";

class MakaBabyDB extends Dexie {
  babies!: EntityTable<BabyProfile, "id">;
  careEvents!: EntityTable<CareEvent, "id">;
  reminders!: EntityTable<ReminderItem, "id">;
  measurements!: EntityTable<Measurement, "id">;
  vaccinations!: EntityTable<VaccinationRecord, "id">;
  teeth!: EntityTable<ToothRecord, "id">;
  solidFoods!: EntityTable<SolidFoodRecord, "id">;
  milestones!: EntityTable<MilestoneRecord, "id">;
  settings!: EntityTable<FamilySettings, "id">;
  syncQueue!: EntityTable<SyncQueueItem, "id">;

  constructor() {
    super("MakaBabyDB");
    this.version(1).stores({
      babies: "id, familyId, updatedAt",
      careEvents: "id, babyId, familyId, type, startedAt, isActive, deletedAt",
      reminders: "id, babyId, familyId, type, enabled",
      settings: "id",
      syncQueue: "++id, table, recordId, createdAt",
    });
    this.version(2).stores({
      babies: "id, familyId, updatedAt",
      careEvents: "id, babyId, familyId, type, startedAt, isActive, deletedAt",
      reminders: "id, babyId, familyId, type, enabled",
      measurements: "id, babyId, familyId, measuredAt",
      vaccinations: "id, babyId, familyId, vaccineCode, status",
      teeth: "id, babyId, familyId, toothCode",
      settings: "id",
      syncQueue: "++id, table, recordId, createdAt",
    });
    this.version(3).stores({
      babies: "id, familyId, updatedAt",
      careEvents: "id, babyId, familyId, type, startedAt, isActive, deletedAt",
      reminders: "id, babyId, familyId, type, enabled",
      measurements: "id, babyId, familyId, measuredAt",
      vaccinations: "id, babyId, familyId, vaccineCode, status",
      teeth: "id, babyId, familyId, toothCode",
      solidFoods: "id, babyId, familyId, triedAt",
      milestones: "id, babyId, familyId, milestoneCode",
      settings: "id",
      syncQueue: "++id, table, recordId, createdAt",
    });
  }
}

export const db = new MakaBabyDB();

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "MAKA-";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function queueSync(
  table: SyncQueueItem["table"],
  recordId: string,
  action: SyncQueueItem["action"],
  payload: Record<string, unknown>
): Promise<void> {
  await db.syncQueue.add({
    table,
    recordId,
    action,
    payload,
    createdAt: new Date().toISOString(),
  });
}
