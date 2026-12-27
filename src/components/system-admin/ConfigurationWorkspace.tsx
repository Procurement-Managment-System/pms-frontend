import { useCurrentTime } from '../../hooks/useCurrentTime.ts';
import { CampusAndSectionSettings, campusDirectoryEndpoint, type CampusFilter, type CampusOption } from './CampusAndSectionSettings.tsx';
import { ShopDirectory } from './ShopDirectory.tsx';
import { SharedDepartmentsDirectory } from './SharedDepartmentsDirectory.tsx';
import { useOrganisationPagination } from './useOrganisationPagination.ts';
import { Pagination } from '../../design-system/data/Pagination.tsx';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { DashboardStats } from '../admin-dashboard/DashboardStats.tsx';
import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBuilding2,
  LuChevronDown,
  LuChevronRight,
  LuDownload,
  LuEye,
  LuFileText,
  LuLayers,
  LuPencil,
  LuTrash2,
  LuPlus,
  LuShield,
  LuUsers,
  LuX,
} from 'react-icons/lu';
import {
  referenceSections,
  procurementSteps,
  configurationTabLabel,
} from '../../data/system-admin/reference.ts';
import {
  adminConfigurationApi,
  systemSettingsApi,
  type AdminWorkspace,
  type AdminWorkspaceRecord as RecordItem,
  type AdminConfigurationChange as Change,
  type RouteSimulationResult,
} from '../../api/settings/systemSettings.ts';
import { retentionYearsFromRecord } from '../../api/configuration/archive.ts';
import { CatalogueManagement } from './CatalogueManagement.tsx';
import { SupplierPerformancePanel } from './SupplierPerformancePanel.tsx';
import { configurationPageAreas as pageAreas } from '../../data/system-admin/navigation.ts';
import { notifyNotificationsChanged } from '../../api/activity/notifications.ts';
import type { Navigate } from '../../types';
import './workspace.css';
import { formatDateTime, formatMoney } from '../../lib/format/index.ts';
import { DataTable, Input, PageHeader, Tabs, type DataTableColumn } from '../../design-system/index.ts';
import { Button, Dialog, IconButton, InlineAlert, SearchInput, Textarea, SearchableSelect } from '../../design-system/ui/index.ts';
import { ConfigurationContext, useConfiguration } from './useConfiguration.ts';

/** Catalogue categories carry no scope, effective date or school limits. */
const CATALOGUE_TAB = 'Catalogue & categories';

type Area = (typeof referenceSections)[number]['id'];
const normalizeArea = (area: Area | 'workflows' | 'suppliers'): Area =>
  area === 'workflows' || area === 'suppliers' ? 'policies' : area;
const normalizeTab = (tab?: string) =>
  tab === 'Purchase steps' || tab === 'Route simulator' ? 'Purchase rules' : tab;
