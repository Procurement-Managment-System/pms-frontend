import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBuilding2,
  LuChevronDown,
  LuChevronRight,
  LuDownload,
  LuFileText,
  LuGitBranch,
  LuLayers,
  LuPlus,
  LuSearch,
  LuServer,
  LuShield,
  LuSlidersHorizontal,
  LuTruck,
  LuX,
} from 'react-icons/lu';
import { referenceRecords, referenceSections } from '../../data/system-admin/reference.ts';
import { schools, supplierPolicy, notificationEvents } from '../../data/system-admin/workspaces.ts';
import { configurationPageAreas as pageAreas } from '../../data/system-admin/navigation.ts';
import type { Navigate } from '../../types';
import './workspace.css';

type Area = (typeof referenceSections)[number]['id'];
interface RecordItem {
  id: string;
  name: string;
  scope: string;
  owner: string;
  value: string;
  status: string;
  code?: string;
  budget?: number;
  spent?: number;
  reserved?: number;
  min?: number;
  max?: number | null;
  quotes?: number;
  method?: string;
  deadline?: number;
}
interface Change {
  id: string;
  tab: string;
  record: RecordItem;
  reason: string;
  effective: string;
  status: 'Draft' | 'Pending review';
}
const records: Record<string, RecordItem[]> = referenceRecords;
const icons = {
  organisation: LuBuilding2,
  policies: LuSlidersHorizontal,
  workflows: LuGitBranch,
  suppliers: LuTruck,
  services: LuServer,
  changes: LuShield,
  access: LuShield,
};
const areaPages: Record<Area, string> = {
  organisation: 'Organisations',
  policies: 'Procurement configuration',
  workflows: 'Workflow configuration',
  suppliers: 'Procurement configuration',
  services: 'System settings',
  changes: 'Support & activity',
  access: 'Users & Permissions',
};
const storeKey = 'greenhill-system-admin-design-drafts-v1';
const money = (value: number) => `UGX ${value.toLocaleString('en-UG')}`;
function readChanges(): Change[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storeKey) || '[]');
    return Array.isArray(value)
      ? value.filter((item): item is Change =>
          Boolean(
            item &&
            typeof item.id === 'string' &&
            typeof item.tab === 'string' &&
            item.record &&
            typeof item.record.name === 'string' &&
            ['Draft', 'Pending review'].includes(item.status),
          ),
        )
      : [];
  } catch {
    return [];
  }
}
function go(area: Area, navigate: Navigate, tab?: string) {
  window.dispatchEvent(new CustomEvent('greenhill:admin-area', { detail: { area, tab } }));
  try {
    sessionStorage.setItem('greenhill-admin-area', JSON.stringify({ area, tab }));
  } catch {
    /* Navigation remains available without browser storage. */
  }
  navigate(areaPages[area]);
}
function Badge({ children }: { children: ReactNode }) {
  const value = String(children);
  return (
    <span
      className={`sa-badge ${/Active|Approved|Connected/.test(value) ? 'sa-good' : /Blocked|Not connected|Rejected/.test(value) ? 'sa-danger' : ''}`}
    >
      <i />
      {children}
    </span>
  );
}
function Surface({
  title,
  note,
  children,
  action,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="sa-surface">
      <div className="sa-section-heading">
        <div>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function ConfigurationOverview({ navigate }: { navigate: Navigate }) {
  const descriptions: Record<string, string> = {
    organisation:
      'Map every school, department and cost centre to its funding and accountable role.',
    policies:
      'Inspect a purchasing policy from evidence and funding through sourcing, approval and receipt.',
    workflows: 'Build conditional approval routes, authority boundaries and absence cover.',
    suppliers: 'Define qualification evidence, evaluation weights and compliance gates.',
    services: 'Connect SAGE, document standards, notification events and retention policies.',
    changes: 'Review the reason, scope and impact of every proposed configuration release.',
  };
  return (
    <div className="sa-workspace sa-home-grid mt-6">
      <Surface
        title="Configuration workspace"
        note="Follow the setup sequence, or go directly to the control you need."
        action={<small>6 connected areas</small>}
      >
        <div className="sa-area-grid">
          {referenceSections
            .filter((s) => s.id !== 'access')
            .map((section, index) => {
              const Icon = icons[section.id];
              return (
                <button
                  key={section.id}
                  onClick={() => go(section.id, navigate)}
                  className="sa-area-card"
                >
                  <span className="sa-area-number">0{index + 1}</span>
                  <span className="sa-symbol">
                    <Icon size={20} />
                  </span>
                  <div>
                    <h3>{section.label}</h3>
                    <p>{descriptions[section.id]}</p>
                    <small>{section.tabs.slice(0, 3).join(' · ')}</small>
                  </div>
                  <LuArrowUpRight className="sa-area-arrow" />
                </button>
              );
            })}
        </div>
      </Surface>
      <aside className="sa-rail">
        <Surface title="Decisions to resolve" note="Before activation">
          {(
            [
              [
                'Confirm financial authority',
                'Approve amount bands, signing limits and exception authorities.',
                'policies',
              ],
              [
                'Resolve eligible identities',
                'Confirm the roles, scopes and independence of eligible approvers.',
                'access',
              ],
              [
                'Agree financial integration',
                'Confirm SAGE ownership, account mapping and reconciliation.',
                'services',
              ],
            ] as const
          ).map(([title, note, area], index) => (
            <button className="sa-decision" key={title} onClick={() => go(area, navigate)}>
              <span>0{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{note}</p>
                <small>
                  Review decision <LuArrowRight />
                </small>
              </div>
            </button>
          ))}
        </Surface>
        <Surface title="One owner for identity">
          <LuShield className="text-accent" size={24} />
          <p>
            PMS defines business rules. Shared authentication supplies the users, roles and
            permissions eligible to carry them out.
          </p>
          <button className="text-button" onClick={() => go('access', navigate)}>
            View identity references <LuArrowRight />
          </button>
        </Surface>
      </aside>
    </div>
  );
}

export function ConfigurationStats() {
  const [changes] = useState(readChanges);
  const allocation = records['Cost centres'].reduce((sum, row) => sum + (row.budget || 0), 0);
  const cards = [
    {
      label: 'Organisational units',
      value: schools.length,
      note: 'Campuses and central services',
      icon: LuBuilding2,
      color: 'purple',
    },
    {
      label: 'Budget allocation',
      value: `UGX ${allocation / 1000000}M`,
      note: 'FY 2026/27 · Sample allocations',
      icon: LuLayers,
      color: 'green',
    },
    {
      label: 'Configuration drafts',
      value: changes.filter((change) => change.status === 'Draft').length,
      note: 'Proposals awaiting submission',
      icon: LuFileText,
      color: 'yellow',
    },
    {
      label: 'Independent review',
      value: changes.filter((change) => change.status === 'Pending review').length,
      note: 'Proposals queued for review',
      icon: LuShield,
      color: 'lavender',
    },
  ];
  return (
    <section className="dashboard-stats" aria-label="Configuration statistics">
      {cards.map(({ icon: Icon, ...card }) => (
        <article className={`stat metric-card ${card.color}`} title={card.note} key={card.label}>
          <span>{card.label}</span>
          <div className="dashboard-stat-value">
            <strong>{card.value}</strong>
            <span className="dashboard-stat-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
          </div>
          <small>{card.note}</small>
        </article>
      ))}
    </section>
  );
}

export function ConfigurationWorkspace({ page, navigate }: { page: string; navigate: Navigate }) {
  const [area, setArea] = useState<Area>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('greenhill-admin-area') || '{}');
      if (areaPages[saved.area as Area] === page) return saved.area;
    } catch {
      /* Use the current navigation page. */
    }
    return pageAreas[page] || 'organisation';
  });
  const section = referenceSections.find((s) => s.id === area)!;
  const [tab, setTab] = useState<string>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('greenhill-admin-area') || '{}');
      if (saved.area === area && section.tabs.some((t) => t === saved.tab)) return saved.tab;
    } catch {
      /* Default tab. */
    }
    return section.tabs[0];
  });
  const [scope, setScope] = useState('All schools');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [changes, setChanges] = useState<Change[]>(readChanges);
  const [editing, setEditing] = useState<RecordItem | null>(null);
  const [reason, setReason] = useState('');
  const [effective, setEffective] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState('Kibuli');
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ area: Area; tab?: string }>).detail;
      const next = referenceSections.find((s) => s.id === detail.area);
      if (!next) return;
      setArea(detail.area);
      setTab(detail.tab && next.tabs.some((t) => t === detail.tab) ? detail.tab : next.tabs[0]);
      setSearch('');
      setStatus('All statuses');
    };
    window.addEventListener('greenhill:admin-area', handler);
    return () => window.removeEventListener('greenhill:admin-area', handler);
  }, []);
  useEffect(() => {
    if (editing) {
      dialogRef.current?.showModal();
    } else dialogRef.current?.close();
  }, [editing]);
  function persist(next: Change[]) {
    setChanges(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      setNotice(
        'Browser storage is unavailable. Drafts will remain available during this session.',
      );
    }
  }
  function chooseTab(value: string) {
    setTab(value);
    setSearch('');
    setStatus('All statuses');
  }
  const drafts = changes.filter((c) => c.tab === tab);
  const rows = (records[tab] || [])
    .map((row) => drafts.find((c) => c.record.id === row.id)?.record || row)
    .concat(
      drafts
        .filter((c) => !(records[tab] || []).some((r) => r.id === c.record.id))
        .map((c) => c.record),
    );
  const filtered = rows.filter(
    (r) =>
      (scope === 'All schools' || r.scope === scope || r.scope === 'All schools') &&
      (status === 'All statuses' || r.status === status) &&
      `${r.name} ${r.owner} ${r.value} ${r.code || ''}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  function edit(record?: RecordItem) {
    setEditing(
      record
        ? { ...record }
        : { id: crypto.randomUUID(), name: '', owner: '', scope, value: '', status: 'Draft' },
    );
    setReason('');
    setEffective('');
  }
  function exportData() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { area: section.label, tab, scope, records: filtered, drafts: changes },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `greenhill-${area}-configuration.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  const readOnly = area === 'access';
  return (
    <div className="sa-workspace">
      <nav aria-label="Breadcrumb" className="sa-breadcrumb">
        <button onClick={() => navigate('Dashboard')}>Administration</button>
        <LuChevronRight size={13} />
        <span>{section.label}</span>
      </nav>
      <div className="sa-page-heading">
        <div>
          <small className="sa-eyebrow">System administration</small>
          <h1>{section.label}</h1>
          <p>{section.description}</p>
        </div>
        <div className="sa-actions">
          <button className="sa-button" onClick={exportData}>
            <LuDownload />
            Export
          </button>
          <button
            className="primary-button"
            onClick={() => go('changes', navigate, 'Change requests')}
          >
            <LuLayers />
            Review changes <span>{changes.length}</span>
            <LuArrowRight />
          </button>
        </div>
      </div>
      <div className="sa-scope">
        <label>
          <LuBuilding2 />
          Procurement scope
          <select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              if (e.target.value !== 'All schools') setSelected(e.target.value);
            }}
          >
            {['All schools', 'Kibuli', 'Buwaate', 'Central'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <span>FY 2026/27</span>
        <small>
          <i />
          Sample configuration · Local drafts
        </small>
      </div>
      {page === 'Procurement configuration' && (
        <div className="sa-subareas">
          <button
            aria-pressed={area === 'policies'}
            onClick={() => {
              setArea('policies');
              chooseTab('Purchasing policies');
            }}
          >
            <LuSlidersHorizontal />
            Procurement configuration
          </button>
          <button
            aria-pressed={area === 'suppliers'}
            onClick={() => {
              setArea('suppliers');
              chooseTab('Qualification');
            }}
          >
            <LuTruck />
            Supplier governance
          </button>
        </div>
      )}
      <div role="tablist" aria-label={section.label} className="sa-tabs">
        {section.tabs.map((t) => (
          <button role="tab" aria-selected={tab === t} key={t} onClick={() => chooseTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {notice && (
        <div role="status" className="sa-callout">
          {notice}
          <button aria-label="Dismiss message" onClick={() => setNotice('')}>
            <LuX />
          </button>
        </div>
      )}
      {tab === 'Purchasing policies' ? (
        <PolicyWorkbench
          onNavigate={chooseTab}
          onEdit={() => edit(records['Sourcing thresholds'][0])}
        />
      ) : tab === 'Route simulator' ? (
        <RouteSimulator />
      ) : tab === 'Change requests' || tab === 'Audit trail' ? (
        <Surface
          title={tab}
          note="Review local proposals and their impact before connecting an approval service."
        >
          <div className="sa-toolbar">
            <span>{changes.length} proposed changes</span>
          </div>
          {changes.length ? (
            changes.map((change) => (
              <div className="sa-change" key={change.id}>
                <LuFileText />
                <div>
                  <h3>{change.record.name}</h3>
                  <p>
                    {change.tab} · {change.reason}
                  </p>
                  <small>
                    Effective {change.effective} · {change.record.scope}
                  </small>
                </div>
                <Badge>{change.status}</Badge>
                {change.status === 'Draft' && (
                  <button
                    className="sa-button"
                    onClick={() => {
                      persist(
                        changes.map((c) =>
                          c.id === change.id ? { ...c, status: 'Pending review' } : c,
                        ),
                      );
                      setNotice(
                        'Proposal queued locally for review. A connected reviewer is required for activation.',
                      );
                    }}
                  >
                    Submit for review
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="sa-empty">
              <LuLayers size={30} />
              <h3>No configuration changes yet</h3>
              <p>
                Save a draft in any workspace to review its reason, scope and effective date here.
              </p>
            </div>
          )}
        </Surface>
      ) : tab === 'Schools & departments' ? (
        <div className="sa-org-grid">
          <Surface title="Schools & departments" note="Organisation structure">
            <div className="sa-tree-root">
              <LuBuilding2 />
              GreenHill Schools
            </div>
            {['Kibuli', 'Buwaate', 'Central']
              .filter((s) => scope === 'All schools' || scope === s)
              .map((school) => (
                <div className="sa-tree" key={school}>
                  <button aria-pressed={selected === school} onClick={() => setSelected(school)}>
                    <LuChevronDown />
                    <LuBuilding2 />
                    {school === 'Central' ? 'Central services' : `${school} campus`}
                  </button>
                  {(schools.find((s) => s.id === school)?.departments || []).map((department) => (
                    <button
                      key={department.id}
                      onClick={() => {
                        setSelected(school);
                        setNotice(`${department.name} department · ${school} selected`);
                      }}
                    >
                      <span />
                      {department.name}
                    </button>
                  ))}
                </div>
              ))}
          </Surface>
          <div className="sa-rail">
            <Surface
              title={selected === 'Central' ? 'Central services' : `${selected} campus`}
              note="School profile and financial structure"
              action={
                <button
                  className="sa-button"
                  onClick={() => edit(rows.find((r) => r.scope === selected))}
                >
                  Edit school
                </button>
              }
            >
              <div className="sa-metrics">
                <div>
                  <small>Departments</small>
                  <strong>{schools.find((s) => s.id === selected)?.departments.length || 0}</strong>
                </div>
                <div>
                  <small>Cost centres</small>
                  <strong>
                    {records['Cost centres'].filter((r) => r.scope === selected).length}
                  </strong>
                </div>
                <div>
                  <small>Status</small>
                  <Badge>Active</Badge>
                </div>
              </div>
              <div className="sa-profile">
                <span>
                  School code
                  <b>{selected === 'Kibuli' ? 'KIB' : selected === 'Buwaate' ? 'BWA' : 'CTR'}</b>
                </span>
                <span>
                  Accountable owner<b>Central procurement</b>
                </span>
                <span>
                  Receiving location<b>{schools.find((s) => s.id === selected)?.address}</b>
                </span>
              </div>
            </Surface>
            <Surface
              title="Departments"
              note="Each department connects an accountable owner to its funding."
              action={
                <button className="sa-button" onClick={() => edit()}>
                  <LuPlus />
                  Add department
                </button>
              }
            >
              <RecordTable
                rows={(schools.find((s) => s.id === selected)?.departments || [])
                  .map(
                    (department) =>
                      drafts.find(
                        (change) => change.record.id === `department-${selected}-${department.id}`,
                      )?.record || {
                        id: `department-${selected}-${department.id}`,
                        name: department.name,
                        scope: selected,
                        owner: department.head,
                        value: department.centres.join(' · '),
                        status: 'Active',
                      },
                  )
                  .concat(
                    drafts
                      .filter(
                        (change) =>
                          change.record.scope === selected &&
                          !(records[tab] || []).some((record) => record.id === change.record.id) &&
                          !change.record.id.startsWith('department-'),
                      )
                      .map((change) => change.record),
                  )}
                onEdit={edit}
                readOnly={false}
              />
            </Surface>
            <Surface title="Connected funding">
              <div className="sa-linked">
                <LuLayers />
                <div>
                  <h3>Cost centres & budget allocations</h3>
                  <p>View the funding available to this school and its departments.</p>
                </div>
                <button className="text-button" onClick={() => chooseTab('Cost centres')}>
                  Open cost centres <LuArrowRight />
                </button>
              </div>
            </Surface>
          </div>
        </div>
      ) : tab === 'Approval matrix' ? (
        <WorkflowDesigner
          rows={filtered}
          onEdit={edit}
          onSimulate={() => chooseTab('Route simulator')}
        />
      ) : area === 'suppliers' ? (
        <SupplierGovernance key={tab} tab={tab} onSave={edit} />
      ) : tab === 'Notifications' ? (
        <NotificationTemplates onSave={edit} />
      ) : tab === 'Budget controls' ? (
        <BudgetControls onSave={edit} scope={scope} />
      ) : tab === 'Delegation' || tab === 'Escalation' ? (
        <ContinuityControls key={tab} tab={tab} scope={scope} onSave={edit} />
      ) : tab === 'Cost centres' ? (
        <BudgetAllocations
          rows={filtered}
          onEdit={edit}
          onCreate={() =>
            edit({
              id: crypto.randomUUID(),
              name: '',
              code: '',
              scope: scope === 'All schools' ? 'Kibuli' : scope,
              owner: 'Budget Holder',
              value: '',
              status: 'Draft',
              budget: 0,
              reserved: 0,
              spent: 0,
            })
          }
        />
      ) : (
        <div className="sa-content-grid">
          <Surface
            title={tab}
            note={
              tab === 'Notifications'
                ? 'Manage event templates, delivery channels and message previews.'
                : 'Define the scope, accountable owner and controls for this configuration.'
            }
            action={
              !readOnly && (
                <button className="primary-button" onClick={() => edit()}>
                  <LuPlus />
                  Add {tab === 'Cost centres' ? 'cost centre' : 'configuration'}
                </button>
              )
            }
          >
            {(tab === 'Cost centres' || tab === 'Budget lines') && (
              <div className="sa-metrics">
                {[
                  ['Allocation', records['Cost centres'].reduce((s, r) => s + (r.budget || 0), 0)],
                  ['Committed', records['Cost centres'].reduce((s, r) => s + (r.reserved || 0), 0)],
                  ['Spent', records['Cost centres'].reduce((s, r) => s + (r.spent || 0), 0)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <strong>{money(Number(value))}</strong>
                  </div>
                ))}
              </div>
            )}
            <div className="sa-toolbar">
              <label className="sa-search">
                <LuSearch />
                <input
                  placeholder={`Search ${tab.toLowerCase()}…`}
                  aria-label={`Search ${tab}`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter configuration status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option>All statuses</option>
                {[...new Set(rows.map((r) => r.status))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <small>{filtered.length} records</small>
            </div>
            <RecordTable rows={filtered} onEdit={edit} readOnly={readOnly} />
          </Surface>
          <aside className="sa-rail">
            <Surface
              title={readOnly ? 'Shared authentication' : 'Configuration guidance'}
              note={readOnly ? 'Identity references' : 'Connected controls'}
            >
              <span className="sa-symbol">
                <LuShield />
              </span>
              <h3>{readOnly ? 'One source of identity' : `${tab} controls`}</h3>
              <p>
                {readOnly
                  ? 'Identity provisioning and permission assignment remain with the shared authentication system.'
                  : 'Keep every control linked to its school, accountable owner and approval authority. Save changes as a draft with a reason and effective date.'}
              </p>
              <div className="sa-divider" />
              <h3>Release checklist</h3>
              <ul className="sa-checklist">
                <li>Confirm scope and accountable owner</li>
                <li>Review financial and workflow impact</li>
                <li>Record a reason and effective date</li>
                <li>Obtain independent approval</li>
              </ul>
            </Surface>
            {tab === 'Cost centres' && (
              <Surface title="Budget position">
                <p>Available = allocation − reserved − spent</p>
                {filtered.map((r) => (
                  <div className="sa-budget" key={r.id}>
                    <div>
                      <b>{r.name}</b>
                      <small>{money((r.budget || 0) - (r.reserved || 0) - (r.spent || 0))}</small>
                    </div>
                    <progress max={r.budget || 1} value={(r.spent || 0) + (r.reserved || 0)} />
                  </div>
                ))}
              </Surface>
            )}
          </aside>
        </div>
      )}
      <dialog
        ref={dialogRef}
        className="sa-dialog"
        onCancel={() => setEditing(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setEditing(null);
        }}
      >
        {editing && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const draft = {
                ...editing,
                name: editing.name.trim(),
                owner: editing.owner.trim(),
                status: 'Draft',
              };
              if (!draft.name || !draft.owner || !reason.trim()) return;
              persist([
                ...changes.filter((c) => !(c.record.id === draft.id && c.tab === tab)),
                {
                  id: crypto.randomUUID(),
                  tab: tab === 'Purchasing policies' ? 'Sourcing thresholds' : tab,
                  record: draft,
                  reason: reason.trim(),
                  effective,
                  status: 'Draft',
                },
              ]);
              setEditing(null);
              setNotice(
                'Configuration draft saved locally. Review changes to inspect the proposal.',
              );
            }}
          >
            <div className="sa-section-heading">
              <div>
                <small className="sa-eyebrow">Configuration proposal</small>
                <h2>{editing.name ? 'Edit configuration' : 'New configuration'}</h2>
              </div>
              <button type="button" aria-label="Close editor" onClick={() => setEditing(null)}>
                <LuX />
              </button>
            </div>
            <p>{tab} · Changes remain proposals until independently approved.</p>
            <div className="sa-form-grid">
              <label>
                Name
                <input
                  autoFocus
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label>
                Scope
                <select
                  value={editing.scope}
                  onChange={(e) => setEditing({ ...editing, scope: e.target.value })}
                >
                  {['All schools', 'Kibuli', 'Buwaate', 'Central'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Accountable owner
                <input
                  required
                  value={editing.owner}
                  onChange={(e) => setEditing({ ...editing, owner: e.target.value })}
                />
              </label>
              <label>
                Effective date
                <input
                  required
                  type="date"
                  value={effective}
                  onChange={(e) => setEffective(e.target.value)}
                />
              </label>
              {editing.budget !== undefined && (
                <label>
                  Budget allocation (UGX)
                  <input
                    required
                    type="number"
                    min={0}
                    value={editing.budget}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        budget: Number(e.target.value),
                        value: money(Number(e.target.value)),
                      })
                    }
                  />
                </label>
              )}
              {editing.code !== undefined && (
                <label>
                  Cost centre code
                  <input
                    required
                    value={editing.code}
                    onChange={(event) =>
                      setEditing({ ...editing, code: event.target.value.toUpperCase() })
                    }
                  />
                </label>
              )}
              {editing.min !== undefined && (
                <>
                  <label>
                    Minimum amount (UGX)
                    <input
                      required
                      type="number"
                      min={0}
                      value={editing.min}
                      onChange={(e) => setEditing({ ...editing, min: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    Maximum amount (UGX)
                    <input
                      type="number"
                      min={editing.min}
                      placeholder="No upper limit"
                      value={editing.max ?? ''}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          max: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                    />
                  </label>
                </>
              )}
              <label className="sa-wide">
                Control / configuration value
                <textarea
                  required
                  value={editing.value}
                  onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                />
              </label>
              <label className="sa-wide">
                Reason for change
                <textarea
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this change is needed and its expected impact."
                />
              </label>
            </div>
            <div className="sa-actions justify-end">
              <button type="button" className="sa-button" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-button">
                Save draft <LuArrowRight />
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

function RecordTable({
  rows,
  onEdit,
  readOnly,
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  readOnly: boolean;
}) {
  return (
    <div className="sa-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Configuration</th>
            <th>Scope / owner</th>
            <th>Control / value</th>
            <th>Status</th>
            {!readOnly && (
              <th>
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <b>{row.name}</b>
                {row.code && <small>{row.code}</small>}
              </td>
              <td>
                {row.scope}
                <small>{row.owner}</small>
              </td>
              <td>{row.value}</td>
              <td>
                <Badge>{row.status}</Badge>
              </td>
              {!readOnly && (
                <td>
                  <button className="text-button" onClick={() => onEdit(row)}>
                    Edit <LuArrowUpRight />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div className="sa-empty">
          <LuSearch size={26} />
          <h3>No matching configuration</h3>
          <p>Adjust the search or filters, or add a configuration draft.</p>
        </div>
      )}
    </div>
  );
}

function BudgetControls({ onSave, scope }: { onSave: (row: RecordItem) => void; scope: string }) {
  const [warning, setWarning] = useState(80);
  const [reserve, setReserve] = useState(true);
  const [block, setBlock] = useState(true);
  const [release, setRelease] = useState(true);
  const [independent, setIndependent] = useState(true);
  const [amount, setAmount] = useState(2500000);
  const [available, setAvailable] = useState(12000000);
  const enough = amount <= available;
  return (
    <div className="sa-content-grid">
      <Surface
        title="Budget protection policy"
        note="Control when funds are reserved, released and independently reviewed."
        action={<Badge>Proposed</Badge>}
      >
        <div className="sa-policy-banner">
          <LuShield size={28} />
          <div>
            <h3>Protect funding before a commitment is made</h3>
            <p>
              Apply controls consistently across requisitions, purchase orders and approved
              exceptions.
            </p>
          </div>
        </div>
        <div className="sa-control-grid">
          {(
            [
              [
                'Reserve funds at submission',
                'Create a reservation only after available funds have been checked.',
                reserve,
                setReserve,
              ],
              [
                'Block insufficient funds',
                'Hold the request for an independently approved exception.',
                block,
                setBlock,
              ],
              [
                'Release cancelled commitments',
                'Return reserved funds after rejection or cancellation.',
                release,
                setRelease,
              ],
              [
                'Independent transfer approval',
                'Require Finance and the authorised reviewer for budget movements.',
                independent,
                setIndependent,
              ],
            ] as const
          ).map(([title, note, value, setValue]) => (
            <label className="sa-control-card" key={title}>
              <div className="flex items-center justify-between gap-3">
                <h3>{title}</h3>
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(event) => setValue(event.target.checked)}
                />
              </div>
              <p>{note}</p>
            </label>
          ))}
        </div>
        <div className="sa-form-grid">
          <label>
            Utilisation warning (%)
            <input
              type="number"
              min={1}
              max={100}
              value={warning}
              onChange={(event) => setWarning(Number(event.target.value))}
            />
          </label>
          <label>
            Exception authority
            <select>
              <option>Budget Holder + Finance → CFO</option>
              <option>Finance → CFO</option>
            </select>
          </label>
        </div>
        <button
          className="primary-button"
          disabled={warning < 1 || warning > 100}
          onClick={() =>
            onSave({
              id: 'budget-protection-policy',
              name: 'Budget protection policy',
              scope,
              owner: 'Finance',
              status: 'Draft',
              value: JSON.stringify({
                warning,
                reserveAtSubmission: reserve,
                blockInsufficient: block,
                releaseOnCancellation: release,
                independentTransfer: independent,
              }),
            })
          }
        >
          Review budget control proposal <LuArrowRight />
        </button>
      </Surface>
      <aside className="sa-rail">
        <Surface title="Budget check preview" note="Test the funding decision">
          <div className="sa-form-grid grid-cols-1!">
            <label>
              Request amount (UGX)
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(event) => setAmount(Number(event.target.value))}
              />
            </label>
            <label>
              Available funds (UGX)
              <input
                type="number"
                min={0}
                value={available}
                onChange={(event) => setAvailable(Number(event.target.value))}
              />
            </label>
          </div>
          <Badge>{!enough && block ? 'Blocked' : 'Proposed route'}</Badge>
          <p>
            {enough
              ? `Available after reservation: ${money(available - amount)}`
              : 'Funds are insufficient. Resolve a budget exception before commitment.'}
          </p>
          <div className="sa-trace">
            {[
              'Validate available budget',
              reserve ? 'Reserve approved amount' : 'No reservation proposed',
              enough ? 'Continue eligible approval route' : 'Independent exception review',
            ].map((label, index) => (
              <div key={label}>
                <span>{index + 1}</span>
                <b>{label}</b>
              </div>
            ))}
          </div>
        </Surface>
        <Surface title="Control boundaries">
          <p>
            Budget approval does not grant purchasing authority. Each commitment must still satisfy
            sourcing, approval and receipt controls.
          </p>
        </Surface>
      </aside>
    </div>
  );
}

function ContinuityControls({
  tab,
  scope,
  onSave,
}: {
  tab: string;
  scope: string;
  onSave: (row: RecordItem) => void;
}) {
  const delegation = tab === 'Delegation';
  const [owner, setOwner] = useState(delegation ? 'Budget Holder' : 'Procurement');
  const [delegate, setDelegate] = useState('Finance');
  const [ceiling, setCeiling] = useState(5000000);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [hours, setHours] = useState(24);
  const [action, setAction] = useState('Escalate and hold');
  const [trigger, setTrigger] = useState('Requisition approval');
  return (
    <div className="sa-content-grid">
      <Surface
        title={delegation ? 'Scoped delegation' : 'Escalation & response'}
        note={
          delegation
            ? 'Provide controlled cover for an absence without extending approval authority.'
            : 'Define response deadlines and resolve missing or overdue reviewers.'
        }
        action={<Badge>Proposed</Badge>}
      >
        <div className="sa-form-grid">
          <label>
            {delegation ? 'Delegating role' : 'Accountable role'}
            <select value={owner} onChange={(event) => setOwner(event.target.value)}>
              {[
                'Budget Holder',
                'Finance',
                'Procurement',
                'Department Head',
                'CFO',
                'Evaluation Board',
              ].map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          </label>
          <label>
            {delegation ? 'Covering role' : 'Escalate to'}
            <select value={delegate} onChange={(event) => setDelegate(event.target.value)}>
              {['Finance', 'Budget Holder', 'Procurement', 'CFO', 'Evaluation Board'].map(
                (role) => (
                  <option key={role}>{role}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Action / trigger
            <select value={trigger} onChange={(event) => setTrigger(event.target.value)}>
              <option>Requisition approval</option>
              <option>Purchase order approval</option>
              <option>Budget exception</option>
              <option>Supplier evaluation</option>
            </select>
          </label>
          {delegation ? (
            <>
              <label>
                Maximum delegated amount (UGX)
                <input
                  type="number"
                  min={1}
                  value={ceiling}
                  onChange={(event) => setCeiling(Number(event.target.value))}
                />
              </label>
              <label>
                Start date
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </label>
              <label>
                End date
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(event) => setTo(event.target.value)}
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Response deadline (hours)
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={hours}
                  onChange={(event) => setHours(Number(event.target.value))}
                />
              </label>
              <label>
                When deadline is exceeded
                <select value={action} onChange={(event) => setAction(event.target.value)}>
                  <option>Escalate and hold</option>
                  <option>Notify owner and hold</option>
                  <option>Return for correction</option>
                </select>
              </label>
              <label>
                Missing eligible approver
                <select>
                  <option>Block and request identity resolution</option>
                  <option>Request approved delegation</option>
                </select>
              </label>
            </>
          )}
        </div>
        <div className="sa-policy-banner">
          <LuShield size={28} />
          <div>
            <h3>
              {delegation
                ? 'Authority stays within approved boundaries'
                : 'A timeout never grants approval'}
            </h3>
            <p>
              {delegation
                ? 'Delegation cannot grant a role, exceed either authority, bypass conflicts or permit self-approval.'
                : 'The original control remains in force until an eligible reviewer records a decision.'}
            </p>
          </div>
        </div>
        <button
          className="primary-button"
          disabled={
            delegation
              ? !from || !to || from > to || ceiling <= 0 || owner === delegate
              : hours < 1 || hours > 720
          }
          onClick={() =>
            onSave({
              id: `${tab.toLowerCase()}-${owner.toLowerCase().replaceAll(' ', '-')}`,
              name: delegation ? `${owner} absence cover` : `${owner} overdue review`,
              scope,
              owner,
              status: 'Draft',
              value: delegation
                ? `${owner} → ${delegate} · ${money(ceiling)} · ${from} to ${to} · ${trigger}`
                : `${hours} hours → ${delegate} · ${action} · ${trigger}`,
            })
          }
        >
          Review {delegation ? 'delegation' : 'escalation'} proposal <LuArrowRight />
        </button>
      </Surface>
      <aside className="sa-rail">
        <Surface title={delegation ? 'Coverage preview' : 'Escalation preview'} note={scope}>
          <div className="sa-trace">
            {[
              owner,
              delegation ? `${from || 'Start date'} → ${to || 'End date'}` : `Wait ${hours} hours`,
              `${delegate} · ${delegation ? money(ceiling) : action}`,
              'Independent eligibility check',
            ].map((label, index) => (
              <div key={label}>
                <span>{index + 1}</span>
                <b>{label}</b>
              </div>
            ))}
          </div>
        </Surface>
        <Surface title="Continuity safeguards">
          <ul className="sa-checklist">
            <li>Resolve existing eligible identities</li>
            <li>Keep school and financial scope</li>
            <li>Preserve original authority limits</li>
            <li>Prevent conflicts and self approval</li>
            <li>Record every delegated decision</li>
          </ul>
        </Surface>
      </aside>
    </div>
  );
}

function BudgetAllocations({
  rows,
  onEdit,
  onCreate,
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  onCreate: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(rows[0]?.id || '');
  const visible = rows.filter((row) =>
    `${row.name} ${row.code} ${row.owner}`.toLowerCase().includes(query.toLowerCase()),
  );
  const current = rows.find((row) => row.id === selectedId) || rows[0];
  const allocation = rows.reduce((sum, row) => sum + (row.budget || 0), 0);
  const committed = rows.reduce((sum, row) => sum + (row.reserved || 0), 0);
  const spent = rows.reduce((sum, row) => sum + (row.spent || 0), 0);
  return (
    <>
      <div className="sa-metrics sa-four-metrics">
        {[
          ['Allocated', allocation],
          ['Reserved', committed],
          ['Spent', spent],
          ['Available', allocation - committed - spent],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{money(Number(value))}</strong>
            <small>FY 2026/27 · Current scope</small>
          </div>
        ))}
      </div>
      <div className="sa-content-grid">
        <Surface
          title="Cost centres & allocations"
          note="Connect every allocation to its school, department and accountable owner."
          action={
            <button className="primary-button" onClick={onCreate}>
              <LuPlus />
              Add cost centre
            </button>
          }
        >
          <div className="sa-toolbar">
            <label className="sa-search">
              <LuSearch />
              <input
                aria-label="Search cost centres"
                placeholder="Search cost centres…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <small>{visible.length} cost centres</small>
          </div>
          <div className="sa-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cost centre</th>
                  <th>School / owner</th>
                  <th>Allocation</th>
                  <th>Utilisation</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id} className={current?.id === row.id ? 'sa-selected-row' : ''}>
                    <td>
                      <button className="text-left" onClick={() => setSelectedId(row.id)}>
                        <b>{row.name}</b>
                        <small>{row.code}</small>
                      </button>
                    </td>
                    <td>
                      {row.scope}
                      <small>{row.owner}</small>
                    </td>
                    <td>
                      {money(row.budget || 0)}
                      <small>
                        Available{' '}
                        {money((row.budget || 0) - (row.reserved || 0) - (row.spent || 0))}
                      </small>
                    </td>
                    <td>
                      <div className="sa-budget">
                        <progress
                          max={row.budget || 1}
                          value={(row.spent || 0) + (row.reserved || 0)}
                        />
                        <small>
                          {row.budget
                            ? Math.round(
                                (((row.reserved || 0) + (row.spent || 0)) / row.budget) * 100,
                              )
                            : 0}
                          % committed
                        </small>
                      </div>
                    </td>
                    <td>
                      <Badge>{row.status}</Badge>
                      <button className="text-button mt-2" onClick={() => onEdit(row)}>
                        Edit allocation <LuArrowUpRight />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && (
              <div className="sa-empty">
                <p>No cost centres match this search.</p>
              </div>
            )}
          </div>
        </Surface>
        <aside className="sa-rail">
          <Surface
            title={current?.name || 'Allocation details'}
            note={current?.code || 'Select a cost centre'}
          >
            {current ? (
              <>
                <Badge>{current.status}</Badge>
                <div className="sa-profile mt-5">
                  <span>
                    Accountable owner<b>{current.owner}</b>
                  </span>
                  <span>
                    School / scope<b>{current.scope}</b>
                  </span>
                  <span>
                    Allocation<b>{money(current.budget || 0)}</b>
                  </span>
                  <span>
                    Funds available
                    <b>
                      {money(
                        (current.budget || 0) - (current.reserved || 0) - (current.spent || 0),
                      )}
                    </b>
                  </span>
                </div>
                <button className="primary-button w-full" onClick={() => onEdit(current)}>
                  Propose allocation change
                </button>
              </>
            ) : (
              <p>No allocation in the selected scope.</p>
            )}
          </Surface>
          <Surface title="Financial controls">
            <ul className="sa-checklist">
              <li>Reserve funds at requisition submission</li>
              <li>Release reservations on rejection or cancellation</li>
              <li>Block purchases exceeding available funds</li>
              <li>Require independent approval for transfers</li>
            </ul>
          </Surface>
        </aside>
      </div>
    </>
  );
}

function SupplierGovernance({ tab, onSave }: { tab: string; onSave: (row: RecordItem) => void }) {
  const [policy, setPolicy] = useState(() => structuredClone(supplierPolicy));
  const evaluation = tab === 'Evaluation criteria';
  const performance = tab === 'Performance';
  const rfq = tab === 'RFQ rules';
  const total = policy.weights.reduce((sum, weight) => sum + weight.weight, 0);
  const title = evaluation
    ? 'Evaluation model'
    : performance
      ? 'Performance & remediation'
      : rfq
        ? 'Competition & RFQ safeguards'
        : 'Qualification policy';
  const value = evaluation
    ? policy.weights.map((weight) => `${weight.name}: ${weight.weight}%`).join(' · ')
    : performance
      ? `Minimum score ${policy.scorePass}% · Quarterly review`
      : `${policy.requirements.filter((requirement) => requirement.required).length} required evidence types · Expiry warning ${policy.expiryDays} days · Independent bank review ${policy.bankReview ? 'required' : 'disabled'}`;
  return (
    <div className="sa-content-grid">
      <Surface
        title={title}
        note={
          evaluation
            ? 'Define published evaluation criteria before quotations are opened.'
            : 'Define the evidence and review gates a supplier must pass before activation.'
        }
        action={<Badge>Proposed</Badge>}
      >
        <div className="sa-lifecycle">
          {[
            'Application',
            'Evidence review',
            'Independent checks',
            'Qualified',
            'Ongoing review',
          ].map((label, index) => (
            <div key={label}>
              <span>{index + 1}</span>
              <b>{label}</b>
            </div>
          ))}
        </div>
        {evaluation ? (
          <>
            <div className="sa-policy-banner">
              <LuLayers />
              <div>
                <h3>Published evaluation weights</h3>
                <p>Total must equal 100% before saving a proposal.</p>
              </div>
              <strong className={total === 100 ? 'text-success' : 'text-rose-400'}>{total}%</strong>
            </div>
            {policy.weights.map((weight) => (
              <label className="sa-weight" key={weight.id}>
                <b>{weight.name}</b>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={weight.weight}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      weights: policy.weights.map((w) =>
                        w.id === weight.id ? { ...w, weight: Number(e.target.value) } : w,
                      ),
                    })
                  }
                />
                <span>%</span>
                <progress value={weight.weight} max={100} />
              </label>
            ))}
          </>
        ) : performance ? (
          <div className="sa-form-grid">
            <label>
              Minimum performance score (%)
              <input
                type="number"
                min={0}
                max={100}
                value={policy.scorePass}
                onChange={(e) => setPolicy({ ...policy, scorePass: Number(e.target.value) })}
              />
            </label>
            <label>
              Review frequency
              <select>
                <option>Quarterly</option>
                <option>Every six months</option>
                <option>Annually</option>
              </select>
            </label>
            <label className="sa-wide">
              Remediation response
              <textarea defaultValue="Require a corrective action plan. Suspend new awards until independent review confirms resolution." />
            </label>
          </div>
        ) : rfq ? (
          <>
            <div className="sa-control-grid">
              {[
                'Minimum three invited suppliers',
                'Sealed quotations until closing',
                'Independent evaluation board',
                'Record exceptions and justification',
              ].map((label) => (
                <label key={label} className="sa-control-card sa-checkbox">
                  <input type="checkbox" defaultChecked />
                  {label}
                </label>
              ))}
            </div>
            <div className="sa-form-grid">
              <label>
                Evaluation quorum
                <input
                  type="number"
                  min={2}
                  value={policy.quorum}
                  onChange={(e) => setPolicy({ ...policy, quorum: Number(e.target.value) })}
                />
              </label>
              <label>
                Competition method
                <select>
                  <option>Request for quotation</option>
                  <option>Formal evaluation</option>
                </select>
              </label>
            </div>
          </>
        ) : (
          <div className="sa-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Evidence requirement</th>
                  <th>Required</th>
                  <th>Expiry check</th>
                  <th>Reviewer</th>
                </tr>
              </thead>
              <tbody>
                {policy.requirements.map((requirement) => (
                  <tr key={requirement.id}>
                    <td>
                      <b>{requirement.name}</b>
                    </td>
                    <td>
                      <input
                        aria-label={`${requirement.name} required`}
                        type="checkbox"
                        checked={requirement.required}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            requirements: policy.requirements.map((r) =>
                              r.id === requirement.id ? { ...r, required: e.target.checked } : r,
                            ),
                          })
                        }
                      />
                    </td>
                    <td>{requirement.expiry ? 'Required' : 'Not applicable'}</td>
                    <td>{requirement.reviewer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="sa-divider" />
        <h3>Independent review & eligibility</h3>
        <div className="sa-form-grid">
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={policy.bankReview}
              onChange={(e) => setPolicy({ ...policy, bankReview: e.target.checked })}
            />
            Independent bank account review
          </label>
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={policy.blockExpired}
              onChange={(e) => setPolicy({ ...policy, blockExpired: e.target.checked })}
            />
            Block suppliers with expired evidence
          </label>
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={policy.coi}
              onChange={(e) => setPolicy({ ...policy, coi: e.target.checked })}
            />
            Conflict of interest declaration
          </label>
          <label>
            Expiry warning (days)
            <input
              type="number"
              min={1}
              value={policy.expiryDays}
              onChange={(e) => setPolicy({ ...policy, expiryDays: Number(e.target.value) })}
            />
          </label>
        </div>
        <button
          className="primary-button disabled:opacity-40"
          disabled={
            (evaluation && total !== 100) ||
            policy.expiryDays < 1 ||
            policy.scorePass < 0 ||
            policy.scorePass > 100
          }
          onClick={() =>
            onSave({
              id: policy.id,
              name: title,
              scope: policy.scope,
              owner: policy.owner,
              value,
              status: 'Draft',
            })
          }
        >
          Review policy proposal <LuArrowRight />
        </button>
      </Surface>
      <aside className="sa-rail">
        <Surface title="Qualification gate" note="Before a supplier becomes eligible">
          <LuShield size={26} className="text-accent" />
          <ul className="sa-checklist">
            <li>Required evidence is present and valid</li>
            <li>Financial details are independently checked</li>
            <li>Conflicts of interest are declared</li>
            <li>Evaluation criteria are published before opening</li>
            <li>Outstanding remediation is resolved</li>
          </ul>
        </Surface>
        <Surface title="Policy summary">
          <div className="sa-profile">
            <span>
              Policy owner<b>{policy.owner}</b>
            </span>
            <span>
              Evidence types<b>{policy.requirements.filter((r) => r.required).length} required</b>
            </span>
            <span>
              Expiry warning<b>{policy.expiryDays} days</b>
            </span>
            <span>
              Evaluation threshold<b>{policy.scorePass}%</b>
            </span>
          </div>
        </Surface>
      </aside>
    </div>
  );
}

function NotificationTemplates({ onSave }: { onSave: (row: RecordItem) => void }) {
  const [eventId, setEventId] = useState(notificationEvents[0].id);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('Templates');
  const event = notificationEvents.find((item) => item.id === eventId)!;
  const [subject, setSubject] = useState(event.subject);
  const [body, setBody] = useState(event.body);
  const [email, setEmail] = useState(true);
  const [inApp, setInApp] = useState(true);
  const [outbox, setOutbox] = useState<{ id: string; subject: string; body: string }[]>([]);
  const variables: Record<string, string> = {
    organisation_name: 'GreenHill Schools',
    school_name: 'Kibuli',
    recipient_name: 'Demo recipient',
    document_reference: 'PR-2026-KIB-00124',
    event_time: '25 Oct 2026, 12:30 EAT',
    action_url: '#',
    ...Object.fromEntries(
      Object.entries(event.vars).filter(([, value]) => typeof value === 'string'),
    ),
  };
  const render = (text: string) =>
    text.replace(/\{\{([\w]+)\}\}/g, (match, key: string) => variables[key] || match);
  function select(id: string) {
    const next = notificationEvents.find((item) => item.id === id)!;
    setEventId(id);
    setSubject(next.subject);
    setBody(next.body);
  }
  return (
    <>
      <div className="sa-subareas">
        {['Templates', 'Delivery rules', 'Local outbox'].map((label) => (
          <button aria-pressed={view === label} key={label} onClick={() => setView(label)}>
            {label}
            {label === 'Local outbox' && ` (${outbox.length})`}
          </button>
        ))}
      </div>
      {view === 'Local outbox' ? (
        <Surface
          title="Local notification outbox"
          note="Preview messages generated in this browser session."
        >
          {outbox.length ? (
            outbox.map((item) => (
              <div className="sa-change" key={item.id}>
                <LuFileText />
                <div>
                  <h3>{item.subject}</h3>
                  <p className="whitespace-pre-line">{item.body}</p>
                </div>
                <Badge>Preview only</Badge>
              </div>
            ))
          ) : (
            <div className="sa-empty">
              <LuFileText size={30} />
              <p>No local preview messages. Open a template and queue a preview.</p>
            </div>
          )}
        </Surface>
      ) : (
        <div className="sa-designer-grid">
          <Surface
            title="Notification events"
            note={`${notificationEvents.length} configured event templates`}
          >
            <label className="sa-search mb-4">
              <LuSearch />
              <input
                placeholder="Search events…"
                aria-label="Search notification events"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className="sa-event-list">
              {notificationEvents
                .filter((item) =>
                  `${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase()),
                )
                .map((item) => (
                  <button
                    key={item.id}
                    aria-pressed={eventId === item.id}
                    onClick={() => select(item.id)}
                  >
                    <small>{item.category}</small>
                    <b>{item.name}</b>
                    <span>
                      {item.recipients
                        .map((recipient) => recipient.replaceAll('_', ' '))
                        .join(', ')}
                    </span>
                  </button>
                ))}
            </div>
          </Surface>
          <Surface title={event.name} note={event.description} action={<Badge>Proposed</Badge>}>
            <div className="sa-form-grid">
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={email}
                  onChange={(e) => setEmail(e.target.checked)}
                />
                Email delivery
              </label>
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={inApp}
                  onChange={(e) => setInApp(e.target.checked)}
                />
                In-app notification
              </label>
              {view === 'Delivery rules' ? (
                <>
                  <label className="sa-wide">
                    Recipients
                    <select>
                      {event.allowed.map((role) => (
                        <option key={role}>{role.replaceAll('_', ' ')}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Retry attempts
                    <input type="number" min={0} max={10} defaultValue={3} />
                  </label>
                  <label>
                    Quiet hours
                    <select>
                      <option>Respect recipient preferences</option>
                      <option>Urgent events only</option>
                    </select>
                  </label>
                  <label className="sa-checkbox sa-wide">
                    <input type="checkbox" defaultChecked />
                    Prevent duplicate event delivery
                  </label>
                </>
              ) : (
                <>
                  <label className="sa-wide">
                    Email subject
                    <input value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </label>
                  <label className="sa-wide">
                    Message body
                    <textarea
                      className="min-h-64!"
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
            <h3>Available variables</h3>
            <div className="sa-variables">
              {Object.keys(variables).map((variable) => (
                <button
                  key={variable}
                  onClick={() => setBody(`${body} {{${variable}}}`)}
                >{`{{${variable}}}`}</button>
              ))}
            </div>
            <button
              className="primary-button mt-5"
              disabled={!subject.trim() || !body.trim() || (!email && !inApp)}
              onClick={() =>
                onSave({
                  id: event.id,
                  name: event.name,
                  owner: 'System Administrator',
                  scope: 'All schools',
                  value: JSON.stringify({ subject, body, email, inApp }),
                  status: 'Draft',
                })
              }
            >
              Review template proposal <LuArrowRight />
            </button>
          </Surface>
          <Surface title="Message preview" note="Rendered with sample event data">
            <div className="sa-message-preview">
              <small>{email ? 'Email' : 'In-app'} · Demo recipient</small>
              <h3>{render(subject)}</h3>
              <p className="whitespace-pre-line">{render(body)}</p>
            </div>
            <button
              className="sa-button mt-4 w-full"
              onClick={() =>
                setOutbox([
                  ...outbox,
                  { id: crypto.randomUUID(), subject: render(subject), body: render(body) },
                ])
              }
            >
              Queue local preview <LuArrowRight />
            </button>
            <p>No email or in-app message is sent by this preview.</p>
          </Surface>
        </div>
      )}
    </>
  );
}
function PolicyWorkbench({
  onNavigate,
  onEdit,
}: {
  onNavigate: (tab: string) => void;
  onEdit: () => void;
}) {
  const [stage, setStage] = useState(0);
  const stages = [
    'Request & evidence',
    'Funding',
    'Sourcing',
    'Approval authority',
    'Purchase order',
    'Receipt & close',
  ];
  const [amount, setAmount] = useState(2500000);
  const policy = records['Sourcing thresholds'].find(
    (r) => amount >= (r.min || 0) && (r.max == null || amount <= r.max),
  );
  return (
    <>
      <div className="sa-workbench-heading">
        <span className="sa-symbol">
          <LuSlidersHorizontal />
        </span>
        <div>
          <h2>Purchasing policy workbench</h2>
          <p>One connected policy. Follow the purchase from request to receipt.</p>
        </div>
        <Badge>Proposed</Badge>
      </div>
      <div className="sa-policy-flow">
        {stages.map((s, index) => (
          <button key={s} aria-pressed={stage === index} onClick={() => setStage(index)}>
            <span>0{index + 1}</span>
            <b>{s}</b>
            <LuChevronRight />
          </button>
        ))}
      </div>
      <div className="sa-content-grid">
        <Surface
          title={stages[stage]}
          note="Connected purchasing controls"
          action={
            <button className="sa-button" onClick={onEdit}>
              Edit policy
            </button>
          }
        >
          <div className="sa-policy-banner">
            <LuShield size={30} />
            <div>
              <h3>Standard purchase policy</h3>
              <p>
                School and cost centre → budget check → sourcing method → eligible approval route.
              </p>
            </div>
          </div>
          <div className="sa-control-grid">
            {[
              [
                'Evidence requirements',
                'Business justification, specification and supporting documents.',
                'Requisition controls',
              ],
              [
                'Funding & reservation',
                'Validate available funds before reserving a commitment.',
                'Sourcing thresholds',
              ],
              [
                'Competition & thresholds',
                'Match the purchase amount to the approved sourcing method.',
                'Sourcing thresholds',
              ],
              [
                'Authority & independence',
                'Resolve eligible approvers and prevent self-approval.',
                'Sourcing thresholds',
              ],
              [
                'Order & receipt controls',
                'Link the approved order to inspection and goods receipt.',
                'Purchase orders & receipts',
              ],
              [
                'Contract obligations',
                'Track validity, approved terms and procurement commitments.',
                'Contracts',
              ],
            ]
              .slice(
                stage === 0 ? 0 : stage === 1 ? 1 : stage === 2 ? 2 : stage === 3 ? 3 : 4,
                stage === 0 ? 4 : stage >= 4 ? 6 : stage + 3,
              )
              .map(([title, note, target]) => (
                <button className="sa-control-card" key={title} onClick={() => onNavigate(target)}>
                  <LuLayers />
                  <h3>{title}</h3>
                  <p>{note}</p>
                  <small>
                    Inspect control <LuArrowRight />
                  </small>
                </button>
              ))}
          </div>
        </Surface>
        <aside className="sa-rail">
          <Surface title="Decision trace" note="Explore an illustrative purchase">
            <label className="sa-field">
              Purchase amount (UGX)
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </label>
            <div className="sa-trace">
              {[
                'Budget validation',
                policy?.method || 'No matching sourcing policy',
                'Budget Holder + Finance',
                'Procurement review',
                'Approved purchase order',
              ].map((step, index) => (
                <div key={step}>
                  <span>{index + 1}</span>
                  <div>
                    <b>{step}</b>
                    <small>
                      {index === 1
                        ? `${policy?.quotes || 0} quotation(s) required`
                        : 'Connected control'}
                    </small>
                  </div>
                </div>
              ))}
            </div>
            <p>Sample rules for design preview. Proposed limits require institutional approval.</p>
          </Surface>
          <button className="sa-button" onClick={() => onNavigate('Sourcing thresholds')}>
            View sourcing thresholds <LuArrowRight />
          </button>
        </aside>
      </div>
    </>
  );
}
function WorkflowDesigner({
  rows,
  onEdit,
  onSimulate,
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  onSimulate: () => void;
}) {
  const [ruleIndex, setRuleIndex] = useState(0);
  const [stage, setStage] = useState(1);
  const rule = rows[ruleIndex] || rows[0];
  return (
    <div className="sa-designer-grid">
      <Surface title="Approval routes" note="Conditions and authority">
        <div className="sa-route-list">
          {rows.map((row, index) => (
            <button
              key={row.id}
              aria-pressed={ruleIndex === index}
              onClick={() => setRuleIndex(index)}
            >
              <LuGitBranch />
              <h3>{row.name}</h3>
              <small>{row.min ? `${money(row.min)} and above` : 'Standard purchase route'}</small>
              <Badge>{row.status}</Badge>
            </button>
          ))}
        </div>
      </Surface>
      <Surface
        title={rule?.name || 'Approval designer'}
        note="A controlled route from submission to final authority"
        action={
          <button className="sa-button" onClick={onSimulate}>
            Test route <LuArrowRight />
          </button>
        }
      >
        <div className="sa-route-canvas">
          {[
            'Request submitted',
            'Budget Holder + Finance',
            'Procurement review',
            ruleIndex === 1 ? 'Evaluation Board → CFO' : 'Final authorisation',
            'Approved purchase order',
          ].map((label, index) => (
            <div key={label}>
              <button aria-pressed={stage === index} onClick={() => setStage(index)}>
                <span className="sa-symbol">
                  <LuGitBranch />
                </span>
                <div>
                  <small>Stage 0{index + 1}</small>
                  <h3>{label}</h3>
                  <p>
                    {index === 1
                      ? 'Parallel review · All required approvals'
                      : index === 4
                        ? 'Release only after successful checks'
                        : 'Sequential · Eligible authority required'}
                  </p>
                </div>
                <LuChevronRight />
              </button>
              {index < 4 && <span className="sa-connector" />}
            </div>
          ))}
        </div>
      </Surface>
      <Surface title="Stage configuration" note={`Stage 0${stage + 1}`}>
        <div className="sa-profile">
          <span>
            Approval mode<b>{stage === 1 ? 'Parallel' : 'Sequential'}</b>
          </span>
          <span>
            Authority<b>{stage === 1 ? 'Budget Holder + Finance' : rule?.owner}</b>
          </span>
          <span>
            Decision deadline<b>{rule?.deadline || 24} hours</b>
          </span>
          <span>
            On missing approver<b>Block and resolve identity</b>
          </span>
          <span>
            Self approval<b>Not permitted</b>
          </span>
        </div>
        <button className="primary-button w-full" onClick={() => rule && onEdit(rule)}>
          Edit route proposal
        </button>
      </Surface>
    </div>
  );
}
function RouteSimulator() {
  const [amount, setAmount] = useState(2500000);
  const [budget, setBudget] = useState(12000000);
  const [eligible, setEligible] = useState(true);
  const [emergency, setEmergency] = useState(false);
  const [result, setResult] = useState<{
    blocked: boolean;
    reason: string;
    steps: string[];
  } | null>(null);
  return (
    <div className="sa-content-grid">
      <Surface
        title="Route simulator"
        note="Test the proposed controls before activating a purchasing route."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const policy = records['Sourcing thresholds'].find(
              (r) => amount >= (r.min || 0) && (r.max == null || amount <= r.max),
            );
            setResult(
              amount <= 0 || !Number.isFinite(amount) || budget < 0 || !Number.isFinite(budget)
                ? {
                    blocked: true,
                    reason: 'Enter a valid purchase amount and available budget.',
                    steps: [],
                  }
                : !eligible
                  ? {
                      blocked: true,
                      reason:
                        'No eligible Budget Holder. Resolve the identity assignment before routing.',
                      steps: [],
                    }
                  : amount > budget
                    ? {
                        blocked: true,
                        reason:
                          'Insufficient funds. An independently approved budget exception is required.',
                        steps: ['Budget exception', 'Budget Holder + Finance', 'CFO decision'],
                      }
                    : {
                        blocked: false,
                        reason: 'Illustrative route resolved. Proposed rules are not live.',
                        steps: [
                          'Budget validation',
                          'Budget Holder + Finance',
                          emergency
                            ? 'Emergency justification + CFO'
                            : policy?.method || 'Resolve sourcing policy',
                          ...(amount >= 10000000 ? ['Evaluation Board', 'CFO e-signature'] : []),
                          'Approved purchase order',
                        ],
                      },
            );
          }}
        >
          <div className="sa-form-grid">
            <label>
              Purchase amount (UGX)
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </label>
            <label>
              Available budget (UGX)
              <input
                type="number"
                required
                min={0}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
              />
            </label>
            <label className="sa-checkbox">
              <input
                type="checkbox"
                checked={eligible}
                onChange={(e) => setEligible(e.target.checked)}
              />
              Eligible Budget Holder available
            </label>
            <label className="sa-checkbox">
              <input
                type="checkbox"
                checked={emergency}
                onChange={(e) => setEmergency(e.target.checked)}
              />
              Emergency purchase
            </label>
          </div>
          <button className="primary-button mt-5" type="submit">
            Run simulation <LuArrowRight />
          </button>
        </form>
      </Surface>
      <Surface title="Simulation result" note="Decision trace">
        <div aria-live="polite">
          {result ? (
            <>
              <Badge>{result.blocked ? 'Blocked' : 'Route resolved'}</Badge>
              <p className="my-4">{result.reason}</p>
              <div className="sa-trace">
                {result.steps.map((step, index) => (
                  <div key={step}>
                    <span>{index + 1}</span>
                    <b>{step}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="sa-empty">
              <LuGitBranch size={30} />
              <p>Enter a scenario and run the simulation to inspect its route.</p>
            </div>
          )}
        </div>
      </Surface>
    </div>
  );
}
