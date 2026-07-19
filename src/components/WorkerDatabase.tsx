import React, { useState, useRef } from "react";
import { Worker } from "../types";
import { 
  Search, UserPlus, Phone, Calendar, Trash2, Edit2, X, Check, Eye, 
  MapPin, BookOpen, Heart, Award, Instagram, User, Camera, ShieldAlert,
  Compass, Smile, Church
} from "lucide-react";
import RosterImporter from "./RosterImporter";

interface WorkerDatabaseProps {
  workers: Worker[];
  onAddWorker: (worker: Omit<Worker, "id">) => void;
  onAddWorkersBatch: (newWorkers: Array<Omit<Worker, "id">>) => void;
  onEditWorker: (worker: Worker) => void;
  onDeleteWorker: (id: string) => void;
  onDeleteAllWorkers: () => void;
  onViewQr: (worker: Worker) => void;
}

export default function WorkerDatabase({
  workers,
  onAddWorker,
  onAddWorkersBatch,
  onEditWorker,
  onDeleteWorker,
  onDeleteAllWorkers,
  onViewQr
}: WorkerDatabaseProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  // Form states (Add Form)
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [schoolGrade, setSchoolGrade] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [hobby, setHobby] = useState("");
  const [instagram, setInstagram] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [hasKomsel, setHasKomsel] = useState<"Sudah" | "Belum">("Belum");
  const [komselLeader, setKomselLeader] = useState("");
  const [isBaptized, setIsBaptized] = useState<"Sudah" | "Belum">("Belum");
  const [hasKom100, setHasKom100] = useState<"Sudah" | "Belum">("Belum");
  const [address, setAddress] = useState("");

  // Edit states
  const [editName, setEditName] = useState("");
  const [editNickname, setEditNickname] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSchoolGrade, setEditSchoolGrade] = useState("");
  const [editSchoolName, setEditSchoolName] = useState("");
  const [editHobby, setEditHobby] = useState("");
  const [editInstagram, setEditInstagram] = useState("");
  const [editPhotoUrl, setEditPhotoUrl] = useState("");
  const [editHasKomsel, setEditHasKomsel] = useState<"Sudah" | "Belum">("Belum");
  const [editKomselLeader, setEditKomselLeader] = useState("");
  const [editIsBaptized, setEditIsBaptized] = useState<"Sudah" | "Belum">("Belum");
  const [editHasKom100, setEditHasKom100] = useState<"Sudah" | "Belum">("Belum");
  const [editAddress, setEditAddress] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-calculate age from birth date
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

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1500000) {
      alert("Ukuran foto sangan besar. Silakan pilih foto di bawah 1.5MB agar hemat ruang penyimpanan.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        if (isEdit) {
          setEditPhotoUrl(reader.result);
        } else {
          setPhotoUrl(reader.result);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle add worker
  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const ageValue = calculateAge(birthDate);

    onAddWorker({
      name: name.trim(),
      nickname: nickname.trim() || undefined,
      birthDate,
      age: ageValue,
      phone: phone.trim() || "-",
      schoolGrade: schoolGrade.trim() || undefined,
      schoolName: schoolName.trim() || undefined,
      hobby: hobby.trim() || undefined,
      instagram: instagram.trim() || undefined,
      photoUrl: photoUrl || undefined,
      hasKomsel,
      komselLeader: hasKomsel === "Sudah" ? (komselLeader.trim() || undefined) : undefined,
      isBaptized,
      hasKom100,
      address: address.trim() || undefined
    });

    // Reset Form
    setName("");
    setNickname("");
    setBirthDate("");
    setPhone("");
    setSchoolGrade("");
    setSchoolName("");
    setHobby("");
    setInstagram("");
    setPhotoUrl("");
    setHasKomsel("Belum");
    setKomselLeader("");
    setIsBaptized("Belum");
    setHasKom100("Belum");
    setAddress("");
    setShowAddForm(false);
  };

  const startEdit = (worker: Worker) => {
    setEditingWorker(worker);
    setEditName(worker.name);
    setEditNickname(worker.nickname || "");
    setEditBirthDate(worker.birthDate);
    setEditPhone(worker.phone);
    setEditSchoolGrade(worker.schoolGrade || "");
    setEditSchoolName(worker.schoolName || "");
    setEditHobby(worker.hobby || "");
    setEditInstagram(worker.instagram || "");
    setEditPhotoUrl(worker.photoUrl || "");
    setEditHasKomsel((worker.hasKomsel as any) === "Sudah" ? "Sudah" : "Belum");
    setEditKomselLeader(worker.komselLeader || "");
    setEditIsBaptized((worker.isBaptized as any) === "Sudah" ? "Sudah" : "Belum");
    setEditHasKom100((worker.hasKom100 as any) === "Sudah" ? "Sudah" : "Belum");
    setEditAddress(worker.address || "");
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorker || !editName.trim()) return;

    const ageValue = calculateAge(editBirthDate);

    onEditWorker({
      id: editingWorker.id,
      name: editName.trim(),
      nickname: editNickname.trim() || undefined,
      birthDate: editBirthDate,
      age: ageValue,
      phone: editPhone.trim() || "-",
      schoolGrade: editSchoolGrade.trim() || undefined,
      schoolName: editSchoolName.trim() || undefined,
      hobby: editHobby.trim() || undefined,
      instagram: editInstagram.trim() || undefined,
      photoUrl: editPhotoUrl || undefined,
      hasKomsel: editHasKomsel,
      komselLeader: editHasKomsel === "Sudah" ? (editKomselLeader.trim() || undefined) : undefined,
      isBaptized: editIsBaptized,
      hasKom100: editHasKom100,
      address: editAddress.trim() || undefined
    });

    setEditingWorker(null);
  };

  const filteredWorkers = workers.filter((worker) =>
    worker.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    worker.phone.includes(searchTerm) ||
    worker.nickname?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div id="worker-database-component" className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
          <input
            id="worker-search"
            type="text"
            placeholder="Cari pengerja berdasarkan nama/panggilan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-neutral-200 rounded-xl pl-11 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          />
        </div>
 
        <div className="flex flex-wrap items-center gap-3">
          {workers.length > 0 && (
            confirmDeleteAll ? (
              <div className="flex items-center gap-2 bg-rose-50 border border-rose-100 px-3.5 py-1.5 rounded-xl text-xs animate-fade-in shadow-xs">
                <span className="font-extrabold text-rose-700">Hapus semua {workers.length} pengerja?</span>
                <button
                  type="button"
                  id="btn-confirm-delete-all"
                  onClick={() => {
                    onDeleteAllWorkers();
                    setConfirmDeleteAll(false);
                  }}
                  className="px-2.5 py-1 bg-rose-600 text-white font-extrabold rounded-lg hover:bg-rose-700 transition text-[10px]"
                >
                  Ya, Hapus Semua
                </button>
                <button
                  type="button"
                  id="btn-cancel-delete-all"
                  onClick={() => setConfirmDeleteAll(false)}
                  className="px-2.5 py-1 bg-white border border-slate-200 text-slate-600 font-bold rounded-lg hover:bg-slate-50 transition text-[10px]"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                id="btn-delete-all-workers"
                onClick={() => setConfirmDeleteAll(true)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-sm font-semibold transition duration-150"
              >
                <Trash2 className="h-4 w-4" />
                Hapus Semua ({workers.length})
              </button>
            )
          )}

          <button
            id="btn-add-worker-toggle"
            onClick={() => {
              setShowAddForm(!showAddForm);
              setEditingWorker(null);
            }}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-sm font-semibold shadow-xs transition duration-150"
          >
            {showAddForm ? <X className="h-4.5 w-4.5" /> : <UserPlus className="h-4.5 w-4.5" />}
            {showAddForm ? "Tutup Form" : "Tambah Pengerja"}
          </button>
        </div>
      </div>

      {/* Roster importer tool */}
      <RosterImporter onAddWorkersBatch={onAddWorkersBatch} />
 
      {/* ADD WORKER COMPREHENSIVE FORM */}
      {showAddForm && (
        <div id="add-worker-form-card" className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm space-y-6 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 text-sm">Form Pendaftaran Pengerja Baru (Lengkap)</h3>
            <button
              onClick={() => setShowAddForm(false)}
              className="p-1 px-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600 rounded-lg text-xs"
            >
              Tutup ✕
            </button>
          </div>

          <form onSubmit={handleSubmitAdd} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Photo Upload Box */}
              <div className="lg:col-span-3 flex flex-col items-center justify-center border border-dashed border-neutral-250 p-4 rounded-xl bg-neutral-50/50">
                <span className="text-[11px] font-bold text-slate-500 mb-2.5 flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-orange-500" /> Profil Photo
                </span>
                <div className="relative cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Preview"
                      className="h-28 w-28 object-cover rounded-full border-2 border-orange-500 shadow-md"
                    />
                  ) : (
                    <div className="h-28 w-28 rounded-full bg-orange-50 border border-orange-150 flex flex-col items-center justify-center text-orange-600 hover:bg-orange-100 transition duration-150">
                      <Camera className="h-6 w-6 stroke-[1.5] mb-1" />
                      <span className="text-[9px] font-black uppercase">Pilih Foto</span>
                    </div>
                  )}
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPhotoUrl("");
                      }}
                      className="absolute -top-1.5 -right-1.5 p-1 bg-rose-600 text-white rounded-full hover:bg-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={(e) => handleImageChange(e, false)}
                  className="hidden"
                />
                <span className="text-[9px] text-slate-400 text-center mt-3">Tidak wajib, bisa di kosongkan</span>
              </div>

              {/* Input Fields Blocks */}
              <div className="lg:col-span-9 space-y-6">
                
                {/* Bagian 1: Data Diri */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-orange-600 uppercase tracking-wider block">1. Informasi Pribadi & Kontak</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Nama Lengkap <span className="text-red-500">*</span></label>
                      <input
                        type="text" required placeholder="cth: Rendy Pratama" value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Nama Panggilan</label>
                      <input
                        type="text" placeholder="cth: Rendy" value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">No WhatsApp <span className="text-red-500">*</span></label>
                      <input
                        type="tel" required placeholder="cth: 08123456789" value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Tanggal Lahir <span className="text-red-500">*</span></label>
                      <input
                        type="date" required value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Bagian 2: Pendidikan & Sosial */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-orange-600 uppercase tracking-wider block">2. Pendidikan & Profil Sosial</span>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Asal Sekolah / Kampus</label>
                      <input
                        type="text" placeholder="cth: SMA Kristen 1" value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Kelas Berapa</label>
                      <input
                        type="text" placeholder="cth: 11 SMA / Semester 3" value={schoolGrade}
                        onChange={(e) => setSchoolGrade(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Hobi</label>
                      <input
                        type="text" placeholder="cth: Musik, Basket" value={hobby}
                        onChange={(e) => setHobby(e.target.value)}
                        className="w-full border border-neutral-200 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1.5">Username Instagram (IG)</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">@</span>
                        <input
                          type="text" placeholder="username" value={instagram}
                          onChange={(e) => setInstagram(e.target.value)}
                          className="w-full border border-neutral-200 rounded-xl pl-6.5 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bagian 3: Komsel & Kerohanian */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-orange-600 uppercase tracking-wider block">3. Status Komsel & Kerohanian</span>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-orange-50/20 p-4 rounded-xl border border-orange-100">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Sudah Komsel?</label>
                      <select
                        value={hasKomsel} onChange={(e) => setHasKomsel(e.target.value as any)}
                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      >
                        <option value="Belum">Belum</option>
                        <option value="Sudah">Sudah</option>
                      </select>
                    </div>
                    {hasKomsel === "Sudah" && (
                      <div className="animate-fade-in">
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Kakak Komsel</label>
                        <input
                          type="text" required placeholder="Nama Leader Komsel" value={komselLeader}
                          onChange={(e) => setKomselLeader(e.target.value)}
                          className="w-full border border-neutral-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-semibold"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Sudah Baptis Selam?</label>
                      <select
                        value={isBaptized} onChange={(e) => setIsBaptized(e.target.value as any)}
                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      >
                        <option value="Belum">Belum</option>
                        <option value="Sudah">Sudah</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Sudah Kelas KOM 100?</label>
                      <select
                        value={hasKom100} onChange={(e) => setHasKom100(e.target.value as any)}
                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      >
                        <option value="Belum">Belum</option>
                        <option value="Sudah">Sudah</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Bagian 4: Alamat Tinggal */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-orange-600 uppercase tracking-wider block">4. Lokasi Alamat Rumah</span>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Alamat Rumah Tinggal</label>
                    <textarea
                      placeholder="Tuliskan alamat lengkap tempat tinggal pengerja..." rows={2}
                      value={address} onChange={(e) => setAddress(e.target.value)}
                      className="w-full border border-neutral-200 bg-white rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                </div>

              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 border border-neutral-200 text-slate-600 rounded-xl text-xs hover:bg-slate-50 font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 shadow-3xs"
              >
                Simpan Profil Pengerja
              </button>
            </div>
          </form>
        </div>
      )}
  
      {/* EDIT WORKER COMPREHENSIVE FORM */}
      {editingWorker && (
        <div id="edit-worker-form-card" className="bg-amber-50/30 border border-amber-200 rounded-2xl p-6 shadow-sm space-y-6 animate-fade-in">
          <div className="flex items-center justify-between border-b border-amber-250 pb-3">
            <h3 className="font-bold text-amber-900 text-sm">Edit Profil: {editingWorker.name}</h3>
            <button
              onClick={() => setEditingWorker(null)}
              className="p-1 px-2 text-slate-450 hover:bg-slate-100 hover:text-slate-600 rounded-lg text-xs"
            >
              Batal ✕
            </button>
          </div>

          <form onSubmit={handleSubmitEdit} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Photo Upload Box for Edit */}
              <div className="lg:col-span-3 flex flex-col items-center justify-center border border-dashed border-amber-300 p-4 rounded-xl bg-white">
                <span className="text-[11px] font-bold text-amber-800 mb-2.5 flex items-center gap-1">
                  <User className="h-3.5 w-3.5" /> Ganti Photo
                </span>
                <div className="relative cursor-pointer" onClick={() => editFileInputRef.current?.click()}>
                  {editPhotoUrl ? (
                    <img
                      src={editPhotoUrl}
                      alt="Preview"
                      className="h-28 w-28 object-cover rounded-full border-2 border-amber-500 shadow-md"
                    />
                  ) : (
                    <div className="h-28 w-28 rounded-full bg-amber-50 border border-amber-200 flex flex-col items-center justify-center text-amber-700 hover:bg-amber-100 transition duration-150">
                      <Camera className="h-6 w-6 stroke-[1.5] mb-1" />
                      <span className="text-[9px] font-black uppercase">Pilih Foto</span>
                    </div>
                  )}
                  {editPhotoUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditPhotoUrl("");
                      }}
                      className="absolute -top-1.5 -right-1.5 p-1 bg-rose-600 text-white rounded-full hover:bg-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  ref={editFileInputRef}
                  accept="image/*"
                  onChange={(e) => handleImageChange(e, true)}
                  className="hidden"
                />
                <span className="text-[9px] text-amber-700/60 text-center mt-3">Tidak wajib, bisa di kosongkan</span>
              </div>

              {/* Edit Fields */}
              <div className="lg:col-span-9 space-y-6">
                
                {/* Bagian 1: Data Diri */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider block">1. Informasi Pribadi & Kontak</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-bold text-slate-650 mb-1.5">Nama Lengkap <span className="text-red-500">*</span></label>
                      <input
                        type="text" required value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">Nama Panggilan</label>
                      <input
                        type="text" value={editNickname}
                        onChange={(e) => setEditNickname(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">No WhatsApp <span className="text-red-500">*</span></label>
                      <input
                        type="tel" required value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">Tanggal Lahir <span className="text-red-500">*</span></label>
                      <input
                        type="date" required value={editBirthDate}
                        onChange={(e) => setEditBirthDate(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Bagian 2: Pendidikan & Sosial */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider block">2. Pendidikan & Profil Sosial</span>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">Asal Sekolah / Kampus</label>
                      <input
                        type="text" value={editSchoolName}
                        onChange={(e) => setEditSchoolName(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">Kelas Berapa</label>
                      <input
                        type="text" value={editSchoolGrade}
                        onChange={(e) => setEditSchoolGrade(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">Hobi</label>
                      <input
                        type="text" value={editHobby}
                        onChange={(e) => setEditHobby(e.target.value)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-655 mb-1.5">Username Instagram (IG)</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">@</span>
                        <input
                          type="text" value={editInstagram}
                          onChange={(e) => setEditInstagram(e.target.value)}
                          className="w-full bg-white border border-neutral-300 rounded-xl pl-6.5 pr-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bagian 3: Komsel & Kerohanian */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider block">3. Status Komsel & Kerohanian</span>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-amber-50 p-4 rounded-xl border border-amber-200">
                    <div>
                      <label className="block text-xs font-bold text-slate-750 mb-1.5">Already Komsel?</label>
                      <select
                        value={editHasKomsel} onChange={(e) => setEditHasKomsel(e.target.value as any)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-2 text-xs font-bold"
                      >
                        <option value="Belum">Belum</option>
                        <option value="Sudah">Sudah</option>
                      </select>
                    </div>
                    {editHasKomsel === "Sudah" && (
                      <div className="animate-fade-in">
                        <label className="block text-xs font-bold text-slate-750 mb-1.5">Nama Kakak Komsel</label>
                        <input
                          type="text" required placeholder="Leader Komsel" value={editKomselLeader}
                          onChange={(e) => setEditKomselLeader(e.target.value)}
                          className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-2 text-xs font-semibold"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-750 mb-1.5">Sudah Baptis Selam?</label>
                      <select
                        value={editIsBaptized} onChange={(e) => setEditIsBaptized(e.target.value as any)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-2 text-xs font-bold"
                      >
                        <option value="Belum">Belum</option>
                        <option value="Sudah">Sudah</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-750 mb-1.5">Sudah Kelas KOM 100?</label>
                      <select
                        value={editHasKom100} onChange={(e) => setEditHasKom100(e.target.value as any)}
                        className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-2 text-xs font-bold"
                      >
                        <option value="Belum">Belum</option>
                        <option value="Sudah">Sudah</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Bagian 4: Alamat Tinggal */}
                <div className="space-y-3">
                  <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wider block">4. Lokasi Alamat Rumah</span>
                  <div>
                    <label className="block text-xs font-bold text-slate-655 mb-1.5">Alamat Rumah Tinggal</label>
                    <textarea
                      placeholder="Tulis alamat pengerja..." rows={2}
                      value={editAddress} onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full border border-neutral-300 bg-white rounded-xl px-3.5 py-2 text-xs"
                    />
                  </div>
                </div>

              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-amber-200 pt-4">
              <button
                type="button"
                onClick={() => setEditingWorker(null)}
                className="px-4 py-2 border border-neutral-250 text-slate-600 rounded-xl text-xs font-semibold bg-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 shadow-3xs"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}
  
      {/* Workers grid layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredWorkers.map((worker) => {
          const dobFormatted = worker.birthDate
            ? new Date(worker.birthDate).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric"
              })
            : "-";
          
          const isLolosKomsel = worker.hasKomsel === "Sudah";
          const isLolosBaptis = worker.isBaptized === "Sudah";
          const isLolosKom = worker.hasKom100 === "Sudah";
 
          return (
            <div
              id={`worker-card-${worker.id}`}
              key={worker.id}
              className="bg-white border border-neutral-200 rounded-3xl p-5 hover:border-orange-300 hover:shadow-xs transition duration-200 flex flex-col justify-between"
            >
              <div className="space-y-4">
                {/* Initial circle or Photo + Name header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {worker.photoUrl ? (
                      <img
                        src={worker.photoUrl}
                        alt={worker.name}
                        className="h-12 w-12 object-cover rounded-2xl border border-orange-100 shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="h-12 w-12 bg-neutral-100 text-slate-700 hover:bg-orange-50 hover:text-orange-600 transition duration-150 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 shadow-inner">
                        {worker.name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-bold text-slate-800 text-sm leading-tight truncate" title={worker.name}>
                          {worker.name}
                        </h4>
                        {worker.nickname && (
                          <span className="text-[10px] font-black text-orange-600 bg-orange-50 px-1.5 py-0.2 rounded-sm shrink-0 border border-orange-100/50">
                            ({worker.nickname})
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Umur: <strong className="text-slate-650">{worker.age} tahun</strong>
                      </p>
                    </div>
                  </div>
 
                  <button
                    id={`btn-view-qr-${worker.id}`}
                    onClick={() => onViewQr(worker)}
                    className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg transition shrink-0"
                    title="Lihat Card QR Absensi"
                  >
                    <Eye className="h-4.5 w-4.5" />
                  </button>
                </div>

                {/* Badges parameters: KOMSEL, BAPTIS, KOM 100 */}
                <div className="flex flex-wrap gap-1.5 py-1">
                  <span className={`text-[8.5px] font-extrabold px-2 py-0.6 rounded-md border tracking-wide uppercase ${
                    isLolosKomsel 
                      ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                      : "bg-danger text-rose-600 border-rose-100"
                  }`}>
                    Komsel: {isLolosKomsel ? "Sudah" : "Belum"}
                  </span>

                  <span className={`text-[8.5px] font-extrabold px-2 py-0.6 rounded-md border tracking-wide uppercase ${
                    isLolosBaptis 
                      ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                      : "bg-danger text-rose-600 border-rose-100"
                  }`}>
                    Baptis: {isLolosBaptis ? "Sudah" : "Belum"}
                  </span>

                  <span className={`text-[8.5px] font-extrabold px-2 py-0.6 rounded-md border tracking-wide uppercase ${
                    isLolosKom 
                      ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                      : "bg-danger text-rose-600 border-rose-100"
                  }`}>
                    KOM 100: {isLolosKom ? "Sudah" : "Belum"}
                  </span>
                </div>

                {/* Worker parameters split */}
                <div className="space-y-2.5 border-t border-slate-50 pt-3 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                    <span className="truncate text-slate-600 font-mono">{worker.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                    <span>Lahir: <strong className="text-slate-600">{dobFormatted}</strong></span>
                  </div>

                  {/* School or Class */}
                  {(worker.schoolName || worker.schoolGrade) && (
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                      <span className="truncate">
                        {worker.schoolName || "-"}{worker.schoolGrade ? ` (${worker.schoolGrade})` : ""}
                      </span>
                    </div>
                  )}

                  {/* IG, Hobby, Komsel Leader */}
                  <div className="bg-neutral-50 rounded-2xl p-2.5 space-y-1.5 border border-neutral-100 text-[10px]">
                    {worker.komselLeader && (
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Kakak Komsel:</span>
                        <span className="font-extrabold text-slate-800">{worker.komselLeader}</span>
                      </div>
                    )}
                    {worker.hobby && (
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Hobi:</span>
                        <span className="font-bold text-slate-700">{worker.hobby}</span>
                      </div>
                    )}
                    {worker.instagram && (
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Instagram:</span>
                        <a 
                          href={`https://instagram.com/${worker.instagram}`} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="font-extrabold text-pink-600 hover:underline flex items-center gap-0.5"
                        >
                          <Instagram className="h-3 w-3" />
                          @{worker.instagram}
                        </a>
                      </div>
                    )}
                    {worker.address && (
                      <div className="border-t border-slate-200/50 pt-1.5 mt-1">
                        <span className="text-[9px] text-slate-400 block mb-0.5 uppercase tracking-widest">Alamat Rumah:</span>
                        <p className="text-slate-650 leading-snug font-medium line-clamp-2">{worker.address}</p>
                      </div>
                    )}
                  </div>

                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-1.5 border-t border-slate-100/70 pt-3.5 mt-4">
                {confirmDeleteId === worker.id ? (
                  <div className="flex items-center gap-2 bg-rose-50 border border-rose-100 px-3 py-1 rounded-xl text-xs animate-fade-in">
                    <span className="font-semibold text-rose-700">Yakin hapus?</span>
                    <button
                      id={`btn-confirm-delete-${worker.id}`}
                      onClick={() => {
                        onDeleteWorker(worker.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 bg-rose-600 text-white font-bold rounded-lg hover:bg-rose-700 transition duration-150 text-[10px]"
                    >
                      Ya
                    </button>
                    <button
                      id={`btn-cancel-delete-${worker.id}`}
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 bg-white border border-slate-200 text-slate-600 font-bold rounded-lg hover:bg-slate-50 transition duration-150 text-[10px]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      id={`btn-edit-${worker.id}`}
                      onClick={() => startEdit(worker)}
                      className="p-1 px-3 border border-slate-100 hover:border-slate-200 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50 text-xs flex items-center gap-1 transition font-bold"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      id={`btn-delete-${worker.id}`}
                      onClick={() => setConfirmDeleteId(worker.id)}
                      className="p-1 px-3 border border-slate-100 hover:border-rose-100 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50/50 text-xs flex items-center gap-1 transition font-bold"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}

        {filteredWorkers.length === 0 && (
          <div className="col-span-full bg-slate-50 border border-slate-100 rounded-2xl p-10 text-center text-slate-400">
            <Search className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-sm">Tidak Ada Hasil</p>
            <p className="text-xs text-slate-400 mt-1">Coba gunakan kata kunci pencarian yang berbeda.</p>
          </div>
        )}
      </div>
    </div>
  );
}
