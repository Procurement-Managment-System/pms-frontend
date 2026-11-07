import { DashboardStats } from '../admin-dashboard/DashboardStats.tsx';
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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
import { referenceSections } from '../../data/system-admin/reference.ts';
import { supplierPolicy } from '../../data/system-admin/workspaces.ts';
import {
  adminConfigurationApi,
  type AdminWorkspace,
  type AdminWorkspaceRecord as RecordItem,
  type AdminConfigurationChange as Change,
  type RouteSimulationResult,
} from '../../api/settings/systemSettings.ts';
import { CatalogueItemsPanel } from './CatalogueItemsPanel.tsx';
import { configurationPageAreas as pageAreas } from '../../data/system-admin/navigation.ts';
import { notifyNotificationsChanged } from '../../api/activity/notifications.ts';
import type { Navigate } from '../../types';
import './workspace.css';

type Area = (typeof referenceSections)[number]['id'];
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
const money = (value: number) => `UGX ${value.toLocaleString('en-UG')}`;
const balance = (value: number | null | undefined) => (value == null ? '—' : money(value));
const emptyWorkspace: AdminWorkspace = {
  records: Object.fromEntries(
    [...referenceSections.flatMap((section) => [...section.tabs]), 'Sourcing thresholds'].map(
      (tab) => [tab, []],
    ),
  ),
  schools: [],
  changes: [],
  financial_year: null,
  summary: { organisational_units: 0, allocation: '0', drafts: 0, pending_review: 0 },
  users: [],
  approval_levels: [],
  notification_events: [],
  audit: [],
  current_user_id: null,
  open_access: false,
};
interface ConfigurationContextValue {
  data: AdminWorkspace;
  loading: boolean;
  busy: boolean;
  error: string;
  financialYear: number | undefined;
  setFinancialYear: (id: number | undefined) => void;
  reload: () => void;
  mutate: (action: () => Promise<unknown>) => Promise<boolean>;
}
const ConfigurationContext = createContext<ConfigurationContextValue | null>(null);
export function useConfiguration() {
  const context = useContext(ConfigurationContext);
  if (!context) throw new Error('The admin workspace requires its configuration provider.');
  return context;
}
export function ConfigurationProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [data, setData] = useState(emptyWorkspace);
  const [loading, setLoading] = useState(enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [financialYear, setFinancialYear] = useState<number>();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    adminConfigurationApi
      .loadWorkspace(financialYear, controller.signal)
      .then((workspace) => {
        if (!controller.signal.aborted) {
          setData({ ...workspace, records: { ...emptyWorkspace.records, ...workspace.records } });
          setError('');
          setLoading(false);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error ? reason.message : 'Unable to load admin configuration.',
          );
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [enabled, financialYear, revision]);
  async function mutate(action: () => Promise<unknown>) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await action();
      const workspace = await adminConfigurationApi.loadWorkspace(financialYear);
      setData({ ...workspace, records: { ...emptyWorkspace.records, ...workspace.records } });
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/configuration/workspace/' },
        }),
      );
      notifyNotificationsChanged();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The configuration could not be saved.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <ConfigurationContext.Provider
      value={{ data, loading, busy, error, financialYear, setFinancialYear, reload, mutate }}
    >
      {children}
    </ConfigurationContext.Provider>
  );
}
function ConfigurationStatus() {
  const { loading, error, reload } = useConfiguration();
  return loading ? (
    <div role="status" className="sa-callout">
      Loading configuration…
    </div>
  ) : error ? (
    <div role="alert" className="sa-callout">
      <span>{error}</span>
      <button className="sa-button" onClick={reload}>
        Retry
      </button>
    </div>
  ) : null;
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
        <ConfigurationStatus />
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
  const {
    data: { summary, financial_year },
    loading,
    error,
  } = useConfiguration();
  const cards = [
    {
      label: 'Organisational units',
      value: loading || error ? '—' : summary.organisational_units,
      note: 'Campuses and central services',
      icon: LuBuilding2,
      color: 'purple',
    },
    {
      label: 'Budget allocation',
      value: !error && financial_year ? money(Number(summary.allocation)) : '—',
      note: financial_year?.name || 'Select or configure a financial year',
      icon: LuLayers,
      color: 'green',
    },
    {
      label: 'Configuration drafts',
      value: loading || error ? '—' : summary.drafts,
      note: 'Proposals awaiting submission',
      icon: LuFileText,
      color: 'yellow',
    },
    {
      label: 'Independent review',
      value: loading || error ? '—' : summary.pending_review,
      note: 'Proposals queued for review',
      icon: LuShield,
      color: 'lavender',
    },
  ];
  return <DashboardStats cards={cards} />;
}

