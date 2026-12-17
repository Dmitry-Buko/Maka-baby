export interface VaccineTemplate {
  code: string;
  title: string;
  recommendedAgeLabel: string;
  recommendedMonth: number;
}

export const DEFAULT_VACCINE_SCHEDULE: VaccineTemplate[] = [
  { code: "hepb-1", title: "Гепатит B (1-я доза)", recommendedAgeLabel: "В первые 24 часа", recommendedMonth: 0 },
  { code: "bcg", title: "БЦЖ-М (туберкулёз)", recommendedAgeLabel: "3–7 день жизни", recommendedMonth: 0 },
  { code: "hepb-2", title: "Гепатит B (2-я доза)", recommendedAgeLabel: "1 месяц", recommendedMonth: 1 },
  { code: "pcv-1", title: "Пневмококковая (1-я доза)", recommendedAgeLabel: "2 месяца", recommendedMonth: 2 },
  { code: "dtap-1", title: "АКДС / Пентаксим (1-я доза)", recommendedAgeLabel: "3 месяца", recommendedMonth: 3 },
  { code: "polio-1", title: "Полиомиелит (1-я доза)", recommendedAgeLabel: "3 месяца", recommendedMonth: 3 },
  { code: "dtap-2", title: "АКДС / Пентаксим (2-я доза)", recommendedAgeLabel: "4.5 месяца", recommendedMonth: 4 },
  { code: "pcv-2", title: "Пневмококковая (2-я доза)", recommendedAgeLabel: "4.5 месяца", recommendedMonth: 4 },
  { code: "dtap-3", title: "АКДС / Пентаксим (3-я доза)", recommendedAgeLabel: "6 месяцев", recommendedMonth: 6 },
  { code: "hepb-3", title: "Гепатит B (3-я доза)", recommendedAgeLabel: "6 месяцев", recommendedMonth: 6 },
  { code: "mmr-1", title: "Корь, краснуха, паротит (КПК)", recommendedAgeLabel: "12 месяцев", recommendedMonth: 12 },
];

export interface ToothTemplate {
  code: string;
  label: string;
  jaw: "upper" | "lower";
  expectedMonths: string;
}

export const BABY_TEETH_CATALOG: ToothTemplate[] = [
  // Верхняя челюсть (слева направо)
  { code: "u-m2-l", label: "Верхний 2-й моляр (Л)", jaw: "upper", expectedMonths: "25–33 мес" },
  { code: "u-m1-l", label: "Верхний 1-й моляр (Л)", jaw: "upper", expectedMonths: "13–19 мес" },
  { code: "u-c-l", label: "Верхний клык (Л)", jaw: "upper", expectedMonths: "16–22 мес" },
  { code: "u-i2-l", label: "Верхний боковой резец (Л)", jaw: "upper", expectedMonths: "9–13 мес" },
  { code: "u-i1-l", label: "Верхний центральный резец (Л)", jaw: "upper", expectedMonths: "8–12 мес" },
  { code: "u-i1-r", label: "Верхний центральный резец (П)", jaw: "upper", expectedMonths: "8–12 мес" },
  { code: "u-i2-r", label: "Верхний боковой резец (П)", jaw: "upper", expectedMonths: "9–13 мес" },
  { code: "u-c-r", label: "Верхний клык (П)", jaw: "upper", expectedMonths: "16–22 мес" },
  { code: "u-m1-r", label: "Верхний 1-й моляр (П)", jaw: "upper", expectedMonths: "13–19 мес" },
  { code: "u-m2-r", label: "Верхний 2-й моляр (П)", jaw: "upper", expectedMonths: "25–33 мес" },
  // Нижняя челюсть (слева направо)
  { code: "l-m2-l", label: "Нижний 2-й моляр (Л)", jaw: "lower", expectedMonths: "23–31 мес" },
  { code: "l-m1-l", label: "Нижний 1-й моляр (Л)", jaw: "lower", expectedMonths: "14–18 мес" },
  { code: "l-c-l", label: "Нижний клык (Л)", jaw: "lower", expectedMonths: "17–23 мес" },
  { code: "l-i2-l", label: "Нижний боковой резец (Л)", jaw: "lower", expectedMonths: "10–16 мес" },
  { code: "l-i1-l", label: "Нижний центральный резец (Л)", jaw: "lower", expectedMonths: "6–10 мес" },
  { code: "l-i1-r", label: "Нижний центральный резец (П)", jaw: "lower", expectedMonths: "6–10 мес" },
  { code: "l-i2-r", label: "Нижний боковой резец (П)", jaw: "lower", expectedMonths: "10–16 мес" },
  { code: "l-c-r", label: "Нижний клык (П)", jaw: "lower", expectedMonths: "17–23 мес" },
  { code: "l-m1-r", label: "Нижний 1-й моляр (П)", jaw: "lower", expectedMonths: "14–18 мес" },
  { code: "l-m2-r", label: "Нижний 2-й моляр (П)", jaw: "lower", expectedMonths: "23–31 мес" },
];
