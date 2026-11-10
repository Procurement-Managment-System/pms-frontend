import { useMemo, useState } from 'react';
import { LuCheck, LuChevronDown, LuMap, LuMessageCircle, LuSearch, LuSend, LuX } from 'react-icons/lu';
import './supplierOpportunities.css';

type Opportunity = { id: number; title: string; category: 'Goods' | 'Services'; ref: string; description: string; campus: string; closes: string; emoji: string; quoted?: boolean };
const initialOpportunities: Opportunity[] = [
  { id: 1, title: 'Laboratory Consumables', category: 'Goods', ref: 'RFQ-2026-0215', description: 'Supply of chemicals, glassware and consumables for science labs.', campus: 'Secondary Campus', closes: '30 Nov 2026', emoji: '🧪' },
  { id: 2, title: 'Event Setup and Catering Services', category: 'Services', ref: 'RFQ-2026-0212', description: 'Provision of catering and event setup services for school events.', campus: 'All Campuses', closes: '5 Dec 2026', emoji: '🎪' },
  { id: 3, title: 'Supply and Installation of CCTV', category: 'Services', ref: 'RFQ-2026-0211', description: 'Supply, installation and commissioning of CCTV across the school.', campus: 'Head Office', closes: '2 Dec 2026', emoji: '📹' },
  { id: 4, title: 'Supply of Food Provisions (Term 2)', category: 'Goods', ref: 'RFQ-2026-0209', description: 'Supply of fresh foods and groceries for school feeding programs.', campus: 'Primary Campus', closes: '14 Nov 2026', emoji: '🥦', quoted: true },
  { id: 5, title: 'School Facility Maintenance', category: 'Services', ref: 'RFQ-2026-0208', description: 'Routine maintenance and minor repairs for school facilities.', campus: 'All Campuses', closes: '24 Nov 2026', emoji: '🔧' },
  { id: 6, title: 'Supply of Cleaning Materials', category: 'Goods', ref: 'RFQ-2026-0204', description: 'Supply and delivery of cleaning materials and sanitation products.', campus: 'Primary Campus', closes: '28 Nov 2026', emoji: '🧴' },
  { id: 7, title: 'Provision of General Stationery', category: 'Goods', ref: 'RFQ-2026-0203', description: 'Supply of office and classroom stationery for all campuses.', campus: 'All Campuses', closes: '17 Nov 2026', emoji: '✏️', quoted: true },
  { id: 8, title: 'Supply of ICT Equipment', category: 'Goods', ref: 'RFQ-2026-0201', description: 'Supply and delivery of laptops, projectors and related accessories.', campus: 'Head Office', closes: '20 Nov 2026', emoji: '💻' },
];

