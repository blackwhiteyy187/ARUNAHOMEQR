import {useMemo, useState} from 'react';
import {getCurrentMonthStr} from '../data';
import {ConsumptionLog, WeekSelection, WeeklySchedule, Worker} from '../types';

type Props = {
  workers: Worker[]; schedules: WeeklySchedule[]; logs: ConsumptionLog[];
  onSaveSchedule: (schedule: WeeklySchedule) => void;
  onNavigateToScan: (month: string, week: WeekSelection) => void;
  onAddLogsBatch: (workerIds: string[], date: string, month: string, week: WeekSelection) => void;
};

const emptyAssignments = () => ({1: [], 2: [], 3: [], 4: [], 5: []} as WeeklySchedule['assignments']);

export default function ScheduleManager({workers, schedules, onSaveSchedule, onNavigateToScan}: Props) {
  const [month, setMonth] = useState(getCurrentMonthStr());
  const current = useMemo(() => schedules.find((item) => item.month === month), [schedules, month]);
  const [draft, setDraft] = useState<WeeklySchedule['assignments']>(current?.assignments ?? emptyAssignments());

  const changeMonth = (value: string) => {
    setMonth(value);
    setDraft(schedules.find((item) => item.month === value)?.assignments ?? emptyAssignments());
  };

  const toggle = (week: WeekSelection, workerId: string) => setDraft((previous) => ({
    ...previous,
    [week]: previous[week].includes(workerId) ? previous[week].filter((id) => id !== workerId) : [...previous[week], workerId],
  }));

  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5">
      <input type="month" value={month} onChange={(e) => changeMonth(e.target.value)} className="rounded-xl border border-neutral-200 px-3 py-2 text-xs" />
      <div className="grid gap-4 lg:grid-cols-5">
        {([1, 2, 3, 4, 5] as WeekSelection[]).map((week) => (
          <div key={week} className="rounded-xl bg-neutral-50 p-3">
            <div className="mb-3 flex items-center justify-between"><b className="text-xs">Minggu {week}</b><button onClick={() => onNavigateToScan(month, week)} className="text-[10px] font-bold text-orange-600">Scan</button></div>
            <div className="space-y-2">{workers.map((worker) => <label key={worker.id} className="flex items-center gap-2 text-[11px] text-slate-700"><input type="checkbox" checked={draft[week].includes(worker.id)} onChange={() => toggle(week, worker.id)} />{worker.name}</label>)}</div>
          </div>
        ))}
      </div>
      <button onClick={() => onSaveSchedule({id: month, month, assignments: draft})} className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white">Simpan Jadwal</button>
    </section>
  );
}
