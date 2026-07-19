import React, { useState, useEffect, useRef } from "react";
import { Worker, WeeklySchedule, ConsumptionLog, WeekSelection } from "../types";
import { getIndonesianMonthName, getCurrentMonthStr, getCurrentWeekOfMonth, formatDate } from "../data";
import { Html5Qrcode } from "html5-qrcode";
import confetti from "canvas-confetti";
import { 
  Scan, Camera, ShieldAlert, CheckCircle2, AlertTriangle, 
  Clock, X, HelpCircle, History, Sparkles, LogIn, Calendar, Coffee, Play, Info, Wifi, WifiOff
} from "lucide-react";

interface QrScannerPanelProps {
  workers: Worker[];
  schedules: WeeklySchedule[];
  logs: ConsumptionLog[];
  onAddLog: (log: Omit<ConsumptionLog, "id" | "timestamp">) => void;
  onClearLogs: () => void;
  scanMonth: string;
  setScanMonth: (m: string) => void;
  scanWeek: WeekSelection;
  setScanWeek: (w: WeekSelection) => void;
  offlineMode?: boolean;
}

export default function QrScannerPanel({
  workers,
  schedules,
  logs,
  onAddLog,
  onClearLogs,
  scanMonth,
  setScanMonth,
  scanWeek,
  setScanWeek,
  offlineMode = false
}: QrScannerPanelProps) {
  
  // Tab/scanner states (Simulator is removed; always default to high-performance QR camera scanner)
  const [cameraActive, setCameraActive] = useState(true);
  const [scannerInfo, setScannerInfo] = useState<string>("");
  const [confirmResetLogs, setConfirmResetLogs] = useState(false);
  const [substituteForId, setSubstituteForId] = useState<string>("");

  // Scan feedback screen overlay
  const [scanOutcome, setScanOutcomeState] = useState<{
    status: "success" | "already_claimed" | "not_scheduled" | "not_found";
    workerName?: string;
    details?: string;
    decodedWorkerId?: string;
  } | null>(null);

  const scanOutcomeRef = useRef<any>(null);
  const setScanOutcome = (val: typeof scanOutcome) => {
    scanOutcomeRef.current = val;
    setScanOutcomeState(val);
  };

  const scannerRef = useRef<Html5Qrcode | null>(null);

  // Determine scheduled workers this week who have NOT claimed consumption
  const schedule = schedules.find((s) => s.month === scanMonth);
  const assignedIds = schedule?.assignments[scanWeek] || [];
  const unclaimedAssignedIds = assignedIds.filter(id => {
    const alreadyLoggedSelf = logs.some(l => l.workerId === id && l.month === scanMonth && l.weekSelected === scanWeek);
    const alreadySubbed = logs.some(l => l.substitutedWorkerId === id && l.month === scanMonth && l.weekSelected === scanWeek);
    return !alreadyLoggedSelf && !alreadySubbed;
  });
  const unclaimedWorkers = unclaimedAssignedIds.map(id => workers.find(w => w.id === id)).filter(Boolean) as Worker[];

  const handleAuthorizeSubstitution = () => {
    if (!scanOutcome || !scanOutcome.decodedWorkerId || !substituteForId) return;

    onAddLog({
      workerId: scanOutcome.decodedWorkerId,
      date: formatDate(new Date()),
      month: scanMonth,
      weekSelected: scanWeek,
      substitutedWorkerId: substituteForId
    });

    const replacedWorkerName = workers.find(w => w.id === substituteForId)?.name || substituteForId;

    setScanOutcome({
      status: "success",
      workerName: scanOutcome.workerName,
      details: `Substitusi Berhasil Disahkan! ${scanOutcome.workerName} diizinkan mengambil konsumsi menggantikan ${replacedWorkerName} (yang terjadwal).`
    });

    setSubstituteForId("");

    // Confetti!
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.7 }
    });
  };

  const handleForceAuthorize = () => {
    if (!scanOutcome || !scanOutcome.decodedWorkerId) return;

    onAddLog({
      workerId: scanOutcome.decodedWorkerId,
      date: formatDate(new Date()),
      month: scanMonth,
      weekSelected: scanWeek
    });

    setScanOutcome({
      status: "success",
      workerName: scanOutcome.workerName,
      details: `Disetujui secara manual! ${scanOutcome.workerName} diizinkan mengambil konsumsi sebagai Pengerja Ekstra di luar jadwal.`
    });

    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.7 }
    });
  };

  const closeOutcomeAndRescan = () => {
    setScanOutcome(null);
    setSubstituteForId("");
    startCameraScanner();
  };

  // Auto-initiate scanning when tab is mounted
  useEffect(() => {
    startCameraScanner();
    return () => {
      stopCameraScanner();
    };
  }, []);

  const stopCameraScanner = () => {
    if (scannerRef.current) {
      try {
        scannerRef.current.stop().catch((e) => {
          console.warn("Error stopping scanner asynchronously:", e);
        });
      } catch (e) {
        console.warn("Error calling stop on scanner:", e);
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCameraScanner = () => {
    stopCameraScanner(); // clean existing instance first
    setCameraActive(true);
    setScannerInfo("Mengaktifkan kamera...");

    setTimeout(() => {
      try {
        const scanner = new Html5Qrcode("camera-scanner-view");
        
        scanner.start(
          { facingMode: "environment" },
          { 
            fps: 10, 
            qrbox: { width: 250, height: 250 },
          },
          (decodedText) => {
            // Success QR Scan
            handleQrDecoded(decodedText);
          },
          () => {}
        ).then(() => {
          scannerRef.current = scanner;
          setScannerInfo("");
        }).catch((err) => {
          console.warn("Back camera environment mode failed, trying front-facing/user mode...", err);
          // Fallback to user facing
          scanner.start(
            { facingMode: "user" },
            { 
              fps: 10, 
              qrbox: { width: 250, height: 250 },
            },
            (decodedText) => {
              handleQrDecoded(decodedText);
            },
            () => {}
          ).then(() => {
            scannerRef.current = scanner;
            setScannerInfo("");
          }).catch((err2) => {
            console.warn("User facing camera mode failed, trying standard device enum...", err2);
            // Fallback to any camera device
            Html5Qrcode.getCameras().then(devices => {
              if (devices && devices.length > 0) {
                scanner.start(
                  devices[0].id,
                  { 
                    fps: 10, 
                    qrbox: { width: 250, height: 250 },
                  },
                  (decodedText) => {
                    handleQrDecoded(decodedText);
                  },
                  () => {}
                ).then(() => {
                  scannerRef.current = scanner;
                  setScannerInfo("");
                }).catch((err3) => {
                  console.error("All fallback camera modes failed:", err3);
                  setCameraActive(false);
                  setScannerInfo("Gagal membuka kamera. Pastikan izin kamera telah diberikan.");
                });
              } else {
                setCameraActive(false);
                setScannerInfo("Kamera tidak terdeteksi pada perangkat ini.");
              }
            }).catch((errGet) => {
              console.error("Error listing camera devices:", errGet);
              setCameraActive(false);
              setScannerInfo("Gagal mendeteksi kamera pada perangkat ini.");
            });
          });
        });
      } catch (err) {
        setCameraActive(false);
        setScannerInfo("Gagal inisialisasi kamera.");
      }
    }, 400);
  };

  // Central outcome processor
  const handleQrDecoded = (decodedWorkerIdRaw: string) => {
    if (scanOutcomeRef.current) return; // Ignore any scans if we are displaying an active outcome popup

    // Hentikan pemindaian kamera secara langsung untuk mematikan indikator aktif kamera dan menghemat batre selama pop-up terbuka
    stopCameraScanner();

    let rawString = decodedWorkerIdRaw.trim();
    let decodedId = rawString;

    // A. Detect JSON wrap in case the QR is encoded with standard object properties
    if (rawString.startsWith("{") && rawString.endsWith("}")) {
      try {
        const parsed = JSON.parse(rawString);
        if (parsed.id) {
          decodedId = String(parsed.id).trim();
        } else if (parsed.name) {
          decodedId = String(parsed.name).trim();
        }
      } catch (e) {
        console.warn("QR was formatted like JSON but failed to parse", e);
      }
    }

    // C. Search for Worker in workers
    let worker = workers.find((w) => 
      w.id === decodedId || 
      w.id.toLowerCase() === decodedId.toLowerCase() ||
      w.name.toLowerCase() === decodedId.toLowerCase()
    );

    if (!worker) {
      // D. Try fuzzy matching in case ID or name has special characters as fallback
      const cleanDecoded = decodedId.toLowerCase().replace(/[^a-zA-Z0-9]/g, "");
      worker = workers.find(w => {
        const cleanId = w.id.toLowerCase().replace(/[^a-zA-Z0-9]/g, "");
        const cleanName = w.name.toLowerCase().replace(/[^a-zA-Z0-9]/g, "");
        return cleanId === cleanDecoded || cleanName === cleanDecoded;
      });
    }

    if (!worker) {
      setScanOutcome({
        status: "not_found",
        details: `ID Kartu "${decodedId}" tidak terdaftar di database pengerja kami.`,
        decodedWorkerId: decodedId
      });
      return;
    }

    // 2. Check schedule assignments
    const schedule = schedules.find((s) => s.month === scanMonth);
    const assignedIds = schedule?.assignments[scanWeek] || [];
    const isScheduled = assignedIds.some(id => id.toLowerCase().trim() === worker.id.toLowerCase().trim());

    if (!isScheduled) {
      setScanOutcome({
        status: "not_scheduled",
        workerName: worker.name,
        details: `Pengerja tidak bertugas pada Minggu ke-${scanWeek} untuk bulan ${getIndonesianMonthName(scanMonth)}.`,
        decodedWorkerId: worker.id
      });
      return;
    }

    // 3. Check duplicate consumption claims in selected week/month
    const alreadyClaimed = logs.some(
      (log) =>
        log.workerId === worker.id &&
        log.month === scanMonth &&
        log.weekSelected === scanWeek
    );

    if (alreadyClaimed) {
      const claimDetails = logs.find(
        (l) => l.workerId === worker.id && l.month === scanMonth && l.weekSelected === scanWeek
      );
      const claimTime = claimDetails 
        ? new Date(claimDetails.timestamp).toLocaleTimeString("id-ID", { hour: '2-digit', minute: '2-digit' })
        : "";

      setScanOutcome({
        status: "already_claimed",
        workerName: worker.name,
        details: `Pengerja sudah mengambil konsumsi minggu ini pada pukul ${claimTime || "sebelumnya"}.`,
        decodedWorkerId: worker.id
      });
      return;
    }

    // 4. Approved! Store consumption log
    onAddLog({
      workerId: worker.id,
      date: formatDate(new Date()),
      month: scanMonth,
      weekSelected: scanWeek
    });

    setScanOutcome({
      status: "success",
      workerName: worker.name,
      details: "Pengambilan konsumsi DISETUJUI. Silakan berikan makanan/minuman!",
      decodedWorkerId: worker.id
    });

    // Confetti pop for satisfying feedback!
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.7 }
    });
  };

  // Logs categorized for current month+week display
  const currentLogs = logs
    .filter((log) => log.month === scanMonth && log.weekSelected === scanWeek)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div id="qr-scanner-workspace" className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* SCANNER COCKPIT LEFT SIDE */}
        <div className="lg:col-span-7 space-y-6">
          {/* Target period configuration card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs">
            <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-1.5">
              <Calendar className="h-4.5 w-4.5 text-orange-500" />
              Pengaturan Target Scan Pelayanan
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Pilih Periode Bulan</label>
                <input
                  id="picker-scan-month"
                  type="month"
                  value={scanMonth}
                  onChange={(e) => {
                    if (e.target.value) {
                      setScanMonth(e.target.value);
                      setScanOutcome(null);
                    }
                  }}
                  className="w-full border border-neutral-200 bg-white rounded-xl px-3.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Pilih Minggu Pelayanan</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as WeekSelection[]).map((w) => {
                    const isSelected = scanWeek === w;
                    return (
                      <button
                        key={w}
                        onClick={() => {
                          setScanWeek(w);
                          setScanOutcome(null);
                        }}
                        className={`py-2 text-xs font-bold rounded-xl transition border text-center ${
                          isSelected
                            ? "bg-orange-600 border-orange-600 text-white shadow-xs"
                            : "bg-neutral-100/50 border-neutral-100 text-slate-600 hover:bg-neutral-100"
                        }`}
                      >
                        W{w}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-4 p-2.5 bg-neutral-50 rounded-xl text-[11px] text-slate-500 border border-neutral-100/60 leading-normal">
              <Info className="h-4 w-4 text-orange-500 flex-shrink-0" />
              <span>
                Absensi aktif untuk: <strong>{getIndonesianMonthName(scanMonth)} - Minggu ke-{scanWeek}</strong>. Sistem mencocokkan kelayakan pengerja serta memblokir double-claim hanya untuk kuota minggu ini.
              </span>
            </div>
          </div>

          {/* Scanner view containers */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-sm text-white relative miniflex min-h-[400px] flex flex-col justify-between">
            {/* Header branding */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-6 print:hidden">
              <div className="flex items-center gap-2">
                <Scan className="h-4 w-4 text-emerald-400 animate-pulse" />
                <span className="text-xs font-bold text-slate-200">Aruna Live Scanner</span>
              </div>
              <div className="flex items-center gap-2">
                {offlineMode ? (
                  <span className="text-[9px] bg-amber-500/20 text-amber-400 border border-amber-500/20 font-extrabold px-2.5 py-1 rounded-md uppercase tracking-wider flex items-center gap-1">
                    <WifiOff className="h-3 w-3" /> Offline (Sinyal Aman)
                  </span>
                ) : (
                  <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-extrabold px-2.5 py-1 rounded-md uppercase tracking-wider flex items-center gap-1">
                    <Wifi className="h-3 w-3" /> Online Cloud
                  </span>
                )}
                <span className="text-[9px] bg-slate-800 text-slate-300 font-extrabold px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Kamera Aktif
                </span>
              </div>
            </div>

            {/* SCANNING TAB ACTIONS */}
            <div className="flex-1 flex flex-col items-center justify-center">
              {scanOutcome && (
                /* OUTCOME VIEW OVERLAY COVER */
                <div className="w-full max-w-md bg-slate-800/95 border border-slate-700 rounded-2xl p-6 text-center space-y-4 animate-fade-in relative z-10 mb-4">
                  <button
                    onClick={closeOutcomeAndRescan}
                    className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>

                  <div className="flex justify-center">
                    {scanOutcome.status === "success" && (
                      <div className="p-3.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/30 animate-pulse">
                        <CheckCircle2 className="h-12 w-12" />
                      </div>
                    )}
                    {scanOutcome.status === "already_claimed" && (
                      <div className="p-3.5 bg-amber-500/10 text-amber-400 rounded-full border border-amber-500/30">
                        <AlertTriangle className="h-12 w-12" />
                      </div>
                    )}
                    {scanOutcome.status === "not_scheduled" && (
                      <div className="p-3.5 bg-rose-500/10 text-rose-400 rounded-full border border-rose-500/30">
                        <ShieldAlert className="h-12 w-12" />
                      </div>
                    )}
                    {scanOutcome.status === "not_found" && (
                      <div className="p-3.5 bg-slate-500/10 text-slate-400 rounded-full border border-slate-500/30">
                        <HelpCircle className="h-12 w-12" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Hasil Pengecekan Absensi
                    </h4>
                    <h3 className={`font-black text-lg ${
                      scanOutcome.status === "success" ? "text-emerald-400" :
                      scanOutcome.status === "already_claimed" ? "text-amber-400" :
                      scanOutcome.status === "not_scheduled" ? "text-rose-400" : "text-slate-200"
                    }`}>
                      {scanOutcome.status === "success" ? "Lolos • Ambil Konsum!" :
                       scanOutcome.status === "already_claimed" ? "Gagal • Sudah Ambil" :
                       scanOutcome.status === "not_scheduled" ? "Gagal • Tidak Bertugas" : "QR Tidak Terdaftar"}
                    </h3>
                  </div>

                  {scanOutcome.workerName && (
                    <p className="font-extrabold text-white text-base truncate">
                      {scanOutcome.workerName}
                    </p>
                  )}

                  {scanOutcome.decodedWorkerId && (
                    <div className="bg-slate-900/80 p-4.5 rounded-xl border border-slate-700/40 flex flex-col items-center gap-3 w-full">
                      <div className="grid grid-cols-2 gap-4 items-center w-full">
                        {/* Column 1: Face Photo */}
                        <div className="flex flex-col items-center justify-center border-r border-slate-800/80 pr-2">
                          {workers.find(w => w.id === scanOutcome.decodedWorkerId)?.photoUrl ? (
                            <img
                              src={workers.find(w => w.id === scanOutcome.decodedWorkerId)?.photoUrl}
                              alt={scanOutcome.workerName || "Muka"}
                              className="h-24 w-24 object-cover rounded-full border-2 border-emerald-550 shadow-md"
                            />
                          ) : (
                            <div className="h-24 w-24 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center font-black text-emerald-450 text-base">
                              {(scanOutcome.workerName || "P").substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="text-[8px] text-slate-400 font-extrabold uppercase mt-1.5 tracking-wider">Muka Anggota</span>
                        </div>

                        {/* Column 2: QR Code */}
                        <div className="flex flex-col items-center justify-center pl-2">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(scanOutcome.decodedWorkerId)}`}
                            alt="Scanned QR"
                            className="h-24 w-24 object-contain bg-white rounded-lg p-1 border border-slate-700 shadow-inner"
                          />
                          <span className="text-[8px] text-slate-400 font-extrabold uppercase mt-1.5 tracking-wider">QR Code Terpindai</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-300 leading-normal max-w-sm mx-auto">
                    {scanOutcome.details}
                  </p>

                  {scanOutcome.status === "not_scheduled" && (
                    <div className="bg-slate-900/60 border border-slate-700/60 rounded-xl p-3 text-left space-y-2.5 shadow-inner mt-2">
                      <label className="block text-[10px] font-black uppercase text-amber-500 tracking-wider">
                        Otorisasi Ganti Tugas (Substitusi)
                      </label>
                      
                      {unclaimedWorkers.length > 0 ? (
                        <div className="space-y-2">
                           <p className="text-[10px] text-slate-400">
                            Pilih pengerja terjadwal hari ini yang digantikan oleh <strong>{scanOutcome.workerName}</strong>:
                          </p>
                          <select
                            value={substituteForId}
                            onChange={(e) => setSubstituteForId(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 text-white rounded-lg px-2.5 py-2 text-xs focus:ring-1 focus:ring-orange-500 focus:outline-none font-bold animate-fade-in"
                          >
                            <option value="" className="text-slate-400">-- Pilih Pengerja Digantikan --</option>
                            {unclaimedWorkers.map((uw) => (
                              <option key={uw.id} value={uw.id} className="text-slate-900">
                                {uw.name} (Belum Absen)
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={handleAuthorizeSubstitution}
                            disabled={!substituteForId}
                            className="w-full py-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 disabled:opacity-45 text-white font-extrabold text-[11px] rounded-lg transition"
                          >
                            Sahkan Sebagai Substitusi
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] text-slate-400">
                          Semua pengerja yang dijadwalkan untuk Minggu {scanWeek} sudah hadir/melakukan absensi.
                        </p>
                      )}

                      <div className="border-t border-slate-800/80 pt-2 flex flex-col gap-1.5">
                        <span className="text-[9px] uppercase tracking-wider text-slate-500 font-bold">Opsi Manual Ekstra</span>
                        <button
                          onClick={handleForceAuthorize}
                          className="w-full py-1.5 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700/60 font-bold text-[10px] rounded-lg transition"
                        >
                          Manual Loloskan (Sebagai Petugas Ekstra)
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    onClick={closeOutcomeAndRescan}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition ${
                      scanOutcome.status === "success" 
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white" 
                        : "bg-slate-700 hover:bg-slate-600 text-white"
                    }`}
                  >
                    Scan Kartu Lainnya
                  </button>
                </div>
              )}

              {/* ACTUAL ACTIVE CONTAINER SCAN (persistent in DOM to keep video streaming active and alive without unmount crashes, hidden when overlay is active) */}
              <div className={`w-full flex flex-col items-center gap-4 ${scanOutcome ? "hidden" : ""}`}>
                {!cameraActive ? (
                  <div className="text-center py-6 space-y-4 animate-fade-in">
                    <div className="mx-auto h-16 w-16 bg-slate-800 rounded-3xl flex items-center justify-center text-emerald-400 border border-slate-700 shadow-inner">
                      <Camera className="h-7 w-7" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm">Aktifkan Kamera Pemindai</h4>
                      <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                        Izin kamera dibutuhkan untuk memindai pass lanyard QR pengerja secara fisik.
                      </p>
                    </div>
                    <button
                      onClick={startCameraScanner}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold tracking-wide transition shadow-md inline-flex items-center gap-2"
                    >
                      <LogIn className="h-4.5 w-4.5" />
                      Mulai Kamera
                    </button>
                  </div>
                ) : (
                  <div className="w-full max-w-sm flex flex-col items-center animate-fade-in">
                    <div id="camera-scanner-view" className="w-full rounded-2xl overflow-hidden bg-black border border-slate-700 shadow-inner"></div>
                    {scannerInfo && <p className="text-xs text-yellow-400 mt-3">{scannerInfo}</p>}
                    <button
                      onClick={stopCameraScanner}
                      className="mt-4 px-4 py-2 border border-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold hover:bg-slate-850 transition"
                    >
                      Matikan Kamera
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom branding footer */}
            <div className="text-center pt-4 border-t border-slate-800 text-[10px] text-slate-500">
              ARUNA HOME SECURITY COCKPIT
            </div>
          </div>
        </div>

        {/* RECENT HISTORIC CLAIMS LOG RIGHT SIDE */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between" style={{ minHeight: "530px" }}>
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <History className="h-4.5 w-4.5 text-orange-500" />
                  <h3 className="font-bold text-slate-800 text-sm">Log Pindai Konsumsi</h3>
                </div>

                {logs.length > 0 && (
                  confirmResetLogs ? (
                    <div className="flex items-center gap-2 bg-rose-50 border border-rose-100 px-3 py-1 rounded-xl text-xs animate-fade-in">
                      <span className="font-semibold text-rose-700">Yakin reset?</span>
                      <button
                        id="btn-confirm-logs-clear"
                        onClick={() => {
                          onClearLogs();
                          setConfirmResetLogs(false);
                        }}
                        className="px-2 py-0.5 bg-rose-600 text-white font-bold rounded-lg hover:bg-rose-700 transition duration-150 text-[10px]"
                      >
                        Ya
                      </button>
                      <button
                        id="btn-cancel-logs-clear"
                        onClick={() => setConfirmResetLogs(false)}
                        className="px-2 py-0.5 bg-white border border-slate-200 text-slate-600 font-bold rounded-lg hover:bg-slate-50 transition duration-150 text-[10px]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      id="btn-clear-logs"
                      onClick={() => setConfirmResetLogs(true)}
                      className="text-[10px] font-bold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg border border-rose-100 transition duration-150"
                    >
                      Reset Logs
                    </button>
                  )
                )}
              </div>

              {/* Categorized Feed list */}
              <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                {currentLogs.map((log) => {
                  const worker = workers.find((w) => w.id === log.workerId);
                  const logTimeFormatted = new Date(log.timestamp).toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit"
                  });

                  return (
                    <div
                      id={`log-row-${log.id}`}
                      key={log.id}
                      className="flex items-center justify-between p-3 bg-emerald-50/40 hover:bg-emerald-50 rounded-xl border border-emerald-100/50 animate-fade-in"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-extrabold text-slate-800 text-xs block truncate leading-snug">
                          {worker?.name || "Pengerja Terhapus"}
                          {log.substitutedWorkerId && (
                            <span className="text-[9px] font-extrabold text-amber-600 block mt-0.5" title="Substitusi Tugas Terjadwal">
                              (Menggantikan {workers.find(w => w.id === log.substitutedWorkerId)?.name || log.substitutedWorkerId})
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1.5 text-[9px] text-slate-400 mt-1">
                          <span className="font-medium bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded-sm uppercase text-[8px]">
                            Approved
                          </span>
                          <span>Minggu {log.weekSelected}</span>
                          <span>•</span>
                          <span>{log.date}</span>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0 flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {logTimeFormatted}
                      </div>
                    </div>
                  );
                })}

                {currentLogs.length === 0 && (
                  <div className="text-center py-20 text-slate-400">
                    <Coffee className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-xs">Belum Ada Pengambilan</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Log pengambilan konsumsi untuk Minggu {scanWeek} ini akan tertera di sini.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Logs summary counter */}
            <div className="border-t border-slate-100 pt-4 text-center">
              <span className="text-[11px] text-slate-400 font-semibold block uppercase">
                TOTAL KLAIM MINGGU INI
              </span>
              <strong className="text-slate-800 text-3xl font-black block mt-0.5 leading-tight">
                {currentLogs.length}
              </strong>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
