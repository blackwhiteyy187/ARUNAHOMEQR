import {FormEvent, useState} from 'react';
import {QrCode, Trash2, UserPlus} from 'lucide-react';
import {Worker} from '../types';

type Props = {
  workers: Worker[];
  onAddWorker: (worker: Omit<Worker, 'id'>) => void;
  onAddWorkersBatch: (workers: Array<Omit<Worker, 'id'>>) => void;
  onEditWorker: (worker: Worker) => void;
  onDeleteWorker: (id: string) => void;
  onDeleteAllWorkers: () => void | Promise<void>;
  onViewQr: (worker: Worker) => void;
};

export default function WorkerDatabase({workers, onAddWorker, onDeleteWorker, onDeleteAllWorkers, onViewQr}: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onAddWorker({
      name: name.trim(), phone: phone.trim() || '-', birthDate, age: 0,
      hasKomsel: 'Belum', isBaptized: 'Belum', hasKom100: 'Belum',
    });
    setName(''); setPhone(''); setBirthDate('');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-neutral-200 bg-white p-4 md:grid-cols-[1fr_1fr_1fr_auto]">
        <input className="rounded-xl border border-neutral-200 px-3 py-2 text-xs" placeholder="Nama lengkap" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="rounded-xl border border-neutral-200 px-3 py-2 text-xs" placeholder="Nomor WhatsApp" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className="rounded-xl border border-neutral-200 px-3 py-2 text-xs" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        <button className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"><UserPlus className="h-4 w-4" />Tambah</button>
      </form>
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        {workers.length === 0 ? <p className="p-10 text-center text-xs text-slate-400">Belum ada data pengerja.</p> : workers.map((worker) => (
          <div key={worker.id} className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3 last:border-0">
            <div className="min-w-0"><p className="truncate text-xs font-extrabold text-slate-800">{worker.name}</p><p className="text-[10px] text-slate-400">{worker.phone}</p></div>
            <div className="flex gap-2">
              <button onClick={() => onViewQr(worker)} className="rounded-lg border border-neutral-200 p-2 text-orange-600" title="Lihat QR"><QrCode className="h-4 w-4" /></button>
              <button onClick={() => onDeleteWorker(worker.id)} className="rounded-lg border border-rose-100 p-2 text-rose-600" title="Hapus"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
      {workers.length > 0 && <button onClick={() => void onDeleteAllWorkers()} className="text-xs font-bold text-rose-600">Hapus semua pengerja</button>}
    </div>
  );
}
