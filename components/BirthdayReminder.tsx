import {Cake} from 'lucide-react';
import {Worker} from '../types';

export default function BirthdayReminder({workers}: {workers: Worker[]}) {
  const month = new Date().getMonth();
  const birthdays = workers
    .filter((worker) => worker.birthDate && new Date(`${worker.birthDate}T00:00:00`).getMonth() === month)
    .sort((a, b) => a.birthDate.localeCompare(b.birthDate));

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
      {birthdays.length === 0 ? (
        <div className="py-10 text-center text-slate-400">
          <Cake className="mx-auto mb-3 h-8 w-8 text-amber-400" />
          <p className="text-xs font-bold text-slate-600">Belum ada ulang tahun bulan ini</p>
        </div>
      ) : (
        <div className="space-y-3">
          {birthdays.map((worker) => (
            <div key={worker.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-4 py-3">
              <div>
                <p className="text-xs font-extrabold text-slate-800">{worker.name}</p>
                <p className="text-[10px] text-slate-500">{worker.phone}</p>
              </div>
              <span className="text-xs font-bold text-amber-700">
                {new Intl.DateTimeFormat('id-ID', {day: 'numeric', month: 'long'}).format(new Date(`${worker.birthDate}T00:00:00`))}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
