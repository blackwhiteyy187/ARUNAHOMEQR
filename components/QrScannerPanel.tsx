import {ConsumptionLog, WeekSelection, WeeklySchedule, Worker} from '../types';

type Props = {
  workers: Worker[]; schedules: WeeklySchedule[]; logs: ConsumptionLog[];
  onAddLog: (log: Omit<ConsumptionLog, 'id' | 'timestamp'>) => void; onClearLogs: () => void;
  scanMonth: string; setScanMonth: (month: string) => void; scanWeek: WeekSelection; setScanWeek: (week: WeekSelection) => void; offlineMode: boolean;
};

export default function QrScannerPanel({workers, logs, onAddLog, onClearLogs, scanMonth, setScanMonth, scanWeek, setScanWeek, offlineMode}: Props) {
  const claimed = new Set(logs.filter((log) => log.month === scanMonth && log.weekSelected === scanWeek).map((log) => log.workerId));
  const register = (worker: Worker) => {
    if (claimed.has(worker.id)) return;
    onAddLog({workerId: worker.id, date: new Date().toISOString().slice(0, 10), month: scanMonth, weekSelected: scanWeek});
  };
  return <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex flex-wrap gap-3"><input type="month" value={scanMonth} onChange={(e) => setScanMonth(e.target.value)} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs" /><select value={scanWeek} onChange={(e) => setScanWeek(Number(e.target.value) as WeekSelection)} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs">{[1,2,3,4,5].map((week) => <option key={week} value={week}>Minggu {week}</option>)}</select><span className="self-center text-[10px] font-bold text-slate-400">{offlineMode ? 'Mode offline' : 'Mode sinkronisasi'}</span></div><div className="grid gap-2 sm:grid-cols-2">{workers.map((worker) => <button key={worker.id} disabled={claimed.has(worker.id)} onClick={() => register(worker)} className="flex justify-between rounded-xl border border-neutral-200 p-3 text-left text-xs disabled:bg-emerald-50 disabled:text-emerald-700"><b>{worker.name}</b><span>{claimed.has(worker.id) ? 'Sudah hadir' : 'Catat hadir'}</span></button>)}</div>{logs.length > 0 && <button onClick={onClearLogs} className="text-xs font-bold text-rose-600">Hapus seluruh riwayat scan</button>}</section>;
}
