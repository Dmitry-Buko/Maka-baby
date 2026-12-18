import type { FoodCategory, FoodReaction } from "@/types/baby";

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  vegetable: "Овощи",
  fruit: "Фрукты",
  grain: "Каши",
  protein: "Мясо / яйцо",
  dairy: "Молочное",
  other: "Другое",
};

export const FOOD_REACTION_META: Record<
  FoodReaction,
  { label: string; tone: "ok" | "good" | "muted" | "warn" | "danger" }
> = {
  none: { label: "Без реакции", tone: "ok" },
  liked: { label: "Понравилось", tone: "good" },
  disliked: { label: "Не понравилось", tone: "muted" },
  mild_rash: { label: "Лёгкая сыпь", tone: "warn" },
  allergy: { label: "Аллергия", tone: "danger" },
};

export const COMMON_SOLID_FOODS: Array<{ name: string; category: FoodCategory }> = [
  { name: "Кабачок", category: "vegetable" },
  { name: "Брокколи", category: "vegetable" },
  { name: "Цветная капуста", category: "vegetable" },
  { name: "Тыква", category: "vegetable" },
  { name: "Морковь", category: "vegetable" },
  { name: "Гречневая каша", category: "grain" },
  { name: "Рисовая каша", category: "grain" },
  { name: "Кукурузная каша", category: "grain" },
  { name: "Яблоко", category: "fruit" },
  { name: "Груша", category: "fruit" },
  { name: "Банан", category: "fruit" },
  { name: "Чернослив", category: "fruit" },
  { name: "Индейка", category: "protein" },
  { name: "Кролик", category: "protein" },
  { name: "Говядина", category: "protein" },
  { name: "Желток", category: "protein" },
  { name: "Творожок", category: "dairy" },
  { name: "Кефир", category: "dairy" },
];

export interface DefaultMilestoneItem {
  code: string;
  title: string;
  expectedMonth: number;
}

export const DEFAULT_MILESTONES: DefaultMilestoneItem[] = [
  { code: "head_lift", title: "Уверенно держит голову на животике", expectedMonth: 2 },
  { code: "first_smile", title: "Первая осознанная улыбка", expectedMonth: 2 },
  { code: "cooing", title: "Гуление (гласные звуки «агу»)", expectedMonth: 3 },
  { code: "reach_toys", title: "Тянется и хватает игрушки", expectedMonth: 4 },
  { code: "roll_belly", title: "Переворот со спины на живот", expectedMonth: 4 },
  { code: "laugh", title: "Смеётся вслух", expectedMonth: 5 },
  { code: "roll_back", title: "Переворот с живота на спину", expectedMonth: 5 },
  { code: "sit_unsupported", title: "Сидит самостоятельно без опоры", expectedMonth: 7 },
  { code: "babble", title: "Лепет (слоги «ма-ма», «ба-ба», «па-па»)", expectedMonth: 7 },
  { code: "army_crawl", title: "Ползает по-пластунски", expectedMonth: 7 },
  { code: "crawl_fours", title: "Ползает на четвереньках", expectedMonth: 8 },
  { code: "pull_stand", title: "Встаёт у опоры", expectedMonth: 9 },
  { code: "pincer_grasp", title: "Пинцетный захват двумя пальчиками", expectedMonth: 9 },
  { code: "wave_bye", title: "Машет «пока» или играет в ладушки", expectedMonth: 10 },
  { code: "cruise", title: "Ходит вдоль опоры", expectedMonth: 11 },
  { code: "first_steps", title: "Первые самостоятельные шаги", expectedMonth: 12 },
];