export function ConfigurationWorkspace({ page, navigate }: { page: string; navigate: Navigate }) {
  const { data, loading, busy, mutate, setFinancialYear } = useConfiguration();
  const { records, schools, changes } = data;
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
  const [editing, setEditing] = useState<RecordItem | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);
  const [reason, setReason] = useState('');
  const [effective, setEffective] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedSchool, setSelected] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedCentre, setSelectedCentre] = useState('');
  const [selectedCatalogueCategory, setSelectedCatalogueCategory] = useState<{
    name: string;
    code: string;
  } | null>(null);
  const [catalogueItemCounts, setCatalogueItemCounts] = useState<Record<string, number>>({});
  const updateCatalogueItemCount = useCallback(
    (count: number) => {
      if (!selectedCatalogueCategory) return;
      setCatalogueItemCounts((current) => ({
        ...current,
        [selectedCatalogueCategory.name]: count,
      }));
    },
    [selectedCatalogueCategory],
  );
  const selected = schools.some((school) => school.id === selectedSchool)
    ? selectedSchool
    : schools[0]?.id || '';
  const school = schools.find((item) => item.id === selected);
  const organisationRows = records['Schools & departments'];
  const department = organisationRows.find(
    (row) =>
      row.id === selectedDepartment && school?.departments.some((item) => item.id === row.id),
  );
  const departmentCentres = records['Cost centres'].filter(
    (row) =>
      department &&
      Number(row.details?.department_id) === Number(department.id.split(':')[1]) &&
      (row.scope === selected || row.scope === 'All schools'),
  );
  const centre = departmentCentres.find((row) => row.id === selectedCentre);
  const allocationLines = centre?.details?.allocation_id
    ? records['Budget lines'].filter(
        (row) => Number(row.details?.allocation_id) === Number(centre.details?.allocation_id),
      )
    : [];
  const [editingChangeId, setEditingChangeId] = useState<string>();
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
  function chooseTab(value: string) {
    setTab(value);
    setSearch('');
    setStatus('All statuses');
  }
  const rows = records[tab] || [];
  const filtered = rows.filter(
    (r) =>
      (scope === 'All schools' || r.scope === scope || r.scope === 'All schools') &&
      (status === 'All statuses' || r.status === status) &&
      `${r.name} ${r.owner} ${r.value} ${r.code || ''}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  async function edit(record?: RecordItem, preferDraft = true, targetTab = tab) {
    setTab(targetTab);
    const existing = changes.find(
      (change) =>
        change.tab === (targetTab === 'Purchasing policies' ? 'Sourcing thresholds' : targetTab) &&
        change.record.id === record?.id &&
        change.status === 'Draft' &&
        change.proposed_by === data.current_user_id,
    );
    setEditingChangeId(existing?.id);
    const next: RecordItem =
      existing && preferDraft
        ? structuredClone(existing.record)
        : record
          ? { ...record }
          : {
              id: crypto.randomUUID(),
              name: '',
              owner: 'System Administrator',
              scope,
              value: '',
              status: 'Draft',
              details: {},
              code: [
                'Schools & departments',
                'Cost centres',
                'Sourcing thresholds',
                'Purchasing policies',
                'Approval matrix',
                'Budget lines',
                'Catalogue & categories',
              ].includes(tab)
                ? ''
                : undefined,
            };
    const codeKind =
      targetTab === 'Schools & departments'
        ? next.kind === 'School'
          ? 'school'
          : 'department'
        : (
            {
              'Cost centres': 'costcenter',
              'Budget lines': 'budgetline',
              'Sourcing thresholds': 'procurement',
              'Purchasing policies': 'procurement',
              'Catalogue & categories': 'category',
              'Approval matrix': 'route',
            } as Record<string, string>
          )[targetTab];
    if (next.code !== undefined && !next.code && codeKind) {
      setCodeLoading(true);
      try {
        next.code = (await adminConfigurationApi.reserveCode(codeKind)).code;
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : 'Could not generate a code. Please try again.',
        );
        return;
      } finally {
        setCodeLoading(false);
      }
    }
    setEditing(next);
    setReason(existing?.reason || '');
    setEffective(
      existing?.effective ||
        String(
          next.details?.effective_from ||
            data.today ||
            new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' }),
        ),
    );
  }
  function addOrganisationRecord(targetTab: string, kind?: 'School' | 'Department') {
    const record: RecordItem = {
      id: crypto.randomUUID(),
      name: '',
      code: '',
      owner: 'Unassigned',
      value: '',
      status: 'Draft',
      scope: kind === 'School' ? 'All schools' : selected,
      kind,
      details: {},
    };
    if (kind === 'Department')
      record.details = { campus_ids: school ? [Number(school.record_id.split(':')[1])] : [] };
    if (targetTab === 'Cost centres') {
      record.budget = null;
      record.details = {
        department_id: Number(department?.id.split(':')[1]),
        financial_year_id: data.financial_year?.id,
      };
    }
    if (targetTab === 'Budget lines') {
      record.budget = 0;
      record.owner = centre?.owner || 'Unassigned';
      record.details = { allocation_id: centre?.details?.allocation_id };
    }
    edit(record, false, targetTab);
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
  const scopedCentres = records['Cost centres'].filter(
    (record) => scope === 'All schools' || record.scope === scope,
  );
  const scopedAllocation = scopedCentres.reduce((sum, record) => sum + (record.budget || 0), 0);
  const scopedLineTotal = records['Budget lines']
    .filter((record) => scope === 'All schools' || record.scope === scope)
    .reduce((sum, record) => sum + (record.budget || 0), 0);
  const departmentFunding = department && (
    <>
      <Surface
        title={`${selected} / ${department.name}`}
        note="Department cost centres and budgets"
        action={
          <button
            className="sa-button"
            onClick={() => edit({ ...department, scope: selected }, true, 'Schools & departments')}
          >
            Edit department
          </button>
        }
      >
        <button
          className="text-button"
          onClick={() => {
            setSelectedDepartment('');
            setSelectedCentre('');
          }}
        >
          Back to school departments
        </button>
        <p>{department.value || 'Select a cost centre to view its budget lines.'}</p>
      </Surface>
      <div className="sa-department-funding">
        <BudgetAllocations
          key={`${selected}:${department.id}`}
          rows={departmentCentres}
          onEdit={(row) => edit(row, true, 'Cost centres')}
          onCreate={() => addOrganisationRecord('Cost centres')}
          onSelect={(row) => setSelectedCentre(row.id)}
        />
      </div>
      {centre && (
        <Surface
          title={`${centre.name} / Budget lines`}
          note={data.financial_year?.name || 'Select a financial year'}
          action={
            <button
              className="sa-button"
              disabled={!centre.details?.allocation_id}
              onClick={() => addOrganisationRecord('Budget lines')}
            >
              <LuPlus /> Add budget line
            </button>
          }
        >
          {centre.details?.allocation_id ? (
            <RecordTable
              rows={allocationLines}
              onEdit={(row) => edit(row, true, 'Budget lines')}
              readOnly={false}
            />
          ) : (
            <p>
              Set a budget allocation for this cost centre in the selected financial year before
              adding budget lines.
            </p>
          )}
        </Surface>
      )}
    </>
  );
  if (loading) return <ConfigurationStatus />;
  return (
    <div className="sa-workspace">
      <ConfigurationStatus />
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
              setSelectedDepartment('');
              setSelectedCentre('');
              if (e.target.value !== 'All schools') setSelected(e.target.value);
            }}
          >
            {['All schools', ...schools.map((school) => school.id)].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <select
          aria-label="Financial year"
          value={data.financial_year?.id || ''}
          onChange={(event) =>
            setFinancialYear(event.target.value ? Number(event.target.value) : undefined)
          }
        >
          <option value="">No current financial year</option>
          {records['Financial years'].map((year) => (
            <option key={year.id} value={year.id.split(':')[1]}>
              {year.name}
            </option>
          ))}
        </select>
        <small>
          <i />
          Database configuration · Changes require approval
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
        {section.tabs
          .filter((t) => area !== 'organisation' || !['Cost centres', 'Budget lines'].includes(t))
          .map((t) => (
            <button
              role="tab"
              aria-selected={
                tab === t ||
                (t === 'Schools & departments' && ['Cost centres', 'Budget lines'].includes(tab))
              }
              key={t}
              onClick={() => chooseTab(t)}
            >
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
      {codeLoading && <p role="status">Preparing a new code…</p>}
      {tab === 'Purchasing policies' ? (
        <PolicyWorkbench
          onNavigate={chooseTab}
          onEdit={() => edit(records['Sourcing thresholds'][0])}
        />
      ) : tab === 'Route simulator' ? (
        <RouteSimulator />
      ) : tab === 'Change requests' || tab === 'Audit trail' ? (
        <ChangeReview
          audit={tab === 'Audit trail'}
          onEdit={(change) => {
            setTab(change.tab);
            setEditing(structuredClone(change.record));
            setEditingChangeId(change.id);
            setReason(change.reason);
            setEffective(change.effective);
          }}
        />
      ) : ['Schools & departments', 'Cost centres', 'Budget lines'].includes(tab) ? (
        <div className="sa-org-grid">
          <Surface
            title="Schools & departments"
            note="Organisation structure"
            action={
              <button
                className="sa-button"
                onClick={() => addOrganisationRecord('Schools & departments', 'School')}
              >
                <LuPlus /> Add school
              </button>
            }
          >
            <div className="sa-tree-root">
              <LuBuilding2 />
              GreenHill Schools
            </div>
            {schools
              .map((school) => school.id)
              .filter((s) => scope === 'All schools' || scope === s)
              .map((school) => (
                <div className="sa-tree" key={school}>
                  <button
                    aria-pressed={selected === school}
                    onClick={() => {
                      setSelected(school);
                      setSelectedDepartment('');
                      setSelectedCentre('');
                      setTab('Schools & departments');
                    }}
                  >
                    <LuChevronDown />
                    <LuBuilding2 />
                    {school}
                  </button>
                  {(schools.find((s) => s.id === school)?.departments || []).map((department) => (
                    <button
                      key={department.id}
                      aria-pressed={selectedDepartment === department.id && selected === school}
                      onClick={() => {
                        setSelected(school);
                        setSelectedDepartment(department.id);
                        setSelectedCentre('');
                        setTab('Schools & departments');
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
            <>
              <Surface
                title={selected || 'Schools & departments'}
                note="School profile and financial structure"
                action={
                  <button
                    className="sa-button"
                    onClick={() => {
                      const row = organisationRows.find((item) => item.id === school?.record_id);
                      if (row) edit(row, true, 'Schools & departments');
                      else addOrganisationRecord('Schools & departments', 'School');
                    }}
                  >
                    {selected ? 'Edit school' : 'Add school'}
                  </button>
                }
              >
                <div className="sa-metrics">
                  <div>
                    <small>Departments</small>
                    <strong>
                      {schools.find((s) => s.id === selected)?.departments.length || 0}
                    </strong>
                  </div>
                  <div>
                    <small>Cost centres</small>
                    <strong>
                      {records['Cost centres'].filter((r) => r.scope === selected).length}
                    </strong>
                  </div>
                  <div>
                    <small>Status</small>
                    <Badge>
                      {organisationRows.find(
                        (row) => row.kind === 'School' && row.scope === selected,
                      )?.status || 'Not configured'}
                    </Badge>
                  </div>
                </div>
                <details>
                  <summary>School profile</summary>
                  <div className="sa-profile">
                    <span>
                      School code
                      <b>{schools.find((school) => school.id === selected)?.code || '—'}</b>
                    </span>
                    <span>
                      Head of school
                      <b>
                        {organisationRows.find(
                          (row) => row.kind === 'School' && row.scope === selected,
                        )?.owner || 'Unassigned'}
                      </b>
                    </span>
                    <span>
                      Delivery address<b>{schools.find((s) => s.id === selected)?.address}</b>
                    </span>
                    {['Added by', 'Effective date', 'Phone number'].map((label, index) => {
                      const details = organisationRows.find(
                        (row) => row.kind === 'School' && row.scope === selected,
                      )?.details;
                      return (
                        <span key={label}>
                          {label}
                          <b>
                            {String(
                              details?.[['added_by', 'effective_from', 'phone'][index]] ||
                                'Not recorded',
                            )}
                          </b>
                        </span>
                      );
                    })}
                  </div>
                </details>
              </Surface>
              <Surface
                title="Departments"
                note="Each department connects an accountable owner to its funding."
                action={
                  <button
                    className="sa-button"
                    disabled={!school}
                    onClick={() => addOrganisationRecord('Schools & departments', 'Department')}
                  >
                    <LuPlus />
                    Add department
                  </button>
                }
              >
                <RecordTable
                  rows={organisationRows
                    .filter((row) => school?.departments.some((item) => item.id === row.id))
                    .map((row) => ({ ...row, scope: selected }))}
                  onEdit={(row) => edit(row, true, 'Schools & departments')}
                  onOpen={(row) => {
                    setSelectedDepartment((current) => (current === row.id ? '' : row.id));
                    setSelectedCentre('');
                  }}
                  expandedId={department?.id}
                  expandedContent={departmentFunding}
                  editLabel="Edit department"
                  readOnly={false}
                />
              </Surface>
            </>
          </div>
        </div>
      ) : tab === 'Approval matrix' ? (
        <WorkflowDesigner
          rows={filtered}
          onEdit={edit}
          onSimulate={() => chooseTab('Route simulator')}
        />
      ) : area === 'suppliers' ? (
        <SupplierGovernance
          key={tab + scope}
          tab={tab}
          scope={scope}
          onSave={(record) => edit(record, false)}
        />
      ) : tab === 'Notifications' ? (
        <NotificationTemplates onSave={(record) => edit(record, false)} />
      ) : tab === 'SAGE integration' ? (
        <Surface
          title="SAGE integration"
          note="Live financial integration will be connected in a later phase."
        >
          <Badge>Not connected</Badge>
        </Surface>
      ) : tab === 'Budget controls' ? (
        <BudgetControls key={scope} onSave={(record) => edit(record, false)} scope={scope} />
      ) : tab === 'Delegation' || tab === 'Escalation' ? (
        <ContinuityControls
          key={tab}
          tab={tab}
          scope={scope}
          onSave={(record) => edit(record, false)}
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
                  ['Allocation', scopedAllocation],
                  ['Budget lines', scopedLineTotal],
                  ['Unassigned allocation', scopedAllocation - scopedLineTotal],
                ].map(([label, value]) => (
                  <div key={label}>
                    <small>{label}</small>
                    <strong>{data.financial_year ? money(Number(value)) : '—'}</strong>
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
            <RecordTable
              rows={filtered}
              onEdit={edit}
              readOnly={readOnly}
              onManageItems={
                tab === 'Catalogue & categories'
                  ? (row) => setSelectedCatalogueCategory({ name: row.name, code: row.code || '' })
                  : undefined
              }
              itemCounts={catalogueItemCounts}
            />
            {tab === 'Catalogue & categories' && selectedCatalogueCategory && (
              <CatalogueItemsPanel
                key={selectedCatalogueCategory.name}
                category={selectedCatalogueCategory}
                onClose={() => setSelectedCatalogueCategory(null)}
                onItemCountChange={updateCatalogueItemCount}
              />
            )}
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
            onSubmit={async (event) => {
              event.preventDefault();
              const draft = {
                ...editing,
                name: editing.name.trim(),
                owner: editing.owner.trim(),
              };
              if (!draft.name || !draft.owner || (draft.id.includes(':') && !reason.trim())) return;
              const saved = await mutate(() =>
                adminConfigurationApi.saveChange(
                  {
                    tab: tab === 'Purchasing policies' ? 'Sourcing thresholds' : tab,
                    record: draft,
                    reason: reason.trim(),
                    effective,
                  },
                  editingChangeId,
                ),
              );
              if (!saved) return;
              setEditing(null);
              setNotice(
                'Configuration draft saved. Open Review changes to submit it for independent approval.',
              );
            }}
          >
            <div className="sa-section-heading">
              <div>
                <small className="sa-eyebrow">Configuration proposal</small>
                <h2>
                  {['Schools & departments', 'Cost centres', 'Budget lines'].includes(tab)
                    ? `${editing.id.includes(':') ? 'Edit' : 'Add'} ${editing.kind?.toLowerCase() || (tab === 'Cost centres' ? 'cost centre' : 'budget line')}`
                    : editing.name
                      ? 'Edit configuration'
                      : 'New configuration'}
                </h2>
              </div>
              <button type="button" aria-label="Close editor" onClick={() => setEditing(null)}>
                <LuX />
              </button>
            </div>
            <p>{tab} · Changes remain proposals until independently approved.</p>
            <ConfigurationStatus />
            {(editing.code !== undefined ||
              ['Schools & departments', 'Cost centres'].includes(tab)) && (
              <fieldset className="sa-form-grid sa-automatic-fields">
                <legend>Filled in automatically</legend>
                {['Schools & departments', 'Cost centres'].includes(tab) && (
                  <>
                    <label>
                      Added by
                      <input
                        readOnly
                        value={
                          editing.id.includes(':')
                            ? String(editing.details?.added_by || 'Not recorded')
                            : data.current_user_name ||
                              data.users.find((user) => user.id === data.current_user_id)?.name ||
                              'Not signed in'
                        }
                      />
                    </label>
                    <label>
                      Status after approval
                      <input
                        readOnly
                        value={
                          !effective
                            ? 'Choose an effective date'
                            : effective <=
                                (data.today ||
                                  new Date().toLocaleDateString('en-CA', {
                                    timeZone: 'Africa/Kampala',
                                  }))
                              ? 'Active'
                              : 'Inactive'
                        }
                      />
                    </label>
                  </>
                )}
                {editing.code !== undefined && (
                  <label>
                    Code
                    <input readOnly value={editing.code} />
                  </label>
                )}
                {tab === 'Schools & departments' && editing.kind === 'Department' && (
                  <label>
                    School
                    <input readOnly value={editing.scope} />
                  </label>
                )}
                {tab === 'Cost centres' && (
                  <>
                    <label>
                      School
                      <input readOnly value={editing.scope} />
                    </label>
                    <label>
                      Department
                      <input
                        readOnly
                        value={
                          data.records['Schools & departments'].find(
                            (row) => row.id === `department:${editing.details?.department_id}`,
                          )?.name || 'Department unavailable'
                        }
                      />
                    </label>
                  </>
                )}
                {tab === 'Budget lines' && (
                  <>
                    <label>
                      Budget allocation
                      <input
                        readOnly
                        value={
                          data.records['Cost centres'].find(
                            (row) => row.details?.allocation_id === editing.details?.allocation_id,
                          )?.name || `Allocation ${editing.details?.allocation_id ?? ''}`
                        }
                      />
                    </label>
                    <label>
                      Financial year
                      <input
                        readOnly
                        value={data.financial_year?.name || 'No financial year selected'}
                      />
                    </label>
                  </>
                )}
              </fieldset>
            )}
            <div className="sa-form-grid">
              <h3 className="sa-wide">Details to fill in</h3>
              <label>
                {tab === 'Schools & departments' ? `${editing.kind || 'Department'} name` : 'Name'}
                <input
                  autoFocus
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              {!['Schools & departments', 'Cost centres', 'Budget lines'].includes(tab) && (
                <label>
                  Scope
                  <select
                    value={editing.scope}
                    onChange={(e) => setEditing({ ...editing, scope: e.target.value })}
                  >
                    {['All schools', ...schools.map((school) => school.id)].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
              )}
              {!['Schools & departments', 'Cost centres'].includes(tab) && (
                <label>
                  Accountable owner
                  <input
                    required
                    disabled={[
                      'Schools & departments',
                      'Cost centres',
                      'Financial years',
                      'Budget lines',
                      'Sourcing thresholds',
                      'Purchasing policies',
                      'Catalogue & categories',
                      'Approval matrix',
                      'Notifications',
                      'Delegation',
                    ].includes(tab)}
                    value={editing.owner}
                    onChange={(e) => setEditing({ ...editing, owner: e.target.value })}
                  />
                </label>
              )}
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
                  {tab === 'Budget lines' ? 'Budget line amount (UGX)' : 'Budget allocation (UGX)'}
                  <input
                    type="number"
                    min={0}
                    value={editing.budget ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        budget: e.target.value ? Number(e.target.value) : null,
                        value: money(Number(e.target.value)),
                      })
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
              <WorkspaceFields tab={tab} record={editing} onChange={setEditing} />
              {![
                'Schools & departments',
                'Cost centres',
                'Financial years',
                'Budget lines',
              ].includes(tab) && (
                <label>
                  Record state
                  <select
                    value={editing.status === 'Inactive' ? 'Inactive' : 'Active'}
                    onChange={(event) => setEditing({ ...editing, status: event.target.value })}
                  >
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </label>
              )}
              {!['Cost centres', 'Budget lines'].includes(tab) && (
                <label className="sa-wide">
                  {tab === 'Schools & departments'
                    ? editing.kind === 'School'
                      ? 'Delivery address'
                      : 'Description'
                    : 'Control / configuration value'}
                  <textarea
                    value={editing.value}
                    onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                  />
                </label>
              )}
              {editing.id.includes(':') && (
                <label className="sa-wide">
                  Reason for change
                  <textarea
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Explain why this change is needed and its expected impact."
                  />
                </label>
              )}
            </div>
            <div className="sa-actions justify-end">
              <button type="button" className="sa-button" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={busy}>
                Save draft <LuArrowRight />
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

function WorkspaceFields({
  tab,
  record,
  onChange,
}: {
  tab: string;
  record: RecordItem;
  onChange: (record: RecordItem) => void;
}) {
  const { data } = useConfiguration();
  const details = record.details || {};
  const setDetail = (key: string, value: unknown) =>
    onChange({
      ...record,
      details: { ...details, [key]: value },
      ...(['owner_id', 'head_id', 'delegator_id'].includes(key)
        ? { owner: data.users.find((user) => user.id === Number(value))?.name || 'Unassigned' }
        : {}),
    });
  const select = (
    label: string,
    key: string,
    options: { id: string | number; name: string }[],
    required = true,
  ) => (
    <label>
      {label}
      <select
        required={required}
        value={String(details[key] ?? '')}
        onChange={(event) => setDetail(key, event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">{required ? 'Select an option' : 'Unassigned'}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
  const isRule = tab === 'Sourcing thresholds' || tab === 'Purchasing policies';
  const stages = (Array.isArray(details.stages) ? details.stages : []) as {
    name: string;
    order: number;
    approval_level: number | null;
    is_parallel: boolean;
    is_required: boolean;
  }[];
  return (
    <>
      {tab === 'Schools & departments' && (
        <>
          {record.kind === 'Department' && (
            <fieldset className="sa-wide">
              <legend>Also assign this department to other schools</legend>
              <p>The selected school is included automatically.</p>
              {data.schools
                .filter((school) => school.id !== record.scope)
                .map((school) => {
                  const campusId = Number(school.record_id.split(':')[1]);
                  const currentId = Number(
                    data.schools.find((item) => item.id === record.scope)?.record_id.split(':')[1],
                  );
                  const assigned = Array.isArray(details.campus_ids)
                    ? details.campus_ids.map(Number)
                    : [];
                  return (
                    <label key={school.id} className="sa-checkbox">
                      <input
                        type="checkbox"
                        checked={assigned.includes(campusId)}
                        onChange={(event) => {
                          const next = new Set(assigned);
                          if (currentId) next.add(currentId);
                          if (event.target.checked) next.add(campusId);
                          else next.delete(campusId);
                          setDetail('campus_ids', [...next]);
                        }}
                      />
                      {school.name}
                    </label>
                  );
                })}
            </fieldset>
          )}
          {select(
            record.kind === 'School' ? 'Head of school' : 'Department head',
            record.kind === 'School' ? 'owner_id' : 'head_id',
            data.users,
            false,
          )}
          {record.kind === 'School' && (
            <label>
              School phone number (optional)
              <input
                type="tel"
                value={String(details.phone || '')}
                onChange={(event) => setDetail('phone', event.target.value)}
              />
            </label>
          )}
        </>
      )}
      {tab === 'Cost centres' && (
        <>
          {select('Accountable user', 'owner_id', data.users, false)}
          {select(
            'Financial year',
            'financial_year_id',
            data.records['Financial years']
              .filter((year) => year.status !== 'Closed')
              .map((year) => ({ id: year.id.split(':')[1], name: year.name })),
            record.budget != null,
          )}
        </>
      )}
      {tab === 'Financial years' && (
        <>
          <label>
            Start date
            <input
              required
              type="date"
              value={String(details.start_date || '')}
              onChange={(event) => setDetail('start_date', event.target.value)}
            />
          </label>
          <label>
            End date
            <input
              required
              type="date"
              min={String(details.start_date || '')}
              value={String(details.end_date || '')}
              onChange={(event) => setDetail('end_date', event.target.value)}
            />
          </label>
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={details.is_closed === true}
              onChange={(event) => setDetail('is_closed', event.target.checked)}
            />
            Close financial year
          </label>
        </>
      )}
      {tab === 'Budget lines' && (
        <>
          <label>
            General ledger code
            <input
              value={String(details.gl_code || '')}
              onChange={(event) => setDetail('gl_code', event.target.value)}
            />
          </label>
          {record.budget === undefined && (
            <label>
              Budget line amount (UGX)
              <input
                required
                type="number"
                min={0}
                step="0.01"
                value={record.budget ?? ''}
                onChange={(event) => onChange({ ...record, budget: Number(event.target.value) })}
              />
            </label>
          )}
        </>
      )}
      {isRule && (
        <>
          {record.min === undefined && (
            <label>
              Minimum amount (UGX)
              <input
                required
                type="number"
                min={0}
                value={record.min ?? ''}
                onChange={(event) => onChange({ ...record, min: Number(event.target.value) })}
              />
            </label>
          )}
          <label>
            Sourcing method
            <select
              value={record.method || 'direct'}
              onChange={(event) => onChange({ ...record, method: event.target.value })}
            >
              {[
                ['direct', 'Direct procurement'],
                ['rfq', 'Request for quotation'],
                ['open_tender', 'Open tender'],
                ['restricted_tender', 'Restricted tender'],
                ['single_source', 'Single source'],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Minimum quotations
            <input
              required
              type="number"
              min={1}
              max={100}
              value={record.quotes ?? 1}
              onChange={(event) => onChange({ ...record, quotes: Number(event.target.value) })}
            />
          </label>
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={details.requires_board_approval === true}
              onChange={(event) => setDetail('requires_board_approval', event.target.checked)}
            />
            Require evaluation board approval
          </label>
        </>
      )}
      {tab === 'Catalogue & categories' && (
        <label>
          Category type
          <select
            value={String(details.type || 'goods')}
            onChange={(event) => setDetail('type', event.target.value)}
          >
            <option value="goods">Goods</option>
            <option value="services">Services</option>
          </select>
        </label>
      )}
      {tab === 'Approval matrix' && (
        <>
          <label>
            Requisition type
            <select
              value={String(details.requisition_type || 'any')}
              onChange={(event) => setDetail('requisition_type', event.target.value)}
            >
              <option value="any">Any</option>
              <option value="goods">Goods</option>
              <option value="services">Services</option>
            </select>
          </label>
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={details.is_emergency_path === true}
              onChange={(event) => setDetail('is_emergency_path', event.target.checked)}
            />
            Emergency route
          </label>
          <div className="sa-wide">
            <h3>Approval stages</h3>
            {stages.map((stage, index) => (
              <div className="sa-form-grid" key={index}>
                <label>
                  Stage {index + 1} name
                  <input
                    required
                    value={stage.name}
                    onChange={(event) =>
                      setDetail(
                        'stages',
                        stages.map((item, i) =>
                          i === index ? { ...item, name: event.target.value } : item,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Approval authority
                  <select
                    required
                    value={stage.approval_level || ''}
                    onChange={(event) =>
                      setDetail(
                        'stages',
                        stages.map((item, i) =>
                          i === index
                            ? { ...item, approval_level: Number(event.target.value) }
                            : item,
                        ),
                      )
                    }
                  >
                    <option value="">Select an approval level</option>
                    {data.approval_levels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name} · {level.role}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sa-checkbox">
                  <input
                    type="checkbox"
                    checked={stage.is_parallel}
                    onChange={(event) =>
                      setDetail(
                        'stages',
                        stages.map((item, i) =>
                          i === index ? { ...item, is_parallel: event.target.checked } : item,
                        ),
                      )
                    }
                  />
                  Parallel review
                </label>
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setDetail(
                      'stages',
                      stages
                        .filter((_, i) => i !== index)
                        .map((item, i) => ({ ...item, order: i + 1 })),
                    )
                  }
                >
                  Remove stage
                </button>
              </div>
            ))}
            <button
              type="button"
              className="sa-button"
              onClick={() =>
                setDetail('stages', [
                  ...stages,
                  {
                    name: '',
                    order: stages.length + 1,
                    approval_level: null,
                    is_parallel: false,
                    is_required: true,
                  },
                ])
              }
            >
              <LuPlus />
              Add stage
            </button>
          </div>
        </>
      )}
      {tab === 'Notifications' && (
        <>
          <label>
            Event
            <select
              required
              value={String(details.event || '')}
              onChange={(event) => setDetail('event', event.target.value)}
            >
              <option value="">Choose an event</option>
              {data.notification_events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Delivery channel
            <select
              value={String(details.channel || 'in_app')}
              onChange={(event) => setDetail('channel', event.target.value)}
            >
              <option value="in_app">In-app</option>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
            </select>
          </label>
          <label className="sa-wide">
            Subject
            <input
              value={String(details.subject || '')}
              onChange={(event) => setDetail('subject', event.target.value)}
            />
          </label>
        </>
      )}
      {tab === 'Delegation' && (
        <>
          {select('Delegating user', 'delegator_id', data.users)}
          {select('Covering user', 'delegate_id', data.users)}
          <label>
            Start date
            <input
              type="date"
              required
              value={String(details.start_date || '')}
              onChange={(event) => setDetail('start_date', event.target.value)}
            />
          </label>
          <label>
            End date
            <input
              type="date"
              required
              min={String(details.start_date || '')}
              value={String(details.end_date || '')}
              onChange={(event) => setDetail('end_date', event.target.value)}
            />
          </label>
        </>
      )}
      {tab === 'Escalation' && (
        <>
          {select(
            'Workflow route',
            'route_id',
            data.records['Approval matrix'].map((route) => ({
              id: route.id.split(':')[1],
              name: route.name,
            })),
            false,
          )}
          {select('Approval level', 'approval_level_id', data.approval_levels, false)}
          <label>
            Response deadline (hours)
            <input
              required
              type="number"
              min={1}
              max={720}
              value={record.deadline || 24}
              onChange={(event) => onChange({ ...record, deadline: Number(event.target.value) })}
            />
          </label>
        </>
      )}
      {tab === 'Approval levels' && (
        <label>
          Approval order
          <input
            type="number"
            min={1}
            required
            value={Number(details.order || 1)}
            onChange={(event) => setDetail('order', Number(event.target.value))}
          />
        </label>
      )}
      {tab === 'Notification delivery' && (
        <>
          <label>
            Event
            <select
              required
              value={String(details.event || '')}
              onChange={(event) => setDetail('event', event.target.value)}
            >
              <option value="">Select an event</option>
              {data.notification_events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name}
                </option>
              ))}
            </select>
          </label>
          {select(
            'Message template',
            'template_id',
            data.records['Notifications'].map((template) => ({
              id: template.id.split(':')[1],
              name: template.name,
            })),
          )}
        </>
      )}
    </>
  );
}

function ChangeReview({ audit, onEdit }: { audit: boolean; onEdit: (change: Change) => void }) {
  const { data, busy, mutate } = useConfiguration();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('All changes');
  return (
    <Surface
      title={audit ? 'Audit trail' : 'Change requests'}
      note={
        audit
          ? 'Recorded actions from the configuration audit log.'
          : data.open_access
            ? 'Temporary access mode: proposals and approvals use the current PMS user.'
            : 'Drafts are stored on the server. An independent administrator must approve activation.'
      }
    >
      {audit ? (
        data.audit.map((log) => (
          <div className="sa-change" key={log.id}>
            <LuFileText />
            <div>
              <h3>{log.name || log.action}</h3>
              <p>
                {log.actor} · {log.details}
              </p>
              <small>
                {new Date(log.date).toLocaleString('en-UG', { timeZone: 'Africa/Kampala' })}
              </small>
            </div>
            <Badge>{log.action}</Badge>
          </div>
        ))
      ) : (
        <>
          <div className="sa-toolbar">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              {['All changes', 'Draft', 'Pending review', 'Approved', 'Rejected'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <small>{data.changes.length} proposals</small>
          </div>
          {data.changes
            .filter((change) => status === 'All changes' || change.status === status)
            .map((change) => (
              <div className="sa-change" key={change.id}>
                <LuFileText />
                <div>
                  <h3>{change.record.name}</h3>
                  <p>
                    {change.tab} · {change.reason}
                  </p>
                  <small>
                    Proposed by {change.proposed_by_name || 'Unknown user'} · Effective{' '}
                    {change.effective} · {change.record.scope}
                  </small>
                  {change.review_note && <p>Review: {change.review_note}</p>}
                  <details className="mt-3">
                    <summary>Inspect proposed configuration</summary>
                    <pre className="mt-3 max-w-full overflow-x-auto whitespace-pre-wrap text-[10px]">
                      {JSON.stringify(change.record, null, 2)}
                    </pre>
                  </details>
                </div>
                <Badge>{change.status}</Badge>
                {change.status === 'Draft' && change.proposed_by === data.current_user_id && (
                  <div className="sa-actions">
                    <button className="sa-button" disabled={busy} onClick={() => onEdit(change)}>
                      Edit draft
                    </button>
                    <button
                      className="primary-button"
                      disabled={busy}
                      onClick={() =>
                        void mutate(() => adminConfigurationApi.reviewChange(change.id, 'submit'))
                      }
                    >
                      Submit for review
                    </button>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        void mutate(() => adminConfigurationApi.discardChange(change.id))
                      }
                    >
                      Discard draft
                    </button>
                  </div>
                )}
                {change.status === 'Pending review' &&
                  (data.open_access || change.proposed_by !== data.current_user_id) &&
                  data.current_user_id !== null && (
                    <div className="sa-rail">
                      <label className="sa-field">
                        Review note
                        <input
                          value={notes[change.id] || ''}
                          onChange={(event) =>
                            setNotes({ ...notes, [change.id]: event.target.value })
                          }
                        />
                      </label>
                      <div className="sa-actions">
                        <button
                          className="primary-button"
                          disabled={busy}
                          onClick={() =>
                            void mutate(() =>
                              adminConfigurationApi.reviewChange(
                                change.id,
                                'approve',
                                notes[change.id],
                              ),
                            )
                          }
                        >
                          Approve & apply
                        </button>
                        <button
                          className="sa-button"
                          disabled={busy || !notes[change.id]?.trim()}
                          onClick={() =>
                            void mutate(() =>
                              adminConfigurationApi.reviewChange(
                                change.id,
                                'reject',
                                notes[change.id],
                              ),
                            )
                          }
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            ))}
        </>
      )}
      {!(audit ? data.audit.length : data.changes.length) && (
        <div className="sa-empty">
          <LuLayers size={30} />
          <h3>{audit ? 'No configuration audit events yet' : 'No configuration changes yet'}</h3>
          <p>Saved proposals and their review history will appear here.</p>
        </div>
      )}
    </Surface>
  );
}

function RecordTable({
  rows,
  onEdit,
  readOnly,
  onManageItems,
  itemCounts,
  onOpen,
  expandedId,
  expandedContent,
  editLabel = 'Edit',
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  readOnly: boolean;
  onManageItems?: (row: RecordItem) => void;
  itemCounts?: Record<string, number>;
  onOpen?: (row: RecordItem) => void;
  expandedId?: string;
  expandedContent?: ReactNode;
  editLabel?: string;
}) {
  return (
    <div className={`sa-table-wrap ${onOpen ? 'sa-expandable-records' : ''}`}>
      <table className={onOpen ? 'sa-expandable-table' : undefined}>
        <thead>
          <tr>
            <th>{onOpen ? 'Department' : 'Configuration'}</th>
            <th>{onOpen ? 'School / head' : 'Scope / owner'}</th>
            <th>{onOpen ? 'Description' : 'Control / value'}</th>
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
            <Fragment key={row.id}>
              <tr>
                <td data-label="Department">
                  {onOpen ? (
                    <button
                      className="text-button"
                      aria-expanded={expandedId === row.id}
                      aria-controls={`details-${row.id}`}
                      onClick={() => onOpen(row)}
                    >
                      {expandedId === row.id ? <LuChevronDown /> : <LuChevronRight />} {row.name}
                    </button>
                  ) : (
                    <b>{row.name}</b>
                  )}
                  {row.code && <small>{row.code}</small>}
                </td>
                <td data-label="School / owner">
                  {row.scope}
                  <small>{row.owner}</small>
                </td>
                <td data-label="Description">
                  {row.value}
                  {row.details?.effective_from ? (
                    <small className="block">
                      Effective date: {String(row.details.effective_from)}
                    </small>
                  ) : null}
                  {row.details?.added_by ? (
                    <small className="block">Added by: {String(row.details.added_by)}</small>
                  ) : null}
                </td>
                <td data-label="Status">
                  <Badge>{row.status}</Badge>
                </td>
                {!readOnly && (
                  <td>
                    {onManageItems && row.id.startsWith('category:') && (
                      <>
                        <button
                          className="text-button"
                          onClick={() => onManageItems(row)}
                          type="button"
                        >
                          Manage items
                        </button>
                        {itemCounts && row.name in itemCounts && (
                          <small>{itemCounts[row.name]} active items</small>
                        )}
                      </>
                    )}
                    <button className="text-button" onClick={() => onEdit(row)}>
                      {editLabel} <LuArrowUpRight />
                    </button>
                  </td>
                )}
              </tr>
              {expandedId === row.id && expandedContent && (
                <tr className="sa-expanded-row">
                  <td colSpan={readOnly ? 4 : 5}>
                    <div id={`details-${row.id}`} className="sa-department-details">
                      {expandedContent}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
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
  const { data } = useConfiguration();
  const saved = data.records['Budget controls'].find((record) => record.scope === scope);
  const savedDetails = saved?.details || {};
  const [warning, setWarning] = useState(Number(savedDetails.warning ?? 80));
  const [reserve, setReserve] = useState(savedDetails.reserveAtSubmission !== false);
  const [block, setBlock] = useState(savedDetails.blockInsufficient !== false);
  const [release, setRelease] = useState(savedDetails.releaseOnCancellation !== false);
  const [independent, setIndependent] = useState(savedDetails.independentTransfer !== false);
  const [authority, setAuthority] = useState(
    String(savedDetails.exceptionAuthority || 'Budget Holder + Finance → CFO'),
  );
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
            <select value={authority} onChange={(event) => setAuthority(event.target.value)}>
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
              id: saved?.id || crypto.randomUUID(),
              name: 'Budget protection policy',
              scope,
              owner: 'Finance',
              status: 'Draft',
              details: {
                warning,
                exceptionAuthority: authority,
                reserveAtSubmission: reserve,
                blockInsufficient: block,
                releaseOnCancellation: release,
                independentTransfer: independent,
              },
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
  const { data } = useConfiguration();
  const delegation = tab === 'Delegation';
  const existing = data.records[tab][0];
  const [record, setRecord] = useState<RecordItem>(() =>
    structuredClone(
      existing || {
        id: crypto.randomUUID(),
        name: '',
        scope,
        owner: 'Unassigned',
        value: '',
        status: 'Draft',
        details: {},
        deadline: 24,
      },
    ),
  );
  const details = record.details || {};
  const setDetail = (key: string, value: unknown) =>
    setRecord({ ...record, details: { ...details, [key]: value } });
  return (
    <div className="sa-content-grid">
      <Surface
        title={delegation ? 'Scoped delegation' : 'Escalation & response'}
        note={
          delegation
            ? 'Assign cover to existing eligible users for a defined period.'
            : 'Configure response deadlines against existing routes and approval levels.'
        }
        action={<Badge>{existing ? existing.status : 'New proposal'}</Badge>}
      >
        <div className="sa-form-grid">
          <label>
            Name
            <input
              value={record.name}
              onChange={(event) => setRecord({ ...record, name: event.target.value })}
            />
          </label>
          {delegation ? (
            <>
              <label>
                Delegating user
                <select
                  value={String(details.delegator_id || '')}
                  onChange={(event) => {
                    const user = data.users.find((user) => user.id === Number(event.target.value));
                    setRecord({
                      ...record,
                      owner: user?.name || 'Unassigned',
                      details: { ...details, delegator_id: user?.id },
                    });
                  }}
                >
                  <option value="">Select a user</option>
                  {data.users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Covering user
                <select
                  value={String(details.delegate_id || '')}
                  onChange={(event) => setDetail('delegate_id', Number(event.target.value))}
                >
                  <option value="">Select a user</option>
                  {data.users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Start date
                <input
                  type="date"
                  value={String(details.start_date || '')}
                  onChange={(event) => setDetail('start_date', event.target.value)}
                />
              </label>
              <label>
                End date
                <input
                  type="date"
                  min={String(details.start_date || '')}
                  value={String(details.end_date || '')}
                  onChange={(event) => setDetail('end_date', event.target.value)}
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Escalate to role
                <input
                  value={record.owner}
                  onChange={(event) => setRecord({ ...record, owner: event.target.value })}
                />
              </label>
              <label>
                Workflow route
                <select
                  value={String(details.route_id || '')}
                  onChange={(event) =>
                    setDetail('route_id', event.target.value ? Number(event.target.value) : null)
                  }
                >
                  <option value="">All routes</option>
                  {data.records['Approval matrix'].map((route) => (
                    <option key={route.id} value={route.id.split(':')[1]}>
                      {route.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Approval level
                <select
                  value={String(details.approval_level_id || '')}
                  onChange={(event) =>
                    setDetail(
                      'approval_level_id',
                      event.target.value ? Number(event.target.value) : null,
                    )
                  }
                >
                  <option value="">All levels</option>
                  {data.approval_levels.map((level) => (
                    <option key={level.id} value={level.id}>
                      {level.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Response deadline (hours)
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={record.deadline || 24}
                  onChange={(event) =>
                    setRecord({ ...record, deadline: Number(event.target.value) })
                  }
                />
              </label>
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={details.notify_delegator !== false}
                  onChange={(event) => setDetail('notify_delegator', event.target.checked)}
                />
                Notify delegator
              </label>
            </>
          )}
          <label className="sa-wide">
            Control / justification
            <textarea
              value={record.value}
              onChange={(event) => setRecord({ ...record, value: event.target.value })}
            />
          </label>
        </div>
        <button
          className="primary-button"
          disabled={
            !record.name.trim() ||
            !record.value.trim() ||
            (delegation &&
              (!details.delegator_id ||
                !details.delegate_id ||
                details.delegator_id === details.delegate_id ||
                !details.start_date ||
                !details.end_date))
          }
          onClick={() => onSave(record)}
        >
          Review proposal <LuArrowRight />
        </button>
        <div className="sa-divider" />
        <RecordTable rows={data.records[tab]} onEdit={setRecord} readOnly={false} />
      </Surface>
      <aside className="sa-rail">
        <Surface title="Continuity safeguards">
          <ul className="sa-checklist">
            <li>Use existing active identities</li>
            <li>Keep the configured scope</li>
            <li>Prevent self delegation</li>
            <li>Review start and end dates</li>
            <li>Record each configuration decision</li>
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
  onSelect,
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  onCreate: () => void;
  onSelect?: (row: RecordItem) => void;
}) {
  const {
    data: { financial_year },
  } = useConfiguration();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(rows[0]?.id || '');
  const visible = rows.filter((row) =>
    `${row.name} ${row.code} ${row.owner}`.toLowerCase().includes(query.toLowerCase()),
  );
  const current = rows.find((row) => row.id === selectedId) || rows[0];
  const allocation = rows.reduce((sum, row) => sum + (row.budget || 0), 0);
  const committed = rows.some((row) => row.reserved == null)
    ? null
    : rows.reduce((sum, row) => sum + (row.reserved || 0), 0);
  const spent = rows.some((row) => row.spent == null)
    ? null
    : rows.reduce((sum, row) => sum + (row.spent || 0), 0);
  return (
    <>
      <div className="sa-metrics sa-four-metrics">
        {[
          ['Allocated', allocation],
          ['Reserved', committed],
          ['Spent', spent],
          ['Available', committed == null || spent == null ? null : allocation - committed - spent],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value == null ? '—' : money(Number(value))}</strong>
            <small>{financial_year?.name || 'No current financial year'} · Current scope</small>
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
                      <button
                        className="text-left"
                        onClick={() => {
                          setSelectedId(row.id);
                          onSelect?.(row);
                        }}
                      >
                        <b>{row.name}</b>
                        <small>{row.code}</small>
                      </button>
                    </td>
                    <td>
                      {row.scope}
                      <small>{row.owner}</small>
                    </td>
                    <td>
                      {balance(row.budget)}
                      <small>
                        Available{' '}
                        {row.budget == null || row.reserved == null || row.spent == null
                          ? '—'
                          : money(row.budget - row.reserved - row.spent)}
                      </small>
                    </td>
                    <td>
                      {row.reserved == null || row.spent == null ? (
                        <small>No expenditure feed</small>
                      ) : (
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
                      )}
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
                    Allocation<b>{balance(current.budget)}</b>
                  </span>
                  <span>
                    Funds available
                    <b>
                      {current.budget == null || current.reserved == null || current.spent == null
                        ? '—'
                        : money(current.budget - current.reserved - current.spent)}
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

function SupplierGovernance({
  tab,
  scope,
  onSave,
}: {
  tab: string;
  scope: string;
  onSave: (row: RecordItem) => void;
}) {
  const { data } = useConfiguration();
  const saved = data.records[tab].find((record) => record.scope === scope);
  const [policy, setPolicy] = useState(() => ({
    ...structuredClone(supplierPolicy),
    ...saved?.details,
    scope,
  }));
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
      ? `Minimum score ${policy.scorePass}% · ${policy.reviewFrequency} review`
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
              <select
                value={policy.reviewFrequency}
                onChange={(event) => setPolicy({ ...policy, reviewFrequency: event.target.value })}
              >
                <option>Quarterly</option>
                <option>Every six months</option>
                <option>Annually</option>
              </select>
            </label>
            <label className="sa-wide">
              Remediation response
              <textarea
                value={policy.remediation}
                onChange={(event) => setPolicy({ ...policy, remediation: event.target.value })}
              />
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
              ].map((label, index) => (
                <label key={label} className="sa-control-card sa-checkbox">
                  <input
                    type="checkbox"
                    checked={policy.safeguards[index]}
                    onChange={(event) =>
                      setPolicy({
                        ...policy,
                        safeguards: policy.safeguards.map((value, i) =>
                          i === index ? event.target.checked : value,
                        ),
                      })
                    }
                  />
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
                <select
                  value={policy.competitionMethod}
                  onChange={(event) =>
                    setPolicy({ ...policy, competitionMethod: event.target.value })
                  }
                >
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
              id: saved?.id || crypto.randomUUID(),
              name: title,
              scope: policy.scope,
              owner: policy.owner,
              value,
              details: policy,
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
  const { data } = useConfiguration();
  const templates = data.records['Notifications'];
  const blank = (): RecordItem => ({
    id: crypto.randomUUID(),
    name: '',
    scope: 'All schools',
    owner: 'System Administrator',
    value: '',
    status: 'Draft',
    details: { event: '', channel: 'in_app', subject: '', body: '' },
  });
  const [draft, setDraft] = useState<RecordItem>(() => structuredClone(templates[0] || blank()));
  const [query, setQuery] = useState('');
  const [view, setView] = useState('Templates');
  const [contextText, setContextText] = useState('{}');
  const [preview, setPreview] = useState<{
    subject: string;
    body: string;
    missing: string[];
  } | null>(null);
  const [tests, setTests] = useState<{ id: string; subject: string; body: string }[]>([]);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const details = draft.details || {};
  const subject = String(details.subject || '');
  const body = String(details.body ?? draft.value);
  const setDetail = (key: string, value: string) =>
    setDraft({
      ...draft,
      details: { ...details, [key]: value },
      ...(key === 'body' ? { value } : {}),
    });
  async function loadTests() {
    try {
      setTests(await adminConfigurationApi.loadNotificationTests());
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load sent tests.');
    }
  }
  async function renderPreview(send: boolean) {
    setRunning(true);
    setError('');
    try {
      const context: unknown = JSON.parse(contextText);
      if (
        !context ||
        typeof context !== 'object' ||
        Array.isArray(context) ||
        Object.values(context).some((value) => typeof value !== 'string')
      )
        throw new Error('Preview context must be a JSON object containing text values.');
      const result = await adminConfigurationApi.previewNotification(
        subject,
        body,
        context as Record<string, string>,
        send,
      );
      setPreview(result);
      if (send) {
        await loadTests();
        setView('Sent tests');
        notifyNotificationsChanged();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to render the message.');
    } finally {
      setRunning(false);
    }
  }
  return (
    <>
      <div className="sa-subareas">
        <button aria-pressed={view === 'Templates'} onClick={() => setView('Templates')}>
          Templates
        </button>
        <button
          aria-pressed={view === 'Sent tests'}
          onClick={() => {
            setView('Sent tests');
            void loadTests();
          }}
        >
          Sent tests
        </button>
      </div>
      {error && (
        <p role="alert" className="api-error">
          {error}
        </p>
      )}
      {view === 'Sent tests' ? (
        <Surface
          title="Notification tests"
          note="In-app tests delivered only to the current PMS user."
        >
          {tests.length ? (
            tests.map((test) => (
              <div className="sa-change" key={test.id}>
                <LuFileText />
                <div>
                  <h3>{test.subject}</h3>
                  <p className="whitespace-pre-line">{test.body}</p>
                </div>
                <Badge>In-app</Badge>
              </div>
            ))
          ) : (
            <div className="sa-empty">
              <p>No test notifications have been sent.</p>
            </div>
          )}
        </Surface>
      ) : (
        <div className="sa-designer-grid">
          <Surface
            title="Notification templates"
            note={String(templates.length) + ' saved templates'}
            action={
              <button
                className="sa-button"
                onClick={() => {
                  setDraft(blank());
                  setPreview(null);
                }}
              >
                New template
              </button>
            }
          >
            <label className="sa-search mb-4">
              <LuSearch />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search templates…"
                aria-label="Search notification templates"
              />
            </label>
            <div className="sa-event-list">
              {templates
                .filter((template) => template.name.toLowerCase().includes(query.toLowerCase()))
                .map((template) => (
                  <button
                    key={template.id}
                    aria-pressed={draft.id === template.id}
                    onClick={() => {
                      setDraft(structuredClone(template));
                      setPreview(null);
                    }}
                  >
                    <small>{String(template.details?.event || '')}</small>
                    <b>{template.name}</b>
                    <span>{String(template.details?.channel || '')}</span>
                  </button>
                ))}
            </div>
          </Surface>
          <Surface
            title={draft.name || 'New notification template'}
            note="Store the event, delivery channel and message template."
          >
            <div className="sa-form-grid">
              <label className="sa-wide">
                Template name
                <input
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </label>
              <WorkspaceFields tab="Notifications" record={draft} onChange={setDraft} />
              <label className="sa-wide">
                Message body
                <textarea
                  className="min-h-64!"
                  value={body}
                  onChange={(event) => setDetail('body', event.target.value)}
                />
              </label>
            </div>
            <button
              className="primary-button"
              disabled={!draft.name.trim() || !body.trim() || !details.event}
              onClick={() => onSave({ ...draft, value: body })}
            >
              Review template proposal <LuArrowRight />
            </button>
          </Surface>
          <Surface
            title="Message preview"
            note="Preview on the server using explicit event context."
          >
            <label className="sa-field">
              Placeholder values (JSON)
              <textarea
                className="min-h-32 rounded-lg border border-line bg-surface p-3"
                value={contextText}
                onChange={(event) => setContextText(event.target.value)}
                placeholder='{"recipient_name": "Your name"}'
              />
            </label>
            <button
              className="sa-button mt-4 w-full"
              disabled={running || !body.trim()}
              onClick={() => void renderPreview(false)}
            >
              Render preview
            </button>
            {preview && (
              <div className="sa-message-preview mt-4">
                <h3>{preview.subject}</h3>
                <p className="whitespace-pre-line">{preview.body}</p>
                {preview.missing.length > 0 && (
                  <p className="api-error">Missing context: {preview.missing.join(', ')}</p>
                )}
              </div>
            )}
            <button
              className="primary-button mt-4 w-full"
              disabled={running || !body.trim() || data.current_user_id === null}
              onClick={() => void renderPreview(true)}
            >
              Send in-app test to me <LuArrowRight />
            </button>
            <p>
              In-app tests do not send email or SMS. External delivery uses the server's configured
              provider.
            </p>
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
  const {
    data: { records },
  } = useConfiguration();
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
    (r) => r.status === 'Active' && amount >= (r.min || 0) && (r.max == null || amount < r.max),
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
                policy?.name || 'No matching active sourcing policy',
                policy?.method || 'Configure a sourcing method',
              ].map((step, index) => (
                <div key={step}>
                  <span>{index + 1}</span>
                  <div>
                    <b>{step}</b>
                    <small>
                      {index === 0
                        ? `${policy?.quotes || 0} quotation(s) required`
                        : 'Connected control'}
                    </small>
                  </div>
                </div>
              ))}
            </div>
            <p>
              These are active database rules. Use the route simulator to check the full approval
              path.
            </p>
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
  const { data } = useConfiguration();
  const [routeId, setRouteId] = useState(rows[0]?.id || '');
  const [selectedStage, setSelectedStage] = useState(0);
  const route = rows.find((row) => row.id === routeId) || rows[0];
  const stages = (route?.details?.stages || []) as {
    name: string;
    order: number;
    approval_level: number | null;
    is_parallel: boolean;
    is_required: boolean;
  }[];
  const stage = stages[selectedStage];
  const level = data.approval_levels.find((level) => level.id === stage?.approval_level);
  return (
    <div className="sa-designer-grid">
      <Surface
        title="Approval routes"
        note="Existing configured workflow routes"
        action={
          <button
            className="sa-button"
            onClick={() =>
              onEdit({
                id: crypto.randomUUID(),
                name: '',
                code: '',
                scope: 'All schools',
                owner: 'System Administrator',
                value: '',
                status: 'Draft',
                details: { requisition_type: 'any', is_emergency_path: false, stages: [] },
              })
            }
          >
            <LuPlus />
            New route
          </button>
        }
      >
        <div className="sa-route-list">
          {rows.map((row) => (
            <button
              key={row.id}
              aria-pressed={route?.id === row.id}
              onClick={() => {
                setRouteId(row.id);
                setSelectedStage(0);
              }}
            >
              <LuGitBranch />
              <h3>{row.name}</h3>
              <small>{row.code}</small>
              <Badge>{row.status}</Badge>
            </button>
          ))}
        </div>
        {!rows.length && <p>No routes are configured. Create approval levels, then add a route.</p>}
      </Surface>
      <Surface
        title={route?.name || 'Approval designer'}
        note="Stages are loaded from the selected route."
        action={
          <button className="sa-button" onClick={onSimulate}>
            Test route <LuArrowRight />
          </button>
        }
      >
        <div className="sa-route-canvas">
          {stages.map((stage, index) => (
            <div key={stage.order}>
              <button
                aria-pressed={selectedStage === index}
                onClick={() => setSelectedStage(index)}
              >
                <span className="sa-symbol">
                  <LuGitBranch />
                </span>
                <div>
                  <small>Stage {stage.order}</small>
                  <h3>{stage.name}</h3>
                  <p>
                    {stage.is_parallel ? 'Parallel' : 'Sequential'} ·{' '}
                    {stage.is_required ? 'Required' : 'Optional'}
                  </p>
                </div>
                <LuChevronRight />
              </button>
              {index < stages.length - 1 && <span className="sa-connector" />}
            </div>
          ))}
        </div>
        {!stages.length && (
          <div className="sa-empty">
            <LuGitBranch size={30} />
            <p>No stages have been configured for this route.</p>
          </div>
        )}
      </Surface>
      <Surface title="Stage configuration" note={stage?.name || 'Select an approval stage'}>
        <div className="sa-profile">
          <span>
            Approval authority<b>{level ? level.name + ' · ' + level.role : 'Unassigned'}</b>
          </span>
          <span>
            Mode<b>{stage?.is_parallel ? 'Parallel' : 'Sequential'}</b>
          </span>
          <span>
            Requisition type<b>{String(route?.details?.requisition_type || 'Any')}</b>
          </span>
          <span>
            Emergency route<b>{route?.details?.is_emergency_path ? 'Yes' : 'No'}</b>
          </span>
        </div>
        <button
          className="primary-button w-full"
          disabled={!route}
          onClick={() => route && onEdit(route)}
        >
          Edit route proposal
        </button>
      </Surface>
    </div>
  );
}
function RouteSimulator() {
  const { data } = useConfiguration();
  const [amount, setAmount] = useState(1);
  const [budget, setBudget] = useState(0);
  const [centreId, setCentreId] = useState('');
  const [type, setType] = useState('goods');
  const [eligible, setEligible] = useState(true);
  const [emergency, setEmergency] = useState(false);
  const [result, setResult] = useState<RouteSimulationResult | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  return (
    <div className="sa-content-grid">
      <Surface
        title="Route simulator"
        note="Trace the active sourcing policy and configured approval route without changing a requisition."
      >
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setRunning(true);
            setError('');
            setResult(null);
            try {
              setResult(
                await adminConfigurationApi.simulate({
                  amount,
                  available: budget,
                  eligible,
                  emergency,
                  requisition_type: type,
                  scope: 'All schools',
                  ...(centreId
                    ? {
                        cost_center_id: Number(centreId),
                        financial_year_id: data.financial_year?.id,
                      }
                    : {}),
                }),
              );
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : 'Simulation failed.');
            } finally {
              setRunning(false);
            }
          }}
        >
          <div className="sa-form-grid">
            <label>
              Purchase amount (UGX)
              <input
                type="number"
                required
                min={0.01}
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(Number(event.target.value))}
              />
            </label>
            <label>
              Requisition type
              <select value={type} onChange={(event) => setType(event.target.value)}>
                <option value="goods">Goods</option>
                <option value="services">Services</option>
              </select>
            </label>
            <label>
              Cost centre allocation
              <select value={centreId} onChange={(event) => setCentreId(event.target.value)}>
                <option value="">Use a scenario budget</option>
                {data.records['Cost centres']
                  .filter((row) => row.details?.allocation_id)
                  .map((row) => (
                    <option key={row.id} value={row.id.split(':')[1]}>
                      {row.name}
                    </option>
                  ))}
              </select>
            </label>
            {!centreId && (
              <label>
                Scenario budget (UGX)
                <input
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  value={budget}
                  onChange={(event) => setBudget(Number(event.target.value))}
                />
              </label>
            )}
            <label className="sa-checkbox">
              <input
                type="checkbox"
                checked={eligible}
                onChange={(event) => setEligible(event.target.checked)}
              />
              Eligible Budget Holder scenario
            </label>
            <label className="sa-checkbox">
              <input
                type="checkbox"
                checked={emergency}
                onChange={(event) => setEmergency(event.target.checked)}
              />
              Emergency purchase
            </label>
          </div>
          {error && (
            <p role="alert" className="api-error">
              {error}
            </p>
          )}
          <button className="primary-button mt-5" type="submit" disabled={running}>
            {running ? 'Resolving route…' : 'Run simulation'} <LuArrowRight />
          </button>
        </form>
      </Surface>
      <Surface title="Simulation result" note="Database decision trace">
        <div aria-live="polite">
          {result ? (
            <>
              <Badge>{result.blocked ? 'Blocked' : 'Route resolved'}</Badge>
              <p className="my-4">{result.reason}</p>
              <div className="sa-trace">
                {result.steps.map((step, index) => (
                  <div key={index}>
                    <span>{index + 1}</span>
                    <b>{step}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="sa-empty">
              <LuGitBranch size={30} />
              <p>Enter a scenario and run the simulation.</p>
            </div>
          )}
        </div>
      </Surface>
    </div>
  );
}
