import React, { useState, useEffect } from "react";
import { 
  loadWorkers, saveWorkers, 
  loadSchedules, saveSchedules, 
  loadLogs, saveLogs,
  getIndonesianMonthName, getCurrentMonthStr, getCurrentWeekOfMonth 
} from "./data";
import { Worker, WeeklySchedule, ConsumptionLog, WeekSelection } from "./types";
import BirthdayReminder from "./components/BirthdayReminder";
import WorkerDatabase from "./components/WorkerDatabase";
import ScheduleManager from "./components/ScheduleManager";
import QrCodeGenerator from "./components/QrCodeGenerator";
import QrScannerPanel from "./components/QrScannerPanel";

import { 
  Home, Users, Calendar, QrCode, Camera, Download, Upload, 
  Sparkles, Coffee, Clock, ShieldCheck, AlertCircle,
  RefreshCw, CheckCircle, Database, LogOut, Link2, Wifi, WifiOff, Settings, Heart
} from "lucide-react";

import { User } from "firebase/auth";
import {
  initAuth,
  googleSignIn,
  googleSignOut,
  findOrCreateSpreadsheet,
  exportToGoogleSheets,
  importFromGoogleSheets
} from "./lib/googleSheets";

import {
  subscribeWorkers,
  subscribeSchedules,
  subscribeLogs,
  cloudSaveWorker,
  cloudDeleteWorker,
  cloudSaveSchedule,
  cloudSaveLog,
  cloudDeleteLog,
  cloudBatchSaveWorkers,
  cloudBatchSaveSchedules,
  cloudBatchSaveLogs,
  cloudBatchDeleteWorkers,
  testConnection
} from "./lib/firebaseSync";