export function SupplierOpportunitiesPage({ navigate }: { navigate: (page: string) => void }) {
  const [opportunities, setOpportunities] = useState(initialOpportunities);
  const [tab, setTab] = useState<'Opportunities' | 'RFQs'>('Opportunities');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All categories');
  const [campus, setCampus] = useState('All campuses');
  const [status, setStatus] = useState('All status');
  const [sort, setSort] = useState('Newest first');
  const [mapOpen, setMapOpen] = useState(false);
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [savedSearch, setSavedSearch] = useState('');
  const [saveName, setSaveName] = useState('');
  const visible = useMemo(() => opportunities.filter((item) => {
    const queryMatch = `${item.title} ${item.ref} ${item.description}`.toLowerCase().includes(search.trim().toLowerCase());
    const categoryMatch = category === 'All categories' || item.category === category;
    const campusMatch = campus === 'All campuses' || item.campus === campus || item.campus === 'All Campuses';
    const statusMatch = status === 'All status' || (status === 'Quoted' ? item.quoted : !item.quoted);
    return queryMatch && categoryMatch && campusMatch && statusMatch;
  }).sort((a, b) => sort === 'Closing soon' ? a.closes.localeCompare(b.closes) : b.id - a.id), [opportunities, search, category, campus, status, sort]);
  const reset = () => { setSearch(''); setCategory('All categories'); setCampus('All campuses'); setStatus('All status'); setSort('Newest first'); };

  return <section className="supplier-opportunities" aria-label="Supplier opportunities">
    <header className="supplier-opportunities-heading"><div><h1>{tab === 'RFQs' ? 'Request for quotations' : 'Opportunities'}</h1><p>Discover current sourcing opportunities from GreenHill Schools and respond to the related RFQs.</p></div></header>
    <section className="supplier-opportunity-stats" aria-label="Supplier opportunity summary">
      <article className="op-stat purple"><small>Total opportunities</small><strong>{opportunities.length}</strong><i>▣</i></article>
      <article className="op-stat green"><small>Active RFQs</small><strong>8</strong><i>●</i></article>
      <article className="op-stat blue"><small>My submissions</small><strong>{opportunities.filter((item) => item.quoted).length}</strong><i>▰</i></article>
      <article className="op-stat red"><small>Closing soon</small><strong>1</strong><i>♟</i></article>
    </section>
    <div className="supplier-opportunity-subtabs"><button className={tab === 'Opportunities' ? 'selected' : ''} onClick={() => setTab('Opportunities')}>Opportunities ({opportunities.length})</button><button className={tab === 'RFQs' ? 'selected' : ''} onClick={() => setTab('RFQs')}>RFQs ({opportunities.length})</button></div>
    <div className="supplier-opportunity-filters">
      <label className="op-search"><LuSearch/><input aria-label="Search opportunities" placeholder="Search opportunities by title, reference or keyword" value={search} onChange={(event) => setSearch(event.target.value)}/></label>
      <label><select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}><option>All categories</option><option>Goods</option><option>Services</option></select><LuChevronDown/></label>
      <label><select aria-label="Filter by campus" value={campus} onChange={(event) => setCampus(event.target.value)}><option>All campuses</option><option>Secondary Campus</option><option>Primary Campus</option><option>Head Office</option></select><LuChevronDown/></label>
      <label><select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option>All status</option><option>Quoted</option><option>Not quoted</option></select><LuChevronDown/></label>
      <label className="op-sort"><select aria-label="Sort opportunities" value={sort} onChange={(event) => setSort(event.target.value)}><option>Newest first</option><option>Closing soon</option></select><LuChevronDown/></label>
      <button className={`op-map-toggle ${mapOpen ? 'on' : ''}`} type="button" role="switch" aria-checked={mapOpen} onClick={() => setMapOpen((value) => !value)}><span>Show map</span><i><b/></i></button>
    </div>
    <div className="supplier-saved-search">
      <select aria-label="Select saved search" value={savedSearch} onChange={(event) => setSavedSearch(event.target.value)}><option value="">Select saved search</option><option value="all">All opportunities</option><option value="goods">Goods opportunities</option></select>
      <button type="button" className="op-delete" onClick={() => setSavedSearch('')}><LuX/>Delete</button>
      <input aria-label="Saved search name" placeholder="Name your search" value={saveName} onChange={(event) => setSaveName(event.target.value)}/>
      <button type="button" className="op-save" onClick={() => { if (saveName.trim()) { setSavedSearch('all'); setSaveName(''); } }}>Save search</button>
      <button type="button" className="op-reset" onClick={reset}>Reset</button>
    </div>
    <p className="supplier-opportunity-count">Showing {visible.length} of {opportunities.length} opportunities</p>
    <div className={`supplier-opportunity-results ${mapOpen ? 'with-map' : ''}`}>
      <div className="supplier-opportunity-grid">{visible.map((item, index) => <article className={`supplier-opportunity-card shade-${index % 4}`} key={item.id}>
        <div className="opportunity-card-category"><span>{item.category}</span><b aria-hidden="true">{item.emoji}</b></div>
        <div className="opportunity-card-content"><h2>{item.title}</h2><small>{item.ref}</small><p>{item.description}</p><div className="opportunity-card-meta"><span>{item.campus}</span><span className={item.closes === '14 Nov 2026' ? 'closing-soon' : ''}>Closes {item.closes}</span></div></div>
        <div className="opportunity-card-actions"><button type="button" className="op-view" onClick={() => setSelected(item)}>View details</button><button type="button" className="op-message" onClick={() => navigate('Messages')}>Message</button>{item.quoted ? <button type="button" className="op-quoted" disabled><LuCheck/> Quoted</button> : <button type="button" className="op-submit" onClick={() => setOpportunities((items) => items.map((row) => row.id === item.id ? { ...row, quoted: true } : row))}>Submit quote</button>}</div>
      </article>)}</div>
      {mapOpen && <aside className="supplier-opportunity-map" aria-label="Opportunity locations"><div className="op-map-grid"><svg viewBox="0 0 360 330" role="img" aria-label="Map of opportunity locations"><path d="M-20 96 C40 90 82 110 122 142 S206 190 248 152 320 90 390 100M-20 231 C35 205 86 195 120 213 S194 276 241 248 316 196 390 205M90 -20 C112 50 128 103 118 151S98 255 113 350M255 -20 C229 45 235 102 253 152S270 264 250 350"/><path d="M0 165 L360 165M177 0 L177 330"/>{[[52,71],[134,104],[260,66],[306,165],[188,206],[104,257],[247,272],[278,226]].map(([x,y],index)=><circle key={index} cx={x} cy={y} r="9"/>)}</svg></div><small><i/> Active opportunities</small></aside>}
    </div>
    {selected && <div className="supplier-opportunity-modal" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section role="dialog" aria-modal="true" aria-labelledby="supplier-opportunity-title"><button type="button" className="op-modal-close" aria-label="Close details" onClick={() => setSelected(null)}><LuX/></button><span className="op-modal-tag">{selected.category} · {selected.ref}</span><h2 id="supplier-opportunity-title">{selected.title}</h2><p>{selected.description}</p><dl><div><dt>Campus</dt><dd>{selected.campus}</dd></div><div><dt>Quotation deadline</dt><dd>{selected.closes}</dd></div><div><dt>Status</dt><dd>{selected.quoted ? 'Quote submitted' : 'Accepting quotes'}</dd></div></dl><footer><button className="op-message" onClick={() => navigate('Messages')}><LuMessageCircle/> Message</button>{!selected.quoted && <button className="op-submit" onClick={() => { setOpportunities((items) => items.map((row) => row.id === selected.id ? { ...row, quoted: true } : row)); setSelected({ ...selected, quoted: true }); }}><LuSend/> Submit quote</button>}</footer></section></div>}
  </section>;
}
