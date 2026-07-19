import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { Worker } from "../types";
import { 
  Upload, FileSpreadsheet, FileText, CheckCircle2, 
  AlertCircle, Sparkles, Loader2, Eye, RefreshCw, 
  Plus, CheckCheck, Trash2, ArrowRight
} from "lucide-react";

interface RosterImporterProps {
  onAddWorkersBatch: (newWorkers: Array<Omit<Worker, "id">>) => void;
}

interface SelectedFilePreview {
  name: string;
  phone: string;
  birthDate: string;
  age: number;
}

export default function RosterImporter({ onAddWorkersBatch }: RosterImporterProps) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [importSource, setImportSource] = useState<"excel" | "ai_doc" | null>(null);
  const [extractedWorkers, setExtractedWorkers] = useState<SelectedFilePreview[]>([]);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error" | "info" | null;
    text: string;
  }>({ type: null, text: "" });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper: auto compute age
  const calculateAge = (bDateStr: string): number => {
    if (!bDateStr) return 0;
    const parts = bDateStr.split("-");
    if (parts.length !== 3) return 0;
    const birthYear = parseInt(parts[0], 10);
    const birthMonth = parseInt(parts[1], 10) - 1;
    const birthDay = parseInt(parts[2], 10);

    const today = new Date();
    let age = today.getFullYear() - birthYear;
    const monthDiff = today.getMonth() - birthMonth;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDay)) {
      age--;
    }
    return Math.max(0, age);
  };

  const parseExcelDate = (val: any): string => {
    if (!val) return "";
    if (typeof val === "number") {
      // Excel serial date format translation
      const d = new Date((val - 25569) * 86400000);
      if (!isNaN(d.getTime())) {
        return d.toISOString().split("T")[0];
      }
    }
    const str = String(val).trim();
    // Normal birthdate patterns
    const dPatterns = [/^\d{4}-\d{2}-\d{2}$/, /^\d{2}-\d{2}-\d{4}$/, /^\d{2}\/\d{2}\/\d{4}$/];
    for (const pat of dPatterns) {
      if (pat.test(str)) {
        if (str.includes("/")) {
          const p = str.split("/");
          return `${p[2]}-${p[1].padStart(2, "0")}-${p[0].padStart(2, "0")}`;
        }
        if (str.includes("-") && str.split("-")[0].length === 2) {
          const p = str.split("-");
          return `${p[2]}-${p[1].padStart(2, "0")}-${p[0].padStart(2, "0")}`;
        }
        return str;
      }
    }
    const timestamp = Date.parse(str);
    if (!isNaN(timestamp)) {
      return new Date(timestamp).toISOString().split("T")[0];
    }
    return "";
  };

  // Drag and Drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processSelectedFile(e.target.files[0]);
    }
  };

  // Route file according to type
  const processSelectedFile = async (selectedFile: File) => {
    setFile(selectedFile);
    setExtractedWorkers([]);
    setStatusMsg({ type: null, text: "" });

    const ext = selectedFile.name.substring(selectedFile.name.lastIndexOf(".")).toLowerCase();
    
    if ([".xlsx", ".xls", ".csv"].includes(ext)) {
      setImportSource("excel");
      processExcel(selectedFile);
    } else if ([".pdf", ".png", ".jpg", ".jpeg", ".webp"].includes(ext)) {
      setImportSource("ai_doc");
      setStatusMsg({
        type: "info",
        text: `File "${selectedFile.name}" terpilih. Silakan klik "Proses dengan AI Gemini" untuk memindai dokumen.`
      });
    } else {
      setStatusMsg({
        type: "error",
        text: "Format file tidak didukung! Pastikan file berupa Excel (.xlsx, .xls, .csv), PDF, atau Foto Roster (.jpg, .png)."
      });
      setFile(null);
      setImportSource(null);
    }
  };

  // Client-side Excel parsing using sheetjs
  const processExcel = (excelFile: File) => {
    setIsProcessing(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Convert to JSON
        const rawRows = XLSX.utils.sheet_to_json<any>(worksheet, { header: 1 });
        if (rawRows.length < 2) {
          throw new Error("File Excel kosong atau tidak memiliki baris data yang cukup.");
        }

        // Try to identify header mappings
        const headers: string[] = rawRows[0].map((h: any) => String(h).trim().toLowerCase());
        
        // Find indices
        const nameIdx = headers.findIndex(h => h.includes("nama") || h.includes("name") || h.includes("pengerja") || h.includes("pelayan"));
        const phoneIdx = headers.findIndex(h => h.includes("tel") || h.includes("phone") || h.includes("hp") || h.includes("wa") || h.includes("kontak"));
        const birthIdx = headers.findIndex(h => h.includes("lahir") || h.includes("birth") || h.includes("dob") || h.includes("tanggal"));

        if (nameIdx === -1) {
          throw new Error("Gagal mengenali kolom 'Nama Pengerja' di baris header Excel.");
        }

        const list: SelectedFilePreview[] = [];
        
        // Skip header index 0
        for (let i = 1; i < rawRows.length; i++) {
          const row = rawRows[i];
          if (!row || row.length === 0) continue;

          const rawName = row[nameIdx];
          if (!rawName || !String(rawName).trim()) continue;

          const rawPhone = phoneIdx !== -1 ? row[phoneIdx] : "-";
          const rawBirth = birthIdx !== -1 ? row[birthIdx] : "";

          const name = String(rawName).trim();
          const phone = rawPhone ? String(rawPhone).trim() : "-";
          const birthDate = parseExcelDate(rawBirth);
          const age = birthDate ? calculateAge(birthDate) : 0;

          list.push({ name, phone, birthDate, age });
        }

        setExtractedWorkers(list);
        setStatusMsg({
          type: "success",
          text: `Ditemukan ${list.length} pengerja dari Excel! Tinjau dan klik 'Simpan ke Database' di bawah.`
        });
      } catch (err: any) {
        console.error(err);
        setStatusMsg({
          type: "error",
          text: `Gagal membaca file Excel: ${err.message || "Pastikan format tabel sudah benar."}`
        });
      } finally {
        setIsProcessing(false);
      }
    };

    reader.onerror = () => {
      setStatusMsg({ type: "error", text: "Gagal membaca isi file dari local browser." });
      setIsProcessing(false);
    };

    reader.readAsBinaryString(excelFile);
  };

  // Server-side PDF and Image scanning via Gemini API
  const processDocumentWithAi = async () => {
    if (!file) return;

    setIsProcessing(true);
    setStatusMsg({ type: "info", text: "Mengunggah dan mengekstrak dokumen dengan Gemini AI..." });

    try {
      // Read file to Base64
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const raw = reader.result as string;
          resolve(raw.split(",")[1]); // extract base64 segment
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(file);

      const base64Data = await base64Promise;

      const response = await fetch("/api/parse-workers-doc", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileBase64: base64Data,
          mimeType: file.type,
        }),
      });

      if (!response.ok) {
        const errResp = await response.json().catch(() => ({}));
        throw new Error(errResp.error || "Gagal menghubungi Gemini parse SDK.");
      }

      const results: Array<{
        name: string;
        age: number;
        phone: string;
        birthDate: string;
      }> = await response.json();

      const parsedList: SelectedFilePreview[] = results.map((item) => {
        const computedAge = item.birthDate ? calculateAge(item.birthDate) : (item.age || 0);
        return {
          name: item.name,
          phone: item.phone || "-",
          birthDate: item.birthDate || "",
          age: computedAge,
        };
      });

      setExtractedWorkers(parsedList);
      setStatusMsg({
        type: "success",
        text: `Dokumen berhasil dipindai oleh Gemini! ${parsedList.length} pengerja ditemukan.`
      });
    } catch (err: any) {
      console.error(err);
      setStatusMsg({
        type: "error",
        text: `Gagal mengekstrak AI: ${err.message || "Pastikan API Key Gemini terhubung di sistem."}`
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Submit parsed items to main database
  const applyImportToDatabase = () => {
    if (extractedWorkers.length === 0) return;

    onAddWorkersBatch(extractedWorkers);
    
    // Clear state
    setExtractedWorkers([]);
    setFile(null);
    setImportSource(null);
    setStatusMsg({
      type: "success",
      text: "Seluruh data pengerja pelayan telah berhasil diintegrasikan ke dalam database lokal!"
    });
  };

  const removeWorkerFromPreview = (index: number) => {
    const updated = [...extractedWorkers];
    updated.splice(index, 1);
    setExtractedWorkers(updated);
    setStatusMsg({
      type: "info",
      text: `Item dihapus dari pratinjau. Sisa ${updated.length} pengerja siap diimpor.`
    });
  };

  return (
    <div className="bg-slate-50 border border-neutral-200 rounded-2xl p-5 space-y-4 shadow-3xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600">
            <Upload className="h-4.5 w-4.5" />
          </div>
          <div>
            <h4 className="font-extrabold text-slate-800 text-xs">
              Unggah / Impor Basis Data Pengerja
            </h4>
            <p className="text-[10px] text-slate-400">
              Impor massal data dari Excel (.xlsx, .xls) atau scan dokumen PDF / Foto Roster meja via AI.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* File Drag and Drop Box */}
        <div className="md:col-span-6">
          <div
            className={`border-2 border-dashed rounded-xl p-5 md:p-8 flex flex-col items-center justify-center text-center cursor-pointer min-h-[160px] transition duration-200 ${
              dragActive 
                ? "border-orange-400 bg-orange-50/50" 
                : "border-neutral-200 bg-white hover:bg-neutral-50/50"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            {file ? (
              <div className="space-y-2">
                <div className="h-9 w-9 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center mx-auto border border-orange-100">
                  {importSource === "excel" ? (
                    <FileSpreadsheet className="h-5 w-5" />
                  ) : (
                    <FileText className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 truncate max-w-[200px] mx-auto">
                    {file.name}
                  </p>
                  <p className="text-[9px] text-slate-400 font-mono">
                    {(file.size / 1024).toFixed(1)} KB • {importSource === "excel" ? "Excel Spreadsheet" : "Dokumen/Image Scan"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="h-9 w-9 bg-neutral-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-2">
                  <FileSpreadsheet className="h-4.5 w-4.5" />
                </div>
                <p className="text-xs font-bold text-slate-700">
                  Pilih file, foto, atau tarik kemari
                </p>
                <p className="text-[9px] text-slate-400">
                  Excel, PDF, JPG, PNG masimal 15 MB
                </p>
              </div>
            )}
          </div>

          {/* AI Process Trigger for PDF/Doc */}
          {file && importSource === "ai_doc" && extractedWorkers.length === 0 && (
            <div className="mt-3">
              <button
                onClick={processDocumentWithAi}
                disabled={isProcessing}
                className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Memindai Dokumen Roster...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-amber-300 animate-pulse" />
                    Proses Roster dengan AI Gemini
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Status/Help guidance column */}
        <div className="md:col-span-6 flex flex-col justify-between">
          <div className="space-y-2.5">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">
              Petunjuk Format Kolom:
            </span>
            <div className="space-y-1.5 text-[10px] text-slate-500 leading-relaxed">
              <p className="flex items-start gap-1">
                <span className="text-orange-500 font-bold">•</span>
                <span><strong>Excel:</strong> Lengkapi header baris pertama dengan kolom <strong>Nama</strong>, <strong>Telepon / HP</strong>, dan <strong>Tanggal Lahir</strong> (opsional).</span>
              </p>
              <p className="flex items-start gap-1">
                <span className="text-orange-500 font-bold">•</span>
                <span><strong>PDF / Scan Roster:</strong> Cukup upload foto tabel kertas atau berkas PDF pengerja, AI Gemini akan melacak & merapikan struktur kolom secara dinamis.</span>
              </p>
            </div>

            {statusMsg.text && (
              <div className={`p-3 rounded-xl flex gap-1.5 text-[11px] font-semibold border ${
                statusMsg.type === "success" 
                  ? "bg-emerald-50 border-emerald-150 text-emerald-800" 
                  : statusMsg.type === "error" 
                  ? "bg-rose-50 border-rose-150 text-rose-800" 
                  : "bg-orange-50/50 border-orange-100 text-slate-700 animate-pulse"
              }`}>
                {statusMsg.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                ) : statusMsg.type === "error" ? (
                  <AlertCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                ) : (
                  <Loader2 className="h-4 w-4 text-orange-500 shrink-0 mt-0.5 animate-spin" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}
          </div>

          {extractedWorkers.length > 0 && (
            <button
              onClick={applyImportToDatabase}
              className="mt-3 md:mt-0 w-full flex items-center justify-center gap-2 py-3 bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs tracking-wider rounded-xl transition cursor-pointer"
            >
              <CheckCheck className="h-4 w-4 text-emerald-400" />
              SIMPAN KE DATABASE ({extractedWorkers.length} PENGERJA)
            </button>
          )}
        </div>
      </div>

      {/* Visual Rows Preview Table */}
      {extractedWorkers.length > 0 && (
        <div className="border border-neutral-200 rounded-xl overflow-hidden bg-white animate-fade-in">
          <div className="bg-neutral-50 px-3 py-2 border-b border-neutral-200 flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Pratinjau Data Impor ({extractedWorkers.length} Baris Terdeteksi)
            </span>
            <span className="text-[9px] text-slate-400 italic">Tinjau saksama sebelum menyimpan</span>
          </div>

          <div className="max-h-[220px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-[10px] text-slate-400 uppercase font-black tracking-wider border-b border-neutral-150">
                <tr>
                  <th className="px-3 py-2">Nama</th>
                  <th className="px-3 py-2">No. Telp</th>
                  <th className="px-3 py-2">Tgl Lahir</th>
                  <th className="px-3 py-2 text-center">Umur</th>
                  <th className="px-3 py-2 text-center w-12">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {extractedWorkers.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/55 transition group">
                    <td className="px-3 py-2 font-bold text-slate-800">{item.name}</td>
                    <td className="px-3 py-2 text-slate-500 font-mono">{item.phone}</td>
                    <td className="px-3 py-2 text-slate-550 font-mono">
                      {item.birthDate ? (
                        new Date(item.birthDate).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric"
                        })
                      ) : (
                        <span className="text-slate-300 italic">-</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center font-bold text-slate-650">
                      {item.age > 0 ? `${item.age} Th` : <span className="text-slate-300 italic">-</span>}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        onClick={() => removeWorkerFromPreview(idx)}
                        className="p-1 text-slate-300 hover:text-rose-600 rounded-lg transition"
                        title="Hapus baris preview"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