const areaPages: Record<Area, string> = {
  organisation: 'Organisations',
  budgets: 'Budget setup',
  policies: 'Procurement configuration',
  services: 'System settings',
  changes: 'Support & activity',
  access: 'Users & Permissions',
};
const balance = (value: number | null | undefined) => (value == null ? '—' : formatMoney(value));
const emptyWorkspace: AdminWorkspace = {
  records: Object.fromEntries(
    [
      ...referenceSections.flatMap((section) => [...section.tabs]),
      ...procurementSteps.flatMap((step) => step.groups.map((group) => group.tab)),
      'Cost centres',
      'Budget lines',
      'Reviewer category options',
    ].map((tab) => [tab, []]),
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
  useEffect(() => {
    if (!enabled) return;
    const refreshAfterExternalChange = (event: Event) => {
      const detail = (event as CustomEvent<{ path?: string; source?: string }>).detail;
      if (
        detail?.path === '/api/configuration/workspace/' &&
        detail.source !== 'configuration-provider'
      ) {
        reload();
      }
    };
    window.addEventListener('greenhill:records-changed', refreshAfterExternalChange);
    return () =>
      window.removeEventListener('greenhill:records-changed', refreshAfterExternalChange);
  }, [enabled, reload]);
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
          detail: {
            path: '/api/configuration/workspace/',
            source: 'configuration-provider',
          },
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
      <button type="button" className="sa-button" onClick={reload}>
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
function suggestedConfigurationCode(kind: string) {
  const prefixes: Record<string, string> = {
    school: 'SCH',
    department: 'DEP',
    costcenter: 'CC',
    budgetline: 'BL',
    procurement: 'PROC',
    category: 'CAT',
    route: 'ROUTE',
    holding: 'HOLD',
    service: 'SERV',
  };
  const prefix = prefixes[kind] || kind.slice(0, 4).toUpperCase();
  const suffix = crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
  return `${prefix}-${suffix}`;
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
  count,
  children,
  action,
}: {
  title?: string;
  note?: string;
  count?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="sa-surface">
      {(title || note || action) && (
        <div className="sa-section-heading">
          <div>
            {title && (
              <div className="sa-surface-title">
                <h2>{title}</h2>
                {count}
              </div>
            )}
            {note && <p>{note}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function ConfigurationStats({
  configuredRoles,
  presentation = 'legacy',
}: {
  configuredRoles: number;
  presentation?: 'legacy' | 'reference';
}) {
  const {
    data: { summary },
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
      label: 'Configured roles',
      value: configuredRoles,
      note: 'Roles available for user assignment',
      icon: LuUsers,
      color: 'green',
    },
    {
      label: 'Draft configurations',
      value: loading || error ? '—' : summary.drafts,
      note: 'Proposals awaiting submission',
      icon: LuFileText,
      color: 'yellow',
    },
    {
      label: 'Pending review',
      value: loading || error ? '—' : summary.pending_review,
      note: 'Proposals queued for review',
      icon: LuShield,
      color: 'lavender',
    },
  ];
  return <DashboardStats cards={cards} presentation={presentation} />;
}

export function ConfigurationWorkspace({ page, navigate }: { page: string; navigate: Navigate }) {
  const now = useCurrentTime();
  const { data, loading, busy, mutate, reload } = useConfiguration();
  const { records, schools, changes } = data;
  const [area, setArea] = useState<Area>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('greenhill-admin-area') || '{}');
      if (areaPages[normalizeArea(saved.area)] === page) return normalizeArea(saved.area);
    } catch {
      /* Use the current navigation page. */
    }
    return pageAreas[page] || 'organisation';
  });
  const section = referenceSections.find((s) => s.id === area)!;
  const [tab, setTab] = useState<string>(() => {
    const initialPageTabs: Record<string, string> = {
      Organisations: 'Schools & departments',
      'Budget setup': 'Financial years',
      'Cost centres': 'Financial years',
      'Budget lines': 'Financial years',
      'Financial years': 'Financial years',
      'Budget controls': 'Budget controls',
    };
    if (initialPageTabs[page]) return initialPageTabs[page];
    try {
      const saved = JSON.parse(sessionStorage.getItem('greenhill-admin-area') || '{}');
      const savedTab = normalizeTab(saved.tab);
      if (
        savedTab &&
        normalizeArea(saved.area) === area &&
        (section.tabs.some((t) => t === savedTab) ||
          (area === 'policies' &&
            procurementSteps.some((step) => step.groups.some((group) => group.tab === savedTab))))
      )
        return savedTab;
    } catch {
      /* Default tab. */
    }
    return section.tabs[0];
  });
  const scope = 'All schools';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [editing, setEditing] = useState<RecordItem | null>(null);
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [reason, setReason] = useState('');
  const [editorError, setEditorError] = useState('');
  const [effective, setEffective] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedSchool, setSelected] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedCentre, setSelectedCentre] = useState('');
  const [campusFilter, setCampusFilter] = useState<CampusFilter>(null);
  const [organisationTab, setOrganisationTab] = useState('campuses');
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
  const isSchoolModule = page === 'Organisations';
  const departmentRows = organisationRows.filter((row) => row.id.startsWith('department:'));
  const departmentPage = useOrganisationPagination(departmentRows);
  const isCostCentreModule = page === 'Cost centres';
  const isBudgetLineModule = page === 'Budget lines';
  const [editingChangeId, setEditingChangeId] = useState<string>();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{ area: Area | 'workflows' | 'suppliers'; tab?: string }>
      ).detail;
      const nextArea = normalizeArea(detail.area);
      const nextTab = normalizeTab(detail.tab);
      const next = referenceSections.find((s) => s.id === nextArea);
      if (!next) return;
      setArea(nextArea);
      setTab(
        nextTab &&
          (next.tabs.some((t) => t === nextTab) ||
            (nextArea === 'policies' &&
              procurementSteps.some((step) => step.groups.some((group) => group.tab === nextTab))))
          ? nextTab
          : next.tabs[0],
      );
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
  const isComplianceControls = area === 'changes' && tab === 'Compliance controls';
  const filtered = rows.filter(
    (r) =>
      (scope === 'All schools' || r.scope === scope || r.scope === 'All schools') &&
      (status === 'All statuses' || r.status === status) &&
      `${r.name} ${r.owner} ${r.value} ${r.code || ''}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const editorReturnTab = useRef<string | null>(null);
  function closeEditor() {
    setEditing(null);
    setEditorError('');
    if (editorReturnTab.current) setTab(editorReturnTab.current);
    editorReturnTab.current = null;
  }
  async function edit(record?: RecordItem, preferDraft = true, targetTab = tab) {
    setTemplateFile(null);
    setEditorError('');
    if (!editing) editorReturnTab.current = tab;
    const existing = changes.find(
      (change) =>
        change.tab === targetTab &&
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
          : next.kind === 'Department'
            ? 'department'
            : next.kind === 'Holding'
              ? 'holding'
              : next.kind === 'Service'
                ? 'service'
                : 'department'
        : (
            {
              'Cost centres': 'costcenter',
              'Budget lines': 'budgetline',
              'Sourcing thresholds': 'procurement',
              'Catalogue & categories': 'category',
              'Approval matrix': 'route',
            } as Record<string, string>
          )[targetTab];
    if (next.code !== undefined && !next.code && codeKind) {
      next.code = suggestedConfigurationCode(codeKind);
    }
    setTab(targetTab);
    setEditing(next);
    setReason(existing?.reason || '');
    setEffective(
      existing?.effective ||
        String(
          next.details?.effective_from ||
            data.today ||
            new Date(now).toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' }),
        ),
    );
  }
  function addOrganisationRecord(
    targetTab: string,
    kind?: 'School' | 'Department' | 'Holding' | 'Service',
  ) {
    const record: RecordItem = {
      id: crypto.randomUUID(),
      name: '',
      code: '',
      owner: 'Unassigned',
      value: '',
      status: 'Draft',
      scope: 'All schools',
      kind,
      details: {},
    };
    if (kind === 'Department')
      record.details = { campus_ids: [] };
    if (kind === 'School' && typeof campusFilter === 'number')
      record.details = { physical_campus: campusFilter };
    if (targetTab === 'Cost centres') {
      // A department can serve several schools; the backend needs the one this centre belongs to.
      record.scope = selected || 'All schools';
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
    (record) => scope === 'All schools' || record.scope === scope || record.details?.shared_department === true,
  );
  const scopedAllocation = scopedCentres.reduce((sum, record) => sum + (record.budget || 0), 0);
  const scopedLineTotal = records['Budget lines']
    .filter((record) => scope === 'All schools' || record.scope === scope)
    .reduce((sum, record) => sum + (record.budget || 0), 0);
  const costCentresTable = (
    <Surface
      title="Cost centres"
      count={<small>{departmentCentres.length} records</small>}
      note={department ? `${selected} / ${department.name}` : 'Select a department to see its cost centres.'}
      action={
        <button
          type="button"
          className="sa-button"
          onClick={() => {
            if (!department) {
              setNotice('Select a department before adding a cost centre.');
              return;
            }
            addOrganisationRecord('Cost centres');
          }}
        >
          <LuPlus /> Add cost centre
        </button>
      }
    >
      <RecordTable
        rows={departmentCentres}
        onEdit={(row) => edit(row, true, 'Cost centres')}
        onOpen={(row) => setSelectedCentre(row.id)}
        expandedId={centre?.id}
        nameHeading="Cost centre"
        scopeHeading="School / owner"
        valueHeading="Budget allocation"
        renderValue={(row) => (
          <>
            {department?.name}
            <small>Allocated {balance(row.budget)}</small>
          </>
        )}
        editLabel="Edit cost centre"
        readOnly={false}
        emptyMessage="No cost centres yet."
      />
    </Surface>
  );
  const budgetLinesTable = (
    <Surface
      title="Budget lines"
      count={<small>{allocationLines.length} records</small>}
      note={
        centre
          ? `${department?.name} / ${centre.name} / ${data.financial_year?.name || 'Select a financial year'}`
          : 'Select a cost centre to see its budget lines.'
      }
      action={
        <button
          type="button"
          className="sa-button"
          onClick={() => {
            if (!centre) {
              setNotice('Select a cost centre before adding a budget line.');
              return;
            }
            if (!centre.details?.allocation_id) {
              setNotice('Set a budget allocation for this cost centre before adding a budget line.');
              return;
            }
            addOrganisationRecord('Budget lines');
          }}
        >
          <LuPlus /> Add budget line
        </button>
      }
    >
      {centre && !centre.details?.allocation_id && (
        <p>Set a budget allocation for this cost centre in the selected financial year before adding budget lines.</p>
      )}
      <RecordTable
        rows={allocationLines}
        onEdit={(row) => edit(row, true, 'Budget lines')}
        nameHeading="Budget line"
        valueHeading="Amount"
        renderValue={(row) => balance(row.budget)}
        editLabel="Edit budget line"
        readOnly={false}
        emptyMessage="No budget lines yet."
      />
    </Surface>
  );
  const workspaceActions = (
    <div className="sa-actions ml-auto">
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
  );
  if (loading) return <ConfigurationStatus />;
  return (
    <div className={`sa-workspace ${area === 'policies' ? 'sa-procurement-page' : ''}`}>
      <ConfigurationStatus />
      {area !== 'policies' ? (
        <PageHeader title={areaPages[area]} actions={workspaceActions} />
      ) : (
        <div className="sa-page-heading">{workspaceActions}</div>
      )}
      {area !== 'policies' && area !== 'organisation' && (
        <div role="tablist" aria-label={section.label} className="sa-tabs">
          {section.tabs.map((t) => (
            <button
              role="tab"
              aria-selected={tab === t}
              key={t}
              onClick={() => chooseTab(t)}
            >
              {configurationTabLabel(t)}
            </button>
          ))}
        </div>
      )}
      {notice && (
        <div role="status" className="sa-callout">
          {notice}
          <button aria-label="Dismiss message" onClick={() => setNotice('')}>
            <LuX />
          </button>
        </div>
      )}
      {tab === 'Performance' && <SupplierPerformancePanel scope={scope} />}
      {tab === 'Performance' ? null : area === 'policies' &&
      (tab === 'Purchase rules' ||
        procurementSteps.some((step) => step.groups.some((group) => group.tab === tab))) ? (
        <ProcurementSteps
          selectedTab={tab}
          scope={scope}
          onSelect={chooseTab}
          onOpenDocumentTemplates={() => go('services', navigate, 'Document templates')}
          onEdit={(row, target) => edit(row, true, target)}
          onAdd={(target) =>
            edit(
              {
                id: crypto.randomUUID(),
                name: '',
                scope,
                owner: 'Unassigned',
                value: '',
                status: 'Draft',
                ...(target === 'Sourcing thresholds'
                  ? { code: '', min: 0, max: null, quotes: 1, method: 'direct' }
                  : {}),
                details: {},
              },
              false,
              target,
            )
          }
        />
      ) : tab === 'Document templates' ? (
        <DocumentTemplates
          scope={scope}
          onEdit={(row) => edit(row)}
          onAdd={() =>
            edit({
              id: crypto.randomUUID(),
              name: '',
              scope,
              owner: 'Unassigned',
              value: '',
              status: 'Active',
              details: { document_type: 'purchase_order' },
            })
          }
        />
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
        <div className="sa-org-content">
          {!isSchoolModule && (
            <div className="sa-org-selector">
              <label htmlFor="organisation-school-select">School</label>
              <SearchableSelect
                id="organisation-school-select"
                aria-label="Select a school"
                value={selected}
                onChange={(event) => {
                  setSelected(event.target.value);
                  setSelectedDepartment('');
                  setSelectedCentre('');
                }}
              >
                {schools.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
                {schools.length === 0 && <option value="">No schools configured</option>}
              </SearchableSelect>
            </div>
          )}
          <div className="sa-rail">
            {isSchoolModule && (
              <Tabs
                label="Organisation setup"
                className="sa-organisation-tabs"
                value={organisationTab}
                onValueChange={setOrganisationTab}
                items={[
                  {
                    value: 'campuses',
                    label: 'Campuses',
                    content: (
                      <div className="grid gap-4 pt-4">
                        <Surface title="Schools">
                          <CampusAndSectionSettings
                            key={schools.map((item) => item.record_id).join(',')}
                            campusFilter={campusFilter}
                            onCampusChange={setCampusFilter}
                            onAddSchool={() => addOrganisationRecord('Schools & departments', 'School')}
                            schools={schools.map((school) => {
                              const record = organisationRows.find((entry) => entry.id === school.record_id);
                              return {
                                id: Number(school.record_id.split(':')[1]),
                                name: school.name,
                                campusId: Number(record?.details?.physical_campus) || null,
                                code: school.code,
                                status: record?.status || '',
                              };
                            })}
                          />
                        </Surface>
                        <Surface title="Shops">
                          <ShopDirectory key={String(campusFilter)} campusFilter={campusFilter} />
                        </Surface>
                      </div>
                    ),
                  },
                  {
                    value: 'shared-departments',
                    label: 'Shared departments',
                    content: (
                      <div className="pt-4">
                        <SharedDepartmentsDirectory onSaved={reload} />
                      </div>
                    ),
                  },
                  {
                    value: 'organisation-details',
                    label: 'Organisation details',
                    content: (
                      <div id="organisation-departments" className="pt-4">
                        <Surface
                          title="Departments"
                          count={<small>{departmentRows.length} records</small>}
                          note="A department can serve more than one school."
                          action={
                            <button
                              type="button"
                              className="sa-button"
                              onClick={() => {
                                if (!schools.length) {
                                  setNotice('Add a school before creating a department.');
                                  return;
                                }
                                addOrganisationRecord('Schools & departments', 'Department');
                              }}
                            >
                              <LuPlus />
                              Add department
                            </button>
                          }
                        >
                          <RecordTable
                            rows={departmentPage.rows}
                            onEdit={(row) => edit(row, true, 'Schools & departments')}
                            nameHeading="Department"
                            scopeHeading="Assigned schools / head"
                            valueHeading="Description"
                            emptyMessage="No departments configured."
                            renderScope={(row) => {
                              const names = schools
                                .filter((item) => item.departments.some((entry) => entry.id === row.id))
                                .map((item) => item.name);
                              return names.length ? names.join(', ') : row.scope;
                            }}
                            editLabel="Edit department"
                            editIconOnly
                            readOnly={false}
                          />
                          <Pagination {...departmentPage.pagination} label="Department pages" />
                        </Surface>
                      </div>
                    ),
                  },
                ]}
              />
            )}
            {isCostCentreModule && (
              <>
                <div className="sa-org-selector">
                  <label htmlFor="organisation-department-select">Department</label>
                  <SearchableSelect
                    id="organisation-department-select"
                    aria-label="Select a department"
                    value={selectedDepartment}
                    onChange={(event) => {
                      setSelectedDepartment(event.target.value);
                      setSelectedCentre('');
                    }}
                  >
                    <option value="">Select department</option>
                    {(school?.departments || []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
                {costCentresTable}
              </>
            )}
            {isBudgetLineModule && (
              <>
                <div className="sa-org-selector">
                  <label htmlFor="budget-line-department-select">Department</label>
                  <SearchableSelect
                    id="budget-line-department-select"
                    aria-label="Select a department"
                    value={selectedDepartment}
                    onChange={(event) => {
                      setSelectedDepartment(event.target.value);
                      setSelectedCentre('');
                    }}
                  >
                    <option value="">Select department</option>
                    {(school?.departments || []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SearchableSelect>
                  <label htmlFor="budget-line-centre-select">Cost centre</label>
                  <SearchableSelect
                    id="budget-line-centre-select"
                    aria-label="Select a cost centre"
                    value={selectedCentre}
                    disabled={!department}
                    onChange={(event) => setSelectedCentre(event.target.value)}
                  >
                    <option value="">Select cost centre</option>
                    {departmentCentres.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
                {budgetLinesTable}
              </>
            )}
          </div>
        </div>
      ) : tab === 'Catalogue & categories' ? (
        <CatalogueManagement
          onAddCategory={() => edit(undefined, false, 'Catalogue & categories')}
          onEditCategory={async (name) => {
            try {
              const workspace = await adminConfigurationApi.loadWorkspace();
              const record = workspace.records['Catalogue & categories'].find(
                (row) => row.name === name,
              );
              if (!record)
                throw new Error('This category is no longer available. Refresh the catalogue.');
              await edit(record, true, 'Catalogue & categories');
            } catch (error) {
              setNotice(
                error instanceof Error ? error.message : 'The category could not be loaded.',
              );
            }
          }}
        />
      ) : tab === 'Approval matrix' ? (
        <>
          <ApprovalRoutesPage
            rows={rows}
            onEdit={(record) => edit(record, true, 'Approval matrix')}
            onAdd={(record) => edit(record, false, 'Approval matrix')}
            scope={scope}
          />
        </>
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
      ) : (
        <div className={`sa-content-grid${tab === 'Cost centres' ? '' : ' sa-content-grid-single'}`}>
          <Surface
            title="Records"
            count={<small>{filtered.length} records</small>}
            note={
              tab === 'Financial years'
                ? 'Set the periods used for school budgets. Budget holders enter and submit the amounts for their schools.'
                : tab === 'Notifications'
                ? 'Manage event templates, delivery channels and message previews.'
                : undefined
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
                    <strong>{data.financial_year ? formatMoney(Number(value)) : '—'}</strong>
                  </div>
                ))}
              </div>
            )}
            <div className="sa-toolbar sa-records-toolbar">
              <div className="min-w-0">
                <SearchInput
                  value={search}
                  onValueChange={setSearch}
                  placeholder={`Search ${tab.toLowerCase()}…`}
                  aria-label={`Search ${tab}`}
                />
              </div>
              <SearchableSelect
                aria-label="Filter configuration status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option>All statuses</option>
                {[...new Set(rows.map((r) => r.status))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </SearchableSelect>
              {!readOnly && (
                <button className="primary-button" onClick={() => edit()}>
                  <LuPlus />
                  {tab === 'Financial years' ? 'Add financial year' : 'Add rule'}
                </button>
              )}
            </div>
            <RecordTable
              rows={filtered}
              onEdit={edit}
              readOnly={readOnly}
              emptyMessage={
                isComplianceControls
                  ? 'No compliance controls yet.'
                  : tab === 'Financial years'
                    ? 'No financial years yet.'
                    : `No ${tab.toLowerCase()} records yet.`
              }
            />
          </Surface>
          {tab === 'Cost centres' && (
            <aside className="sa-rail">
              <Surface title="Budget position">
                <p>Available = allocation − reserved − spent</p>
                {filtered.map((r) => (
                  <div className="sa-budget" key={r.id}>
                    <div>
                      <b>{r.name}</b>
                      <small>
                        {formatMoney((r.budget || 0) - (r.reserved || 0) - (r.spent || 0))}
                      </small>
                    </div>
                    <progress max={r.budget || 1} value={(r.spent || 0) + (r.reserved || 0)} />
                  </div>
                ))}
              </Surface>
            </aside>
          )}
        </div>
      )}
      <dialog
        ref={dialogRef}
        className="sa-dialog"
        onCancel={() => closeEditor()}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeEditor();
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
              const isExistingEntry = draft.id.includes(':');
              const changeReason =
                reason.trim() || (isExistingEntry ? '' : `New ${draft.name} proposal`);
              if (!draft.name || !draft.owner) {
                setEditorError('Enter the required configuration details.');
                return;
              }
              if (isExistingEntry && !changeReason) {
                setEditorError('Enter a reason for this change before sending it for approval.');
                return;
              }
              setEditorError('');
              const saved = await mutate(async () => {
                if (tab === 'Document templates') {
                  return adminConfigurationApi.saveTemplate(
                    { record: draft, reason: changeReason, effective },
                    templateFile,
                  );
                }
                // Saving also submits approval-required changes on the server.
                // Categories have no effective date: they apply once approved.
                return adminConfigurationApi.saveChange(
                  {
                    tab,
                    record: draft,
                    reason: changeReason,
                    ...(tab === CATALOGUE_TAB ? {} : { effective }),
                  },
                  editingChangeId,
                );
              });
              if (!saved) {
                if (!editing.id.includes(':') && editing.code) {
                  const selectedEffective = effective;
                  await edit({ ...editing, code: '' }, false, tab);
                  setEffective(selectedEffective);
                }
                return;
              }
              closeEditor();
              setNotice(
                data.approval_required_tabs?.includes(tab)
                  ? 'Sent for approval.'
                  : 'Changes saved.',
              );
            }}
          >
            <div className="sa-section-heading">
              <div>
                <small className="sa-eyebrow">
                  {data.approval_required_tabs?.includes(tab) ? 'Proposed change' : 'Rule details'}
                </small>
                <h2>
                  {['Schools & departments', 'Cost centres', 'Budget lines'].includes(tab)
                    ? `${editing.id.includes(':') ? 'Edit' : 'Add'} ${editing.kind?.toLowerCase() || (tab === 'Cost centres' ? 'cost centre' : 'budget line')}`
                    : tab === 'Approval matrix'
                      ? `${editing.id.includes(':') ? 'Edit' : 'Design'} approval route`
                    : editing.name
                      ? 'Edit rule'
                      : 'Add rule'}
                </h2>
              </div>
              <button type="button" aria-label="Close editor" onClick={() => closeEditor()}>
                <LuX />
              </button>
            </div>
            <p>
              {tab} ·{' '}
              {data.approval_required_tabs?.includes(tab)
                ? 'Changes require approval.'
                : 'Changes apply when saved and are recorded in the audit trail.'}
            </p>
            <ConfigurationStatus />
            {editorError && (
              <p role="alert" className="sa-callout sa-callout-error">
                {editorError}
              </p>
            )}
            <div className="sa-form-grid">
              <h3 className="sa-wide">Details to fill in</h3>
              {tab === 'Document templates' && (
                <label className="sa-wide">
                  Word or PDF template
                  <input
                    type="file"
                    accept=".docx,.pdf"
                    required={!editing.details?.file_id}
                    onChange={(event) => setTemplateFile(event.target.files?.[0] || null)}
                  />
                  <small>
                    {String(
                      editing.details?.filename ||
                        'Use Word placeholders or fillable PDF text fields. Maximum 10 MB.',
                    )}
                  </small>
                </label>
              )}
              <label>
                {tab === 'Schools & departments' ? `${editing.kind || 'Department'} name` : 'Name'}
                <input
                  autoFocus
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              {![
                'Schools & departments',
                'Cost centres',
                'Budget lines',
                CATALOGUE_TAB,
              ].includes(tab) && (
                <label>
                  Scope
                  <SearchableSelect
                    value={editing.scope}
                    onChange={(e) => setEditing({ ...editing, scope: e.target.value })}
                  >
                    {['All schools', ...schools.map((school) => school.id)].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </SearchableSelect>
                </label>
              )}
              {tab !== CATALOGUE_TAB && (
                <label>
                  Effective date
                  <input
                    required
                    type="date"
                    value={effective}
                    onChange={(e) => setEffective(e.target.value)}
                  />
                </label>
              )}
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
                        value: formatMoney(Number(e.target.value)),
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
              {editing.id.includes(':') &&
                (![
                  'Cost centres',
                  'Financial years',
                  'Budget lines',
                ].includes(tab) &&
                  (tab !== 'Schools & departments' ||
                    ['Holding', 'Service'].includes(editing.kind || ''))) && (
                  <label className="sa-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(
                        editing.details?.manually_inactive ?? editing.status === 'Inactive',
                      )}
                      onChange={(event) =>
                        setEditing({
                          ...editing,
                          status: event.target.checked ? 'Inactive' : 'Active',
                          details: { ...editing.details, manually_inactive: event.target.checked },
                        })
                      }
                    />
                    Make this configuration inactive
                  </label>
                )}
              {!['Cost centres', 'Budget lines', 'Delegation'].includes(tab) && (
                <label className="sa-wide">
                  {tab === 'Schools & departments'
                    ? editing.kind === 'School'
                      ? 'Delivery address'
                      : 'Description'
                    : tab === 'Approval matrix'
                      ? 'Description'
                    : tab === 'Archive & retention'
                      ? 'Rule description'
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
                    onChange={(e) => {
                      setReason(e.target.value);
                      if (e.target.value.trim()) setEditorError('');
                    }}
                    placeholder="Explain why this change is needed and its expected impact."
                  />
                </label>
              )}
            </div>
            <fieldset className="sa-form-grid sa-automatic-fields">
              <label>
                {editing.id.includes(':') ? 'Edited by' : 'Added by'}
                <output className="sa-readonly-value">
                  {data.current_user_name || 'Not signed in'}
                </output>
              </label>
              <label>
                {data.approval_required_tabs?.includes(tab) ? 'Approval status' : 'Save status'}
                <output className="sa-readonly-value">
                  {data.approval_required_tabs?.includes(tab)
                    ? 'Awaiting approval'
                    : 'Ready to save'}
                </output>
              </label>
              {editing.code !== undefined && (
                <label>
                  Code
                  <output className="sa-readonly-value">{editing.code || ''}</output>
                </label>
              )}
              {tab === 'Cost centres' && (
                <>
                  <label>
                    School
                    {editing.details?.shared_department ? (
                      <input readOnly value="Shared across department schools" />
                    ) : (
                      <SearchableSelect
                        required
                        value={editing.scope === 'All schools' ? '' : editing.scope}
                        onChange={(event) => setEditing({ ...editing, scope: event.target.value })}
                      >
                        <option value="">Select school</option>
                        {data.schools.filter((school) => school.departments.some(
                          (entry) => entry.id === `department:${editing.details?.department_id}`,
                        )).map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
                      </SearchableSelect>
                    )}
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
            <div className="sa-actions justify-end">
              <button type="button" className="sa-button" onClick={() => closeEditor()}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={busy}>
                {tab === 'Approval matrix'
                  ? data.approval_required_tabs?.includes(tab)
                    ? 'Send route proposal'
                    : 'Save route'
                  : data.approval_required_tabs?.includes(tab)
                    ? 'Send for approval'
                    : 'Save changes'}{' '}
                <LuArrowRight />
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
  const isSchool = tab === 'Schools & departments' && record.kind === 'School';
  const campuses = useApiCollection<CampusOption>(campusDirectoryEndpoint, isSchool);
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
      <SearchableSelect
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
      </SearchableSelect>
    </label>
  );
  const isRule = tab === 'Sourcing thresholds';
  const stages = (Array.isArray(details.stages) ? details.stages : []) as {
    name: string;
    order: number;
    approval_level: number | null;
    is_parallel: boolean;
    is_required: boolean;
  }[];
  return (
    <>
      {tab === 'Archive & retention' && (
        <>
          <label>
            Applies to
            <SearchableSelect
              value={String(details.record_type || 'requisitions.requisition')}
              onChange={(event) => setDetail('record_type', event.target.value)}
            >
              <option value="requisitions.requisition">Requisitions and linked procurement documents</option>
              <option value="suppliers.supplier">Supplier records</option>
              <option value="contracts.contract">Contracts</option>
              <option value="catalogue.cataloguesubmission">Catalogue submissions</option>
              <option value="configuration.budgetsubmission">Budget submissions</option>
              <option value="configuration.documenttemplatefile">Document templates</option>
              <option value="audit.auditfinding">Closed audit records</option>
              <option value="stores.deliverydiscrepancy">Resolved delivery records</option>
            </SearchableSelect>
          </label>
          <label>
            Retention period (years)
            <Input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={String(details.retention_years ?? (retentionYearsFromRecord(record) || ''))}
              onChange={(event) => {
                const years = event.target.value ? Number(event.target.value) : '';
                onChange({
                  ...record,
                  value: years === '' ? '' : `Retain records for ${years} ${years === 1 ? 'year' : 'years'} after last activity.`,
                  details: { ...details, retention_years: years },
                });
              }}
            />
          </label>
        </>
      )}
      {tab === 'Performance' && (
        <>
          <label>
            Review frequency
            <SearchableSelect
              value={String(details.reviewFrequency || '')}
              onChange={(event) => setDetail('reviewFrequency', event.target.value)}
            >
              <option value="">Choose frequency</option>
              <option>Quarterly</option>
              <option>Every six months</option>
              <option>Annually</option>
            </SearchableSelect>
          </label>
          <label className="sa-wide">
            Response to poor performance
            <textarea
              value={String(details.remediation || '')}
              onChange={(event) => setDetail('remediation', event.target.value)}
            />
          </label>
        </>
      )}
      {tab === 'RFQ rules' && (
        <fieldset className="sa-wide">
          <legend>Quotation safeguards</legend>
          {[
            'Minimum three invited suppliers',
            'Sealed quotations until closing',
            'Independent evaluation board',
            'Record exceptions and justification',
          ].map((label, index) => (
            <label key={label} className="sa-checkbox">
              <input
                type="checkbox"
                checked={Boolean((details.safeguards as boolean[] | undefined)?.[index])}
                onChange={(event) =>
                  setDetail(
                    'safeguards',
                    Array.from({ length: 4 }, (_, i) =>
                      i === index
                        ? event.target.checked
                        : Boolean((details.safeguards as boolean[] | undefined)?.[i]),
                    ),
                  )
                }
              />
              {label}
            </label>
          ))}
          <label>
            Evaluation quorum
            <input
              required
              type="number"
              min="2"
              max="100"
              value={Number(details.quorum ?? 2)}
              onChange={(event) => setDetail('quorum', Number(event.target.value))}
            />
          </label>
          <label>
            Competition method
            <SearchableSelect
              value={String(details.competitionMethod || '')}
              onChange={(event) => setDetail('competitionMethod', event.target.value)}
            >
              <option value="">Choose method</option>
              <option>Request for quotation</option>
              <option>Formal evaluation</option>
            </SearchableSelect>
          </label>
        </fieldset>
      )}
      {tab === 'Budget controls' && (
        <label>
          Budget exception approval
          <input
            value={String(details.exceptionAuthority || '')}
            onChange={(event) => setDetail('exceptionAuthority', event.target.value)}
          />
        </label>
      )}
      {tab === 'Document templates' && (
        <label>
          Document type
          <SearchableSelect
            value={String(details.document_type || 'purchase_order')}
            onChange={(event) => setDetail('document_type', event.target.value)}
          >
            <option value="purchase_order">Purchase order</option>
            <option value="receipt">Receipt</option>
            <option value="contract">Contract</option>
          </SearchableSelect>
        </label>
      )}
      {tab === 'Budget controls' && (
        <fieldset className="sa-wide">
          <legend>Budget checks</legend>
          <label>
            Utilisation warning (%)
            <input
              type="number"
              min="1"
              max="100"
              required
              value={Number(details.warning ?? 80)}
              onChange={(event) => setDetail('warning', Number(event.target.value))}
            />
          </label>
          {Object.entries({
            reserveAtSubmission: 'Reserve funds when the request is submitted',
            blockInsufficient: 'Block requests with insufficient funds',
            releaseOnCancellation: 'Release funds when a request is cancelled',
            independentTransfer: 'Require independent approval for budget transfers',
          }).map(([key, label]) => (
            <label className="sa-checkbox" key={key}>
              <input
                type="checkbox"
                checked={Boolean(details[key])}
                onChange={(event) => setDetail(key, event.target.checked)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      {['Qualification', 'Requisition controls', 'Catalogue rules'].includes(tab) && (
        <fieldset className="sa-wide">
          <legend>Required information</legend>
          {(
            (details.requirements || []) as {
              id: string;
              name: string;
              required: boolean;
              expiry: boolean;
              reviewer: string;
            }[]
          ).map((item, index, items) => (
            <div className="sa-form-grid" key={item.id}>
              <label>
                Requirement
                <input
                  required
                  value={item.name}
                  onChange={(event) =>
                    setDetail(
                      'requirements',
                      items.map((row, i) =>
                        i === index ? { ...row, name: event.target.value } : row,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Reviewer
                <input
                  required
                  value={item.reviewer}
                  onChange={(event) =>
                    setDetail(
                      'requirements',
                      items.map((row, i) =>
                        i === index ? { ...row, reviewer: event.target.value } : row,
                      ),
                    )
                  }
                />
              </label>
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={item.required}
                  onChange={(event) =>
                    setDetail(
                      'requirements',
                      items.map((row, i) =>
                        i === index ? { ...row, required: event.target.checked } : row,
                      ),
                    )
                  }
                />
                Required
              </label>
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={item.expiry}
                  onChange={(event) =>
                    setDetail(
                      'requirements',
                      items.map((row, i) =>
                        i === index ? { ...row, expiry: event.target.checked } : row,
                      ),
                    )
                  }
                />
                Check expiry date
              </label>
              <button
                type="button"
                className="sa-link"
                onClick={() =>
                  setDetail(
                    'requirements',
                    items.filter((_, i) => i !== index),
                  )
                }
              >
                Remove requirement
              </button>
            </div>
          ))}
          <button
            type="button"
            className="sa-button"
            onClick={() =>
              setDetail('requirements', [
                ...((details.requirements || []) as unknown[]),
                { id: crypto.randomUUID(), name: '', reviewer: '', required: true, expiry: false },
              ])
            }
          >
            <LuPlus /> Add requirement
          </button>
        </fieldset>
      )}
      {tab === 'Evaluation criteria' && (
        <fieldset className="sa-wide">
          <legend>Evaluation weights (total 100%)</legend>
          {((details.weights || []) as { id: string; name: string; weight: number }[]).map(
            (item, index, items) => (
              <div className="sa-form-grid" key={item.id}>
                <label>
                  Criterion
                  <input
                    required
                    value={item.name}
                    onChange={(event) =>
                      setDetail(
                        'weights',
                        items.map((row, i) =>
                          i === index ? { ...row, name: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Weight (%)
                  <input
                    required
                    type="number"
                    min="0"
                    max="100"
                    value={item.weight}
                    onChange={(event) =>
                      setDetail(
                        'weights',
                        items.map((row, i) =>
                          i === index ? { ...row, weight: Number(event.target.value) } : row,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  className="sa-link"
                  onClick={() =>
                    setDetail(
                      'weights',
                      items.filter((_, i) => i !== index),
                    )
                  }
                >
                  Remove criterion
                </button>
              </div>
            ),
          )}
          <button
            type="button"
            className="sa-button"
            onClick={() =>
              setDetail('weights', [
                ...((details.weights || []) as unknown[]),
                { id: crypto.randomUUID(), name: '', weight: 0 },
              ])
            }
          >
            <LuPlus /> Add criterion
          </button>
        </fieldset>
      )}
      {['Qualification', 'Performance', 'RFQ rules', 'Evaluation boards'].includes(tab) && (
        <>
          {Object.entries(
            tab === 'Qualification'
              ? { expiryDays: 'Expiry warning (days)' }
              : tab === 'Performance'
                ? { scorePass: 'Minimum score (%)' }
                : tab === 'Evaluation boards'
                  ? { quorum: 'Minimum board members' }
                  : {},
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={key === 'scorePass' ? 0 : key === 'quorum' ? 2 : 1}
                max={key === 'expiryDays' ? 3650 : 100}
                required
                value={Number(details[key] ?? (key === 'quorum' ? 2 : 1))}
                onChange={(event) => setDetail(key, Number(event.target.value))}
              />
            </label>
          ))}
          {['Qualification', 'RFQ rules'].includes(tab) && (
            <label className="sa-checkbox">
              <input
                type="checkbox"
                checked={Boolean(details.coi)}
                onChange={(event) => setDetail('coi', event.target.checked)}
              />
              Require a conflict-of-interest declaration
            </label>
          )}
          {tab === 'Qualification' && (
            <>
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(details.bankReview)}
                  onChange={(event) => setDetail('bankReview', event.target.checked)}
                />
                Independent review of bank details
              </label>
              <label className="sa-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(details.blockExpired)}
                  onChange={(event) => setDetail('blockExpired', event.target.checked)}
                />
                Block expired evidence
              </label>
            </>
          )}
        </>
      )}
      {tab === 'Schools & departments' && (
        <>
          {record.kind === 'School' && (
            <>
              {select('Campus', 'physical_campus', campuses.records)}
              <ApiFeedback {...campuses} />
              {select('Head of school', 'owner_id', data.users, false)}
            </>
          )}
          {record.kind === 'Department' && (
            <>
              {select('Department head', 'head_id', data.users, false)}
            </>
          )}
          {record.kind === 'Department' && (
            <fieldset className="sa-wide">
              <legend>Assigned schools</legend>
              {data.schools.map((school) => {
                const schoolId = Number(school.record_id.split(':')[1]);
                const assigned = Array.isArray(details.campus_ids)
                  ? details.campus_ids.map(Number)
                  : data.schools.filter((item) => item.id === record.scope)
                      .map((item) => Number(item.record_id.split(':')[1]));
                return (
                  <label key={school.id} className="sa-checkbox">
                    <input
                      type="checkbox"
                      checked={assigned.includes(schoolId)}
                      onChange={(event) => {
                        const next = new Set(assigned);
                        if (event.target.checked) next.add(schoolId);
                        else next.delete(schoolId);
                        setDetail('campus_ids', [...next]);
                      }}
                    />
                    {school.name}
                  </label>
                );
              })}
            </fieldset>
          )}
          {record.kind === 'School' && (
            <label>
              School type
              <SearchableSelect
                value={String(details.school_type || '')}
                onChange={(event) => setDetail('school_type', event.target.value)}
              >
                <option value="">Not set</option>
                <option value="nursery">Nursery</option>
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
              </SearchableSelect>
            </label>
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
          <label className="sa-checkbox">
            <input type="checkbox" checked={details.shared_department === true}
              onChange={(event) => setDetail('shared_department', event.target.checked)} />
            Shared across the department's schools
          </label>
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
            <SearchableSelect
              value={record.method || 'direct'}
              onChange={(event) => onChange({ ...record, method: event.target.value })}
            >
              {[
                ['direct', 'Direct procurement'],
                ['rfq', 'Request for quotation'],
                ['rfp', 'Request for proposal'],
                ['open_tender', 'Open tender'],
                ['restricted_tender', 'Restricted tender'],
                ['single_source', 'Single source'],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SearchableSelect>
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
        <>
          <label>
            Category type
            <SearchableSelect
              value={String(details.type || 'goods')}
              onChange={(event) => setDetail('type', event.target.value)}
            >
              <option value="goods">Goods</option>
              <option value="services">Services</option>
            </SearchableSelect>
          </label>
          <label>
            Default reviewer category
            <SearchableSelect
              value={String(details.reviewer_category ?? '')}
              onChange={(event) =>
                setDetail('reviewer_category', event.target.value ? Number(event.target.value) : null)
              }
            >
              <option value="">No default reviewer category</option>
              {(data.records['Reviewer category options'] || []).map((category) => (
                <option key={category.id} value={category.id.split(':')[1]}>
                  {category.name} · {category.owner}
                </option>
              ))}
            </SearchableSelect>
            <span className="text-muted">
              Routes existing and future items by their primary catalogue category. This mapping takes precedence over an item-level reviewer category.
            </span>
          </label>
        </>
      )}
      {tab === 'Approval matrix' && (
        <>
          <label>Route priority (lower number comes first)
            <input type="number" min="0" step="1" value={String(details.selection_priority ?? 1000)} onChange={(event) => setDetail('selection_priority', Number(event.target.value))} />
          </label>
          <label>Requester role (optional)
            <input list="routing-requester-roles" value={String(details.requester_role ?? '')} onChange={(event) => setDetail('requester_role', event.target.value)} placeholder="Exact system role, e.g. Finance" />
            <datalist id="routing-requester-roles">{(data.records['Role references'] || []).map((role) => <option key={role.id} value={role.name} />)}</datalist>
          </label>
          <label>Request department (optional)
            <SearchableSelect value={String(details.requester_department ?? '')} onChange={(event) => setDetail('requester_department', event.target.value ? Number(event.target.value) : null)}>
              <option value="">All departments</option>
              {data.records['Schools & departments'].filter((row) => row.id.startsWith('department:')).map((row) => <option key={row.id} value={row.id.split(':')[1]}>{row.name} · {row.scope}</option>)}
            </SearchableSelect>
          </label>
          <label>
            Requisition type
            <SearchableSelect
              value={String(details.requisition_type || 'any')}
              onChange={(event) => setDetail('requisition_type', event.target.value)}
            >
              <option value="any">Any</option>
              <option value="goods">Goods</option>
              <option value="services">Services</option>
            </SearchableSelect>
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
              <div className="sa-form-grid sa-approval-stage" key={index}>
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
                  <SearchableSelect
                    required
                    disabled={!data.approval_levels.length}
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
                    <option value="">
                      {data.approval_levels.length
                        ? 'Select an approval level'
                        : 'No approval levels set up yet'}
                    </option>
                    {data.approval_levels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name} · {level.role}
                      </option>
                    ))}
                  </SearchableSelect>
                  {!data.approval_levels.length && (
                    <small>
                      Create approval levels under Purchase rules → Approval workflow → Approval
                      levels, then return here to build your route.
                    </small>
                  )}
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
            <SearchableSelect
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
            </SearchableSelect>
          </label>
          <label>
            Delivery channel
            <SearchableSelect
              value={String(details.channel || 'in_app')}
              onChange={(event) => setDetail('channel', event.target.value)}
            >
              <option value="in_app">In-app</option>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
            </SearchableSelect>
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
          <label className="sa-wide">
            Reason for delegation
            <textarea
              required
              value={String(details.reason || '')}
              onChange={(event) => setDetail('reason', event.target.value)}
            />
          </label>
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
            When overdue
            <SearchableSelect
              value={details.transfer_approval !== false ? 'transfer' : 'notify'}
              onChange={(event) =>
                setDetail('transfer_approval', event.target.value === 'transfer')
              }
            >
              <option value="notify">Notify the selected role</option>
              <option value="transfer">Transfer this stage to the selected role</option>
            </SearchableSelect>
          </label>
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
          <label className="sa-checkbox">
            <input
              type="checkbox"
              checked={details.notify_delegator !== false}
              onChange={(event) => setDetail('notify_delegator', event.target.checked)}
            />
            Also notify the current approver
          </label>
        </>
      )}
      {['Escalation', 'Approval levels'].includes(tab) && (
        <label>
          {tab === 'Escalation' ? 'Escalate to role' : 'Approver role'}
          <input
            required
            list="configuration-workflow-roles"
            value={record.owner === 'Unassigned' ? '' : record.owner}
            onChange={(event) => onChange({ ...record, owner: event.target.value })}
          />
          <datalist id="configuration-workflow-roles">
            {(data.records['Role references'] || []).map((role) => (
              <option key={role.id} value={role.name} />
            ))}
          </datalist>
        </label>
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
            <SearchableSelect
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
            </SearchableSelect>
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

function ChangeReview({ audit }: { audit: boolean; onEdit: (change: Change) => void }) {
  const { data, busy, mutate } = useConfiguration();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('All changes');
  return (
    <Surface
      title={audit ? 'Audit trail' : 'Change requests'}
      note={
        audit
          ? 'Recorded actions from the configuration audit log.'
          : 'Changes that need approval go to the assigned reviewer. Other settings are saved directly. All changes are recorded.'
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
              <small>{formatDateTime(log.date)}</small>
            </div>
            <Badge>{log.action}</Badge>
          </div>
        ))
      ) : (
        <>
          <div className="sa-toolbar">
            <SearchableSelect value={status} onChange={(event) => setStatus(event.target.value)}>
              {['All changes', 'Pending review', 'Approved', 'Rejected'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </SearchableSelect>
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
                    Effective {change.effective} · {change.record.scope}
                  </small>
                  {change.review_note && <p>Review: {change.review_note}</p>}
                </div>
                <Badge>
                  {change.status === 'Approved' &&
                  !data.approval_required_tabs?.includes(change.tab)
                    ? 'Saved'
                    : change.status}
                </Badge>
                {change.status === 'Pending review' &&
                  !data.approval_required_tabs?.includes(change.tab) && (
                    <button
                      className="primary-button"
                      disabled={busy}
                      onClick={() =>
                        void mutate(() => adminConfigurationApi.reviewChange(change.id, 'apply'))
                      }
                    >
                      Apply change
                    </button>
                  )}
                {change.status === 'Pending review' && change.can_review && (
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
  onDelete,
  actionsBusy,
  readOnly,
  emptyMessage,
  onOpen,
  expandedId,
  expandedContent,
  editLabel = 'Edit',
  editIconOnly = false,
  nameHeading,
  scopeHeading,
  valueHeading,
  renderValue,
  renderScope,
  actionHeading,
  tableClassName,
  renderActions,
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  onDelete?: (row: RecordItem) => void;
  actionsBusy?: boolean;
  readOnly: boolean;
  emptyMessage?: string;
  onOpen?: (row: RecordItem) => void;
  expandedId?: string;
  expandedContent?: ReactNode;
  editLabel?: string;
  editIconOnly?: boolean;
  nameHeading?: string;
  scopeHeading?: string;
  valueHeading?: string;
  renderValue?: (row: RecordItem) => ReactNode;
  renderScope?: (row: RecordItem) => ReactNode;
  actionHeading?: string;
  tableClassName?: string;
  renderActions?: (row: RecordItem) => ReactNode;
}) {
  return (
    <div className={`sa-table-wrap ${onOpen ? 'sa-expandable-records' : ''}`}>
      <table className={`${onOpen ? 'sa-expandable-table' : 'sa-record-table'} ${tableClassName || ''}`}>
        <thead>
          <tr>
            <th>{nameHeading || (onOpen ? 'Department' : 'Configuration')}</th>
            <th>{scopeHeading || (onOpen ? 'School / head' : 'Scope / owner')}</th>
            <th>{valueHeading || (onOpen ? 'Description' : 'Control / value')}</th>
            <th>Added by</th>
            <th>Status</th>
            {!readOnly && (
              <th>
                {actionHeading || <span className="sr-only">Actions</span>}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && emptyMessage && (
            <tr className="sa-table-empty-row">
              <td colSpan={readOnly ? 5 : 6}>
                <p className="sa-table-empty-message">{emptyMessage}</p>
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <Fragment key={row.id}>
              <tr className={expandedId === row.id ? 'sa-selected-row' : undefined}>
                <td data-label={nameHeading || 'Department'}>
                  {onOpen ? (
                    <button
                      type="button"
                      className="text-button"
                      aria-expanded={expandedContent ? expandedId === row.id : undefined}
                      aria-pressed={expandedContent ? undefined : expandedId === row.id}
                      aria-controls={expandedContent ? `details-${row.id}` : undefined}
                      onClick={() => onOpen(row)}
                    >
                      {expandedId === row.id ? <LuChevronDown /> : <LuChevronRight />} {row.name}
                    </button>
                  ) : (
                    <b>{row.name}</b>
                  )}
                  {row.code && <small>{row.code}</small>}
                </td>
                <td data-label={scopeHeading || 'School / owner'}>
                  {renderScope ? renderScope(row) : row.scope}
                  <small>{row.owner}</small>
                </td>
                <td data-label={valueHeading || 'Description'}>
                  {renderValue ? renderValue(row) : row.value}
                  {row.details?.effective_from ? (
                    <small className="block">
                      Effective date: {String(row.details.effective_from)}
                    </small>
                  ) : null}
                </td>
                <td data-label="Added by">{row.added_by || 'Not recorded'}</td>
                <td data-label="Status">
                  <Badge>{row.status}</Badge>
                  {row.details?.activation_error ? (
                    <small className="api-error">
                      Activation needs review. Edit this configuration to resolve the issue.
                    </small>
                  ) : null}
                </td>
                {!readOnly && (
                  <td>
                    {renderActions ? renderActions(row) : onDelete ? (
                      <div className="catalogue-admin-actions">
                        <button
                          type="button"
                          className="text-button catalogue-admin-icon-button catalogue-admin-edit"
                          aria-label={`Edit rule: ${row.name}`}
                          title="Edit rule"
                          disabled={actionsBusy}
                          onClick={() => onEdit(row)}
                        >
                          <LuPencil size={15} aria-hidden="true" />
                        </button>
                        {/^setting:\d+$/.test(row.id) && (
                          <button
                            type="button"
                            className="text-button catalogue-admin-icon-button catalogue-admin-delete"
                            aria-label={`Delete rule: ${row.name}`}
                            title="Delete rule"
                            disabled={actionsBusy}
                            onClick={() => onDelete(row)}
                          >
                            <LuTrash2 size={15} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ) : editIconOnly ? (
                      <IconButton
                        aria-label={editLabel}
                        title={editLabel}
                        size="sm"
                        icon={<LuPencil />}
                        onClick={() => onEdit(row)}
                      />
                    ) : (
                      <button type="button" className="text-button" onClick={() => onEdit(row)}>
                        {editLabel} <LuArrowUpRight />
                      </button>
                    )}
                  </td>
                )}
              </tr>
              {expandedId === row.id && expandedContent && (
                <tr className="sa-expanded-row">
                  <td colSpan={readOnly ? 5 : 6}>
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
      {rows.length === 0 && emptyMessage && (
        <div className="sa-table-empty-footer">Showing 0–0 of 0</div>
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
            <SearchableSelect
              value={authority}
              onChange={(event) => setAuthority(event.target.value)}
            >
              <option>Budget Holder + Finance → CFO</option>
              <option>Finance → CFO</option>
            </SearchableSelect>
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
              ? `Available after reservation: ${formatMoney(available - amount)}`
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
            <div className="min-w-0">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search templates…"
                aria-label="Search notification templates"
              />
            </div>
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
              <Textarea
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
function DocumentTemplates({
  scope,
  onAdd,
  onEdit,
}: {
  scope: string;
  onAdd: () => void;
  onEdit: (record: RecordItem) => void;
}) {
  const { data } = useConfiguration();
  const [sources, setSources] = useState<{ id: number; name: string }[]>([]);
  const [order, setOrder] = useState('');
  const [kind, setKind] = useState('purchase_order');
  const [error, setError] = useState('');
  const [generationError, setGenerationError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  useEffect(() => {
    let active = true;
    adminConfigurationApi.templateSources()
      .then((items) => {
        if (active) {
          setSources(items);
        }
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : 'Could not load template information.',
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const rows = (data.records['Document templates'] || []).filter(
    (row) => scope === 'All schools' || row.scope === scope || row.scope === 'All schools',
  );
  return (
    <div className="sa-rail">
      {error && (
        <div role="alert" className="sa-callout">
          {error}
        </div>
      )}
      <Surface
        title="Records"
        count={<small>{rows.length} records</small>}
        note="Upload Word or fillable PDF templates. Files become available for automatic filling after approval."
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="sa-button"
              onClick={() => {
                setGenerationError('');
                setGeneratorOpen(true);
              }}
            >
              <LuDownload aria-hidden="true" /> Generate a document
            </button>
            <button type="button" className="sa-button" onClick={onAdd}>
              <LuPlus aria-hidden="true" /> Add template
            </button>
          </div>
        }
      >
        <RecordTable
          rows={rows}
          onEdit={onEdit}
          readOnly={false}
          valueHeading="Document / file"
          actionHeading="Actions"
          tableClassName="sa-document-templates-table"
          renderActions={(row) => (
            <IconButton
              variant="ghost"
              size="sm"
              icon={<LuPencil />}
              aria-label={`Edit ${row.name}`}
              title={`Edit ${row.name}`}
              onClick={() => onEdit(row)}
            />
          )}
          renderValue={(row) => (
            <>
              <span>{String(row.details?.document_type || '').replaceAll('_', ' ')}</span>
              <button
                className="sa-link"
                onClick={() =>
                  adminConfigurationApi
                    .downloadTemplate(
                      Number(row.details?.file_id),
                      String(row.details?.filename || 'template'),
                    )
                    .catch((reason) => setError(reason.message))
                }
              >
                <LuDownload /> {String(row.details?.filename || 'Download')}
              </button>
            </>
          )}
        />
      </Surface>
      <Dialog
        open={generatorOpen}
        onClose={() => {
          if (!generating) setGeneratorOpen(false);
        }}
        closeLabel="Close document generation"
        title="Generate a document"
        description="Fields are filled from the saved purchase order. Receipts also use its recorded delivery. Generated contracts still need normal review and signing."
        size="md"
        closeOnBackdrop={!generating}
        footer={
          <>
            <button
              type="button"
              className="sa-button"
              disabled={generating}
              onClick={() => setGeneratorOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="sa-generate-document"
              className="primary-button"
              disabled={generating || !order}
            >
              <LuDownload aria-hidden="true" /> {generating ? 'Generating…' : 'Generate document'}
            </button>
          </>
        }
      >
        <form
          id="sa-generate-document"
          className="sa-form-grid"
          onSubmit={async (event) => {
            event.preventDefault();
            setGenerationError('');
            setGenerating(true);
            try {
              const blob = await adminConfigurationApi.generateDocument(Number(order), kind);
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `${kind}-${order}${blob.type === 'application/pdf' ? '.pdf' : '.docx'}`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setGeneratorOpen(false);
            } catch (reason) {
              setGenerationError(
                reason instanceof Error ? reason.message : 'Could not generate this document.',
              );
            } finally {
              setGenerating(false);
            }
          }}
        >
          <label>
            Purchase order
            <SearchableSelect
              required
              disabled={!sources.length}
              value={order}
              onChange={(event) => setOrder(event.target.value)}
            >
              <option value="">
                {sources.length
                  ? 'Select a saved purchase order'
                  : 'No saved purchase orders available'}
              </option>
              {sources.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <label>
            Document type
            <SearchableSelect value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="purchase_order">Purchase order</option>
              <option value="receipt">Receipt</option>
              <option value="contract">Contract</option>
            </SearchableSelect>
          </label>
        </form>
        {!sources.length && <p className="mt-3 text-sm text-muted">No saved purchase orders are available.</p>}
        {generationError && <p role="alert" className="sa-callout sa-callout-error mt-3">{generationError}</p>}
      </Dialog>
    </div>
  );
}

function ProcurementSteps({
  selectedTab,
  scope,
  onSelect,
  onOpenDocumentTemplates,
  onEdit,
  onAdd,
}: {
  selectedTab: string;
  scope: string;
  onSelect: (tab: string) => void;
  onOpenDocumentTemplates: () => void;
  onEdit: (row: RecordItem, tab: string) => void;
  onAdd: (tab: string) => void;
}) {
  const {
    data: { records },
    busy,
    mutate,
  } = useConfiguration();
  const step =
    procurementSteps.find((candidate) => candidate.groups.some((group) => group.tab === selectedTab)) ||
    procurementSteps[0];
  const group = step.groups.find((candidate) => candidate.tab === selectedTab) || step.groups[0];
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const rows = (records[group.tab] || []).filter(
    (row) =>
      (scope === 'All schools' || row.scope === scope || row.scope === 'All schools') &&
      (status === 'All statuses' || row.status === status) &&
      `${row.name} ${row.code || ''} ${row.value}`.toLowerCase().includes(query.toLowerCase()),
  );
  const countFor = (tab: string) =>
    (records[tab] || []).filter(
      (row) => scope === 'All schools' || row.scope === scope || row.scope === 'All schools',
    ).length;
  const selectGroup = (tab: string) => {
    onSelect(tab);
    setQuery('');
    setStatus('All statuses');
  };
  return (
    <div className="sa-workspace sa-procurement-steps">
      <div className="sa-purchase-page-heading">
        <h1>Purchase rules</h1>
        <div className="sa-purchase-heading-actions">
          <button type="button" className="sa-button" onClick={() => setSimulatorOpen(true)}>
            Test a purchase <LuArrowRight aria-hidden="true" />
          </button>
          {['Contracts', 'Purchase orders & receipts'].includes(group.tab) && (
            <button
              type="button"
              className="sa-button"
              onClick={onOpenDocumentTemplates}
            >
              Document templates <LuArrowUpRight aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <nav className="sa-purchase-stepper" aria-label="Purchase steps">
        {procurementSteps.map((item) => (
          <Fragment key={item.id}>
            <button
              type="button"
              className="sa-purchase-step"
              aria-label={item.name}
              aria-current={step.id === item.id ? 'step' : undefined}
              onClick={() => selectGroup(item.groups[0].tab)}
            >
              <span>{item.name}</span>
            </button>
          </Fragment>
        ))}
      </nav>
      <div className="sa-purchase-layout">
        <Surface
          title="Configuration rules"
          count={<small>{rows.length} {rows.length === 1 ? 'rule' : 'rules'}</small>}
        >
          <div className="sa-toolbar sa-purchase-rule-toolbar">
            <div className="min-w-0">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search rules"
                aria-label="Search purchase rules"
              />
            </div>
            <label className="sa-purchase-filter">
              Rule type
              <SearchableSelect
                aria-label={`${step.name} rule type`}
                value={group.tab}
                onChange={(event) => selectGroup(event.target.value)}
              >
                {step.groups.map((child) => (
                  <option key={child.tab} value={child.tab}>
                    {child.name} ({countFor(child.tab)})
                  </option>
                ))}
              </SearchableSelect>
            </label>
            <label className="sa-purchase-filter">
              Status
              <SearchableSelect
                aria-label="Rule status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option>All statuses</option>
                <option>Active</option>
                <option>Inactive</option>
              </SearchableSelect>
            </label>
            <button type="button" className="primary-button" onClick={() => onAdd(group.tab)}>
              <LuPlus /> Add {group.tab === 'Approval levels' ? 'approval level' : 'rule'}
            </button>
          </div>
          <RecordTable
            rows={rows}
            onEdit={(row) => onEdit(row, group.tab)}
            onDelete={
              step.id === 'sourcing'
                ? (row) => {
                    if (window.confirm(`Delete the rule "${row.name}"?`)) {
                      const settingId = row.id.slice('setting:'.length);
                      void mutate(() => systemSettingsApi.deleteParameter(settingId));
                    }
                  }
                : undefined
            }
            actionsBusy={busy}
            readOnly={false}
            nameHeading="Rule"
            scopeHeading="Scope"
            valueHeading={group.tab === 'Approval levels' ? 'Description' : undefined}
            emptyMessage={
              query || status !== 'All statuses'
                ? 'No rules match these filters.'
                : `No ${group.name.toLocaleLowerCase()} configured yet.`
            }
            editLabel="Edit rule"
          />
        </Surface>
      </div>
      <RouteSimulator
        key={scope}
        scope={scope}
        open={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
      />
    </div>
  );
}

function EmergencyDeadlineControl() {
  const [id, setId] = useState('');
  const [days, setDays] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void systemSettingsApi.loadParameters(controller.signal).then((items) => {
      const setting = items.find((item) => item.key === 'emergency_deadline_days');
      if (setting) { setId(setting.id); setDays(setting.value); }
      setLoaded(true);
    }).catch((error: unknown) => { if (!controller.signal.aborted) { setMessage(error instanceof Error ? error.message : 'Could not load the emergency policy.'); setLoaded(true); } });
    return () => controller.abort();
  }, []);
  async function save() {
    if (!/^\d+$/.test(days) || Number(days) > 3650) { setMessage('Enter a whole number from 0 to 3650.'); return; }
    setBusy(true); setMessage('');
    try {
      const saved = await systemSettingsApi.saveParameter({ id, key: 'emergency_deadline_days', label: 'Emergency deadline in calendar days', value: days, valueType: 'integer', group: 'approvals', description: 'Requests needed within this number of calendar days are classified as emergencies.' }, Boolean(id));
      setId(saved.id); setMessage('Emergency deadline saved. It applies to new submissions.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save the emergency deadline.'); }
    finally { setBusy(false); }
  }
  async function disable() {
    setBusy(true); setMessage('');
    try {
      await systemSettingsApi.deleteParameter(id);
      setId(''); setDays(''); setMessage('Automatic emergency classification is disabled.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not disable the emergency deadline.'); }
    finally { setBusy(false); }
  }
  return (
    <Surface
      title="Emergency deadline"
      note="Requests needed within this number of calendar days are automatically classified as emergencies and follow a matching emergency route."
    >
      <div className="sa-emergency-deadline-controls">
        <label>
          Calendar days
          <input
            type="number"
            min="0"
            max="3650"
            step="1"
            value={days}
            onChange={(event) => setDays(event.target.value)}
            disabled={!loaded || busy}
          />
        </label>
        <button type="button" className="sa-button" disabled={!loaded || busy} onClick={() => void save()}>
          Save deadline
        </button>
        {id && (
          <button type="button" className="sa-button" disabled={!loaded || busy} onClick={() => void disable()}>
            Disable automatic classification
          </button>
        )}
      </div>
      {loaded && !id && <p>Not configured.</p>}
      {message && <p role="status">{message}</p>}
    </Surface>
  );
}

function ApprovalRoutesPage({
  rows,
  onEdit,
  onAdd,
  scope,
}: {
  rows: RecordItem[];
  onEdit: (row: RecordItem) => void;
  onAdd: (row: RecordItem) => void;
  scope: string;
}) {
  const { data, busy, mutate } = useConfiguration();
  const [deletingRoute, setDeletingRoute] = useState<RecordItem | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All requisition types');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [departmentFilter, setDepartmentFilter] = useState('All departments');
  const [createOpen, setCreateOpen] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [description, setDescription] = useState('');
  const [routeType, setRouteType] = useState('any');
  const [routeDepartment, setRouteDepartment] = useState('');
  const [stagesRoute, setStagesRoute] = useState<RecordItem | null>(null);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const departments = data.records['Schools & departments'].filter((row) => row.id.startsWith('department:'));
  const statuses = [...new Set(rows.map((row) => row.status))].sort();
  const requisitionTypes = [...new Set(rows.map((row) => String(row.details?.requisition_type || 'any')))].sort();
  const visibleRows = rows.filter((row) => {
    const department = departments.find((item) => item.id === `department:${row.details?.requester_department}`);
    const type = String(row.details?.requisition_type || 'any');
    const searchable = `${row.name} ${row.code || ''} ${row.value} ${row.owner} ${String(row.details?.requester_role || '')} ${department?.name || ''}`;
    return (
      searchable.toLowerCase().includes(query.toLowerCase()) &&
      (typeFilter === 'All requisition types' || type === typeFilter) &&
      (statusFilter === 'All statuses' || row.status === statusFilter) &&
      (departmentFilter === 'All departments' || String(row.details?.requester_department || '') === departmentFilter)
    );
  });
  const stageList = (route: RecordItem) =>
    (Array.isArray(route.details?.stages) ? route.details.stages : []) as {
      name?: string;
      order?: number;
      approval_level?: number | null;
      is_parallel?: boolean;
      is_required?: boolean;
    }[];
  const routeColumns: DataTableColumn<RecordItem>[] = [
    {
      key: 'route',
      header: 'Route name / description',
      cell: (row) => (
        <div className="sa-approval-route-name">
          <strong>{row.name}</strong>
          <span>{row.code || row.value || 'No description'}</span>
        </div>
      ),
    },
    {
      key: 'trigger',
      header: 'Trigger conditions',
      cell: (row) => {
        const department = departments.find((item) => item.id === `department:${row.details?.requester_department}`);
        return (
          <span className="sa-approval-trigger" title={`${row.details?.requester_role || 'Any role'} · ${department?.name || 'Any department'}`}>
            Priority {String(row.details?.selection_priority ?? 1000)} · {String(row.details?.requester_role || 'Any role')} · {department?.name || 'Any department'}
          </span>
        );
      },
    },
    {
      key: 'stages',
      header: 'Approval stages',
      cell: (row) => `${stageList(row).length} ${stageList(row).length === 1 ? 'stage' : 'stages'}`,
      className: 'whitespace-nowrap',
    },
    { key: 'status', header: 'Status', cell: (row) => <Badge>{row.status}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <div className="sa-approval-route-actions">
          <IconButton
            variant="outline"
            size="sm"
            icon={<LuEye />}
            aria-label={`View stages for ${row.name}`}
            title="View stages"
            onClick={() => setStagesRoute(row)}
          />
          <IconButton
            variant="outline"
            size="sm"
            icon={<LuPencil />}
            aria-label={`Edit ${row.name}`}
            title="Edit route"
            onClick={() => onEdit(row)}
          />
          {row.id.startsWith('route:') && (
            <IconButton
              variant="outline"
              size="sm"
              icon={<LuTrash2 />}
              aria-label={`Delete ${row.name}`}
              title="Delete route"
              disabled={busy}
              onClick={() => {
                setDeleteError('');
                setDeletingRoute(row);
              }}
            />
          )}
        </div>
      ),
    },
  ];

  async function deleteRoute() {
    if (!deletingRoute) return;
    let failure = '';
    const deleted = await mutate(async () => {
      try {
        await adminConfigurationApi.deleteWorkflowRoute(deletingRoute.id.slice('route:'.length));
      } catch (reason) {
        failure = reason instanceof Error ? reason.message : '';
        throw reason;
      }
    });
    if (deleted) setDeletingRoute(null);
    else setDeleteError(failure || 'The route could not be deleted.');
  }

  function createRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedDepartment = departments.find((department) => department.id === routeDepartment);
    const record: RecordItem = {
      id: crypto.randomUUID(),
      name: routeName.trim(),
      scope: 'All schools',
      owner: 'System Administrator',
      value: description.trim(),
      status: 'Draft',
      code: '',
      details: {
        requisition_type: routeType,
        requester_department: selectedDepartment ? Number(selectedDepartment.id.split(':')[1]) : null,
        is_emergency_path: false,
        selection_priority: 1000,
        stages: [],
      },
    };
    setCreateOpen(false);
    setRouteName('');
    setDescription('');
    setRouteType('any');
    setRouteDepartment('');
    onAdd(record);
  }

  return (
    <div className="sa-approval-routes-page">
      <div className="sa-page-heading sa-approval-routes-heading">
        <div>
          <h1>Approval Routes</h1>
          <p>Configure approval routes and the stages requests follow.</p>
        </div>
        <div className="sa-actions">
          <button type="button" className="sa-button" onClick={() => setSimulatorOpen(true)}>
            Test route <LuArrowRight aria-hidden="true" />
          </button>
          <button type="button" className="primary-button" onClick={() => setCreateOpen(true)}>
            <LuPlus aria-hidden="true" /> Add New Route
          </button>
        </div>
      </div>

      <EmergencyDeadlineControl />

      <Surface title="Approval routes" count={<small>{visibleRows.length} routes</small>}>
        <div className="sa-toolbar sa-approval-routes-toolbar">
          <div className="sa-approval-routes-search">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search routes..."
              aria-label="Search approval routes"
            />
          </div>
          <div className="sa-approval-routes-filters">
            <SearchableSelect enableSearch={false} aria-label="Filter by requisition type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option>All requisition types</option>
              {requisitionTypes.map((type) => <option key={type} value={type}>{type === 'any' ? 'Any type' : type}</option>)}
            </SearchableSelect>
            <SearchableSelect aria-label="Filter by route status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option>All statuses</option>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </SearchableSelect>
            <SearchableSelect aria-label="Filter by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
              <option>All departments</option>
              {departments.map((department) => <option key={department.id} value={department.id.split(':')[1]}>{department.name}</option>)}
            </SearchableSelect>
          </div>
        </div>
        <DataTable
          label="Approval routes"
          columns={routeColumns}
          rows={visibleRows}
          rowKey={(row) => row.id}
          minWidthClass="min-w-240"
          framed={false}
          className="sa-approval-routes-table"
          empty={{
            title: rows.length ? 'No routes match these filters.' : 'No approval routes configured yet.',
            description: rows.length ? undefined : 'Add a route to define the approval stages for matching requests.',
          }}
          footerNote={`${rows.length} configured ${rows.length === 1 ? 'route' : 'routes'}`}
        />
      </Surface>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create new approval route"
        description="Add route details, then design the approval stages."
        size="md"
        className="sa-approval-route-dialog"
        footer={
          <>
            <button type="button" className="sa-button" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" form="sa-create-approval-route" className="primary-button">
              Create &amp; design route <LuArrowRight aria-hidden="true" />
            </button>
          </>
        }
      >
        <form id="sa-create-approval-route" className="sa-form-grid sa-approval-route-setup" onSubmit={createRoute}>
          <label className="sa-wide">
            Route name
            <input autoFocus required value={routeName} onChange={(event) => setRouteName(event.target.value)} placeholder="e.g. Capital expenditure approval" />
          </label>
          <label className="sa-wide">
            Description
            <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What this route is for" />
          </label>
          <label className="sa-wide">
            Default requisition type
            <SearchableSelect value={routeType} onChange={(event) => setRouteType(event.target.value)}>
              <option value="any">Any</option>
              <option value="goods">Goods</option>
              <option value="services">Services</option>
            </SearchableSelect>
          </label>
          <label className="sa-wide">
            Applicable department
            <SearchableSelect value={routeDepartment} onChange={(event) => setRouteDepartment(event.target.value)}>
              <option value="">Any department</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </SearchableSelect>
          </label>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(stagesRoute)}
        onClose={() => setStagesRoute(null)}
        title={stagesRoute?.name || 'Approval stages'}
        description={stagesRoute?.code || 'Configured route stages'}
        size="md"
        className="sa-approval-route-dialog"
        footer={<button type="button" className="sa-button" onClick={() => setStagesRoute(null)}>Close</button>}
      >
        {stagesRoute && (
          <div className="sa-approval-stage-list">
            {stageList(stagesRoute).length ? stageList(stagesRoute).map((stage, index) => {
              const level = data.approval_levels.find((item) => item.id === stage.approval_level);
              return (
                <div key={`${stage.order || index + 1}-${stage.name || 'stage'}`}>
                  <span>Stage {stage.order || index + 1}</span>
                  <strong>{stage.name || 'Unnamed stage'}</strong>
                  <small>{level ? `${level.name} · ${level.role}` : 'Approval authority not assigned'} · {stage.is_parallel ? 'Parallel' : 'Sequential'} · {stage.is_required === false ? 'Optional' : 'Required'}</small>
                </div>
              );
            }) : <p className="m-0 text-muted">No approval stages have been configured for this route.</p>}
          </div>
        )}
      </Dialog>

      <Dialog
        open={Boolean(deletingRoute)}
        onClose={() => setDeletingRoute(null)}
        title={`Delete ${deletingRoute?.name || 'route'}?`}
        description="New requests will no longer use this route. This cannot be undone."
        size="sm"
        className="sa-approval-route-dialog"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingRoute(null)} disabled={busy}>Cancel</Button>
            <Button variant="danger" loading={busy} onClick={() => void deleteRoute()}>
              <LuTrash2 aria-hidden="true" /> Delete route
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <p className="m-0">
            Its approval stages ({deletingRoute ? stageList(deletingRoute).length : 0}) and escalation rules are deleted with it.
            Past requests keep their approval history. A route with requests waiting for approval cannot be deleted:
            deactivate it once they finish.
          </p>
          {deleteError && <InlineAlert tone="error">{deleteError}</InlineAlert>}
        </div>
      </Dialog>

      <RouteSimulator scope={scope} open={simulatorOpen} onClose={() => setSimulatorOpen(false)} />
    </div>
  );
}
function RouteSimulator({
  scope = 'All schools',
  open,
  onClose,
}: {
  scope?: string;
  open: boolean;
  onClose: () => void;
}) {
  const { data } = useConfiguration();
  const [amount, setAmount] = useState(1);
  const [budget, setBudget] = useState(0);
  const [centreId, setCentreId] = useState('');
  const [type, setType] = useState('goods');
  const [eligible, setEligible] = useState(true);
  const [emergency, setEmergency] = useState(false);
  const [requesterId, setRequesterId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [requiredDate, setRequiredDate] = useState('');
  const [result, setResult] = useState<RouteSimulationResult | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  return (
    <>
      <Dialog
        open={open}
        title="Test a purchase"
        description="Preview how the purchase approval rules apply to a request."
        onClose={onClose}
        size="lg"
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
                  scope,
                  ...(requesterId ? { requester_id: Number(requesterId) } : {}),
                  ...(departmentId ? { department_id: Number(departmentId) } : {}),
                  ...(requiredDate ? { required_date: requiredDate } : {}),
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
            <label>Requester
              <SearchableSelect value={requesterId} onChange={(event) => setRequesterId(event.target.value)}><option value="">Current administrator</option>{data.users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</SearchableSelect>
            </label>
            <label>Request department
              <SearchableSelect value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}><option value="">None selected</option>{data.records['Schools & departments'].filter((row) => row.id.startsWith('department:')).map((row) => <option key={row.id} value={row.id.split(':')[1]}>{row.name} · {row.scope}</option>)}</SearchableSelect>
            </label>
            <label>Required date <input type="date" value={requiredDate} onChange={(event) => setRequiredDate(event.target.value)} /></label>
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
              <SearchableSelect value={type} onChange={(event) => setType(event.target.value)}>
                <option value="goods">Goods</option>
                <option value="services">Services</option>
              </SearchableSelect>
            </label>
            <label>
              Cost centre allocation
              <SearchableSelect
                value={centreId}
                onChange={(event) => setCentreId(event.target.value)}
              >
                <option value="">Use a scenario budget</option>
                {data.records['Cost centres']
                  .filter(
                    (row) =>
                      row.details?.allocation_id &&
                      (scope === 'All schools' ||
                        row.scope === scope ||
                        row.scope === 'All schools'),
                  )
                  .map((row) => (
                    <option key={row.id} value={row.id.split(':')[1]}>
                      {row.name}
                    </option>
                  ))}
              </SearchableSelect>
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
      </Dialog>
      {result && (
        <Dialog
          open
          title="Simulation result"
          description="How the route was chosen"
          onClose={() => setResult(null)}
          size="md"
        >
          <div aria-live="polite">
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
          </div>
        </Dialog>
      )}
    </>
  );
}
