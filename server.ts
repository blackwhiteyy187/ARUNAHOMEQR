import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Set up JSON body parsing with high limit for base64 image uploads
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ limit: "20mb", extended: true }));

// Lazy init Gemini client
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is not defined in environment variables");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// REST Api Endpoint: Analyze scanned photo for service attendance
app.post("/api/analyze-service", async (req: express.Request, res: express.Response) => {
  try {
    const { image, mimeType, workers, scheduledWorkers, month, week } = req.body;

    if (!image || !mimeType) {
      res.status(400).json({ error: "Data gambar tidak lengkap atau format tidak tepat." });
      return;
    }

    const ai = getAiClient();

    // Prepare contents with base64 image payload and descriptive text
    const imagePart = {
      inlineData: {
        mimeType: mimeType,
        data: image,
      },
    };

    const promptText = `
      Anda adalah Asisten AI untuk database pengerja gereja "ARUNA HOME".
      Tugas Anda adalah meneliti foto aktivitas pelayanan gereja yang terlampir untuk melakukan absen kehadiran otomatis (AI scan attendance).
      
      Detail Pelayanan Saat Ini:
      - Bulan: ${month}
      - Minggu Ke: ${week}

      Daftar semua pengerja yang terdaftar di basis data:
      ${JSON.stringify(workers)}

      Daftar pengerja yang memang dijadwalkan bertugas minggu ini:
      ${JSON.stringify(scheduledWorkers)}

      Lakukan analisis citra visual (gambar) ini:
      1. Identifikasi orang-orang yang tampak sedang menyanyi (singer), bermain musik (musisi), melayani sebagai usher/perekam, memegang mikrofon, berkhotbah, atau pengerja lain yang ada di gambar.
      2. Cocokkan penampilan mereka dengan daftar pengerja di luar jadwal maupun dalam jadwal untuk menemukan siapa saja pengerja terdaftar yang kiranya hadir dan aktif melayani di dalam foto.
      3. Jika ada pengerja yang dijadwalkan bertugas tetapi tidak terdeteksi di foto, tandai sebagai "Tidak Terdeteksi". Jika terdeteksi melayani, tandai sebagai "Terdeteksi Aktif". Jika ada pengerja di luar jadwal yang ternyata ada di foto membantu, tandai pula sebagai "Terdeteksi Aktif (Pemain Cadangan/Bantuan/Hadir)".
      
      Kembalikan hasil analisis Anda dalam format JSON terstruktur persis seperti skema ini:
      {
        "detectedWorkerIds": ["id_pengerja_1", "id_pengerja_2"],
        "findings": [
          {
            "workerId": "id_pengerja_1",
            "name": "Nama Pengerja",
            "detected": true,
            "roleSeen": "Misal: Bernyanyi di panggung utama memegang mic / Usher menyambut jemaat",
            "confidence": "Tinggi / Sedang / Rendah",
            "notes": "Penjelasan singkat visual mengapa dianggap orang tersebut"
          }
        ],
        "overallInterpretation": "Ringkasan situasi ibadah, energi pelayanan, kuantitas kehadiran dan catatan profesional untuk pimpinan gereja dalam bahasa Indonesia."
      }
    `;

    const textPart = {
      text: promptText,
    };

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["detectedWorkerIds", "findings", "overallInterpretation"],
          properties: {
            detectedWorkerIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Array of worker IDs that are guaranteed of being detected present in the photo."
            },
            findings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["workerId", "name", "detected", "roleSeen", "confidence", "notes"],
                properties: {
                  workerId: { type: Type.STRING },
                  name: { type: Type.STRING },
                  detected: { type: Type.BOOLEAN },
                  roleSeen: { type: Type.STRING },
                  confidence: { type: Type.STRING },
                  notes: { type: Type.STRING }
                }
              }
            },
            overallInterpretation: { type: Type.STRING }
          }
        }
      }
    });

    const parsedResponse = JSON.parse(response.text || "{}");
    res.json(parsedResponse);
  } catch (error: any) {
    console.error("AI Service Analysis Error:", error);
    res.status(500).json({ error: error.message || "Gagal melakukan analisis AI dari foto." });
  }
});

