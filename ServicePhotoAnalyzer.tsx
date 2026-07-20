import React, { useState, useRef, useEffect } from "react";
import { Worker, WeeklySchedule, WeekSelection, ConsumptionLog } from "../types";
import { getIndonesianMonthName } from "../data";
import { 
  Camera, Sparkles, Upload, Clock, AlertCircle, 
  CheckCircle2, Activity, FileText, CheckCheck, Loader2,
  Calendar, CheckCircle, ChevronDown, RefreshCw, Eye
} from "lucide-react";

interface ServicePhotoAnalyzerProps {
  workers: Worker[];
  schedules: WeeklySchedule[];
  activeMonth: string;
  onAddLogsBatch?: (workerIds: string[], date: string, month: string, week: WeekSelection) => void;
  logs: ConsumptionLog[];
}

interface AnalyzerResult {
  detectedWorkerIds: string[];
  findings: Array<{
    workerId: string;
    name: string;
    detected: boolean;
    roleSeen: string;
    confidence: string;
    notes: string;
  }>;
  overallInterpretation: string;
}

export default function ServicePhotoAnalyzer({
  workers,
  schedules,
  activeMonth,
  onAddLogsBatch,
  logs
}: ServicePhotoAnalyzerProps) {
  const [selectedWeek, setSelectedWeek] = useState<WeekSelection>(1);
  const [dragActive, setDragActive] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzerError, setAnalyzerError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalyzerResult | null>(null);
  
  // Checking/assigning session date
  const [sessionDate, setSessionDate] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Set default session date when month/week changes
  useEffect(() => {
    const [yearStr, monthStr] = activeMonth.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1;
    // Estimate a Sunday for this week
    // W1 = ~4th, W2 = ~11th, W3 = ~18th, W4 = ~25th, W5 = ~28th/30th
    const targetDay = Math.min(30, (selectedWeek * 7) - 3);
    const d = new Date(year, month, targetDay);
    const formattedMStr = String(d.getMonth() + 1).padStart(2, "0");
    const formattedDStr = String(d.getDate()).padStart(2, "0");
    setSessionDate(`${d.getFullYear()}-${formattedMStr}-${formattedDStr}`);
  }, [activeMonth, selectedWeek]);

  // Current scheduled workers for this activeMonth and selectedWeek
  const currentMonthSchedule = schedules.find((s) => s.month === activeMonth);
  const scheduledWorkerIds = currentMonthSchedule?.assignments[selectedWeek] || [];
  const scheduledWorkers = workers.filter((w) => scheduledWorkerIds.includes(w.id));

  // Handle Drag events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setAnalyzerError("Harap pilih file gambar (JPG/PNG).");
      return;
    }
    setImageFile(file);
    setAnalyzerError(null);
    setAnalysisResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      setImageSrc(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle drop
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // Handle manual file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const triggerSelectFile = () => {
    fileInputRef.current?.click();
  };

  // Run AI Analysis via backend API
  const runAiAnalysis = async () => {
    if (!imageSrc || !imageFile) {
      setAnalyzerError("Unggah foto pelayanan terlebih dahulu.");
      return;
    }

    setIsAnalyzing(true);
    setAnalyzerError(null);
    setAnalysisResult(null);

    try {
      // Extract pure base64 text
      const base64Parts = imageSrc.split(",");
      const base64Data = base64Parts[1];
      const mimeType = imageFile.type;

      // Make API request to our Express server
      const response = await fetch("/api/analyze-service", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: base64Data,
          mimeType: mimeType,
          workers: workers.map((w) => ({ id: w.id, name: w.name })),
          scheduledWorkers: scheduledWorkers.map((w) => ({ id: w.id, name: w.name })),
          month: activeMonth,
          week: selectedWeek,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Gagal menghubungi Gemini server.");
      }

      const data: AnalyzerResult = await response.json();
      setAnalysisResult(data);
    } catch (err: any) {
      console.error(err);
      setAnalyzerError(
        err.message || "Gagal menghubungkan atau memproses foto. Silakan periksa kunci API Gemini Anda."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyAttendanceBatch = () => {
    if (!analysisResult || !analysisResult.detectedWorkerIds.length) return;
    if (!onAddLogsBatch) {
      alert("Fungsi pencatatan absen tidak tersedia.");
      return;
    }

    onAddLogsBatch(
      analysisResult.detectedWorkerIds,
      sessionDate,
      activeMonth,
      selectedWeek
    );
    // Clear image and result to show success
    setImageSrc(null);
    setImageFile(null);
    setAnalysisResult(null);
    alert(`Berhasil memasukkan ${analysisResult.detectedWorkerIds.length} pengerja terdeteksi ke Jadwal Pelayanan Minggu ${selectedWeek} dan mendaftarkan absensi mereka!`);
  };

  return (
    <div id="service-photo-analyzer-card" className="bg-white border border-neutral-200 rounded-3xl p-6 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-100 pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-violet-50 text-violet-700 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            Teknologi Gemini Live
          </div>
          <h3 className="font-extrabold text-slate-800 text-base leading-none">
            Analisis Scan Foto & Penjadwalan AI
          </h3>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Unggah foto pelayanan ibadah untuk mendaftarkan pengerja yang hadir langsung ke basis data Jadwal Pelayanan Mingguan & mencatat tanda kehadiran.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Week selection */}
          <div className="relative">
            <select
              value={selectedWeek}
              onChange={(e) => {
                setSelectedWeek(parseInt(e.target.value, 10) as WeekSelection);
                setAnalysisResult(null);
              }}
              className="appearance-none bg-neutral-50 hover:bg-neutral-100/80 border border-neutral-200 rounded-xl pl-3.5 pr-8 py-2 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer transition"
            >
              <option value="1">Minggu Pelayanan 1</option>
              <option value="2">Minggu Pelayanan 2</option>
              <option value="3">Minggu Pelayanan 3</option>
              <option value="4">Minggu Pelayanan 4</option>
              <option value="5">Minggu Pelayanan 5</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500 pointer-events-none" />
          </div>

          <div className="flex items-center gap-1 bg-indigo-50 border border-indigo-200/50 rounded-xl px-3 py-1.5 text-[10px] font-bold text-indigo-700">
            <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span>{scheduledWorkers.length} dijadwalkan</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Upload target & actions */}
        <div className="lg:col-span-5 space-y-4">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-0.5">
            1. Unggah Foto Pelayanan
          </label>

          {!imageSrc ? (
            <div
              className={`border-2 border-dashed border-neutral-200/80 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer min-h-[220px] transition duration-200 ${
                dragActive ? "border-violet-400 bg-violet-50/50" : "bg-neutral-50/40 hover:bg-neutral-50/90"
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={triggerSelectFile}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="h-11 w-11 bg-neutral-100 rounded-full flex items-center justify-center text-slate-500 border border-neutral-200 mb-4 shadow-2xs">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-xs font-bold text-slate-700">
                Pilih atau seret foto pengerja di sini
              </p>
              <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider font-semibold">
                JPG, PNG, atau WEBP maks 15 MB
              </p>
            </div>
          ) : (
            <div className="space-y-3 relative group">
              {/* Photo Preview with Laser Scan animation overlay when analyzing */}
              <div className="relative rounded-2xl overflow-hidden border border-neutral-200/80 aspect-video shadow-xs bg-slate-900 flex items-center justify-center">
                <img
                  src={imageSrc}
                  alt="Pelayanan"
                  className="w-full h-full object-cover"
                />

                {isAnalyzing && (
                  <div className="absolute inset-0 bg-violet-950/20 flex flex-col items-center justify-center">
                    {/* Laser Scanner Line */}
                    <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-violet-400 to-transparent shadow-[0_0_15px_#a78bfa] animate-bounce w-full top-0" style={{ animationDuration: "3s" }}></div>
                    <div className="h-10 w-10 bg-violet-600 rounded-full flex items-center justify-center shadow-md animate-pulse">
                      <Loader2 className="h-5 w-5 text-white animate-spin" />
                    </div>
                    <span className="text-[10px] bg-slate-900/90 border border-slate-700 text-violet-300 font-extrabold tracking-wider uppercase px-2.5 py-1 rounded-xl mt-3 shadow-sm animate-pulse">
                      Mengekstrak visual...
                    </span>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={triggerSelectFile}
                  disabled={isAnalyzing}
                  className="flex-1 py-2 text-xs font-bold border border-neutral-300 hover:bg-neutral-100 text-slate-600 rounded-xl transition cursor-pointer"
                >
                  Ganti Foto
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                
                <button
                  onClick={runAiAnalysis}
                  disabled={isAnalyzing}
                  className="flex-2 py-2 text-xs font-bold bg-violet-600 hover:bg-violet-500 disabled:bg-violet-300 text-white rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  {isAnalyzing ? "Menganalisa..." : "Mulai Analisa AI"}
                </button>
              </div>
            </div>
          )}

          {analyzerError && (
            <div className="p-3 bg-rose-50 border border-rose-150 rounded-2xl text-rose-800 text-xs flex gap-2">
              <AlertCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="font-semibold">{analyzerError}</div>
            </div>
          )}

          {/* Session Date Config for manual sync confirmation */}
          <div className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-4 space-y-2">
            <label className="block text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
              2. Konfigurasi Tanggal Absen
            </label>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <input 
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-750 focus:outline-none"
              />
            </div>
            <p className="text-[10px] text-slate-400 leading-normal">
              Saat log absen disahkan, data kehadiran akan masuk sebagai logs pada tanggal di atas porsi minggu {selectedWeek}.
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Results representation */}
        <div className="lg:col-span-7 space-y-4">
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
            Hasil Temuan & Kehadiran AI
          </label>

          {isAnalyzing ? (
            <div className="border border-neutral-200 rounded-2xl p-10 flex flex-col items-center justify-center text-center space-y-4 min-h-[300px]">
              <div className="relative">
                <Loader2 className="h-8 w-8 text-violet-600 animate-spin" />
                <Sparkles className="h-4 w-4 text-indigo-500 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-800">Gemini sedang bekerja analisa foto...</p>
                <p className="text-[11px] text-slate-400 max-w-sm leading-normal">
                   Memindai postur band, barisan singer, mimbar khotbah, dan membandingkannya dengan database pengerja {getIndonesianMonthName(activeMonth)}.
                </p>
              </div>
            </div>
          ) : analysisResult ? (
            <div className="space-y-4">
              {/* Insight paragraph banner */}
              <div className="bg-violet-50/50 border border-violet-100 rounded-2xl p-4 text-violet-950 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-extrabold text-violet-800">
                  <Eye className="h-4 w-4" />
                  <span>Ringkasan Citra Visual</span>
                </div>
                <p className="leading-relaxed font-semibold">
                  {analysisResult.overallInterpretation}
                </p>
              </div>

              {/* Workers layout breakdown list */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Status Deteksi Kerja
                </span>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {analysisResult.findings.map((f) => {
                    const isScheduled = scheduledWorkerIds.includes(f.workerId);
                    
                    return (
                      <div
                        key={f.workerId}
                        className={`flex items-start justify-between border rounded-2xl p-3 text-xs transition gap-3 ${
                          f.detected 
                            ? "bg-emerald-50/30 border-emerald-150/80" 
                            : isScheduled 
                            ? "bg-indigo-50/20 border-indigo-150" 
                            : "bg-neutral-50/40 border-neutral-200/60 opacity-70"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-slate-800 text-xs">
                              {f.name}
                            </span>
                            {isScheduled && (
                              <span className="text-[9px] bg-slate-100 text-slate-600 font-extrabold px-1.5 py-0.2 rounded border border-neutral-200">
                                Sesuai Jadwal
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 leading-normal">
                            <strong className="text-slate-600">Peran:</strong> {f.roleSeen || "Tidak terdefinisi"}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            {f.notes}
                          </p>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          {f.detected ? (
                            <div className="flex items-center justify-end gap-1 text-[10px] text-emerald-700 font-extrabold uppercase">
                              <CheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                              <span>Sedia / Aktif</span>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400 font-extrabold uppercase">
                              <AlertCircle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                              <span>Tidak Nampak</span>
                            </div>
                          )}

                          {f.detected && (
                            <span className="inline-block text-[9px] text-violet-600 font-semibold bg-violet-50 border border-violet-100 px-1 py-0.2 rounded">
                              Pribadi: {f.confidence}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Authorize Attendance Batch button */}
              {analysisResult.detectedWorkerIds.length > 0 ? (
                <button
                  onClick={handleApplyAttendanceBatch}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs tracking-wider rounded-2xl shadow-xs transition cursor-pointer"
                >
                  <CheckCheck className="h-4 w-4" />
                  DAFTARKAN KE JADWAL MINGGU {selectedWeek} & SAHKAN ({analysisResult.detectedWorkerIds.length} Pengerja)
                </button>
              ) : (
                <div className="text-center py-4 bg-indigo-50/50 border border-indigo-150 rounded-2xl text-indigo-800 text-xs font-semibold">
                  Sistem AI tidak mendeteksi pengerja terdaftar di foto ini. Harap ganti foto yang memperlihatkan wajah/panggung secara jelas.
                </div>
              )}
            </div>
          ) : (
            <div className="border border-neutral-200/80 rounded-2xl p-8 bg-neutral-50/20 text-center text-slate-400 flex flex-col items-center justify-center min-h-[300px]">
              <div className="h-10 w-10 border border-neutral-200 bg-white rounded-full flex items-center justify-center text-slate-400 mb-2 shadow-2xs">
                <Activity className="h-5 w-5 animate-pulse" />
              </div>
              <p className="text-xs font-bold text-slate-705 leading-relaxed">Belum ada analisis foto yang diproses</p>
              <p className="text-[10px] text-slate-400 mt-1 max-w-sm leading-normal">
                Gunakan panel kiri untuk mengunggah file foto beresolusi baik, lalu klik tombol "Mulai Analisa AI".
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
