import {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {Worker} from '../types';

function WorkerCard({worker}: {worker: Worker}) {
  const [source, setSource] = useState('');
  useEffect(() => { void QRCode.toDataURL(worker.id, {width: 220, margin: 1}).then(setSource); }, [worker.id]);
  return <article className="rounded-2xl border border-neutral-200 bg-white p-5 text-center shadow-xs"><p className="font-extrabold text-slate-900">{worker.name}</p><p className="mb-3 text-[10px] text-slate-400">{worker.id}</p>{source && <img src={source} alt={`QR ${worker.name}`} className="mx-auto w-44" />}</article>;
}

export default function QrCodeGenerator({workers, singleWorkerToView}: {workers: Worker[]; singleWorkerToView: Worker | null; onClearSingleView: () => void}) {
  const visible = singleWorkerToView ? [singleWorkerToView] : workers;
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.length ? visible.map((worker) => <div key={worker.id}><WorkerCard worker={worker} /></div>) : <p className="col-span-full rounded-2xl bg-white p-10 text-center text-xs text-slate-400">Tambahkan pengerja untuk membuat kartu QR.</p>}</div>;
}