// REST Api Endpoint: Parse worker roster from PDF documents or printed pictures/images
app.post("/api/parse-workers-doc", async (req: express.Request, res: express.Response) => {
  try {
    const { fileBase64, mimeType } = req.body;

    if (!fileBase64 || !mimeType) {
      res.status(400).json({ error: "File data base64 atau mimeType hilang." });
      return;
    }

    const ai = getAiClient();

    const documentPart = {
      inlineData: {
        mimeType: mimeType,
        data: fileBase64,
      },
    };

    const promptText = `
      Anda adalah AI Data Extractor profesional untuk sistem database pengerja ARUNA HOME.
      Tugas Anda adalah mengekstrak semua pengerja/pelayan yang tercantum dalam file dokumen (bisa berupa PDF, scan dokumen, atau lembar kerja) ini.
      
      Mohon ekstrak semua kolom berikut untuk setiap pengerja secara rapi:
      1. nama lengkap (name): Nama pengerja yang tercantum. Wajib ada.
      2. umur (age): Angka bulat (integer). Jika tidak tercantum di dokumen, berikan nilai default 0 atau estimasi rasional jika ada petunjuk tahun lahir.
      3. nomor telepon (phone): Format teks. Jika ada nomor telepon, Whatsapp, atau ponsel, tulis lengkap. Jika nihil, isi dengan "-".
      4. tanggal lahir (birthDate): Format teks standar YYYY-MM-DD. Jika hanya tertulis tanggal dan bulan pengerja (contoh "12 Juni"), silakan buat "2000-06-12" (menggunakan tahun default 2000 sebagai pemegang tempat). Jika tidak ada petunjuk sama sekali, isi dengan string kosong "".

      Harap teliti seluruh baris dan halaman dokumen agar tidak ada pengerja yang terlewatkan.
    `;

    const textPart = {
      text: promptText,
    };

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: [documentPart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          description: "Daftar data pengerja pelayan hasil ekstraksi dokumen.",
          items: {
            type: Type.OBJECT,
            required: ["name", "age", "phone", "birthDate"],
            properties: {
              name: { type: Type.STRING },
              age: { type: Type.INTEGER },
              phone: { type: Type.STRING },
              birthDate: { type: Type.STRING }
            }
          }
        }
      }
    });

    const ExtractedWorkers = JSON.parse(response.text || "[]");
    res.json(ExtractedWorkers);
  } catch (error: any) {
    console.error("AI Parse Workers Document Error:", error);
    res.status(500).json({ error: error.message || "Gagal mengekstrak data dari dokumen PDF." });
  }
});

// REST Api Endpoint: Parse jemaat/congregation rosters from PDF documents or printed pictures/images
app.post("/api/parse-jemaat-doc", async (req: express.Request, res: express.Response) => {
  try {
    const { fileBase64, mimeType } = req.body;

    if (!fileBase64 || !mimeType) {
      res.status(400).json({ error: "File data base64 atau mimeType hilang." });
      return;
    }

    const ai = getAiClient();

    const documentPart = {
      inlineData: {
        mimeType: mimeType,
        data: fileBase64,
      },
    };

    const promptText = `
      Anda adalah AI Data Extractor profesional untuk sistem database jemaat ARUNA HOME.
      Tugas Anda adalah mengekstrak semua jemaat/anggota gereja yang tercantum dalam file dokumen (PDF, xls/csv scan, atau foto/gambar dari berkas/formulir pendaftaran) ini.
      
      Mohon ekstrak semua kolom berikut untuk setiap jemaat secara rapi:
      1. nama lengkap (name): Nama lengkap jemaat (Wajib ada).
      2. nama panggilan (nickname): Nama panggilan singkat jika ada di dokumen.
      3. umur (age): Angka bulat (integer). Jika tidak tercantum, berikan nilai default 0 atau rasional dari data lain.
      4. nomor telepon (phone): Format teks/WA. Jika nihil, isi dengan "-".
      5. tanggal lahir (birthDate): Format teks standar YYYY-MM-DD. Jika hanya hari & bulan (misal "5 Mei"), gunakan tahun default 2000: "2000-05-05". Jika tidak ada, isi dengan "".
      6. alamat (address): Alamat domisili jika tercantum.
      7. asal sekolah (schoolName): Nama sekolah jika tercantum.
      8. kelas berapa (schoolGrade): Kelas sekolah jika tercantum (misal: "11 SMA", "3 SMP").
      9. hobi (hobby): Hobi/minat jika tercantum.
      10. instagram (instagram): Username IG jemaat jika ada (tanpa karakter @).
      11. sudah komsel (hasKomsel): Bernilai "Sudah" atau "Belum" sesuai status keanggotaan komsel di dokumen. Default "Belum".
      12. nama kakak komsel (komselLeader): Nama pemimpin/kakak komsel jika jemaat sudah bergabung komsel ("Sudah").
      13. sudah baptis selam (isBaptized): Bernilai "Sudah" atau "Belum". Default "Belum".
      14. sudah kelas KOM (hasKom100): Bernilai "Sudah" atau "Belum" untuk kelas pengajaran KOM (Kehidupan Orientasi Melayani). Default "Belum".

      Harap teliti seluruh baris dan halaman dokumen agar tidak ada jemaat yang terlewatkan.
    `;

    const textPart = {
      text: promptText,
    };

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: [documentPart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          description: "Daftar data jemaat hasil ekstraksi dokumen.",
          items: {
            type: Type.OBJECT,
            required: ["name", "age", "phone", "birthDate"],
            properties: {
              name: { type: Type.STRING },
              nickname: { type: Type.STRING },
              age: { type: Type.INTEGER },
              phone: { type: Type.STRING },
              birthDate: { type: Type.STRING },
              address: { type: Type.STRING },
              schoolName: { type: Type.STRING },
              schoolGrade: { type: Type.STRING },
              hobby: { type: Type.STRING },
              instagram: { type: Type.STRING },
              hasKomsel: { type: Type.STRING, enum: ["Sudah", "Belum"] },
              komselLeader: { type: Type.STRING },
              isBaptized: { type: Type.STRING, enum: ["Sudah", "Belum"] },
              hasKom100: { type: Type.STRING, enum: ["Sudah", "Belum"] }
            }
          }
        }
      }
    });

    const ExtractedJemaat = JSON.parse(response.text || "[]");
    res.json(ExtractedJemaat);
  } catch (error: any) {
    console.error("AI Parse Jemaat Document Error:", error);
    res.status(500).json({ error: error.message || "Gagal mengekstrak data jemaat dari dokumen." });
  }
});

