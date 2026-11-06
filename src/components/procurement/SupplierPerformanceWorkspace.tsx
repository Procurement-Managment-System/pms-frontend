import { useMemo } from 'react';
import { LuActivity, LuDownload, LuStar, LuTriangleAlert, LuTruck } from 'react-icons/lu';

type PerformanceSupplier = {
  id: string;
  name: string;
  rating?: number | string | null;
  onTimeDelivery?: number | string | null;
  portalAccess?: string;
  qualification?: string;
};

function numberOrNull(value: number | string | null | undefined) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function SupplierPerformanceWorkspace({ suppliers }: { suppliers: PerformanceSupplier[] }) {
  const rated = useMemo(() => suppliers.map((supplier) => ({ supplier, rating: numberOrNull(supplier.rating), delivery: numberOrNull(supplier.onTimeDelivery) })).sort((a, b) => (b.delivery ?? -1) - (a.delivery ?? -1)), [suppliers]);
  const ratings = rated.flatMap((item) => item.rating == null ? [] : [item.rating]);
  const deliveries = rated.flatMap((item) => item.delivery == null ? [] : [item.delivery]);
  const averageRating = ratings.length ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1) : '—';
  const averageDelivery = deliveries.length ? `${Math.round(deliveries.reduce((sum, value) => sum + value, 0) / deliveries.length)}%` : '—';
  const atRisk = suppliers.filter((supplier) => supplier.portalAccess === 'Suspended' || supplier.qualification === 'Documents expired').length;

  function exportPerformance() {
    const rows = [['Supplier', 'Rating', 'On-time delivery', 'Risk'], ...suppliers.map((supplier) => [supplier.name, supplier.rating ?? '', supplier.onTimeDelivery ?? '', supplier.portalAccess === 'Suspended' || supplier.qualification === 'Documents expired' ? 'At risk' : 'Low'])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'supplier-performance.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return <section className="grid min-w-0 gap-3">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="m-0 text-[10px] text-muted">Home / Suppliers / Supplier Performance</p><h2 className="mb-0 mt-1 text-lg font-bold text-content">Supplier Performance</h2><p className="mb-0 mt-0.5 text-xs text-muted">Delivery, quality and compliance scores per supplier.</p></div><button type="button" onClick={exportPerformance} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[10px] font-semibold text-white"><LuDownload size={13}/>Export</button></header>

    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Avg. on-time delivery" value={averageDelivery} detail={deliveries.length ? `${deliveries.length} suppliers scored` : 'No delivery scores available'} icon={<LuTruck size={17}/>} tone="amber"/>
      <Metric label="Avg. quality" value={ratings.length ? `${averageRating} / 5` : '—'} detail={ratings.length ? `${ratings.length} suppliers scored` : 'No quality scores available'} icon={<LuStar size={17}/>} tone="purple"/>
      <Metric label="Suppliers at risk" value={atRisk} detail="Based on account and qualification status" icon={<LuTriangleAlert size={17}/>} tone="blue"/>
      <Metric label="Disputes open" value="—" detail="Not provided by the backend" icon={<LuActivity size={17}/>} tone="rose"/>
    </div>

    <div className="grid min-w-0 gap-3 xl:grid-cols-2">
      <section className="rounded-xl border border-line bg-panel p-3"><h3 className="mb-3 mt-0 text-xs font-bold text-content">On-time delivery by supplier</h3><div className="grid gap-3">{rated.map(({ supplier, delivery }) => <div key={supplier.id} className="grid grid-cols-[minmax(100px,1fr)_minmax(60px,1.6fr)_34px] items-center gap-2 text-[9px]"><span className="truncate text-muted" title={supplier.name}>{supplier.name}</span><span className="h-1.5 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full bg-sky-500" style={{ width: `${Math.max(0, Math.min(100, delivery ?? 0))}%` }}/></span><strong className="text-right text-content">{delivery == null ? '—' : `${delivery}%`}</strong></div>)}{!suppliers.length && <p className="m-0 py-6 text-center text-xs text-muted">No supplier records are available.</p>}{suppliers.length > 0 && !deliveries.length && <p className="m-0 text-[9px] text-muted">Delivery scores are not returned by the connected supplier API.</p>}</div></section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel"><h3 className="mb-0 mt-0 border-b border-line px-3 py-3 text-xs font-bold text-content">Supplier ratings and risk</h3><div className="overflow-x-auto"><table className="w-full min-w-[360px] text-left text-[9px]"><thead className="bg-surface text-muted"><tr><th className="px-3 py-2 font-semibold">Supplier</th><th className="px-3 py-2 font-semibold">Rating</th><th className="px-3 py-2 font-semibold">Risk</th></tr></thead><tbody className="divide-y divide-line">{suppliers.map((supplier) => { const risk = supplier.portalAccess === 'Suspended' || supplier.qualification === 'Documents expired'; return <tr key={supplier.id}><td className="px-3 py-2.5 font-medium text-content">{supplier.name}</td><td className="px-3 py-2.5 text-muted">{supplier.rating == null ? '—' : `${supplier.rating} / 5`}</td><td className="px-3 py-2.5"><span className={`rounded-full px-2 py-1 text-[8px] font-semibold ${risk ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'}`}>{risk ? 'At risk' : 'Low'}</span></td></tr>; })}{!suppliers.length && <tr><td colSpan={3} className="px-3 py-8 text-center text-muted">No supplier records are available.</td></tr>}</tbody></table></div></section>
    </div>
  </section>;
}

function Metric({ label, value, detail, icon, tone }: { label: string; value: string | number; detail: string; icon: React.ReactNode; tone: 'amber' | 'purple' | 'blue' | 'rose' }) {
  const tones = { amber: 'border-amber-500/40 text-amber-500', purple: 'border-violet-500/40 text-violet-500', blue: 'border-sky-500/40 text-sky-500', rose: 'border-rose-500/40 text-rose-500' };
  return <article className="min-w-0 rounded-xl border border-line bg-panel p-3"><div className={`mb-2 flex items-center gap-1.5 text-[9px] text-muted`}><span className={`text-current ${tones[tone]}`}>{icon}</span>{label}</div><strong className="block text-base font-bold text-content">{value}</strong><p className="mb-0 mt-1 truncate text-[8px] text-muted">{detail}</p></article>;
}
