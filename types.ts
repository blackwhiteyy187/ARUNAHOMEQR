export interface Worker {
  id: string; // Unique ID (e.g., worker_123456)
  name: string; // Nama Lengkap
  nickname?: string; // Nama panggilan
  birthDate: string; // Tanggal Lahir (YYYY-MM-DD)
  age: number; // calculated from birthDate
  schoolGrade?: string; // Kelas berapa
  phone: string; // No Whatsapp (phone)
  schoolName?: string; // Asal Sekolah
  hobby?: string; // Hobi
  instagram?: string; // Username Instagram
  photoUrl?: string; // Photo (Tidak wajib bisa di kosongkan)
  hasKomsel: "Sudah" | "Belum" | string; // sudah ada komsel sudah apa belum
  komselLeader?: string; // nama kaka komsel
  isBaptized: "Sudah" | "Belum" | string; // sudah baptis sudah atau belum
  hasKom100: "Sudah" | "Belum" | string; // sudah kom 100 sudah atau belum
  address?: string; // Alamat Rumah
}

export type WeekSelection = 1 | 2 | 3 | 4 | 5;

export interface WeeklySchedule {
  id: string; // YYYY-MM
  month: string; // YYYY-MM
  assignments: {
    1: string[]; // List of worker IDs serving in Week 1
    2: string[]; // Week 2
    3: string[]; // Week 3
    4: string[]; // Week 4
    5: string[]; // Week 5
  };
}

export interface ConsumptionLog {
  id: string;
  workerId: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  weekSelected: WeekSelection;
  timestamp: string; // ISO String
  substitutedWorkerId?: string; // Optional ID of worker being replaced/substituted
}
