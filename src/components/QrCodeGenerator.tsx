import React, { useState, useEffect } from "react";
import { Worker } from "../types";
import QRCode from "qrcode";
import { Download, Printer, IdCard, CheckCircle, RefreshCw, Smartphone, Users, User, Shield, MessageCircle } from "lucide-react";

interface QrCodeGeneratorProps {
  workers: Worker[];
  singleWorkerToView?: Worker | null;
  onClearSingleView?: () => void;
}

export default function QrCodeGenerator({
  workers,
  singleWorkerToView,
  onClearSingleView
}: QrCodeGeneratorProps) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeQrUrl, setActiveQrUrl] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Grouped list
  const pengerjaList = workers.map(w => ({ ...w, type: "Pengerja" as const }));

  // Determine active individual to display
  let currentActiveId = selectedId;
  if (singleWorkerToView) {
    currentActiveId = singleWorkerToView.id;
  }

  const currentIndividual = pengerjaList.find((x) => x.id === currentActiveId) || pengerjaList[0];

  // Sync selection defaults
  useEffect(() => {
    if (singleWorkerToView) {
      setSelectedId(singleWorkerToView.id);
    } else if (pengerjaList.length > 0 && !selectedId) {
      setSelectedId(pengerjaList[0].id);
    }
  }, [singleWorkerToView, workers]);

  // Generate QR dynamically
  useEffect(() => {
    if (!currentIndividual) return;

    let active = true;
    const generateQr = async () => {
      setIsGenerating(true);
      try {
        const dataUrl = await QRCode.toDataURL(currentIndividual.id, {
          width: 600,
          margin: 1,
          color: {
            dark: "#1e293b", // Slate 800
            light: "#ffffff"
          }
        });
        if (active) {
          setActiveQrUrl(dataUrl);
        }
      } catch (err) {
        console.error("Gagal generate QR untuk: ", currentIndividual.name, err);
      } finally {
        if (active) {
          setIsGenerating(false);
        }
      }
    };

    generateQr();
    return () => {
      active = false;
    };
  }, [currentIndividual?.id]);

  if (pengerjaList.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-10 text-center text-slate-505">
        <IdCard className="h-10 w-10 text-slate-300 mx-auto mb-2" />
        <p className="font-semibold text-sm">Tidak Ada Pengerja Terdaftar</p>
        <p className="text-xs text-slate-400 mt-1">
          Tambahkan pengerja di tab database untuk mulai membuat QR Code.
        </p>
      </div>
    );
  }

  // Handle Download Card Action using HTML Canvas
  const handleDownloadQr = () => {
    if (!activeQrUrl || !currentIndividual) return;
    
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Draw background white
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Border
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#1e293b";
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    // Accent line
    const accentColor = currentIndividual.type === "Pengerja" ? "#ea580c" : "#db2777";
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(2, 2, canvas.width - 4, 18);
    ctx.fillStyle = accentColor;
    ctx.fillRect(2, 20, canvas.width - 4, 6);

    // Branding Title: "ARUNA HOME"
    ctx.fillStyle = "#1e293b";
    ctx.textAlign = "center";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("ARUNA HOME", canvas.width / 2, 70);

    // Type Badge
    ctx.fillStyle = accentColor;
    ctx.fillRect((canvas.width - 120) / 2, 85, 120, 22);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(currentIndividual.type.toUpperCase(), canvas.width / 2, 101);

    // Load and render QR Code Centered
    const qrImage = new Image();
    qrImage.onload = () => {
      // Centered and much larger QR (200x200) for effortless scanning on both cards
      ctx.drawImage(qrImage, 100, 130, 200, 200);

      // (Access ID is hidden per requirements - only name and barcode are shown)

      // Name under centered QR
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(currentIndividual.name, canvas.width / 2, 405);

      // For Pengerja, render supplemental info neatly beneath the name block
      if (currentIndividual.type === "Pengerja") {
        ctx.fillStyle = "#475569";
        ctx.font = "12px sans-serif";
        ctx.fillText(`${(currentIndividual as any).nickname ? `(${ (currentIndividual as any).nickname }) • ` : ""}${currentIndividual.age} tahun`, canvas.width / 2, 435);

        ctx.fillStyle = "#64748b";
        ctx.font = "italic 11px sans-serif";
        const workerInfo = [
          (currentIndividual as any).phone !== "-" ? `WA: ${(currentIndividual as any).phone}` : "",
          (currentIndividual as any).schoolGrade ? `Kelas: ${(currentIndividual as any).schoolGrade}` : ""
        ].filter(Boolean).join("  |  ");
        ctx.fillText(workerInfo, canvas.width / 2, 455);
      }

        // Clip slot lanyard simulation
        ctx.fillStyle = "#f1f5f9";
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.rect(175, 495, 50, 10);
        ctx.fill();
        ctx.stroke();

        const fullCardUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = fullCardUrl;
        link.download = `LANYARD_${currentIndividual.type}_${currentIndividual.name.replace(/\s+/g, "_")}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setStatusMsg(`Kartu ${currentIndividual.type} Berhasil Diunduh!`);
        setTimeout(() => setStatusMsg(""), 2200);
      };
      qrImage.src = activeQrUrl;
  };

  return (
    <div id="qr-code-generation-module" className="space-y-6">
      {/* Printable Area Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-pass-card, #printable-pass-card * {
            visibility: visible;
          }
          #printable-pass-card {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            height: auto;
            border: none;
            box-shadow: none;
            padding: 20px;
            display: flex !important;
            justify-content: center !important;
            align-items: center !important;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>

      {/* Main card panel splits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Pilih Pengerja */}
        <div className="lg:col-span-7 space-y-4 print:hidden">
          <div className="bg-slate-900/5 p-3 rounded-2xl">
            <h4 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest pl-1">
              Pilih Pengerja Cetak Lanyard
            </h4>
          </div>

          <div className="bg-white border border-neutral-200 rounded-3xl p-4 shadow-3xs space-y-3">
            <div className="flex items-center gap-2 border-b border-orange-100 pb-2.5">
              <div className="h-2.5 w-2.5 rounded-full bg-orange-500 shrink-0" />
              <span className="text-xs font-black text-slate-800 uppercase tracking-wider">Pengerja ({pengerjaList.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[350px] overflow-y-auto pr-1">
              {pengerjaList.map((item) => {
                const isActive = item.id === currentActiveId;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      if (onClearSingleView) onClearSingleView();
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition flex items-center justify-between border ${
                      isActive
                        ? "bg-slate-850 border-slate-850 text-white font-extrabold shadow-9xs"
                        : "bg-neutral-50/50 border-neutral-100 text-slate-700 hover:bg-neutral-100/70"
                    }`}
                  >
                    <span className="truncate pr-1.5 flex items-center gap-2">
                      {item.photoUrl ? (
                        <img src={item.photoUrl} alt="" className="h-5 w-5 rounded-full object-cover shrink-0 border border-slate-200" />
                      ) : (
                        <div className="h-5 w-5 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center text-[8px] shrink-0">
                          {item.name.substring(0,2).toUpperCase()}
                        </div>
                      )}
                      {item.name}
                    </span>
                  </button>
                );
              })}
              {pengerjaList.length === 0 && (
                <div className="col-span-2">
                  <p className="text-[10px] text-slate-400 text-center py-6 italic">Tidak ada pengerja</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-neutral-250 rounded-2xl p-4 text-xs text-slate-500 shadow-3xs">
            <Smartphone className="h-4 w-4 text-orange-500 mb-2 inline-block mr-1.5 align-middle" />
            <span className="font-extrabold text-slate-700 inline-block align-middle">Layanan Pembuatan Kartu Identitas</span>
            <p className="mt-2.5 leading-relaxed text-slate-500">
              Kartu ini dicetak sebagai pass ID layanan absensi. Tim pengerja dapat melakukan scanning saat melayani untuk meloloskan absensi konsumsi mingguan secara akurat.
            </p>
          </div>
        </div>

        {/* Lanyard Design Preview Side */}
        <div className="lg:col-span-5 flex flex-col items-center">
          {statusMsg && (
            <div className="w-full max-w-sm mb-4 bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fade-in print:hidden">
              <CheckCircle className="h-4 w-4 text-emerald-505" />
              {statusMsg}
            </div>
          )}

          {currentIndividual ? (
            <div className="w-full max-w-sm space-y-4">
              {/* Lanyard Pass Card Design */}
              <div
                id="printable-pass-card"
                className="bg-white border-4 border-slate-900 rounded-[30px] p-6 shadow-md text-slate-800 space-y-5 relative overflow-hidden"
                style={{ minHeight: "390px" }}
              >
                {/* Visual strip background accent depending on type */}
                <div className="absolute top-0 left-0 right-0 h-4 bg-slate-900"></div>
                <div className={`absolute top-4 left-0 right-0 h-1.5 ${
                  currentIndividual.type === "Pengerja" ? "bg-orange-500" : "bg-pink-500"
                }`}></div>

                {/* Card Header branding */}
                <div className="text-center pt-2">
                  <h4 className="font-black text-slate-900 text-xl tracking-wide uppercase leading-none">
                    ARUNA HOME
                  </h4>
                  <div className="inline-flex items-center gap-1 mt-1.5">
                    {currentIndividual.type === "Pengerja" ? (
                      <span className="text-[10px] font-black text-orange-700 bg-orange-100 px-2 py-0.5 rounded uppercase font-mono border border-orange-200/50">
                        🛡️ {currentIndividual.type}
                      </span>
                    ) : (
                      <span className="text-[10px] font-black text-pink-700 bg-pink-100 px-2 py-0.5 rounded uppercase font-mono border border-pink-200/50">
                        {currentIndividual.type}
                      </span>
                    )}
                  </div>
                </div>

                {/* Center only the QR Code for both Jemaat and Pengerja as requested (Removes face pictures and centers QR for high scan success) */}
                <div className="flex flex-col items-center justify-center bg-slate-50/70 p-6 rounded-2xl border border-slate-100 min-h-[180px]">
                  {activeQrUrl ? (
                    <img
                      src={activeQrUrl}
                      alt={`QR Code ${currentIndividual.name}`}
                      referrerPolicy="no-referrer"
                      className="h-44 w-44 object-contain mix-blend-multiply shrink-0 select-all"
                    />
                  ) : (
                    <div className="h-44 w-44 flex items-center justify-center text-slate-400">
                      <RefreshCw className="h-6 w-6 animate-spin text-slate-300" />
                    </div>
                  )}
                </div>

                {/* Member information block (Constraint: Jemaat is ONLY NAME) */}
                <div className="text-center space-y-1">
                  <h5 className="font-extrabold text-slate-900 text-xl leading-tight truncate">
                    {currentIndividual.name}
                  </h5>
                  
                  {currentIndividual.type === "Pengerja" && (
                    <p className="text-[10px] text-slate-500 font-medium">
                      {(currentIndividual as any).nickname ? `${(currentIndividual as any).nickname} • ` : ""}{currentIndividual.age} tahun
                    </p>
                  )}
                </div>

                {/* Card footer lanyard slot simulation */}
                <div className="flex flex-col items-center justify-center pt-2.5 border-t border-slate-100">
                  <div className="w-12 h-2.2 bg-slate-200 border border-slate-350 rounded-full"></div>
                </div>
              </div>

              {/* Card download/print action buttons under preview */}
              <div className="space-y-3 w-full print:hidden">
                <div className="flex items-center gap-3">
                  <button
                    id="btn-download-qr-action"
                    onClick={handleDownloadQr}
                    className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-850 hover:bg-slate-900 border border-slate-900 text-white rounded-xl text-xs font-black transition shadow-9xs cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Unduh Kartu
                  </button>

                  <button
                    id="btn-print-card-action"
                    onClick={() => window.print()}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-white rounded-xl text-xs font-black transition shadow-9xs cursor-pointer ${
                      currentIndividual.type === "Pengerja" 
                        ? "bg-orange-600 hover:bg-orange-700" 
                        : "bg-pink-600 hover:bg-pink-700"
                    }`}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Cetak Lanyard QR
                  </button>
                </div>

                {/* WhatsApp message share shortcut with automatic Clipboard QR image attachment feature! */}
                <button
                  type="button"
                  onClick={async () => {
                    const rawPhone = currentIndividual.phone && currentIndividual.phone !== "-" 
                      ? currentIndividual.phone.trim() 
                      : "";
                    
                    const messageText = `Shalom *${currentIndividual.name}*,\n\nBerikut adalah Kode Anggota / QR Code unik Anda untuk Check-In Ibadah & Absensi di gereja kami:\n\n👤 *Nama:* ${currentIndividual.name}\n\n*SILAKAN TEMPEL/PASTE (Ctrl+V) DI KOLOM INPUT CHAT WA* untuk melampirkan gambar Kartu QR indah Anda yang baru saja kami salin khusus ke clipboard Anda!\n\nTuhan Yesus memberkati!`;
                    
                    let digitsPhone = rawPhone.replace(/[^0-9]/g, "");
                    if (digitsPhone.startsWith("0")) {
                      digitsPhone = "62" + digitsPhone.slice(1);
                    }
                    
                    const finalUrl = digitsPhone 
                      ? `https://api.whatsapp.com/send?phone=${digitsPhone}&text=${encodeURIComponent(messageText)}`
                      : `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
                    
                    let imageCopied = false;
                    if (activeQrUrl) {
                      try {
                        const canvas = document.createElement("canvas");
                        canvas.width = 400;
                        canvas.height = 540;
                        const ctx = canvas.getContext("2d");
                        if (ctx) {
                          // Draw background white
                          ctx.fillStyle = "#ffffff";
                          ctx.fillRect(0, 0, canvas.width, canvas.height);

                          // Border
                          ctx.lineWidth = 4;
                          ctx.strokeStyle = "#1e293b";
                          ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

                          // Accent line
                          const accentColor = currentIndividual.type === "Pengerja" ? "#ea580c" : "#db2777";
                          ctx.fillStyle = "#1e293b";
                          ctx.fillRect(2, 2, canvas.width - 4, 18);
                          ctx.fillStyle = accentColor;
                          ctx.fillRect(2, 20, canvas.width - 4, 6);

                          // Branding Title: "ARUNA HOME"
                          ctx.fillStyle = "#1e293b";
                          ctx.textAlign = "center";
                          ctx.font = "bold 26px sans-serif";
                          ctx.fillText("ARUNA HOME", canvas.width / 2, 70);

                          // Type Badge
                          ctx.fillStyle = accentColor;
                          ctx.fillRect((canvas.width - 120) / 2, 85, 120, 22);
                          ctx.fillStyle = "#ffffff";
                          ctx.font = "bold 12px sans-serif";
                          ctx.fillText(currentIndividual.type.toUpperCase(), canvas.width / 2, 101);

                          // Load and render QR Code Centered
                          const qrImage = new Image();
                          const qrLoadedPromise = new Promise<void>((resolve) => {
                            qrImage.onload = () => {
                              ctx.drawImage(qrImage, 100, 130, 200, 200);
                              resolve();
                            };
                          });
                          qrImage.src = activeQrUrl;
                          await qrLoadedPromise;

                          // Name under centered QR
                          ctx.fillStyle = "#0f172a";
                          ctx.font = "bold 24px sans-serif";
                          ctx.fillText(currentIndividual.name, canvas.width / 2, 405);

                          // For Pengerja, render supplemental info neatly beneath the name block
                          if (currentIndividual.type === "Pengerja") {
                            ctx.fillStyle = "#475569";
                            ctx.font = "12px sans-serif";
                            ctx.fillText(`${(currentIndividual as any).nickname ? `(${ (currentIndividual as any).nickname }) • ` : ""}${currentIndividual.age} tahun`, canvas.width / 2, 435);

                            ctx.fillStyle = "#64748b";
                            ctx.font = "italic 11px sans-serif";
                            const workerInfo = [
                              (currentIndividual as any).phone !== "-" ? `WA: ${(currentIndividual as any).phone}` : "",
                              (currentIndividual as any).schoolGrade ? `Kelas: ${(currentIndividual as any).schoolGrade}` : ""
                            ].filter(Boolean).join("  |  ");
                            ctx.fillText(workerInfo, canvas.width / 2, 455);
                          }

                          // Clip slot lanyard simulation
                          ctx.fillStyle = "#f1f5f9";
                          ctx.strokeStyle = "#94a3b8";
                          ctx.lineWidth = 1;
                          ctx.beginPath();
                          ctx.rect(175, 495, 50, 10);
                          ctx.fill();
                          ctx.stroke();

                          // Convert to PNG Blob and write to Clipboard
                          const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
                          if (blob) {
                            await navigator.clipboard.write([
                              new ClipboardItem({
                                [blob.type]: blob
                              })
                            ]);
                            imageCopied = true;
                          }
                        }
                      } catch (err) {
                        console.error("Clipboard copy failed:", err);
                      }
                    }

                    // Open WhatsApp in a new window/tab
                    window.open(finalUrl, "_blank");

                    if (imageCopied) {
                      setStatusMsg(`Kartu Lanyard & pesan tersalin! Silakan langsung Paste (Ctrl+V) di kolom chat WA milik ${currentIndividual.name}!`);
                    } else {
                      setStatusMsg(`Membuka WhatsApp untuk mengirim QR milik ${currentIndividual.name}!`);
                    }
                    setTimeout(() => setStatusMsg(""), 6000);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-650 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition shadow-9xs cursor-pointer border border-emerald-700 font-sans"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  Salin Lanyard & Kirim ke WhatsApp
                </button>
              </div>
            </div>
          ) : (
            <div className="h-64 bg-slate-50 rounded-3xl w-full flex items-center justify-center text-slate-400">
              Pilih pengerja untuk membuat kartu QR
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