// REST Api Endpoint: Analyze current monthly schedule/assignments
app.post("/api/analyze-schedule", async (req: express.Request, res: express.Response) => {
  try {
    const { month, currentSchedule, workers, logs } = req.body;

    if (!month || !currentSchedule || !workers) {
      res.status(400).json({ error: "Data masukan tidak lengkap untuk analisis jadwal." });
      return;
    }

    const ai = getAiClient();

    const promptText = `
      Anda adalah Asisten AI Analis Penjadwalan Pelayanan Gereja "ARUNA HOME".
      Tugas Anda adalah menganalisis rancangan jadwal pengerja untuk bulan ${month} secara menyeluruh guna memastikan keadilan beban kerja (fairness), kesehatan pelayanan pengerja, dan kelengkapan personel setiap minggu.

      Daftar pengerja terdaftar:
      ${JSON.stringify(workers)}

      Rancangan jadwal aktif bulan ini:
      ${JSON.stringify(currentSchedule)}

      Log aktivitas/kehadiran pelayanan historis pengerja (opsional):
      ${JSON.stringify(logs || [])}

      Lakukan analisis mendalam terhadap aspek-aspek berikut:
      1. Distribusi Beban Kerja (Workload Fairness): Apakah ada pengerja yang dijadwalkan terlalu sering (misal berturut-turut tiap minggu) atau terlalu jarang?
      2. Potensi Kelelahan (Fatigue/Clash Warnings): Tandai jika ada pengerja yang melayani terus-menerus tanpa libur, atau dijadwalkan melayani pada minggu yang sama tetapi ada keterbatasan logistik.
      3. Kekosongan Tugas (Coverage Check): Apakah ada minggu-minggu pelayanan yang kekurangan pengerja atau bahkan kosong (0 pengerja)?
      4. Rekomendasi Solusi: Berikan saran pengerja pengganti/cadangan dari pengerja yang masih kosong tugasnya jika ada kekosongan di minggu tertentu.
      
      Kembalikan hasil analisis dalam format JSON terstruktur persis seperti skema ini:
      {
        "workloadDistribution": [
          {
            "workerId": "id_pengerja",
            "name": "Nama Pengerja",
            "totalWeeksAssigned": 2,
            "status": "Seimbang / Terlalu Padat / Masih Luang"
          }
        ],
        "warnings": [
          {
            "week": 1,
            "type": "Kekosongan / Kelelahan / Bentrok",
            "message": "Detail pesan peringatan dalam bahasa Indonesia"
          }
        ],
        "recommendations": [
          {
            "week": 2,
            "suggestedWorkerId": "id_pengerja_alternatif",
            "name": "Nama Pengerja Alternatif",
            "reason": "Mengapa disarankan menggantikan atau membantu di minggu tersebut dalam bahasa Indonesia"
          }
        ],
        "overallReport": "Analisis naratif singkat dan ramah pimpinan gereja mengenai kesehatan roster pelayanan bulan ini dalam bahasa Indonesia."
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["workloadDistribution", "warnings", "recommendations", "overallReport"],
          properties: {
            workloadDistribution: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["workerId", "name", "totalWeeksAssigned", "status"],
                properties: {
                  workerId: { type: Type.STRING },
                  name: { type: Type.STRING },
                  totalWeeksAssigned: { type: Type.INTEGER },
                  status: { type: Type.STRING }
                }
              }
            },
            warnings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["week", "type", "message"],
                properties: {
                  week: { type: Type.INTEGER },
                  type: { type: Type.STRING },
                  message: { type: Type.STRING }
                }
              }
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["week", "suggestedWorkerId", "name", "reason"],
                properties: {
                  week: { type: Type.INTEGER },
                  suggestedWorkerId: { type: Type.STRING },
                  name: { type: Type.STRING },
                  reason: { type: Type.STRING }
                }
              }
            },
            overallReport: { type: Type.STRING }
          }
        }
      }
    });

    const parsedResult = JSON.parse(response.text || "{}");
    res.json(parsedResult);
  } catch (error: any) {
    console.error("AI Schedule Analysis Error:", error);
    res.status(500).json({ error: error.message || "Gagal melakukan analisa jadwal AI." });
  }
});

// REST Api Endpoint: Parse schedule assignments from PDF documents or printed pictures/images
app.post("/api/parse-schedule-doc", async (req: express.Request, res: express.Response) => {
  try {
    const { fileBase64, mimeType, month, workers } = req.body;

    if (!fileBase64 || !mimeType || !month || !workers) {
      res.status(400).json({ error: "File data base64, mimeType, bulan, atau daftar pengerja tidak lengkap." });
      return;
    }

    const ai = getAiClient();

    const documentPart = {
      inlineData: {
        mimeType: mimeType,
        data: fileBase64,
      },
    };

    const promptText = `
      Anda adalah AI Penjadwalan profesional untuk sistem database pengerja ARUNA HOME.
      Tugas Anda adalah mengekstrak jadwal penugasan pengerja mingguan dari dokumen (PDF/gambar) yang diunggah untuk periode bulan ${month}.
      
      Gereja ini menggunakan pembagian Minggu ke-1 sampai Minggu ke-5 untuk setiap bulan.
      
      Daftar semua pengerja yang valid di dalam database kami:
      ${JSON.stringify(workers)}

      Mohon analisis dokumen (roster / jadwal tugas / pengumuman pelayanan) tersebut dan cocokkan nama-nama pengerja yang bertugas pada setiap minggu (Minggu 1, 2, 3, 4, 5) dengan daftar pengerja di atas.
      Ekstrak ID pengerja yang bertugas untuk setiap minggu tersebut.

      Aturan Pencocokan:
      1. Sangat penting untuk mencocokkan nama atau nama panggilan pengerja di dokumen dengan nama lengkap di daftar pengerja kami secara akurat. Ambil "id" mereka yang sesuai.
      2. Jika nama pengerja tidak dapat dicocokkan atau tidak terdaftar di pengerja kami, jangan masukkan id palsu atau sembarangan. Cukup abaikan atau masukkan yang cocok saja.
      3. Jika ada minggu yang tidak dicantumkan di roster dokumen, beri nilai array kosong [] untuk minggu tersebut.
      
      Kembalikan hasil penugasan mingguan dalam format JSON terstruktur persis seperti skema ini:
      {
        "assignments": {
          "1": ["id_pengerja_A", "id_pengerja_B"],
          "2": ["id_pengerja_C"],
          "3": ["id_pengerja_A", "id_pengerja_D"],
          "4": [],
          "5": []
        },
        "extractedDetails": "Catatan singkat hasil ekstraksi dari AI Gemini dalam bahasa Indonesia."
      }
    `;

    const textPart = {
      text: promptText,
    };

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: [documentPart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["assignments", "extractedDetails"],
          properties: {
            assignments: {
              type: Type.OBJECT,
              required: ["1", "2", "3", "4", "5"],
              properties: {
                "1": { type: Type.ARRAY, items: { type: Type.STRING } },
                "2": { type: Type.ARRAY, items: { type: Type.STRING } },
                "3": { type: Type.ARRAY, items: { type: Type.STRING } },
                "4": { type: Type.ARRAY, items: { type: Type.STRING } },
                "5": { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            },
            extractedDetails: { type: Type.STRING }
          }
        }
      }
    });

    const parsedResult = JSON.parse(response.text || "{}");
    res.json(parsedResult);
  } catch (error: any) {
    console.error("AI Parse Schedule Document Error:", error);
    res.status(500).json({ error: error.message || "Gagal memproses dokumen roster penjadwalan AI." });
  }
});

// Configure Vite middleware in development, serve static files in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[ARUNA SERVER] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
