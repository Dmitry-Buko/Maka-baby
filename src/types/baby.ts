export type Gender = "boy" | "girl";
export type ParentRole = "mom" | "dad" | "caregiver";

export type CareEventType =
  | "feeding"
  | "diaper"
  | "sleep"
  | "pumping"
  | "vitamin"
  | "bath"
  | "walk"
  | "temperature"
  | "medicine"
  | "note";

export type FeedingMethod = "breast" | "bottle";
export type BreastSide = "left" | "right" | "both";
export type BottleContent = "breast_milk" | "formula" | "water";

export interface FeedingMetadata {
  method: FeedingMethod;
  side?: BreastSide;
  bottleContent?: BottleContent;
  amountMl?: number;
}

export type DiaperKind = "wet" | "dirty" | "both";
export interface DiaperMetadata {
  kind: DiaperKind;
  color?: "yellow" | "green" | "brown" | "dark";
  rashCream?: boolean;
}

export interface SleepMetadata {
  location?: "crib" | "arms" | "stroller" | "cosleep";
  quality?: "calm" | "restless";
}

export interface PumpingMetadata {
  side: BreastSide;
  amountMl: number;
}

export interface ExtraMetadata {
  label?: string;
  temperatureC?: number;
  medicineName?: string;
  dose?: string;
  vitaminName?: string;
}

export type CareEventMetadata = Partial<
  FeedingMetadata & DiaperMetadata & SleepMetadata & PumpingMetadata & ExtraMetadata
>;

export interface BabyProfile {
  id: string;
  familyId: string;
  name: string;
  gender: Gender;
  birthDate: string; // ISO string
  birthWeightG?: number;
  birthHeightCm?: number;
  createdAt: string;
  updatedAt: string;
}

export interface FamilySettings {
  id: string; // "current"
  familyId: string;
  familyName: string;
  inviteCode: string;
  parentRole: ParentRole;
  parentName: string;
  theme: "day" | "night";
  telegramEnabled: boolean;
  pushEnabled: boolean;
}

export interface CareEvent {
  id: string;
  familyId: string;
  babyId: string;
  authorName?: string;
  type: CareEventType;
  startedAt: string; // ISO string
  endedAt?: string | null;
  isActive: boolean;
  metadata: CareEventMetadata;
  notes?: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export type ReminderType = "feeding" | "vitamin" | "sleep" | "diaper" | "custom";

export interface ReminderItem {
  id: string;
  familyId: string;
  babyId: string;
  type: ReminderType;
  title: string;
  intervalMinutes?: number | null;
  dailyTime?: string | null; // "09:00"
  enabled: boolean;
  notifyPush: boolean;
  notifyTelegram: boolean;
  updatedAt: string;
}

export interface SyncQueueItem {
  id?: number;
  table: "babies" | "care_events" | "reminders";
  recordId: string;
  action: "upsert" | "delete";
  payload: Record<string, unknown>;
  createdAt: string;
}
