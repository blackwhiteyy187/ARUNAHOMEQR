import { initializeApp, getApp, getApps } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  deleteDoc, 
  writeBatch,
  getDocFromServer
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { Worker, WeeklySchedule, ConsumptionLog } from "../types";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize/get Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Error handling protocol required by firebase-integration skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous
    },
    operationType,
    path
  };
  console.error("Firestore Sync Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test Connection on Boot
export async function testConnection(pin: string) {
  try {
    await getDocFromServer(doc(db, "aruna_rooms", pin));
    console.log("Firebase connection verified for group: " + pin);
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Firebase is offline. Please check your network connection.");
    }
  }
}

// 1. Subscribe to Workers
export function subscribeWorkers(pin: string, onUpdate: (workers: Worker[]) => void) {
  const path = `aruna_rooms/${pin}/workers`;
  return onSnapshot(
    collection(db, "aruna_rooms", pin, "workers"),
    (snapshot) => {
      const workersList: Worker[] = [];
      snapshot.forEach((doc) => {
        workersList.push(doc.data() as Worker);
      });
      onUpdate(workersList);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// 2. Subscribe to Weekly Schedules
export function subscribeSchedules(pin: string, onUpdate: (schedules: WeeklySchedule[]) => void) {
  const path = `aruna_rooms/${pin}/schedules`;
  return onSnapshot(
    collection(db, "aruna_rooms", pin, "schedules"),
    (snapshot) => {
      const scheduleList: WeeklySchedule[] = [];
      snapshot.forEach((doc) => {
        scheduleList.push(doc.data() as WeeklySchedule);
      });
      onUpdate(scheduleList);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// 3. Subscribe to Consumption Logs
export function subscribeLogs(pin: string, onUpdate: (logs: ConsumptionLog[]) => void) {
  const path = `aruna_rooms/${pin}/logs`;
  return onSnapshot(
    collection(db, "aruna_rooms", pin, "logs"),
    (snapshot) => {
      const logList: ConsumptionLog[] = [];
      snapshot.forEach((doc) => {
        logList.push(doc.data() as ConsumptionLog);
      });
      onUpdate(logList);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// --- Write CRUD operations with robust remote calls ---

export async function cloudSaveWorker(pin: string, worker: Worker) {
  const path = `aruna_rooms/${pin}/workers/${worker.id}`;
  try {
    await setDoc(doc(db, "aruna_rooms", pin, "workers", worker.id), worker);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudDeleteWorker(pin: string, id: string) {
  const path = `aruna_rooms/${pin}/workers/${id}`;
  try {
    await deleteDoc(doc(db, "aruna_rooms", pin, "workers", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudSaveSchedule(pin: string, schedule: WeeklySchedule) {
  const path = `aruna_rooms/${pin}/schedules/${schedule.id}`;
  try {
    await setDoc(doc(db, "aruna_rooms", pin, "schedules", schedule.id), schedule);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudSaveLog(pin: string, log: ConsumptionLog) {
  const path = `aruna_rooms/${pin}/logs/${log.id}`;
  try {
    await setDoc(doc(db, "aruna_rooms", pin, "logs", log.id), log);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudDeleteLog(pin: string, id: string) {
  const path = `aruna_rooms/${pin}/logs/${id}`;
  try {
    await deleteDoc(doc(db, "aruna_rooms", pin, "logs", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Batch write to migrate or sync large numbers of workers
export async function cloudBatchSaveWorkers(pin: string, workers: Worker[]) {
  const path = `aruna_rooms/${pin}/workers (batch)`;
  try {
    const batch = writeBatch(db);
    workers.forEach((worker) => {
      const ref = doc(db, "aruna_rooms", pin, "workers", worker.id);
      batch.set(ref, worker);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Batch delete of workers
export async function cloudBatchDeleteWorkers(pin: string, workerIds: string[]) {
  const path = `aruna_rooms/${pin}/workers (batch delete)`;
  try {
    const batch = writeBatch(db);
    workerIds.forEach((id) => {
      const ref = doc(db, "aruna_rooms", pin, "workers", id);
      batch.delete(ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudBatchSaveSchedules(pin: string, schedules: WeeklySchedule[]) {
  const path = `aruna_rooms/${pin}/schedules (batch)`;
  try {
    const batch = writeBatch(db);
    schedules.forEach((schedule) => {
      const ref = doc(db, "aruna_rooms", pin, "schedules", schedule.id);
      batch.set(ref, schedule);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudBatchSaveLogs(pin: string, logs: ConsumptionLog[]) {
  const path = `aruna_rooms/${pin}/logs (batch)`;
  try {
    const batch = writeBatch(db);
    logs.forEach((log) => {
      const ref = doc(db, "aruna_rooms", pin, "logs", log.id);
      batch.set(ref, log);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}


