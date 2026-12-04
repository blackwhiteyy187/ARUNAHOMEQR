import {ConsumptionLog, WeeklySchedule, Worker} from '../types';

type Unsubscribe = () => void;
const subscribe = <T>(callback: (items: T[]) => void): Unsubscribe => { queueMicrotask(() => callback([])); return () => undefined; };

export const subscribeWorkers = (_pin: string, callback: (items: Worker[]) => void) => subscribe(callback);
export const subscribeSchedules = (_pin: string, callback: (items: WeeklySchedule[]) => void) => subscribe(callback);
export const subscribeLogs = (_pin: string, callback: (items: ConsumptionLog[]) => void) => subscribe(callback);
export async function cloudSaveWorker(_pin: string, _item: Worker) { return undefined; }
export async function cloudDeleteWorker(_pin: string, _id: string) { return undefined; }
export async function cloudSaveSchedule(_pin: string, _item: WeeklySchedule) { return undefined; }
export async function cloudSaveLog(_pin: string, _item: ConsumptionLog) { return undefined; }
export async function cloudDeleteLog(_pin: string, _id: string) { return undefined; }
export async function cloudBatchSaveWorkers(_pin: string, _items: Worker[]) { return undefined; }
export async function cloudBatchSaveSchedules(_pin: string, _items: WeeklySchedule[]) { return undefined; }
export async function cloudBatchSaveLogs(_pin: string, _items: ConsumptionLog[]) { return undefined; }
export async function cloudBatchDeleteWorkers(_pin: string, _ids: string[]) { return undefined; }
export async function testConnection(_pin: string) { return false; }
