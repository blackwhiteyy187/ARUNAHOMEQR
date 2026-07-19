import { Worker, WeeklySchedule, ConsumptionLog, WeekSelection } from "./types";

// Helper to format Date objects as YYYY-MM-DD
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Helper to get current YYYY-MM
export function getCurrentMonthStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

// Compute week of the month (1-5) based on day of month
export function getCurrentWeekOfMonth(date: Date = new Date()): WeekSelection {
  const day = date.getDate();
  if (day <= 7) return 1;
  if (day <= 14) return 2;
  if (day <= 21) return 3;
  if (day <= 28) return 4;
  return 5;
}

// Month name long format in Indonesian
export function getIndonesianMonthName(yearMonth: string): string {
  if (!yearMonth) return "";
  const [year, month] = yearMonth.split("-");
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const idx = parseInt(month, 10) - 1;
  return `${months[idx] || month} ${year}`;
}

// Mock birthday dates centered around June (since current date is 2026-06-14)
export const INITIAL_WORKERS: Worker[] = [];

// Seed initial monthly schedule for June 2026
export const INITIAL_SCHEDULES: WeeklySchedule[] = [];

// Seed initial consumption logs
export const INITIAL_LOGS: ConsumptionLog[] = [];

// Localstorage keys
const KEYS = {
  WORKERS: "aruna_workers",
  SCHEDULES: "aruna_schedules",
  LOGS: "aruna_logs"
};

export function loadWorkers(): Worker[] {
  const data = localStorage.getItem(KEYS.WORKERS);
  if (!data) {
    localStorage.setItem(KEYS.WORKERS, JSON.stringify(INITIAL_WORKERS));
    return INITIAL_WORKERS;
  }
  try {
    return JSON.parse(data);
  } catch (e) {
    return INITIAL_WORKERS;
  }
}

export function saveWorkers(workers: Worker[]) {
  localStorage.setItem(KEYS.WORKERS, JSON.stringify(workers));
}

export function loadSchedules(): WeeklySchedule[] {
  const data = localStorage.getItem(KEYS.SCHEDULES);
  if (!data) {
    localStorage.setItem(KEYS.SCHEDULES, JSON.stringify(INITIAL_SCHEDULES));
    return INITIAL_SCHEDULES;
  }
  try {
    return JSON.parse(data);
  } catch (e) {
    return INITIAL_SCHEDULES;
  }
}

export function saveSchedules(schedules: WeeklySchedule[]) {
  localStorage.setItem(KEYS.SCHEDULES, JSON.stringify(schedules));
}

export function loadLogs(): ConsumptionLog[] {
  const data = localStorage.getItem(KEYS.LOGS);
  if (!data) {
    localStorage.setItem(KEYS.LOGS, JSON.stringify(INITIAL_LOGS));
    return INITIAL_LOGS;
  }
  try {
    return JSON.parse(data);
  } catch (e) {
    return INITIAL_LOGS;
  }
}

export function saveLogs(logs: ConsumptionLog[]) {
  localStorage.setItem(KEYS.LOGS, JSON.stringify(logs));
}
