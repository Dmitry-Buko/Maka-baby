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
  activeBabyId?: string;
  theme: "day" | "night";
  autoNightMode?: boolean;
  nightStartHour?: number; // 0..23, default 22
  nightEndHour?: number; // 0..23, default 7
  telegramEnabled: boolean;
  telegramChatId?: string;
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

export interface Measurement {
  id: string;
  familyId: string;
  babyId: string;
  measuredAt: string; // ISO string
  weightG?: number | null;
  heightCm?: number | null;
  headCm?: number | null;
  notes?: string;
  updatedAt: string;
}

export type VaccinationStatus = "pending" | "done" | "skipped";

export interface VaccinationRecord {
  id: string;
  familyId: string;
  babyId: string;
  vaccineCode: string;
  title: string;
  recommendedAgeLabel: string;
  recommendedMonth: number;
  status: VaccinationStatus;
  administeredAt?: string | null;
  brand?: string;
  notes?: string;
  updatedAt: string;
}

export interface ToothRecord {
  id: string;
  familyId: string;
  babyId: string;
  toothCode: string;
  eruptedAt: string; // ISO date
  notes?: string;
  updatedAt: string;
}

export type FoodCategory = "vegetable" | "fruit" | "grain" | "protein" | "dairy" | "other";
export type FoodReaction = "none" | "liked" | "disliked" | "mild_rash" | "allergy";

export interface SolidFoodRecord {
  id: string;
  familyId: string;
  babyId: string;
  foodName: string;
  category: FoodCategory;
  triedAt: string; // YYYY-MM-DD
  reaction: FoodReaction;
  portion?: string;
  notes?: string;
  updatedAt: string;
}

export interface MilestoneRecord {
  id: string;
  familyId: string;
  babyId: string;
  milestoneCode: string;
  title: string;
  expectedMonth: number;
  achievedAt?: string | null; // YYYY-MM-DD | null
  notes?: string;
  updatedAt: string;
}

export interface SyncQueueItem {
  id?: number;
  table:
    | "babies"
    | "care_events"
    | "reminders"
    | "measurements"
    | "vaccinations"
    | "teeth"
    | "solid_foods"
    | "milestones";
  recordId: string;
  action: "upsert" | "delete";
  payload: Record<string, unknown>;
  createdAt: string;
}
