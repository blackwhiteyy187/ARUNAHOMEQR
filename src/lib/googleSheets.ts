import { initializeApp } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from "firebase/auth";
import { Worker, WeeklySchedule, ConsumptionLog, WeekSelection } from "../types";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase App
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request Google Sheets and Drive.file scopes
provider.addScope("https://www.googleapis.com/auth/spreadsheets");
provider.addScope("https://www.googleapis.com/auth/drive.file");

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        // Safe token refresh / fall fallback
        // Since we are client-only and tokens expire, we refresh on active triggers
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Initiate Google Sign-In pop-up
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Gagal memperoleh access token dari Google Sign-In.");
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.warn("Google credentials retrieval error detail:", error);
    if (error && (error.code === "auth/cancelled-popup-request" || error.code === "auth/popup-closed-by-user")) {
      console.log("User canceled the auth popup request. Discarding error gracefully.");
      return null;
    }
    console.error("Sign in error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const googleSignOut = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

/**
 * Searches for a file in Google Drive named "ARUNA HOME - Database Sync"
 * If search fails or finds nothing, it will create a new Google Sheet.
 */
export const findOrCreateSpreadsheet = async (accessToken: string): Promise<string> => {
  const fileName = "ARUNA HOME - Database Sync";
  
  try {
    // 1. Search for existing file
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      `name='${fileName}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
    )}&fields=files(id,name)`;

    const searchRes = await fetch(searchUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (searchData.files && searchData.files.length > 0) {
        return searchData.files[0].id;
      }
    }

    // 2. Not found, create a new spreadsheet
    const createUrl = "https://sheets.googleapis.com/v4/spreadsheets";
    const body = {
      properties: {
        title: fileName,
      },
      sheets: [
        { properties: { title: "Pengerja", gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: "Jadwal Pelayanan", gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: "Log Absen", gridProperties: { frozenRowCount: 1 } } },
      ],
    };

    const createRes = await fetch(createUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!createRes.ok) {
      throw new Error(`Gagal membuat spreadsheet baru: ${createRes.statusText}`);
    }

    const createdData = await createRes.json();
    return createdData.spreadsheetId;
  } catch (error) {
    console.error("Google Drive/Sheets findOrCreate error:", error);
    throw error;
  }
};

/**
 * Sync (Export) workers, schedules, and logs to the targeted spreadsheet in sheets
 */
export const exportToGoogleSheets = async (
  accessToken: string,
  spreadsheetId: string,
  workers: Worker[],
  schedules: WeeklySchedule[],
  logs: ConsumptionLog[]
): Promise<void> => {
  try {
    // 1. Clear existing ranges to avoid trailing data
    const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`;
    const clearBody = {
      ranges: ["Pengerja!A1:Z2000", "Jadwal Pelayanan!A1:Z2000", "Log Absen!A1:Z5000"],
    };

    await fetch(clearUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(clearBody),
    });

    // 2. Prepare payload contents
    const workersRows = [
      ["ID Pengerja", "Nama", "Umur", "Nomor Telepon", "Tanggal Lahir (YYYY-MM-DD)"],
      ...workers.map((w) => [w.id, w.name, w.age.toString(), w.phone, w.birthDate]),
    ];

    const schedulesRows = [
      ["Bulan (YYYY-MM)", "Minggu 1 (Daftar ID)", "Minggu 2 (Daftar ID)", "Minggu 3 (Daftar ID)", "Minggu 4 (Daftar ID)", "Minggu 5 (Daftar ID)"],
      ...schedules.map((s) => [
        s.month,
        (s.assignments[1] || []).join(", "),
        (s.assignments[2] || []).join(", "),
        (s.assignments[3] || []).join(", "),
        (s.assignments[4] || []).join(", "),
        (s.assignments[5] || []).join(", "),
      ]),
    ];

    const logsRows = [
      ["ID Log", "ID Pengerja", "Nama Pengerja", "Tanggal", "Bulan", "Minggu Ke", "Waktu Check-in", "Keterangan / Substitusi"],
      ...logs.map((l) => {
        const workerName = workers.find((w) => w.id === l.workerId)?.name || "Undef / Hapus";
        let comment = "-";
        if (l.substitutedWorkerId) {
          const subbedName = workers.find((w) => w.id === l.substitutedWorkerId)?.name || l.substitutedWorkerId;
          comment = `Menggantikan ${subbedName}`;
        }
        return [
          l.id,
          l.workerId,
          workerName,
          l.date,
          l.month,
          l.weekSelected.toString(),
          l.timestamp,
          comment,
        ];
      }),
    ];

    // 3. Batch Update Cell Values
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`;
    const updateBody = {
      valueInputOption: "RAW",
      data: [
        {
          range: `Pengerja!A1:E${workersRows.length}`,
          values: workersRows,
        },
        {
          range: `Jadwal Pelayanan!A1:F${schedulesRows.length}`,
          values: schedulesRows,
        },
        {
          range: `Log Absen!A1:H${logsRows.length}`,
          values: logsRows,
        },
      ],
    };

    const res = await fetch(updateUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updateBody),
    });

    if (!res.ok) {
      throw new Error(`Gagal mengekspor data ke Google Sheets: ${res.statusText}`);
    }
  } catch (error) {
    console.error("Sheets export error:", error);
    throw error;
  }
};