export default function App() {
  // Load initial persistent lists
  const [workers, setWorkers] = useState<Worker[]>(() => loadWorkers());
  const [schedules, setSchedules] = useState<WeeklySchedule[]>(() => loadSchedules());
  const [logs, setLogs] = useState<ConsumptionLog[]>(() => loadLogs());

  // Navigation tab states
  const [activeTab, setActiveTab ] = useState<"dashboard" | "workers" | "schedule" | "qr" | "scan" | "settings">("dashboard");
  
  // Elevated scan target states for synchronization
  const [scanMonth, setScanMonth] = useState<string>(() => getCurrentMonthStr());
  const [scanWeek, setScanWeek] = useState<WeekSelection>(() => getCurrentWeekOfMonth());

  // Cross-navigation support (Database -> QR Card)
  const [singleViewWorker, setSingleViewWorker] = useState<Worker | null>(null);

  // Google Sheets integration state management
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{
    type: "success" | "error" | "info" | null;
    message: string;
  }>({ type: null, message: "" });
  const [autoSync, setAutoSync] = useState<boolean>(() => {
    return localStorage.getItem("aruna_auto_sync") === "true";
  });
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => {
    return localStorage.getItem("aruna_spreadsheet_id");
  });

  // Mode offline untuk gereja susah sinyal
  const [offlineMode, setOfflineMode] = useState<boolean>(() => {
    return localStorage.getItem("aruna_offline_mode") === "true";
  });

  // Listener to keep google login alive
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Load initial guest PIN
  const [guestPin, setGuestPin] = useState<string | null>(() => {
    return localStorage.getItem("aruna_pin");
  });

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  const handleKeyPress = (num: string) => {
    setPinError("");
    if (pinInput.length < 4) {
      const nextInput = pinInput + num;
      setPinInput(nextInput);
      if (nextInput === "1234") {
        setTimeout(() => {
          localStorage.setItem("aruna_pin", "1234");
          setGuestPin("1234");
          setPinInput("");
        }, 150);
      } else if (nextInput.length === 4) {
        setTimeout(() => {
          setPinError("PIN salah. Harap masukkan PIN 1234.");
          setPinInput("");
        }, 300);
      }
    }
  };

  const handleBackspace = () => {
    setPinInput((prev) => prev.slice(0, -1));
    setPinError("");
  };

  // Verify/test remote Firestore on boot
  useEffect(() => {
    if (guestPin) {
      testConnection(guestPin);
    }
  }, [guestPin]);

  // Real-time Firestore sync & migration logic
  useEffect(() => {
    if (!guestPin || offlineMode) return;

    let initializedWorkers = false;
    let initializedSchedules = false;
    let initializedLogs = false;

    // 1. Subscribe to Workers with seamless two-way local-remote merging on first load
    const unsubWorkers = subscribeWorkers(guestPin, (remoteWorkers) => {
      if (!initializedWorkers) {
        const local = loadWorkers();
        const remoteIds = new Set(remoteWorkers.map((w) => w.id));
        const missingOnCloud = local.filter((w) => !remoteIds.has(w.id));

        if (missingOnCloud.length > 0) {
          console.log(`Penyelarasan awal: Mengunggah ${missingOnCloud.length} data pengerja lokal baru ke Cloud...`);
          cloudBatchSaveWorkers(guestPin, missingOnCloud);
        }

        // Merge to avoid drop
        const merged = [...remoteWorkers];
        local.forEach((l) => {
          if (!remoteIds.has(l.id)) {
            merged.push(l);
          }
        });
        setWorkers(merged);
        saveWorkers(merged);
      } else {
        setWorkers(remoteWorkers);
        saveWorkers(remoteWorkers);
      }
      initializedWorkers = true;
    });

    // 2. Subscribe to Weekly Schedules with seamless two-way local-remote merging on first load
    const unsubSchedules = subscribeSchedules(guestPin, (remoteSchedules) => {
      if (!initializedSchedules) {
        const local = loadSchedules();
        const remoteIds = new Set(remoteSchedules.map((s) => s.id));
        const missingOnCloud = local.filter((s) => !remoteIds.has(s.id));

        if (missingOnCloud.length > 0) {
          console.log(`Penyelarasan awal: Mengunggah ${missingOnCloud.length} jadwal lokal baru ke Cloud...`);
          cloudBatchSaveSchedules(guestPin, missingOnCloud);
        }

        const merged = [...remoteSchedules];
        local.forEach((l) => {
          if (!remoteIds.has(l.id)) {
            merged.push(l);
          }
        });
        setSchedules(merged);
        saveSchedules(merged);
      } else {
        setSchedules(remoteSchedules);
        saveSchedules(remoteSchedules);
      }
      initializedSchedules = true;
    });

    // 3. Subscribe to Consumption Logs with seamless two-way local-remote merging on first load
    const unsubLogs = subscribeLogs(guestPin, (remoteLogs) => {
      if (!initializedLogs) {
        const local = loadLogs();
        const remoteIds = new Set(remoteLogs.map((l) => l.id));
        const missingOnCloud = local.filter((l) => !remoteIds.has(l.id));

        if (missingOnCloud.length > 0) {
          console.log(`Penyelarasan awal: Mengunggah ${missingOnCloud.length} log absensi lokal baru ke Cloud...`);
          cloudBatchSaveLogs(guestPin, missingOnCloud);
        }

        const merged = [...remoteLogs];
        local.forEach((l) => {
          if (!remoteIds.has(l.id)) {
            merged.push(l);
          }
        });
        setLogs(merged);
        saveLogs(merged);
      } else {
        setLogs(remoteLogs);
        saveLogs(remoteLogs);
      }
      initializedLogs = true;
    });

    return () => {
      unsubWorkers();
      unsubSchedules();
      unsubLogs();
    };
  }, [guestPin, offlineMode]);

  const handleGoogleLogin = async () => {
    try {
      setSyncStatus({ type: "info", message: "Menghubungkan Akun Google..." });
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        setSyncStatus({ type: "success", message: "Koneksi Google Sheets berhasil!" });
        // Clean up temporary alert
        triggerExport(result.accessToken);
      } else {
        // Canceled or closed gracefully
        setSyncStatus({ type: "info", message: "" });
      }
    } catch (err) {
      setSyncStatus({ type: "error", message: "Google Sign-In gagal." });
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await googleSignOut();
      setGoogleUser(null);
      setGoogleToken(null);
      setSyncStatus({ type: "success", message: "Sambungan Google diputus." });
    } catch (err) {
      console.error(err);
    }
  };

  const handleForceCloudSync = async () => {
    if (!guestPin) return;
    const confirmSync = window.confirm(
      `Penyelarasan Manual ke Cloud:\n\nApakah Anda yakin ingin secara paksa mengunggah seluruh data lokal (${workers.length} pengerja) di laptop/browser ini ke Cloud Database? Tindakan ini akan memastikan data di Handphone/HP Anda langsung tersinkronisasi dan sama persis.`
    );
    if (!confirmSync) return;

    try {
      setSyncStatus({ type: "loading", message: "Menyelaraskan seluruh data lokal Anda ke Cloud..." });
      
      if (workers.length > 0) {
        await cloudBatchSaveWorkers(guestPin, workers);
      }
      if (schedules.length > 0) {
        await cloudBatchSaveSchedules(guestPin, schedules);
      }
      if (logs.length > 0) {
        await cloudBatchSaveLogs(guestPin, logs);
      }
      
      setSyncStatus({ type: "success", message: "Sinkronisasi berhasil! Semua data diunggah sempurna." });
      alert("Penyelarasan Manual Berhasil! Seluruh data lokal Anda telah disalin ke Cloud. Sekarang data pengerja di handphone pasti sudah sama.");
    } catch (error) {
      setSyncStatus({ type: "error", message: "Gagal menyelaraskan data: " + (error instanceof Error ? error.message : String(error)) });
    }
  };

  const handleForceCloudSyncQuietly = async () => {
    if (!guestPin) return;
    try {
      setSyncStatus({ type: "loading", message: "Mengunggah data dari penyimpanan lokal ke Cloud..." });
      const currentWorkers = loadWorkers();
      const currentSchedules = loadSchedules();
      const currentLogs = loadLogs();
      
      if (currentWorkers.length > 0) {
        await cloudBatchSaveWorkers(guestPin, currentWorkers);
      }
      if (currentSchedules.length > 0) {
        await cloudBatchSaveSchedules(guestPin, currentSchedules);
      }
      if (currentLogs.length > 0) {
        await cloudBatchSaveLogs(guestPin, currentLogs);
      }
      setSyncStatus({ type: "success", message: "Selesai! Seluruh data lokal dan offline berhasil diunggah ke Cloud." });
    } catch (error) {
      console.error("Quiet cloud sync failed:", error);
      setSyncStatus({ type: "error", message: "Koneksi lemah. Sinkronisasi database tertunda." });
    }
  };

  const handleToggleOfflineMode = (checked: boolean) => {
    setOfflineMode(checked);
    localStorage.setItem("aruna_offline_mode", checked ? "true" : "false");
    
    if (checked) {
      setSyncStatus({
        type: "success",
        message: "Mode Offline Aktif! Aruna tidak akan memaksa request jaringan saat scan di gereja."
      });
    } else {
      if (guestPin) {
        handleForceCloudSyncQuietly();
      }
    }
  };

  const triggerExport = async (
    tokenToUse?: string,
    currentWorkers?: Worker[],
    currentSchedules?: WeeklySchedule[],
    currentLogs?: ConsumptionLog[]
  ) => {
    const activeToken = tokenToUse || googleToken;
    const activeWorkers = currentWorkers || workers;
    const activeSchedules = currentSchedules || schedules;
    const activeLogs = currentLogs || logs;

    if (!activeToken) {
      setSyncStatus({ type: "error", message: "Gagal: Harap hubungkan Google." });
      return;
    }

    setIsSyncing(true);
    setSyncStatus({ type: "info", message: "Memproses penyelarasan Google Sheet..." });

    try {
      const sheetId = await findOrCreateSpreadsheet(activeToken);
      setSpreadsheetId(sheetId);
      localStorage.setItem("aruna_spreadsheet_id", sheetId);

      setSyncStatus({ type: "info", message: "Menulis data pengerja..." });
      await exportToGoogleSheets(activeToken, sheetId, activeWorkers, activeSchedules, activeLogs);

      setSyncStatus({ 
        type: "success", 
        message: "Data disinkronkan ke Google Sheets!" 
      });
    } catch (err: any) {
      setSyncStatus({ type: "error", message: "Gagal mengunggah data ke Google Sheets." });
      console.error(err);
    } finally {
      setIsSyncing(false);
    }
  };

  const triggerImport = async () => {
    if (!googleToken) {
      setSyncStatus({ type: "error", message: "Gagal: Harap hubungkan Google." });
      return;
    }

    const confirmed = window.confirm(
      "Apakah Anda yakin ingin IMPORT data dari Google Sheets?\nData lokal di browser akan ditimpa dengan database dari Google Sheets."
    );
    if (!confirmed) return;

    setIsSyncing(true);
    setSyncStatus({ type: "info", message: "Mengunduh database dari Google Sheets..." });

    try {
      const sheetId = await findOrCreateSpreadsheet(googleToken);
      setSpreadsheetId(sheetId);
      localStorage.setItem("aruna_spreadsheet_id", sheetId);

      const imported = await importFromGoogleSheets(googleToken, sheetId);
      
      setWorkers(imported.workers);
      setSchedules(imported.schedules);
      setLogs(imported.logs);

      saveWorkers(imported.workers);
      saveSchedules(imported.schedules);
      saveLogs(imported.logs);

      // If Sesi PIN is active, propagate the newly imported Google Sheets data directly to Firebase Firestore
      if (guestPin) {
        setSyncStatus({ type: "info", message: "Menyelaraskan data baru ke Cloud database..." });
        if (imported.workers.length > 0) {
          await cloudBatchSaveWorkers(guestPin, imported.workers);
        }
        if (imported.schedules.length > 0) {
          await cloudBatchSaveSchedules(guestPin, imported.schedules);
        }
        if (imported.logs.length > 0) {
          await cloudBatchSaveLogs(guestPin, imported.logs);
        }
      }

      setSyncStatus({ 
        type: "success", 
        message: "Data sukses dimuat ulang dari Google Sheets & disinkronkan ke Cloud!" 
      });
    } catch (err: any) {
      setSyncStatus({ type: "error", message: "Gagal mengunduh atau membaca data Google Sheets." });
      console.error(err);
    } finally {
      setIsSyncing(false);
    }
  };

  const syncIfAuto = (
    updatedWorkers?: Worker[],
    updatedSchedules?: WeeklySchedule[],
    updatedLogs?: ConsumptionLog[]
  ) => {
    if (offlineMode) return;
    if (autoSync && googleToken) {
      triggerExport(googleToken, updatedWorkers, updatedSchedules, updatedLogs);
    }
  };

  const handleToggleAutoSync = (checked: boolean) => {
    setAutoSync(checked);
    localStorage.setItem("aruna_auto_sync", checked ? "true" : "false");
    if (checked && googleToken) {
      triggerExport(googleToken);
    }
  };

  // Stats / Dynamic counters for selected metrics
  const activeMonth = getCurrentMonthStr();
  const activeWeek = getCurrentWeekOfMonth();

  const currentMonthSchedule = schedules.find((s) => s.month === activeMonth);
  const scheduledThisWeekCount = currentMonthSchedule?.assignments[activeWeek]?.length || 0;
  const claimedThisWeekCount = logs.filter(
    (l) => l.month === activeMonth && l.weekSelected === activeWeek
  ).length;

  // DB Mutators

  const handleAddWorker = (w: Omit<Worker, "id">) => {
    const newWorker: Worker = {
      ...w,
      id: `w_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    };
    const updated = [...workers, newWorker];
    setWorkers(updated);
    saveWorkers(updated);
    if (guestPin && !offlineMode) {
      cloudSaveWorker(guestPin, newWorker); // Real-time Cloud Save
    }
    syncIfAuto(updated, undefined, undefined);
  };

  const handleAddWorkersBatch = (newWorkersList: Array<Omit<Worker, "id">>) => {
    const generated: Worker[] = newWorkersList.map((w, index) => ({
      ...w,
      id: `w_${Date.now()}_b${index}_${Math.random().toString(36).substr(2, 4)}`
    }));
    const updated = [...workers, ...generated];
    setWorkers(updated);
    saveWorkers(updated);
    if (guestPin && !offlineMode) {
      cloudBatchSaveWorkers(guestPin, generated); // Real-time Cloud Save (Batch)
    }
    syncIfAuto(updated, undefined, undefined);
  };

  const handleEditWorker = (edited: Worker) => {
    const updated = workers.map((w) => (w.id === edited.id ? edited : w));
    setWorkers(updated);
    saveWorkers(updated);
    if (guestPin && !offlineMode) {
      cloudSaveWorker(guestPin, edited); // Real-time Cloud Save
    }
    syncIfAuto(updated, undefined, undefined);
  };

  const handleDeleteWorker = (id: string) => {
    const updatedWorkers = workers.filter((w) => w.id !== id);
    setWorkers(updatedWorkers);
    saveWorkers(updatedWorkers);
    if (guestPin && !offlineMode) {
      cloudDeleteWorker(guestPin, id); // Real-time Cloud Delete
    }

    const updatedSchedules = schedules.map((schedule) => {
      const copyAssignments = { ...schedule.assignments };
      (Object.keys(copyAssignments) as unknown as WeekSelection[]).forEach((week) => {
        copyAssignments[week] = copyAssignments[week].filter((wId) => wId !== id);
      });
      return { ...schedule, assignments: copyAssignments };
    });
    setSchedules(updatedSchedules);
    saveSchedules(updatedSchedules);
    
    // Auto-update remote schedules associated
    if (guestPin && !offlineMode) {
      updatedSchedules.forEach((sch) => {
        cloudSaveSchedule(guestPin, sch);
      });
    }

    syncIfAuto(updatedWorkers, updatedSchedules, undefined);
  };

  const handleDeleteAllWorkers = async () => {
    const workerIds = workers.map((w) => w.id);
    
    // 1. Clear local states
    setWorkers([]);
    saveWorkers([]);

    // 2. Clear schedule assignments
    const updatedSchedules = schedules.map((schedule) => {
      const copyAssignments = { ...schedule.assignments };
      (Object.keys(copyAssignments) as unknown as WeekSelection[]).forEach((week) => {
        copyAssignments[week] = [];
      });
      return { ...schedule, assignments: copyAssignments };
    });
    setSchedules(updatedSchedules);
    saveSchedules(updatedSchedules);

    // 3. Clear remote Firestore data securely
    if (guestPin && !offlineMode) {
      if (workerIds.length > 0) {
        await cloudBatchDeleteWorkers(guestPin, workerIds);
      }
      if (updatedSchedules.length > 0) {
        await cloudBatchSaveSchedules(guestPin, updatedSchedules);
      }
    }

    syncIfAuto([], updatedSchedules, undefined);
  };

  const handleSaveSchedule = (updated: WeeklySchedule) => {
    let replaced = false;
    const nextSchedules = schedules.map((s) => {
      if (s.month === updated.month) {
        replaced = true;
        return updated;
      }
      return s;
    });

    const finalSchedules = replaced ? nextSchedules : [...nextSchedules, updated];
    setSchedules(finalSchedules);
    saveSchedules(finalSchedules);
    if (guestPin && !offlineMode) {
      cloudSaveSchedule(guestPin, updated); // Real-time Cloud Save
    }
    syncIfAuto(undefined, finalSchedules, undefined);
  };

  const handleAddLog = (newLog: Omit<ConsumptionLog, "id" | "timestamp">) => {
    const created: ConsumptionLog = {
      ...newLog,
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString()
    };
    const updated = [...logs, created];
    setWorkers(workers); // keeps reactive triggers happy
    setLogs(updated);
    saveLogs(updated);
    if (guestPin && !offlineMode) {
      cloudSaveLog(guestPin, created); // Real-time Cloud Save
    }
    syncIfAuto(undefined, undefined, updated);
  };

  const handleAddLogsBatch = (workerIds: string[], date: string, month: string, weekSelected: WeekSelection) => {
    // 1. Create attendance logs for detected workers
    const newlyCreated: ConsumptionLog[] = [];
    workerIds.forEach((workerId) => {
      const isDuplicate = logs.some(
        (l) => l.workerId === workerId && l.date === date
      );
      if (!isDuplicate) {
        newlyCreated.push({
          id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          workerId,
          date,
          month,
          weekSelected,
          timestamp: new Date().toISOString()
        });
      }
    });

    const updatedLogs = newlyCreated.length > 0 ? [...logs, ...newlyCreated] : logs;
    if (newlyCreated.length > 0) {
      setLogs(updatedLogs);
      saveLogs(updatedLogs);
      if (guestPin && !offlineMode) {
        cloudBatchSaveLogs(guestPin, newlyCreated); // Real-time Cloud Save (Batch)
      }
    }

    // 2. Add detected worker IDs directly into the weekly schedule list for this month
    let scheduleUpdated = false;
    let targetSchedule = schedules.find((s) => s.month === month);

    if (!targetSchedule) {
      targetSchedule = {
        id: month,
        month: month,
        assignments: {
          1: [],
          2: [],
          3: [],
          4: [],
          5: []
        }
      };
    }

    const currentList = targetSchedule.assignments[weekSelected] || [];
    const newList = [...currentList];
    workerIds.forEach((id) => {
      if (!newList.includes(id)) {
        newList.push(id);
        scheduleUpdated = true;
      }
    });

    let nextSchedules = [...schedules];
    if (scheduleUpdated) {
      const updatedSchedule: WeeklySchedule = {
        ...targetSchedule,
        assignments: {
          ...targetSchedule.assignments,
          [weekSelected]: newList
        }
      };

      const exists = schedules.some((s) => s.month === month);
      if (exists) {
        nextSchedules = schedules.map((s) => s.month === month ? updatedSchedule : s);
      } else {
        nextSchedules = [...schedules, updatedSchedule];
      }

      setSchedules(nextSchedules);
      saveSchedules(nextSchedules);
      if (guestPin && !offlineMode) {
        cloudSaveSchedule(guestPin, updatedSchedule); // Real-time Cloud Save
      }
    }

    // 3. Automatical sync everything to Google Sheets if enabled
    syncIfAuto(
      undefined,
      scheduleUpdated ? nextSchedules : undefined,
      newlyCreated.length > 0 ? updatedLogs : undefined
    );
  };

  const handleClearLogs = () => {
    if (guestPin && !offlineMode) {
      logs.forEach((log) => {
        cloudDeleteLog(guestPin, log.id); // Real-time Cloud Delete
      });
    }
    setLogs([]);
    saveLogs([]);
    syncIfAuto(undefined, undefined, []);
  };

  const handleResetEntireDatabase = () => {
    const confirm1 = window.confirm(
      "Apakah Anda yakin ingin menghapus seluruh data pengerja, jadwal pelayanan, dan log absensi dari perangkat ini?"
    );
    if (!confirm1) return;
    
    const confirm2 = window.confirm(
      "PERINGATAN: Tindakan ini tidak dapat dibatalkan. Seluruh data lokal dan pengerja sample (Budi dkk) akan dihapus secara bersih. Lanjutkan?"
    );
    if (!confirm2) return;
    
    // Clear state
    setWorkers([]);
    setSchedules([]);
    setLogs([]);
    
    // Clear localStorage
    localStorage.setItem("aruna_workers", JSON.stringify([]));
    localStorage.setItem("aruna_schedules", JSON.stringify([]));
    localStorage.setItem("aruna_logs", JSON.stringify([]));
    
    setSyncStatus({
      type: "success",
      message: "Database berhasil direset bersih! Seluruh data pengerja sample telah terhapus."
    });
  };

  // Cross navigations
  const handleOpenWorkerQr = (worker: Worker) => {
    setSingleViewWorker(worker);
    setActiveTab("qr");
  };

  // JSON Import & Export functions for safety backup
  const handleExportDatabase = () => {
    const payload = {
      workers,
      schedules,
      logs
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `aruna_home_database_backup_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportDatabase = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.workers && parsed.schedules && parsed.logs) {
          setWorkers(parsed.workers);
          setSchedules(parsed.schedules);
          setLogs(parsed.logs);
          
          saveWorkers(parsed.workers);
          saveSchedules(parsed.schedules);
          saveLogs(parsed.logs);

          // If Sesi PIN is active, propagate the newly imported JSON database backup directly to Firebase Firestore
          if (guestPin) {
            if (parsed.workers.length > 0) {
              cloudBatchSaveWorkers(guestPin, parsed.workers);
            }
            if (parsed.schedules.length > 0) {
              cloudBatchSaveSchedules(guestPin, parsed.schedules);
            }
            if (parsed.logs.length > 0) {
              cloudBatchSaveLogs(guestPin, parsed.logs);
            }
          }

          alert("Database berhasil dimigrasi, diimpor, & disinkronkan ke Cloud!");
        } else {
          alert("Format backup tidak valid. Membutuhkan field pengerja, jadwal, dan log.");
        }
      } catch (err) {
        alert("Gagal membaca file backup.");
      }
    };
    reader.readAsText(file);
  };

  if (!guestPin) {
    return (
      <div id="aruna-pin-gate" className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 font-sans text-white select-none">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center">
          
          {/* Logo / Header */}
          <div className="w-16 h-16 bg-gradient-to-tr from-orange-500 to-amber-500 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/20 mb-4 animate-pulse">
            <ShieldCheck className="h-8 w-8 text-white" />
          </div>
          
          <h1 className="text-xl font-black tracking-tight mb-1 text-slate-100">ARUNA HOME</h1>
          <p className="text-xs text-slate-400 mb-8 max-w-xs font-semibold leading-relaxed">
            Sistem Absensi & Sinkronisasi Multi-Device.<br/>Harap masukkan PIN masuk Anda.
          </p>

          {/* Dots indicating inputs */}
          <div className="flex gap-4 mb-8">
            {[0, 1, 2, 3].map((idx) => {
              const active = pinInput.length > idx;
              return (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all duration-150 ${
                    active 
                      ? "bg-orange-500 scale-110 shadow-md shadow-orange-500/50" 
                      : "bg-slate-700"
                  }`}
                />
              );
            })}
          </div>

          {/* Error Message */}
          {pinError ? (
            <p className="text-xs font-bold text-red-500 mb-6 flex items-center gap-1.5 bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-full">
              <AlertCircle className="w-3.5 h-3.5" />
              {pinError}
            </p>
          ) : (
            <p className="text-xs text-slate-500 mb-6 h-5">Masukkan kombinasi pin 4 digit (1234)</p>
          )}

          {/* Numeric Keypad Grid */}
          <div className="grid grid-cols-3 gap-4 w-full max-w-[270px] mb-4">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                onClick={() => handleKeyPress(num)}
                className="w-16 h-16 rounded-full bg-slate-800 hover:bg-slate-700 text-lg font-bold text-slate-200 hover:text-white transition duration-100 active:scale-95 flex items-center justify-center shadow-inner"
              >
                {num}
              </button>
            ))}
            <button
              onClick={handleBackspace}
              className="w-16 h-16 rounded-full bg-slate-800/40 hover:bg-slate-800 text-xs font-bold text-slate-400 hover:text-slate-200 transition duration-100 flex items-center justify-center active:scale-95"
            >
              HAPUS
            </button>
            <button
              onClick={() => handleKeyPress("0")}
              className="w-16 h-16 rounded-full bg-slate-800 hover:bg-slate-700 text-lg font-bold text-slate-200 hover:text-white transition duration-100 active:scale-95 flex items-center justify-center shadow-inner"
            >
              0
            </button>
            <div className="w-16 h-16 flex items-center justify-center text-[10px] font-black text-slate-600 transition tracking-widest uppercase">
              SECURE
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="aruna-app-wrapper" className="min-h-screen bg-neutral-100 flex flex-col font-sans tracking-tight text-slate-900">
      {/* GLOBAL BANNER BRANDING */}
      <header className="h-16 px-6 bg-white border-b border-neutral-200 flex items-center justify-between shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <h1 className="text-lg font-black tracking-tight text-slate-900 leading-none">ARUNA HOME</h1>
              {offlineMode ? (
                <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-750 border border-amber-200 rounded-md text-[9px] font-extrabold max-w-max self-start tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  <span>MODE OFFLINE (GEREJA)</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[9px] font-extrabold max-w-max self-start tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>REAL-TIME MULTI-SYNC</span>
                </div>
              )}
            </div>
          </div>

          {/* Simplified header with quick settings shortcut */}
          <div className="flex items-center gap-3">
            {offlineMode ? (
              <span className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-[10px] font-black tracking-wide animate-pulse">
                <WifiOff className="h-3 w-3" />
                OFFLINE GEREJA
              </span>
            ) : (
              <span className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-[10px] font-black tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                ONLINE CLOUD
              </span>
            )}

            <button
              onClick={() => setActiveTab("settings")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black shadow-xs transition-all ${
                activeTab === "settings"
                  ? "bg-orange-500 text-white"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-neutral-200"
              }`}
              title="Akses Pengaturan & Backup"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Pengaturan</span>
            </button>
          </div>
        </div>
      </header>

      {/* QUICK STATUS METRICS */}
      <section className="bg-white border-b border-neutral-200 py-5 shadow-xs print:hidden">
        <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="flex items-center gap-4 bg-neutral-50/40 rounded-2xl p-4 border border-neutral-200">
            <div className="p-3 bg-orange-50 rounded-xl text-orange-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Pengerja</span>
              <strong className="text-xl font-black text-slate-800">{workers.length} Terdaftar</strong>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-neutral-50/40 rounded-2xl p-4 border border-neutral-200">
            <div className="p-3 bg-orange-50 rounded-xl text-orange-600 animate-pulse">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Jadwal Tugas ({getIndonesianMonthName(activeMonth)})
              </span>
              <strong className="text-xl font-black text-slate-800">Minggu {activeWeek}: {scheduledThisWeekCount} Orang</strong>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-neutral-50/40 rounded-2xl p-4 border border-neutral-200">
            <div className="p-3 bg-orange-50 rounded-xl text-orange-600">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Log Konsumsi Terambil</span>
              <strong className="text-xl font-black text-slate-800">Hari ini: {claimedThisWeekCount} Porsi</strong>
            </div>
          </div>
        </div>
      </section>

      {/* OFFLINE MODE ADVISORY BANNER */}
      {offlineMode && (
        <section className="bg-amber-500 text-amber-950 px-4 md:px-6 py-3 shadow-md flex flex-col md:flex-row justify-between items-center gap-3 font-sans print:hidden animate-fade-in">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-amber-600 rounded-lg text-white">
              <WifiOff className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-black">⚡ MODE OFFLINE GEREJA SEDANG AKTIF (HEMAT SINYAL)</p>
              <p className="text-[10px] font-semibold text-amber-900 leading-tight">
                Absensi QR disimpan langsung dengan aman di penyimpanan lokal HP/browser ini. Anda bisa scan dengan cepat walau tanpa sinyal internet!
              </p>
            </div>
          </div>
          <button
            onClick={() => handleToggleOfflineMode(false)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-950 hover:bg-amber-900 text-white rounded-xl text-xs font-black transition-all duration-150 shadow-sm whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Kirim Data & Aktifkan Online
          </button>
        </section>
      )}

      {/* PRIMARY GRID STAGE CONTAINER */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 flex flex-col md:flex-row gap-6">
        
        {/* SIDEBAR NAVIGATION PANEL */}
        <nav className="md:w-64 flex-shrink-0 space-y-2 border-b md:border-b-0 pb-4 md:pb-0 print:hidden">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center gap-3 px-4.5 py-3 rounded-2xl font-bold text-xs tracking-wide transition ${
              activeTab === "dashboard"
                ? "bg-orange-500 text-white shadow-xs"
                : "text-slate-600 hover:bg-neutral-200 hover:text-slate-900"
            }`}
          >
            <Home className="h-4.5 w-4.5" />
            Dashboard Utama
          </button>

          <button
            onClick={() => setActiveTab("workers")}
            className={`w-full flex items-center gap-3 px-4.5 py-3 rounded-2xl font-bold text-xs tracking-wide transition ${
              activeTab === "workers"
                ? "bg-orange-500 text-white shadow-xs"
                : "text-slate-600 hover:bg-neutral-200 hover:text-slate-900"
            }`}
          >
            <Users className="h-4.5 w-4.5" />
            Database Pengerja
          </button>

          <button
            onClick={() => setActiveTab("schedule")}
            className={`w-full flex items-center gap-3 px-4.5 py-3 rounded-2xl font-bold text-xs tracking-wide transition ${
              activeTab === "schedule"
                ? "bg-orange-500 text-white shadow-xs"
                : "text-slate-600 hover:bg-neutral-200 hover:text-slate-900"
            }`}
          >
            <Calendar className="h-4.5 w-4.5" />
            Jadwal Pelayanan
          </button>

          <button
            onClick={() => {
              setActiveTab("qr");
              setSingleViewWorker(null);
            }}
            className={`w-full flex items-center gap-3 px-4.5 py-3 rounded-2xl font-bold text-xs tracking-wide transition ${
              activeTab === "qr"
                ? "bg-orange-500 text-white shadow-xs"
                : "text-slate-600 hover:bg-neutral-200 hover:text-slate-900"
            }`}
          >
            <QrCode className="h-4.5 w-4.5" />
            Cetak Lanyard QR
          </button>

          <button
            onClick={() => setActiveTab("scan")}
            className={`w-full flex items-center gap-3 px-4.5 py-3 rounded-2xl font-bold text-xs tracking-wide transition ${
              activeTab === "scan"
                ? "bg-orange-500 text-white shadow-xs"
                : "text-slate-600 hover:bg-neutral-200 hover:text-slate-900"
            }`}
          >
            <Camera className="h-4.5 w-4.5" />
            Absen Konsumsi
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`w-full flex items-center gap-3 px-4.5 py-3 rounded-2xl font-bold text-xs tracking-wide transition ${
              activeTab === "settings"
                ? "bg-orange-500 text-white shadow-xs"
                : "text-slate-600 hover:bg-neutral-200 hover:text-slate-900"
            }`}
          >
            <Settings className="h-4.5 w-4.5" />
            Pengaturan Sistem
          </button>
        </nav>

        {/* MASTER SWITCH DISPLAY STATE AREA */}
        <div id="app-stage-view" className="flex-1 min-w-0">
          {activeTab === "dashboard" && (
            <div className="space-y-6 animate-fade-in">
              {/* Main Welcome Dashboard Hero Banner */}
              <div id="welcome-hero-dashboard" className="bg-slate-900 text-white rounded-3xl p-6 shadow-sm border-l-4 border-amber-500 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1 relative z-10">
                  <h2 className="font-extrabold text-xl md:text-2xl">Selamat Datang di ARUNA HOME</h2>
                  <p className="text-slate-300 text-xs max-w-lg leading-relaxed">
                    Sistem pemrosesan absensi pengerja, manajer jadwal tugas liturgi/mingguan, peringatan ulang tahun, serta pembantu scanning pengambilan konsumsi pengerja.
                  </p>
                </div>
                
                <button
                  id="dashboard-start-session-btn"
                  onClick={() => setActiveTab("scan")}
                  className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl transition shadow-md flex items-center gap-2 self-start md:self-auto uppercase tracking-wider relative z-10"
                >
                  <Camera className="h-4 w-4" />
                  Mulai Scan Absen
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Birthday reminder module */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-slate-900/5 hover:bg-slate-900/10 transition p-1.5 rounded-2xl flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-2">
                      Pengingat Ulang Tahun 🍰
                    </span>
                  </div>
                  <BirthdayReminder workers={workers} />
                </div>

                {/* Scheduled list of workers helper */}
                <div className="lg:col-span-7">
                  <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs h-full flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4.5 w-4.5 text-orange-500" />
                          <h3 className="font-bold text-slate-800 text-sm">Pengerja Bertugas Minggu Ini</h3>
                        </div>
                        <span className="text-[10px] bg-neutral-100 text-slate-600 font-bold px-2.5 py-1 rounded-md">
                          Minggu {activeWeek}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {currentMonthSchedule?.assignments[activeWeek]?.map((id) => {
                          const worker = workers.find((w) => w.id === id);
                          if (!worker) return null;
                          return (
                            <div key={id} className="flex items-center justify-between p-3 bg-neutral-50 border border-neutral-150 rounded-xl hover:bg-neutral-100/50 transition duration-150">
                              <div className="min-w-0 pr-2">
                                <span className="font-bold text-slate-800 text-xs block truncate">{worker.name}</span>
                                <span className="text-[10px] text-slate-400 mt-0.5">{worker.phone}</span>
                              </div>
                              <button
                                onClick={() => handleOpenWorkerQr(worker)}
                                className="p-1.5 bg-white hover:bg-orange-50 text-orange-600 rounded-lg border border-neutral-200 hover:border-orange-200 transition"
                                title="Lihat Qr"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}

                        {!currentMonthSchedule?.assignments[activeWeek]?.length && (
                          <div className="col-span-full py-16 text-center text-slate-400">
                            <AlertCircle className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-xs text-slate-500">Belum Ada Penugasan Pelayanan</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              Pengerja dapat diatur bertugas di menu <strong>Jadwal Pelayanan</strong>.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-4 mt-6 text-center flex items-center justify-between text-xs text-slate-400">
                      <span>Hari Ini: <strong>{new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong></span>
                      <button 
                        onClick={() => setActiveTab("schedule")} 
                        className="text-orange-600 hover:underline font-bold transition"
                      >
                        Kelola Jadwal →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "workers" && (
            <div className="animate-fade-in space-y-4">
              <div className="bg-slate-900/5 p-2 rounded-2xl">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-2">
                  Basis Data Pengerja (Total: {workers.length})
                </span>
              </div>

              <WorkerDatabase
                workers={workers}
                onAddWorker={handleAddWorker}
                onAddWorkersBatch={handleAddWorkersBatch}
                onEditWorker={handleEditWorker}
                onDeleteWorker={handleDeleteWorker}
                onDeleteAllWorkers={handleDeleteAllWorkers}
                onViewQr={handleOpenWorkerQr}
              />
            </div>
          )}

          {activeTab === "schedule" && (
            <div className="animate-fade-in space-y-4">
              <div className="bg-slate-900/5 p-2 rounded-2xl">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-2">
                  Atur Rencana Tugas Liturgi / Pelayanan Bulanan
                </span>
              </div>
              <ScheduleManager
                workers={workers}
                schedules={schedules}
                onSaveSchedule={handleSaveSchedule}
                onNavigateToScan={(month, week) => {
                  setScanMonth(month);
                  setScanWeek(week);
                  setActiveTab("scan");
                }}
                onAddLogsBatch={handleAddLogsBatch}
                logs={logs}
              />
            </div>
          )}

          {activeTab === "qr" && (
            <div className="animate-fade-in space-y-4">
              <div className="bg-slate-900/5 p-2 rounded-2xl flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-2">
                  Generator Kartu Keanggotaan & QR Code
                </span>
                {singleViewWorker && (
                  <button
                    onClick={() => {
                      setSingleViewWorker(null);
                    }}
                    className="text-[10px] font-bold text-slate-500 hover:text-orange-600 bg-white shadow-xs px-2.5 py-1 rounded-lg border border-neutral-200 cursor-pointer"
                  >
                    ← Lihat Semua List
                  </button>
                )}
              </div>
              <QrCodeGenerator
                workers={workers}
                singleWorkerToView={singleViewWorker}
                onClearSingleView={() => {
                  setSingleViewWorker(null);
                }}
              />
            </div>
          )}

          {activeTab === "scan" && (
            <div className="animate-fade-in space-y-4">
              <div className="bg-slate-900/5 p-2 rounded-2xl">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-2">
                  Panel Pemindai Absen Konsumsi Pengerja
                </span>
              </div>
              <QrScannerPanel
                workers={workers}
                schedules={schedules}
                logs={logs}
                onAddLog={handleAddLog}
                onClearLogs={handleClearLogs}
                scanMonth={scanMonth}
                setScanMonth={setScanMonth}
                scanWeek={scanWeek}
                setScanWeek={setScanWeek}
                offlineMode={offlineMode}
              />
            </div>
          )}

          {activeTab === "settings" && (
            <div className="animate-fade-in space-y-6">
              <div className="bg-slate-900/5 p-2 rounded-2xl">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-2">
                  Pengaturan Sistem, Sinyal & Backup Database
                </span>
              </div>

              {/* SECTION 1: MODE OFFLINE GEREJA (SUSUAH SINYAL) */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
                      <WifiOff className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm leading-none">
                        Mode Offline Gereja
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-1 max-w-lg leading-normal">
                        Membantu Petugas absen ketika jaringan internet seluler di parkiran / area gereja lemah.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleToggleOfflineMode(!offlineMode)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black shadow-xs transition-all duration-200 ${
                      offlineMode
                        ? "bg-amber-600 hover:bg-amber-500 text-white animate-pulse"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-neutral-200"
                    }`}
                  >
                    {offlineMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
                    <span>{offlineMode ? "STATUS OFFLINE: AKTIF" : "STATUS ONLINE CLOUD"}</span>
                  </button>
                </div>

                <div className="text-xs text-slate-600 space-y-2 leading-relaxed bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                  <p>
                    <strong>💡 Mengapa menggunakan Mode Offline?</strong> Ketika diaktifkan, seluruh aktivitas pemindaian / scan QR absensi akan disimpan secara langsung di dalam database lokal (HP/Browser) Anda tanpa menunggu respon dari server cloud Firestore. Hal ini memotong penundaan durasi muat akibat sinyal internet gereja yang mati/lemah, dan membuat proses scanning menjadi instan & kilat.
                  </p>
                  <p className="text-[11px] font-medium text-amber-700">
                    *Catatan: Anda dapat menonaktifkan kembali mode ini kapan saja ketika berada di area yang memiliki sinyal jernih untuk mentransfer absensi lokal tersebut ke server utama.
                  </p>
                </div>
              </div>

              {/* SECTION 2: KONEKSI GOOGLE SHEETS */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                      <Database className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm leading-none flex items-center gap-1.5">
                        Koneksi Google Sheets
                        {googleUser && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-700 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider">
                            Aktif
                          </span>
                        )}
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-1 max-w-lg leading-normal">
                        Hubungkan database pengerja dengan spreadsheet Google Sheets Anda secara langsung untuk sinkronisasi otomatis.
                      </p>
                    </div>
                  </div>

                  {googleUser ? (
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <div className="text-right hidden md:block">
                        <span className="block text-xs font-bold text-slate-700">{googleUser.displayName}</span>
                        <span className="block text-[10px] text-slate-400">{googleUser.email}</span>
                      </div>
                      {googleUser.photoURL ? (
                        <img 
                          src={googleUser.photoURL} 
                          alt={googleUser.displayName || "Google User"} 
                          className="h-8 w-8 rounded-full border border-neutral-200"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="h-8 w-8 bg-slate-100 rounded-full flex items-center justify-center font-bold text-slate-600 text-xs shadow-inner">
                          {googleUser.displayName?.charAt(0) || "G"}
                        </div>
                      )}
                      <button
                        onClick={handleGoogleLogout}
                        className="p-1.5 bg-neutral-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-xl border border-neutral-200 transition pointer-events-auto"
                        title="Putuskan Hubungan Google"
                      >
                        <LogOut className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleGoogleLogin}
                      className="gsi-material-button text-xs font-bold self-start sm:self-auto flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white py-2.5 px-4 rounded-xl shadow-xs hover:shadow-sm transition cursor-pointer"
                    >
                      <svg className="h-4 w-4 fill-white" viewBox="0 0 48 48">
                        <path d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                        <path d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                        <path d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                        <path d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                      </svg>
                      Hubungkan Google Sheets
                    </button>
                  )}
                </div>

                {/* Connection Status Messages */}
                {syncStatus.message && (
                  <div className={`p-3 rounded-2xl flex items-center gap-2 text-xs border ${
                    syncStatus.type === "success" 
                      ? "bg-emerald-50/70 border-emerald-150 text-emerald-800" 
                      : syncStatus.type === "error" 
                      ? "bg-rose-50/70 border-rose-150 text-rose-800" 
                      : "bg-amber-50/45 border-amber-100 text-amber-800 animate-pulse"
                  }`}>
                    {syncStatus.type === "success" ? (
                      <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : syncStatus.type === "error" ? (
                      <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                    ) : (
                      <RefreshCw className="h-4 w-4 text-amber-500 shrink-0 animate-spin" />
                    )}
                    <span className="font-semibold leading-relaxed">{syncStatus.message}</span>
                  </div>
                )}

                {googleUser && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {/* Actions Block */}
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => triggerExport()}
                        disabled={isSyncing}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer"
                      >
                        <Upload className="h-4 w-4" />
                        Sinkronkan ke Sheets
                      </button>
                      <button
                        onClick={triggerImport}
                        disabled={isSyncing}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white hover:bg-slate-50 disabled:bg-slate-100 text-slate-700 font-extrabold text-xs hover:border-slate-300 rounded-xl border border-neutral-300 transition cursor-pointer"
                      >
                        <Download className="h-4 w-4" />
                        Impor dari Sheets
                      </button>
                    </div>

                    {/* Auto Sync Toggle */}
                    <div className="flex items-center justify-between md:justify-end gap-3 bg-neutral-50/40 border border-neutral-150 rounded-2xl p-2 px-3">
                      <div className="text-left">
                        <label className="text-xs font-bold text-slate-700 block cursor-pointer" htmlFor="auto-sync-checkbox">
                          Sinkronisasi Otomatis
                        </label>
                        <span className="text-[9px] text-slate-400 block">Setiap kali database diubah</span>
                      </div>
                      <input 
                        type="checkbox"
                        id="auto-sync-checkbox"
                        checked={autoSync}
                        onChange={(e) => handleToggleAutoSync(e.target.checked)}
                        className="h-4.5 w-4.5 text-emerald-600 border-neutral-300 rounded focus:ring-emerald-500 cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                {spreadsheetId && googleUser && (
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 bg-neutral-50 rounded-xl p-2.5 border border-neutral-100">
                    <Link2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>File Terkoneksi: </span>
                    <a 
                      href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="font-mono text-emerald-600 underline hover:text-emerald-700 truncate max-w-xs md:max-w-md"
                    >
                      {spreadsheetId}
                    </a>
                  </div>
                )}
              </div>

              {/* SECTION 3: BACKUP & PEMULIHAN LOKAL */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
                  <div className="h-9 w-9 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                    <Download className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm leading-none">
                      Cadangkan & Pemulihan Manual (File Lokal JSON)
                    </h3>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Unduh data Anda sebagai file cadangan JSON atau pulihkan dari cadangan sebelumnya.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    onClick={handleExportDatabase}
                    className="flex-1 flex items-center justify-center gap-1.5 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-neutral-250 rounded-2xl text-xs font-extrabold transition-all"
                  >
                    <Download className="h-4 w-4 text-slate-500" />
                    Ekspor Backup Data (.json)
                  </button>

                  <label className="flex-1 flex items-center justify-center gap-1.5 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-neutral-250 rounded-2xl text-xs font-extrabold cursor-pointer transition-all">
                    <Upload className="h-4 w-4 text-slate-500" />
                    Pulihkan / Unggah Cadangan (.json)
                    <input type="file" accept=".json" onChange={handleImportDatabase} className="hidden" />
                  </label>
                </div>
              </div>

              {/* SECTION 4: SESI PIN CLOUD REAL-TIME */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-100">
                  <div className="h-9 w-9 bg-purple-50 rounded-xl flex items-center justify-center text-purple-600">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm leading-none">
                      Sesi PIN & Sinkronisasi Cloud
                    </h3>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Kelola sinkronisasi multi-petugas dengan Cloud Real-Time Firebase.
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-xs">
                  {guestPin ? (
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-purple-50 rounded-2xl border border-purple-100 text-purple-950">
                      <div>
                        <p className="font-bold">✓ Terkoneksi ke Sesi PIN: <span className="font-black bg-purple-100 px-2 py-0.5 rounded-lg text-purple-800">{guestPin}</span></p>
                        <p className="text-[10px] text-purple-800 mt-1">
                          Setiap perubahan data pengerja, jadwal, dan log akan tersinkronisasi otomatis dengan HP pengerja lain secara Live!
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleForceCloudSync}
                          className="flex items-center gap-1 px-3 py-2 bg-purple-700 hover:bg-purple-600 text-white rounded-xl text-[10px] font-black shadow-xs transition"
                          title="Unggah paksa seluruh pengerja lokal Anda ke Cloud Database"
                        >
                          <RefreshCw className="h-3 w-3 animate-spin-slow" />
                          Unggah Paksa Ke Cloud ({workers.length})
                        </button>

                        <button
                          onClick={() => {
                            const conf = window.confirm("Apakah Anda yakin ingin logout dari sistem Sesi PIN?");
                            if (conf) {
                              localStorage.removeItem("aruna_pin");
                              setGuestPin(null);
                            }
                          }}
                          className="flex items-center gap-1 px-3 py-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-xl text-[10px] font-bold transition"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Keluar Sesi PIN
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-neutral-50 rounded-2xl border border-neutral-100 text-slate-600">
                      💡 <strong>Sesi PIN Belum Aktif.</strong> Anda sedang dalam mode server lokal. Muat ulang aplikasi dan masukkan PIN Cloud untuk sinkronisasi pengerja real-time multi-gawai.
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION 5: DANGER ZONE (ZONA BAHAYA) */}
              <div className="bg-rose-50/50 border border-rose-200 rounded-3xl p-5 space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-rose-100 text-rose-800">
                  <div className="h-9 w-9 bg-rose-100 rounded-xl flex items-center justify-center">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm leading-none">
                      Zona Bahaya (Danger Zone)
                    </h3>
                    <p className="text-[10px] text-rose-600 mt-1">
                      Konfigurasi yang merusak data pelayanan saat ini. Lakukan dengan sangat hati-hati.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white p-4.5 rounded-2xl border border-rose-150">
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-rose-800">Hapus sample & Mulai Database Bersih</p>
                    <p className="text-[10px] text-slate-400 max-w-md mt-1 leading-normal">
                      Menyingkirkan seluruh data pengerja simulasi ("Budi", "Rendy", "Siti" dkk), rencana pelayanan, dan riwayat log porsi konsumsi untuk memulai basis data pengerja baru secara bersih.
                    </p>
                  </div>
                  
                  <button
                    onClick={handleResetEntireDatabase}
                    className="w-full md:w-auto px-4.5 py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl text-xs font-black transition-all shadow-xs shrink-0"
                  >
                    Hapus Semua Sample & Reset
                  </button>
                </div>
              </div>

            </div>
          )}
        </div>

      </main>

      {/* FOOTER branding */}
      <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 mt-auto py-6 text-center text-xs print:hidden">
        <div id="footer-container" className="max-w-7xl mx-auto px-4 space-y-2">
          <p className="font-semibold text-slate-300">ARUNA HOME &copy; 2026</p>
        </div>
      </footer>
    </div>
  );
}
