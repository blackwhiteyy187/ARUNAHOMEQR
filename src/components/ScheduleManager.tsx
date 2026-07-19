import React, { useState, useRef } from "react";
import { Worker, WeeklySchedule, WeekSelection, ConsumptionLog } from "../types";
import { getIndonesianMonthName } from "../data";
import { 
  CalendarDays, Save, Sparkles, Filter, ChevronLeft, ChevronRight, 
  UserCheck, UserX, AlertCircle, Camera, Loader2, Upload, 
  AlertTriangle, Check, FileText, CheckCircle, Info, Activity
} from "lucide-react";
import ServicePhotoAnalyzer from "./ServicePhotoAnalyzer";

interface ScheduleManagerProps {
  workers: Worker[];
  schedules: WeeklySchedule[];
  onSaveSchedule: (schedule: WeeklySchedule) => void;
  onNavigateToScan?: (month: string, week: WeekSelection) => void;
  onAddLogsBatch?: (workerIds: string[], date: string, month: string, week: WeekSelection) => void;
  logs: ConsumptionLog[];
}

export default function ScheduleManager({
  workers,
  schedules,
  onSaveSchedule,
  onNavigateToScan,
  onAddLogsBatch,
  logs
}: ScheduleManagerProps) {
  // Generate active year-month state
  const [selectedMonth, setSelectedMonth] = useState("2026-06"); // Defaults to June 2026 to fit seed data
  const [editingWeek, setEditingWeek] = useState<WeekSelection | null>(null);

  // AI Schedule Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    workloadDistribution: Array<{ workerId: string; name: string; totalWeeksAssigned: number; status: string }>;
    warnings: Array<{ week: number; type: string; message: string }>;
    recommendations: Array<{ week: number; suggestedWorkerId: string; name: string; reason: string }>;
    overallReport: string;
  } | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // AI Schedule PDF parsing state
  const [dragActive, setDragActive] = useState(false);
  const [rosterFile, setRosterFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parsedSchedule, setParsedSchedule] = useState<{ [week: string]: string[] } | null>(null);
  const [parsedDetails, setParsedDetails] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [aiPanelTab, setAiPanelTab] = useState<"analyze" | "upload">("analyze");

  const rosterFileInputRef = useRef<HTMLInputElement>(null);

  // Call AI Endpoint to Analyze Current Monthly Schedule
  const handleAnalyzeSchedule = async () => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);
    try {
      const res = await fetch("/api/analyze-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: selectedMonth,
          currentSchedule,
          workers,
          logs
        })
      });
      if (!res.ok) {
        const errResp = await res.json().catch(() => ({}));
        throw new Error(errResp.error || "Gagal menghubungi AI scheduler analysis endpoint.");
      }
      const data = await res.json();
      setAnalysisResult(data);
    } catch (err: any) {
      console.error(err);
      setAnalysisError(err.message || "Gagal melakukan analisa jadwal AI. Pastikan server aktif.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Call AI Endpoint to Parse Schedule/Roster PDF/Image Document
  const handleParseRosterDoc = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    setParsedSchedule(null);
    setParsedDetails(null);
    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const raw = reader.result as string;
          resolve(raw.split(",")[1]);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(file);
      const fileBase64 = await base64Promise;

      const res = await fetch("/api/parse-schedule-doc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileBase64,
          mimeType: file.type,
          month: selectedMonth,
          workers
        })
      });

      if (!res.ok) {
        const errResp = await res.json().catch(() => ({}));
        throw new Error(errResp.error || "Gagal mengurai dokumen roster lewat Gemini AI.");
      }

      const data = await res.json();
      setParsedSchedule(data.assignments);
      setParsedDetails(data.extractedDetails);
    } catch (err: any) {
      console.error(err);
      setParseError(err.message || "Gagal mengurai jadwal dari PDF. Pastikan format file didukung.");
    } finally {
      setIsParsing(false);
    }
  };

  // Drag & drop handlers for PDF roster
  const handleRosterDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleRosterDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selected = e.dataTransfer.files[0];
      setRosterFile(selected);
      handleParseRosterDoc(selected);
    }
  };

  const handleRosterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setRosterFile(selected);
      handleParseRosterDoc(selected);
    }
  };

  // Merge the parsed assignments to the main schedule
  const handleApplyParsedRoster = () => {
    if (!parsedSchedule) return;
    const updatedSchedule: WeeklySchedule = {
      ...currentSchedule,
      assignments: {
        1: parsedSchedule["1"] || [],
        2: parsedSchedule["2"] || [],
        3: parsedSchedule["3"] || [],
        4: parsedSchedule["4"] || [],
        5: parsedSchedule["5"] || []
      }
    };
    onSaveSchedule(updatedSchedule);
    // clear states
    setParsedSchedule(null);
    setParsedDetails(null);
    setRosterFile(null);
    alert("Jadwal dari PDF Roster berhasil diterapkan ke dalam sistem!");
  };

  // Retrieve current schedule for the selected month or construct empty one
  const currentSchedule = schedules.find((s) => s.month === selectedMonth) || {
    id: selectedMonth,
    month: selectedMonth,
    assignments: { 1: [], 2: [], 3: [], 4: [], 5: [] }
  };

  // Helper to handle month paging
  const incrementMonth = (dir: 1 | -1) => {
    const [yearStr, monthStr] = selectedMonth.split("-");
    let y = parseInt(yearStr, 10);
    let m = parseInt(monthStr, 10) + dir;

    if (m > 12) {
      m = 1;
      y += 1;
    } else if (m < 1) {
      m = 12;
      y -= 1;
    }
    setSelectedMonth(`${y}-${String(m).padStart(2, "0")}`);
    setEditingWeek(null);
  };

  // Toggle worker assignment in a week
  const handleToggleAssignment = (week: WeekSelection, workerId: string) => {
    const currentAssignmentsForWeek = currentSchedule.assignments[week] || [];
    let updated: string[];

    if (currentAssignmentsForWeek.includes(workerId)) {
      updated = currentAssignmentsForWeek.filter((id) => id !== workerId);
    } else {
      updated = [...currentAssignmentsForWeek, workerId];
    }

    const updatedSchedule: WeeklySchedule = {
      ...currentSchedule,
      assignments: {
        ...currentSchedule.assignments,
        [week]: updated
      }
    };

    onSaveSchedule(updatedSchedule);
  };

  // Assign ALL workers to week
  const handleAssignAll = (week: WeekSelection) => {
    const updatedSchedule: WeeklySchedule = {
      ...currentSchedule,
      assignments: {
        ...currentSchedule.assignments,
        [week]: workers.map((w) => w.id)
      }
    };
    onSaveSchedule(updatedSchedule);
  };

  // Clear ALL workers from week
  const handleClearAll = (week: WeekSelection) => {
    const updatedSchedule: WeeklySchedule = {
      ...currentSchedule,
      assignments: {
        ...currentSchedule.assignments,
        [week]: []
      }
    };
    onSaveSchedule(updatedSchedule);
  };

  // Weeks list to iterate on
  const weeks: WeekSelection[] = [1, 2, 3, 4, 5];

  return (
    <div id="schedule-manager-panel" className="space-y-6">
      {/* Month pager controls */}
      <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold text-orange-500 uppercase tracking-widest block mb-1">
            Periode Tugas Pelayanan
          </span>
          <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-orange-500" />
            {getIndonesianMonthName(selectedMonth)}
          </h3>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => incrementMonth(-1)}
            className="p-2 border border-neutral-200 hover:bg-slate-50 text-slate-600 rounded-xl transition duration-150"
            title="Bulan Sebelumnya"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          
          <input
            id="month-picker-input"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) {
                setSelectedMonth(e.target.value);
                setEditingWeek(null);
              }
            }}
            className="border border-neutral-200 bg-white rounded-xl px-4 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          />

          <button
            onClick={() => incrementMonth(1)}
            className="p-2 border border-neutral-200 hover:bg-slate-50 text-slate-600 rounded-xl transition duration-150"
            title="Bulan Berikutnya"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {workers.length === 0 ? (
        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-6 text-amber-800 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Belum Ada Pengerja Terdaftar</p>
            <p className="text-xs text-amber-700 mt-1">
              Tambahkan beberapa pengerja terlebih dahulu di tab <strong>Pengerja</strong> agar Anda dapat mengatur jadwal pelayanan mereka.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
          {weeks.map((week) => {
            const assignedIds = currentSchedule.assignments[week] || [];
            const isEditingThisWeek = editingWeek === week;

            return (
              <div
                id={`week-col-${week}`}
                key={week}
                className={`bg-white border ${
                  isEditingThisWeek ? "border-orange-500 ring-2 ring-orange-500/10 shadow-xs" : "border-neutral-200"
                } rounded-2xl p-4 flex flex-col justify-between transition-all duration-200`}
              >
                <div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">Minggu {week}</h4>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {assignedIds.length} Pengerja Aktif
                      </p>
                    </div>

                    <button
                      id={`btn-edit-week-${week}`}
                      onClick={() => setEditingWeek(isEditingThisWeek ? null : week)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg font-bold transition ${
                        isEditingThisWeek
                          ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          : "bg-orange-50 text-orange-600 hover:bg-orange-100"
                      }`}
                    >
                      {isEditingThisWeek ? "Tutup" : "Atur"}
                    </button>
                  </div>

                  {/* Editing Drawer Panel */}
                  {isEditingThisWeek ? (
                    <div className="space-y-3 animate-fade-in mb-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Pilih Tugas
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleAssignAll(week)}
                            className="text-[9px] font-bold text-orange-600 hover:bg-orange-50 px-1.5 py-0.5 rounded"
                          >
                            Semua
                          </button>
                          <span className="text-slate-300 text-[9px]">•</span>
                          <button
                            onClick={() => handleClearAll(week)}
                            className="text-[9px] font-bold text-rose-600 hover:bg-rose-50 px-1.5 py-0.5 rounded"
                          >
                            Sapu
                          </button>
                        </div>
                      </div>

                      {/* Interactive checkboxes layout */}
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                        {workers.map((worker) => {
                          const isAssigned = assignedIds.includes(worker.id);
                          return (
                            <button
                              key={worker.id}
                              onClick={() => handleToggleAssignment(week, worker.id)}
                              className={`w-full flex items-center justify-between px-3 py-2 text-left rounded-xl transition text-xs border ${
                                isAssigned
                                  ? "bg-orange-50/50 border-orange-100 text-orange-900 font-semibold"
                                  : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              <span className="truncate max-w-[110px]">{worker.name}</span>
                              {isAssigned ? (
                                <UserCheck className="h-3.5 w-3.5 text-orange-600 flex-shrink-0" />
                              ) : (
                                <UserX className="h-3.5 w-3.5 text-slate-300 flex-shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* Display List Panel */
                    <div className="space-y-3">
                      {assignedIds.length > 0 ? (
                        <div className="space-y-1.5">
                          {assignedIds.map((workerId) => {
                            const worker = workers.find((w) => w.id === workerId);
                            if (!worker) return null;
                            return (
                              <div
                                key={workerId}
                                className="flex items-center justify-between gap-1.5 bg-neutral-50/70 border border-neutral-100 rounded-xl px-2.5 py-1.5 hover:bg-neutral-100/50 transition duration-150 group"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="h-2 w-2 rounded-full bg-orange-500 flex-shrink-0"></span>
                                  <span className="text-xs text-slate-700 font-bold truncate">
                                    {worker.name}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleToggleAssignment(week, workerId)}
                                  className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition hover:bg-slate-100 opacity-60 group-hover:opacity-100"
                                  title="Unassign / Hapus dari jadwal"
                                >
                                  <UserX className="h-3 w-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-6 text-slate-400 bg-slate-50/40 rounded-xl border border-dashed border-slate-100">
                          <p className="text-[11px] leading-tight font-medium">Libur / Kosong</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">Tiada pengerja bertugas</p>
                        </div>
                      )}

                      {/* Inline quick add dropdown */}
                      <div className="pt-1.5 border-t border-slate-100 mt-2">
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleToggleAssignment(week, e.target.value);
                            }
                          }}
                          className="w-full bg-neutral-50 hover:bg-neutral-100 border border-neutral-200/80 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 focus:outline-none transition cursor-pointer"
                        >
                          <option value="" disabled>+ Tambah Pengerja</option>
                          {workers
                            .filter((w) => !assignedIds.includes(w.id))
                            .map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      {/* Direct Scan Button for this Week */}
                      <button
                        onClick={() => onNavigateToScan?.(selectedMonth, week)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/30 rounded-xl text-[10px] font-bold transition uppercase tracking-wider mt-2 shadow-2xs"
                        title="Langsung scan pengerja untuk minggu tugas ini"
                      >
                        <Camera className="h-3.5 w-3.5 text-emerald-600" />
                        Mulai Scan Absen
                      </button>
                    </div>
                  )}
                </div>

                {isEditingThisWeek && (
                  <div className="border-t border-slate-100 pt-3 mt-4 text-center">
                    <button
                      onClick={() => setEditingWeek(null)}
                      className="w-full text-xs font-bold bg-orange-600/10 text-orange-700 hover:bg-orange-600/20 py-1.5 rounded-xl transition"
                    >
                      Selesai Mengatur
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION: AI Assistant & Schedule Analyst & PDF Roster Parser */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-3xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center border border-purple-100 shadow-2xs">
              <Sparkles className="h-5 w-5 animate-pulse text-purple-600" />
            </div>
            <div>
              <h3 className="font-black text-slate-800 text-sm tracking-tight flex items-center gap-1.5">
                AI Asisten & Analis Jadwal
                <span className="text-[9px] font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded-full uppercase tracking-wider">Gemini 3.5</span>
              </h3>
              <p className="text-xs text-slate-400">
                Lakukan analisa beban kerja pengerja atau langsung impor jadwal dari berkas PDF / gambar.
              </p>
            </div>
          </div>

          {/* Tab Selector */}
          <div className="flex bg-slate-100 p-1 rounded-xl shrink-0 self-start sm:self-auto">
            <button
              onClick={() => setAiPanelTab("analyze")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                aiPanelTab === "analyze"
                  ? "bg-white text-slate-800 shadow-2xs"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <Activity className="h-3.5 w-3.5 text-purple-500" />
              Analisa Jadwal
            </button>
            <button
              onClick={() => setAiPanelTab("upload")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                aiPanelTab === "upload"
                  ? "bg-white text-slate-800 shadow-2xs"
                  : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <Upload className="h-3.5 w-3.5 text-amber-500" />
              Unggah Roster (PDF)
            </button>
          </div>
        </div>

        {/* TAB 1: SCHEDULE ANALYSIS */}
        {aiPanelTab === "analyze" && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-150 flex items-start gap-3">
              <Info className="h-5 w-5 text-purple-500 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600 leading-relaxed">
                Fitur ini akan mengevaluasi rancangan jadwal pengerja untuk bulan <strong className="text-slate-800 font-bold">{getIndonesianMonthName(selectedMonth)}</strong>. AI akan mendeteksi ketidakseimbangan beban kerja, risiko kelelahan pengerja berturut-turut, minggu yang kekurangan pelayan, serta memberikan rekomendasi nama pengganti secara cerdas.
              </div>
            </div>

            {analysisError && (
              <div className="p-3 bg-rose-50 border border-rose-150 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}

            {!analysisResult && (
              <button
                onClick={handleAnalyzeSchedule}
                disabled={isAnalyzing}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-xs transition cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-purple-200" />
                    Menganalisa Jadwal Roster...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-purple-200 animate-pulse" />
                    ANALISIS JADWAL SEKARANG
                  </>
                )}
              </button>
            )}

            {analysisResult && (
              <div className="space-y-5 pt-1 border-t border-slate-100 animate-fade-in">
                {/* Narrative Summary */}
                <div className="bg-purple-50/35 border border-purple-100 p-4 rounded-xl space-y-2">
                  <div className="flex items-center gap-1.5 text-purple-900 font-bold text-xs">
                    <Sparkles className="h-4 w-4 text-purple-600" />
                    Laporan Ringkasan Analis AI
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {analysisResult.overallReport}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Left Column: Workload & Recommendations */}
                  <div className="md:col-span-7 space-y-4">
                    {/* Workload Distribution Table */}
                    <div className="border border-slate-150 rounded-xl overflow-hidden bg-white">
                      <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-150 flex items-center justify-between">
                        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                          Distribusi Beban Kerja Pengerja
                        </span>
                        <span className="text-[9px] text-slate-400 font-semibold">Tingkat Penugasan</span>
                      </div>
                      <div className="max-h-[220px] overflow-y-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-50/50 text-[9px] text-slate-400 uppercase font-black tracking-wider border-b border-slate-150">
                            <tr>
                              <th className="px-3.5 py-2">Nama Pengerja</th>
                              <th className="px-3.5 py-2 text-center">Beban Tugas</th>
                              <th className="px-3.5 py-2 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {analysisResult.workloadDistribution.map((item, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/30 transition">
                                <td className="px-3.5 py-2 font-bold text-slate-700">{item.name}</td>
                                <td className="px-3.5 py-2 text-center font-mono font-bold text-slate-800">
                                  {item.totalWeeksAssigned} Minggu
                                </td>
                                <td className="px-3.5 py-2 text-right">
                                  <span className={`inline-block text-[9px] font-black px-2 py-0.5 rounded-md ${
                                    item.status.includes("Padat") || item.status.includes("Over")
                                      ? "bg-rose-50 text-rose-700 border border-rose-100"
                                      : item.status.includes("Luang") || item.status.includes("Under")
                                      ? "bg-amber-50 text-amber-700 border border-amber-100"
                                      : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                  }`}>
                                    {item.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                            {analysisResult.workloadDistribution.length === 0 && (
                              <tr>
                                <td colSpan={3} className="px-3.5 py-4 text-center text-xs text-slate-400 italic">
                                  Tidak ada pengerja yang dijadwalkan bulan ini.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Recommendations Sub-block */}
                    <div className="border border-slate-150 rounded-xl p-4 space-y-2.5 bg-white">
                      <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                        <CheckCircle className="h-4 w-4 text-emerald-500" />
                        Rekomendasi Penjadwalan & Pengganti (Cadangan)
                      </div>
                      <div className="space-y-2 max-h-[160px] overflow-y-auto">
                        {analysisResult.recommendations.map((rec, idx) => (
                          <div key={idx} className="p-2.5 bg-emerald-50/40 rounded-lg border border-emerald-100 text-[11px] space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-emerald-800">Minggu {rec.week}</span>
                              <span className="text-[10px] font-semibold text-slate-700 bg-emerald-100/50 px-2 py-0.5 rounded-md">
                                Usul: {rec.name}
                              </span>
                            </div>
                            <p className="text-slate-600 font-medium leading-relaxed">
                              {rec.reason}
                            </p>
                          </div>
                        ))}
                        {analysisResult.recommendations.length === 0 && (
                          <p className="text-xs text-slate-400 italic text-center py-4">
                            Semua slot tugas seimbang. Tidak ada usulan penggantian pengerja.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Warnings */}
                  <div className="md:col-span-5 space-y-3">
                    <div className="border border-slate-150 rounded-xl p-4 bg-slate-50/30 h-full flex flex-col">
                      <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5 border-b border-slate-150 pb-2 mb-3">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        Peringatan Konflik & Kelelahan
                      </div>
                      <div className="space-y-3 flex-1 overflow-y-auto max-h-[350px]">
                        {analysisResult.warnings.map((warn, idx) => (
                          <div key={idx} className="p-3 bg-amber-50/50 rounded-xl border border-amber-150 flex gap-2 text-[11px] font-medium text-slate-700">
                            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-black text-amber-900 block mb-0.5">Minggu {warn.week} ({warn.type})</span>
                              <p className="leading-relaxed text-slate-600">{warn.message}</p>
                            </div>
                          </div>
                        ))}
                        {analysisResult.warnings.length === 0 && (
                          <div className="flex flex-col items-center justify-center h-full text-center py-12 text-slate-400">
                            <CheckCircle className="h-8 w-8 text-emerald-500 mb-2" />
                            <p className="text-xs font-bold text-slate-600">Roster Aman & Sempurna!</p>
                            <p className="text-[10px]">Tidak ditemukan bentrok tugas atau kelelahan pengerja.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleAnalyzeSchedule}
                  disabled={isAnalyzing}
                  className="flex items-center gap-1.5 py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Loader2 className={`h-3.5 w-3.5 shrink-0 ${isAnalyzing ? "animate-spin" : "hidden"}`} />
                  Pindai Ulang Roster Terbaru
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ROSTER UPLOAD & SCANNING */}
        {aiPanelTab === "upload" && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-amber-50/40 p-4 rounded-xl border border-amber-100 flex items-start gap-3">
              <FileText className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600 leading-relaxed">
                Punya selebaran roster bulanan, pengumuman ibadah dalam bentuk <strong className="text-amber-800">PDF</strong>, atau <strong className="text-amber-800">Foto Gambar</strong> jadwal tugas dari WhatsApp? Unggah filenya di sini, dan AI Gemini akan otomatis memetakan nama-nama pengerja ke Minggu yang bersangkutan secara dinamis!
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Drag and Drop Zone */}
              <div className="md:col-span-6">
                <div
                  className={`border-2 border-dashed rounded-xl p-6 md:p-10 flex flex-col items-center justify-center text-center cursor-pointer min-h-[180px] transition duration-200 ${
                    dragActive
                      ? "border-amber-400 bg-amber-50/50"
                      : "border-slate-200 bg-white hover:bg-slate-50/50"
                  }`}
                  onDragEnter={handleRosterDrag}
                  onDragLeave={handleRosterDrag}
                  onDragOver={handleRosterDrag}
                  onDrop={handleRosterDrop}
                  onClick={() => rosterFileInputRef.current?.click()}
                >
                  <input
                    ref={rosterFileInputRef}
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleRosterFileChange}
                    className="hidden"
                  />
                  {rosterFile ? (
                    <div className="space-y-3">
                      <div className="h-10 w-10 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto border border-amber-100">
                        <FileText className="h-5.5 w-5.5 animate-pulse" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-700 truncate max-w-[200px] mx-auto">
                          {rosterFile.name}
                        </p>
                        <p className="text-[9px] text-slate-400 font-mono">
                          {(rosterFile.size / 1024).toFixed(1)} KB • {rosterFile.type.includes("pdf") ? "Dokumen PDF" : "Foto/Gambar"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="h-10 w-10 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-2">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="text-xs font-bold text-slate-700">
                        Pilih Berkas Roster Rencana
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Tarik file PDF atau Foto jadwal pelayanan kemari
                      </p>
                    </div>
                  )}
                </div>

                {isParsing && (
                  <div className="mt-3 p-3 bg-amber-50/35 border border-amber-100 rounded-xl flex items-center gap-2 text-xs font-semibold text-amber-800 animate-pulse">
                    <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                    <span>Gemini AI sedang mengurai dokumen penjadwalan Roster Anda...</span>
                  </div>
                )}

                {parseError && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-150 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{parseError}</span>
                  </div>
                )}
              </div>

              {/* Parsed Output / Details / Action Column */}
              <div className="md:col-span-6 flex flex-col justify-between">
                <div className="space-y-3">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">
                    Format & Pencocokan AI:
                  </span>
                  <div className="space-y-1.5 text-[10px] text-slate-500 leading-relaxed">
                    <p className="flex items-start gap-1">
                      <span className="text-amber-500 font-bold">•</span>
                      <span>AI Gemini secara otomatis mencocokkan ejaan nama atau nama pendek pengerja di PDF dengan data lengkap pengerja di database Anda.</span>
                    </p>
                    <p className="flex items-start gap-1">
                      <span className="text-amber-500 font-bold">•</span>
                      <span>Jika ditemukan pengerja yang cocok, mereka akan diposisikan di minggu yang tepat. Anda dapat memverifikasinya di panel peninjauan.</span>
                    </p>
                  </div>

                  {parsedDetails && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-150 text-[11px] font-medium text-slate-600 space-y-1 leading-relaxed">
                      <div className="font-bold text-slate-800 text-[10px] uppercase tracking-wider">Laporan Pengurai AI:</div>
                      <p>{parsedDetails}</p>
                    </div>
                  )}
                </div>

                {parsedSchedule && (
                  <button
                    onClick={handleApplyParsedRoster}
                    className="mt-4 w-full flex items-center justify-center gap-2 py-3 bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs tracking-wider rounded-xl transition cursor-pointer shadow-xs"
                  >
                    <Check className="h-4 w-4 text-emerald-400" />
                    TERAPKAN ROSTER INI KE JADWAL BULANAN
                  </button>
                )}
              </div>
            </div>

            {/* Preview extracted schedule assignments */}
            {parsedSchedule && (
              <div className="border border-slate-150 rounded-xl overflow-hidden bg-white animate-fade-in mt-4">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-150 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Hasil Ekstraksi Jadwal Roster
                  </span>
                  <span className="text-[9px] text-slate-400 italic">Tinjau penugasan sebelum diterapkan</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {[1, 2, 3, 4, 5].map((weekNum) => {
                    const assignedIds = parsedSchedule[String(weekNum)] || [];
                    const assignedWorkers = assignedIds
                      .map((id) => workers.find((w) => w.id === id))
                      .filter(Boolean) as Worker[];

                    return (
                      <div key={weekNum} className="p-3 flex items-center justify-between gap-4 text-xs">
                        <span className="font-bold text-slate-700 shrink-0">Minggu Ke-{weekNum}</span>
                        <div className="flex flex-wrap gap-1.5 justify-end">
                          {assignedWorkers.map((w) => (
                            <span key={w.id} className="bg-slate-100 text-slate-700 px-2 py-1 rounded-md font-medium text-[11px]">
                              {w.name}
                            </span>
                          ))}
                          {assignedWorkers.length === 0 && (
                            <span className="text-slate-350 italic">Kosong (Tidak ada pengerja terdeteksi)</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* service/scan photo AI analysis panel */}
      <ServicePhotoAnalyzer
        workers={workers}
        schedules={schedules}
        activeMonth={selectedMonth}
        onAddLogsBatch={onAddLogsBatch}
        logs={logs}
      />
    </div>
  );
}