/**
 * Import database from Google Sheets
 */
export const importFromGoogleSheets = async (
  accessToken: string,
  spreadsheetId: string
): Promise<{
  workers: Worker[];
  schedules: WeeklySchedule[];
  logs: ConsumptionLog[];
}> => {
  try {
    const fetchRange = async (range: string) => {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!res.ok) {
        throw new Error(`Gagal membaca range ${range}: ${res.statusText}`);
      }
      return await res.json();
    };

    // 1. Fetch Workers
    const workersData = await fetchRange("Pengerja!A2:E2000");
    const workersList: Worker[] = [];
    if (workersData.values) {
      for (const row of workersData.values) {
        if (row && row[0] && row[1]) {
          workersList.push({
            id: row[0],
            name: row[1],
            age: parseInt(row[2] || "0", 10),
            phone: row[3] || "-",
            birthDate: row[4] || "",
            hasKomsel: "Belum",
            isBaptized: "Belum",
            hasKom100: "Belum",
          });
        }
      }
    }

    // 2. Fetch Schedules
    const schedulesData = await fetchRange("Jadwal Pelayanan!A2:F2000");
    const schedulesList: WeeklySchedule[] = [];
    if (schedulesData.values) {
      for (const row of schedulesData.values) {
        if (row && row[0]) {
          const parseIds = (cellStr: string): string[] => {
            if (!cellStr) return [];
            return cellStr
              .split(",")
              .map((id) => id.trim())
              .filter((id) => id.length > 0);
          };

          schedulesList.push({
            id: row[0],
            month: row[0],
            assignments: {
              1: parseIds(row[1] || ""),
              2: parseIds(row[2] || ""),
              3: parseIds(row[3] || ""),
              4: parseIds(row[4] || ""),
              5: parseIds(row[5] || ""),
            },
          });
        }
      }
    }

    // 3. Fetch Logs
    const logsData = await fetchRange("Log Absen!A2:H5000");
    const logsList: ConsumptionLog[] = [];
    if (logsData.values) {
      for (const row of logsData.values) {
        if (row && row[0] && row[1]) {
          const weekSel = parseInt(row[5] || "1", 10) as WeekSelection;
          
          let substitutedWorkerId: string | undefined = undefined;
          if (row[7] && row[7] !== "-" && String(row[7]).startsWith("Menggantikan ")) {
            const subName = String(row[7]).replace("Menggantikan ", "");
            const foundW = workersList.find((w) => w.name === subName);
            if (foundW) {
              substitutedWorkerId = foundW.id;
            } else {
              substitutedWorkerId = subName; // fallback to name string context
            }
          }

          logsList.push({
            id: row[0],
            workerId: row[1],
            date: row[3] || "",
            month: row[4] || "",
            weekSelected: weekSel,
            timestamp: row[6] || new Date().toISOString(),
            substitutedWorkerId,
          });
        }
      }
    }

    return {
      workers: workersList,
      schedules: schedulesList,
      logs: logsList,
    };
  } catch (error) {
    console.error("Sheets import error:", error);
    throw error;
  }
};
