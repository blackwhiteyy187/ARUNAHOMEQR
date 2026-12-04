import {User} from 'firebase/auth';
import {ConsumptionLog, WeeklySchedule, Worker} from '../types';

export function initAuth(_onLogin: (user: User, token: string) => void, onLogout: () => void) {
  queueMicrotask(onLogout);
  return () => undefined;
}

export async function googleSignIn(): Promise<{user: User; accessToken: string} | null> { return null; }
export async function googleSignOut() { return undefined; }
export async function findOrCreateSpreadsheet(_token: string): Promise<string> { throw new Error('Google Sheets belum dikonfigurasi.'); }
export async function exportToGoogleSheets(_token: string, _sheetId: string, _workers: Worker[], _schedules: WeeklySchedule[], _logs: ConsumptionLog[]) { return undefined; }
export async function importFromGoogleSheets(_token: string, _sheetId: string): Promise<{workers: Worker[]; schedules: WeeklySchedule[]; logs: ConsumptionLog[]}> { throw new Error('Google Sheets belum dikonfigurasi.'); }
