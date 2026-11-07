import { useMemo, useState } from 'react';
import { LuBuilding2, LuBriefcaseBusiness, LuLaptop, LuSearch, LuSettings2, LuShirt, LuTruck, LuUtensils } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';

type Supplier = { id: string; name: string; code?: string; category?: string; contact?: string; portalAccess?: string; qualification?: string };
type Category = { name: string; description: string };
const defaults: Category[] = [
  { name: 'ICT & Electronics', description: 'Computers, accessories, software, networking and related ICT equipment.' },
  { name: 'Food & Beverages', description: 'Food, beverages, catering supplies and related services.' },
  { name: 'Office Supplies & Stationery', description: 'Stationery, office consumables, printing and related supplies.' },
  { name: 'Furniture & Fixtures', description: 'Office furniture, fittings, fixtures and installation.' },
  { name: 'Cleaning & Sanitation', description: 'Cleaning materials, sanitation products and janitorial services.' },
  { name: 'Transport & Logistics', description: 'Transport, courier, freight and logistics services.' },
  { name: 'Construction & Maintenance', description: 'Building works, repairs, maintenance and construction materials.' },
  { name: 'Medical & Health Supplies', description: 'Medical equipment, health supplies and related services.' },
];
const icons = [LuLaptop, LuUtensils, LuBriefcaseBusiness, LuBuilding2, LuShirt, LuTruck, LuBuilding2, LuBriefcaseBusiness];
const key = 'greenhill-supplier-category-settings';
type Settings = { method: string; approval: string; active: boolean; multi: boolean; campuses: boolean };
const initial: Settings = { method: 'Request for Quotation (RFQ)', approval: 'Standard Approval Workflow', active: true, multi: true, campuses: true };

export function SupplierCategoriesSettings() {
  const api = useApiCollection<Supplier>('/api/frontend/suppliers/');
  const [query, setQuery] = useState('');
  const [supplierQuery, setSupplierQuery] = useState('');
  const [selectedName, setSelectedName] = useState(defaults[0].name);
  const [description, setDescription] = useState(defaults[0].description);
  const [settings, setSettings] = useState<Settings>(() => {
    try { return { ...initial, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return initial; }
  });
  const categories = useMemo(() => {
    const names = [...new Set([...defaults.map((item) => item.name), ...api.records.map((supplier) => supplier.category).filter((value): value is string => Boolean(value))])];
    return names.map((name) => ({ ...(defaults.find((item) => item.name === name) ?? { name, description: 'Supplier category managed by your organisation.' }), suppliers: api.records.filter((supplier) => supplier.category === name) }));
  }, [api.records]);
  const visible = categories.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = categories.find((item) => item.name === selectedName) ?? categories[0];
  function save() {
    localStorage.setItem(key, JSON.stringify({ ...settings, description }));
    window.dispatchEvent(new CustomEvent('greenhill:supplier-category-settings-saved'));
  }
  function choose(name: string, text: string) { setSelectedName(name); setDescription(text); }
  return <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(210px,.85fr)_minmax(350px,1.7fr)_minmax(220px,.8fr)]" aria-label="Supplier categories and settings">
    <section className="min-w-0 rounded-xl border border-line bg-panel p-3">
      <div className="flex items-center justify-between"><h2 className="m-0 text-sm font-semibold">Category List</h2><span className="text-[10px] text-muted">{categories.length}</span></div>
      <label className="mt-3 flex h-9 items-center gap-2 rounded-lg border border-line px-2.5 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-[11px] text-content outline-none" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search categories..." aria-label="Search categories"/></label>
      <div className="mt-2 grid gap-1">{visible.map((item) => { const index = Math.max(0, defaults.findIndex((entry) => entry.name === item.name)); const Icon = icons[index % icons.length]; return <button type="button" key={item.name} onClick={() => choose(item.name, item.description)} className={`flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-left ${selectedName === item.name ? 'bg-amber-100/80 text-content dark:bg-amber-950/30' : 'text-content hover:bg-surface'}`}><Icon className="shrink-0 text-accent" size={17}/><span className="min-w-0 flex-1"><span className="block truncate text-[10px] font-medium">{item.name}</span><small className="block text-[9px] text-muted">{item.suppliers.length} suppliers</small></span><span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[8px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{settings.active ? 'Active' : 'Inactive'}</span></button>; })}{!visible.length && <p className="px-2 py-5 text-center text-xs text-muted">No matching categories.</p>}</div>
      <p className="mb-0 mt-3 border-t border-line pt-2 text-[9px] text-muted">Categories are based on supplier records and common procurement groups.</p>
    </section>
    <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
      <header className="flex flex-wrap items-center gap-3 border-b border-line p-3"><span className="grid size-10 place-items-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><LuBuilding2 size={20}/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-sm font-bold">{selected?.name ?? selectedName}</h2><span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[8px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{settings.active ? 'Active' : 'Inactive'}</span></div><p className="m-0 mt-1 text-[10px] text-muted">{description}</p></div></header>
      <nav className="flex gap-4 border-b border-line px-3" aria-label="Category detail sections"><span className="inline-flex items-center gap-1.5 border-b-2 border-accent py-2 text-[10px] font-semibold text-content"><LuBuilding2 size={13}/>Suppliers ({selected?.suppliers.length ?? 0})</span><span className="inline-flex items-center gap-1.5 py-2 text-[10px] text-muted"><LuBriefcaseBusiness size={13}/>Category overview</span></nav>
      <div className="flex flex-wrap items-center justify-between gap-2 p-3"><label className="flex h-8 min-w-48 flex-1 items-center gap-2 rounded-lg border border-line px-2 text-muted"><LuSearch size={13}/><input className="min-w-0 flex-1 bg-transparent text-[10px] text-content outline-none" placeholder="Search suppliers..." aria-label="Search suppliers in category" onChange={event => setSupplierQuery(event.target.value)} value={supplierQuery}/></label><select aria-label="Filter supplier status" className="h-8 rounded-lg border border-line bg-panel px-2 text-[10px] text-content"><option>All Status</option><option>Active</option><option>Under review</option></select></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[430px] text-left text-[9px]"><thead className="bg-surface text-muted"><tr>{['Supplier','Contact','Qualification','Status'].map(label => <th className="px-3 py-2 font-semibold" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-line">{(selected?.suppliers ?? []).filter(s => !supplierQuery || `${s.name} ${s.contact ?? ''}`.toLowerCase().includes(supplierQuery.toLowerCase())).slice(0, 8).map(s => <tr key={s.id}><td className="px-3 py-2 font-semibold text-content">{s.name}<small className="block font-normal text-muted">{s.code || `SUP-${s.id}`}</small></td><td className="px-3 py-2 text-muted">{s.contact || '—'}</td><td className="px-3 py-2">{s.qualification || 'Not recorded'}</td><td className="px-3 py-2"><span className="rounded-full bg-emerald-100 px-2 py-1 text-[8px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{s.portalAccess || 'Active'}</span></td></tr>)}{!selected?.suppliers.length && <tr><td colSpan={4} className="px-3 py-9 text-center text-muted">{api.loading ? 'Loading suppliers…' : 'No suppliers are assigned to this category yet.'}</td></tr>}</tbody></table></div>
      <footer className="border-t border-line px-3 py-2 text-[9px] text-muted">Showing {selected?.suppliers.length ? `1–${Math.min(8, selected.suppliers.length)}` : '0'} of {selected?.suppliers.length ?? 0} suppliers</footer>
    </section>
    <aside className="min-w-0 rounded-xl border border-line bg-panel p-3"><h2 className="mb-3 mt-0 flex items-center gap-2 text-sm font-bold"><LuSettings2 size={16}/>Category Settings</h2><label className="mb-3 block text-[9px] font-semibold">Category Description<textarea className="mt-1 min-h-16 w-full resize-y rounded-lg border border-line bg-panel p-2 text-[10px] font-normal text-content outline-none focus:border-accent" value={description} onChange={event => setDescription(event.target.value)}/></label><label className="mb-3 block text-[9px] font-semibold">Default Procurement Method<select value={settings.method} onChange={event => setSettings({ ...settings, method: event.target.value })} className="mt-1 h-9 w-full rounded-lg border border-line bg-panel px-2 text-[10px] font-normal text-content"><option>Request for Quotation (RFQ)</option><option>Open Domestic Bidding</option><option>Request for Proposals (RFP)</option><option>Direct Procurement</option></select></label><label className="mb-4 block text-[9px] font-semibold">Approval Requirement<select value={settings.approval} onChange={event => setSettings({ ...settings, approval: event.target.value })} className="mt-1 h-9 w-full rounded-lg border border-line bg-panel px-2 text-[10px] font-normal text-content"><option>Standard Approval Workflow</option><option>Enhanced Approval Workflow</option><option>Finance Approval Required</option></select></label><div className="border-t border-line pt-3"><h3 className="mb-2 mt-0 text-[10px] font-bold">Additional Options</h3>{([['active','Category Active'],['multi','Allow multi-category assignment'],['campuses','Visible to all campuses']] as const).map(([field,label]) => <label key={field} className="flex cursor-pointer items-center justify-between gap-2 py-1.5 text-[9px]"><span>{label}</span><input type="checkbox" className="size-4 accent-emerald-600" checked={settings[field]} onChange={event => setSettings({ ...settings, [field]: event.target.checked })}/></label>)}</div><button type="button" onClick={save} className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-amber-400 text-[10px] font-bold text-slate-900 hover:bg-amber-300"><LuSettings2 size={13}/>Save Changes</button></aside>
  </div>;
}
