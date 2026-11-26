import { adminConfigurationApi } from '../api/settings/systemSettings.ts';
import { useEffect, useMemo, useState } from 'react';
import { LuArrowRight, LuPlus, LuX } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import {
  systemSettingsApi,
  type AlertTemplateRecord,
  type FinancialPeriodKind,
  type FinancialPeriodRecord,
  type FinancialPeriodStatus,
  type SystemParameterRecord,
} from '../api/settings/systemSettings.ts';
import { formatDate } from '../lib/format/index.ts';
import { SearchInput, SearchableSelect } from '../design-system/ui/index.ts';

const isApiConfigured = import.meta.env.VITE_DATA_SOURCE !== 'demo';

interface FinancialPeriod {
  id: string;
  name: string;
  code: string;
  kind: 'Financial year' | 'Budget period';
  status: 'Active' | 'Closed' | 'Upcoming';
  startDate: string;
  endDate: string;
  parentId?: string | null;
  isClosed?: boolean;
  termCount?: number | null;
}
const initialPeriods: FinancialPeriod[] = [
  {
    id: 'fy-2026',
    name: 'Financial year 2026',
    code: 'FY-2026',
    kind: 'Financial year',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'Active',
    parentId: null,
    isClosed: false,
    termCount: 3,
  },
  {
    id: 'term-1-2026',
    name: 'Term 1, 2026',
    code: 'Budget period, FY-2026',
    kind: 'Budget period',
    startDate: '2026-01-01',
    endDate: '2026-04-30',
    status: 'Closed',
    parentId: 'fy-2026',
    isClosed: false,
  },
  {
    id: 'term-2-2026',
    name: 'Term 2, 2026',
    code: 'Budget period, FY-2026',
    kind: 'Budget period',
    startDate: '2026-05-01',
    endDate: '2026-08-31',
    status: 'Closed',
    parentId: 'fy-2026',
    isClosed: false,
  },
  {
    id: 'term-3-2026',
    name: 'Term 3, 2026',
    code: 'Budget period, FY-2026',
    kind: 'Budget period',
    startDate: '2026-09-01',
    endDate: '2026-12-31',
    status: 'Active',
    parentId: 'fy-2026',
    isClosed: false,
  },
  {
    id: 'fy-2027',
    name: 'Financial year 2027',
    code: 'FY-2027',
    kind: 'Financial year',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    status: 'Upcoming',
    parentId: null,
    isClosed: false,
    termCount: 0,
  },
];
const initialTemplates: AlertTemplateRecord[] = [
  {
    id: 'template-1',
    name: 'Approval request received',
    event: 'approval_request',
    channel: 'in_app',
    subject: 'Approval required: {requisition}',
    body: 'A procurement request is waiting for your review.',
    active: true,
  },
  {
    id: 'template-2',
    name: 'Requisition approved',
    event: 'general',
    channel: 'email',
    subject: 'Request approved: {requisition}',
    body: 'Your procurement request has been approved.',
    active: true,
  },
  {
    id: 'template-3',
    name: 'Delivery expected',
    event: 'delivery_expected',
    channel: 'in_app',
    subject: 'Delivery due: {purchase_order}',
    body: 'A delivery is expected for this purchase order.',
    active: true,
  },
];
const initialParameters: SystemParameterRecord[] = [
  {
    id: 'currency',
    key: 'procurement.default_currency',
    label: 'Default currency',
    value: 'UGX',
    valueType: 'string',
    group: 'procurement',
    description: 'Currency used for procurement amounts.',
    isEditable: true,
    isSecret: false,
  },
  {
    id: 'quotes',
    key: 'procurement.require_three_quotes',
    label: 'Require three quotations',
    value: 'true',
    valueType: 'boolean',
    group: 'procurement',
    description: 'Require comparative quotations when applicable.',
    isEditable: true,
    isSecret: false,
  },
  {
    id: 'fiscal-start',
    key: 'finance.fiscal_year_start',
    label: 'Financial year start',
    value: '01-01',
    valueType: 'string',
    group: 'finance',
    description: 'Month and day when the financial year begins.',
    isEditable: true,
    isSecret: false,
  },
  {
    id: 'po-prefix',
    key: 'procurement.purchase_order_prefix',
    label: 'Purchase order prefix',
    value: 'GH-PO',
    valueType: 'string',
    group: 'procurement',
    description: 'Prefix used when issuing purchase orders.',
    isEditable: true,
    isSecret: false,
  },
];

type SettingsTab = 'Financial periods' | 'Alert templates' | 'System parameters';
type Editor =
  | { type: 'period'; item?: FinancialPeriod | FinancialPeriodRecord }
  | { type: 'template'; item?: AlertTemplateRecord }
  | { type: 'parameter'; item?: SystemParameterRecord };

function statusClass(status: string) {
  return status.toLowerCase().replaceAll(' ', '-');
}

function displayGroup(group: string) {
  return group.charAt(0).toUpperCase() + group.slice(1);
}

function displayChannel(channel: string) {
  return channel === 'in_app' ? 'In-app' : channel.toUpperCase();
}

function toDisplayPeriod(period: FinancialPeriodRecord): FinancialPeriod {
  return {
    ...period,
    kind: period.kind === 'financial_year' ? 'Financial year' : 'Budget period',
    status: (period.status.charAt(0).toUpperCase() + period.status.slice(1)) as FinancialPeriod['status'],
  };
}

function periodFieldKey(key: string) {
  return ({ start_date: 'startDate', end_date: 'endDate', parent: 'parentId', __all__: 'general' } as Record<string, string>)[key] ?? key;
}

function fieldErrorsFrom(reason: unknown): Record<string, string> {
  const body = reason instanceof ApiError ? reason.body : undefined;
  if (!body || typeof body !== 'object') return {};
  return Object.fromEntries(Object.entries(body).flatMap(([key, value]) => {
    const message = Array.isArray(value) ? value.join(' ') : typeof value === 'string' ? value : '';
    return message ? [[key, message]] : [];
  }));
}

const notificationEvents = [
  ['approval_request', 'Approval request'],
  ['rfq_closing', 'RFQ closing'],
  ['budget_exhaustion', 'Budget exhaustion'],
  ['po_issued', 'Purchase order issued'],
  ['delivery_expected', 'Delivery expected'],
  ['delivery_delayed', 'Delivery delayed'],
  ['contract_expiry', 'Contract expiry'],
  ['supplier_performance', 'Supplier performance'],
  ['procurement_config_changed', 'Procurement configuration changed'],
  ['general', 'General'],
];

export function SystemSettingsPage({ onSaved }: { onSaved: (message: string) => void }) {
  const [tab, setTab] = useState<SettingsTab>('Financial periods');
  const [periods, setPeriods] = useState(() => isApiConfigured ? [] : initialPeriods);
  const [serverPeriods, setServerPeriods] = useState<FinancialPeriodRecord[]>([]);
  const [periodCount, setPeriodCount] = useState(0);
  const [periodNext, setPeriodNext] = useState<string | null>(null);
  const [periodPrevious, setPeriodPrevious] = useState<string | null>(null);
  const [periodPage, setPeriodPage] = useState(1);
  const [periodError, setPeriodError] = useState('');
  const [periodLoadedKey, setPeriodLoadedKey] = useState('');
  const [periodReload, setPeriodReload] = useState(0);
  const [financialYears, setFinancialYears] = useState<FinancialPeriodRecord[]>([]);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [periodSaving, setPeriodSaving] = useState(false);
  const [periodDeleting, setPeriodDeleting] = useState(false);
  const [periodModalError, setPeriodModalError] = useState('');
  const [periodFieldErrors, setPeriodFieldErrors] = useState<Record<string, string>>({});
  const [periodCode, setPeriodCode] = useState('');
  const [periodKind, setPeriodKind] = useState<FinancialPeriodKind>('financial_year');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [templates, setTemplates] = useState<AlertTemplateRecord[]>(initialTemplates);
  const [parameters, setParameters] = useState<SystemParameterRecord[]>(initialParameters);
  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('All years');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [apiLoading, setApiLoading] = useState(isApiConfigured);
  const [apiError, setApiError] = useState('');
  const periodRequestKey = JSON.stringify([periodPage, debouncedQuery, yearFilter, statusFilter, periodReload]);
  const periodLoading = isApiConfigured && periodLoadedKey !== periodRequestKey;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!isApiConfigured) return;
    const controller = new AbortController();
    systemSettingsApi.loadFinancialYears(controller.signal)
      .then((loaded) => { if (!controller.signal.aborted) setFinancialYears(loaded); })
      .catch((reason) => { if (!controller.signal.aborted) setPeriodError(reason instanceof Error ? reason.message : 'Unable to load financial years.'); });
    return () => controller.abort();
  }, [periodReload, periods]);

  useEffect(() => {
    if (!isApiConfigured) return;
    const controller = new AbortController();
    systemSettingsApi.listFinancialPeriods({
      page: periodPage,
      search: debouncedQuery,
      year: yearFilter === 'All years' ? undefined : yearFilter,
      status: statusFilter === 'All statuses' ? undefined : statusFilter.toLowerCase(),
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted) return;
        setPeriodError('');
        setServerPeriods(result.results);
        setPeriodCount(result.count);
        setPeriodNext(result.next);
        setPeriodPrevious(result.previous);
      })
      .catch((reason) => { if (!controller.signal.aborted) setPeriodError(reason instanceof Error ? reason.message : 'Unable to load financial periods.'); })
      .finally(() => { if (!controller.signal.aborted) setPeriodLoadedKey(periodRequestKey); });
    return () => controller.abort();
  }, [periodPage, debouncedQuery, yearFilter, statusFilter, periodReload, periodRequestKey]);

  useEffect(() => {
    if (!isApiConfigured) return;
    const controller = new AbortController();
    Promise.all([
      systemSettingsApi.loadTemplates(controller.signal),
      systemSettingsApi.loadParameters(controller.signal),
    ])
      .then(([loadedTemplates, loadedParameters]) => {
        if (controller.signal.aborted) return;
        setTemplates(loadedTemplates);
        setParameters(loadedParameters);
        setApiError('');
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setApiError(reason instanceof Error ? reason.message : 'Unable to load system settings.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setApiLoading(false);
      });
    return () => controller.abort();
  }, []);

  const availableFinancialYears = useMemo(() => isApiConfigured
    ? financialYears
    : periods.filter((period) => period.kind === 'Financial year').map((period) => ({
      ...period,
      kind: 'financial_year' as const,
      status: period.status.toLowerCase() as FinancialPeriodStatus,
      parentId: period.parentId ?? null,
      isClosed: period.isClosed ?? false,
      termCount: period.termCount ?? 0,
    })), [financialYears, periods]);
  const years = useMemo(
    () => ['All years', ...new Set(availableFinancialYears.map((period) => period.startDate.slice(0, 4)))],
    [availableFinancialYears],
  );
  const filteredPeriods = useMemo(
    () =>
      periods.filter((period) => {
        const matchesQuery = `${period.name} ${period.code}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        const matchesYear = yearFilter === 'All years' || period.startDate.startsWith(yearFilter);
        const matchesStatus = statusFilter === 'All statuses' || period.status === statusFilter;
        return matchesQuery && matchesYear && matchesStatus;
      }),
    [periods, query, yearFilter, statusFilter],
  );
  const displayedPeriods = isApiConfigured ? serverPeriods.map(toDisplayPeriod) : filteredPeriods;
  const displayedCount = isApiConfigured ? periodCount : filteredPeriods.length;

  async function openAdd() {
    if (tab === 'Financial periods') {
      try { setPeriodCode((await adminConfigurationApi.reserveCode('period')).code); }
      catch (error) { setApiError(error instanceof Error ? error.message : 'Could not generate a code.'); return; }
      setPeriodKind('financial_year');
      setPeriodModalError('');
      setPeriodFieldErrors({});
      setDeleteConfirm(false);
      setEditor({ type: 'period' });
    }
    else if (tab === 'Alert templates') setEditor({ type: 'template' });
    else setEditor({ type: 'parameter' });
  }

  async function openPeriod(item?: FinancialPeriod | FinancialPeriodRecord) {
    try { setPeriodCode(item?.code || (await adminConfigurationApi.reserveCode('period')).code); }
    catch (error) { setApiError(error instanceof Error ? error.message : 'Could not generate a code.'); return; }
    setPeriodKind(item?.kind === 'budget_period' || item?.kind === 'Budget period' ? 'budget_period' : 'financial_year');
    setPeriodModalError('');
    setPeriodFieldErrors({});
    setDeleteConfirm(false);
    setEditor({ type: 'period', item });
  }

  async function saveForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const form = new FormData(event.currentTarget);
    if (editor.type === 'period') {
      const kind = String(form.get('kind')) as FinancialPeriodKind;
      const name = String(form.get('name')).trim();
      const period: FinancialPeriod = {
        id: editor.item?.id ?? `period-${crypto.randomUUID()}`,
        name,
        kind: kind === 'financial_year' ? 'Financial year' : 'Budget period',
        code: String(form.get('code')).trim(),
        startDate: String(form.get('startDate')),
        endDate: String(form.get('endDate')),
        status: editor.item?.status
          ? (editor.item.status.charAt(0).toUpperCase() + editor.item.status.slice(1)) as FinancialPeriod['status']
          : 'Upcoming',
        parentId: kind === 'budget_period' ? String(form.get('parentId')) : null,
        isClosed: editor.item?.isClosed ?? false,
      };
      if (isApiConfigured) {
        setPeriodSaving(true);
        setPeriodModalError('');
        setPeriodFieldErrors({});
        try {
          await systemSettingsApi.saveFinancialPeriod({
            id: editor.item?.id,
            name: period.name,
            code: period.code,
            kind,
            parentId: period.parentId ?? null,
            startDate: period.startDate,
            endDate: period.endDate,
            isClosed: period.isClosed ?? false,
          }, Boolean(editor.item));
          setPeriodPage(1);
          setPeriodReload((value) => value + 1);
        } catch (reason) {
          const errors = fieldErrorsFrom(reason);
          setPeriodFieldErrors(Object.fromEntries(Object.entries(errors).map(([key, value]) => [periodFieldKey(key), value])));
          setPeriodModalError(errors.detail ?? errors.__all__ ?? (Object.keys(errors).length ? '' : reason instanceof Error ? reason.message : 'Unable to save financial period.'));
          return;
        } finally {
          setPeriodSaving(false);
        }
      } else {
        setPeriods((current) => editor.item
          ? current.map((item) => item.id === period.id ? period : item)
          : [...current, period].sort((a, b) => a.startDate.localeCompare(b.startDate)));
      }
    } else if (editor.type === 'template') {
      const template: AlertTemplateRecord = {
        id: editor.item?.id ?? `template-${crypto.randomUUID()}`,
        name: String(form.get('name')).trim(),
        event: String(form.get('event')).trim(),
        channel: String(form.get('channel')),
        subject: String(form.get('subject')).trim(),
        body: String(form.get('body')).trim(),
        active: form.get('active') === 'on',
      };
      if (isApiConfigured) {
        try {
          const saved = await systemSettingsApi.saveTemplate(template, Boolean(editor.item));
          setTemplates((current) =>
            editor.item
              ? current.map((item) => (item.id === saved.id ? saved : item))
              : [...current, saved],
          );
          setApiError('');
        } catch (reason) {
          setApiError(reason instanceof Error ? reason.message : 'Unable to save alert template.');
          return;
        }
      } else {
        setTemplates((current) =>
          editor.item
            ? current.map((item) => (item.id === template.id ? template : item))
            : [...current, template],
        );
      }
    } else {
      const parameter: SystemParameterRecord = {
        id: editor.item?.id ?? `parameter-${crypto.randomUUID()}`,
        key: String(form.get('key')).trim(),
        label: String(form.get('label')).trim(),
        value: String(form.get('value')).trim(),
        valueType: String(form.get('valueType')) as SystemParameterRecord['valueType'],
        group: String(form.get('group')),
        description: String(form.get('description')).trim(),
        isEditable: true,
        isSecret: false,
      };
      if (isApiConfigured) {
        try {
          const saved = await systemSettingsApi.saveParameter(parameter, Boolean(editor.item));
          setParameters((current) =>
            editor.item
              ? current.map((item) => (item.id === saved.id ? saved : item))
              : [...current, saved],
          );
          setApiError('');
        } catch (reason) {
          setApiError(
            reason instanceof Error ? reason.message : 'Unable to save system parameter.',
          );
          return;
        }
      } else {
        setParameters((current) =>
          editor.item
            ? current.map((item) => (item.id === parameter.id ? parameter : item))
            : [...current, parameter],
        );
      }
    }
    const savedType = editor.type;
    setEditor(null);
    setPeriodFieldErrors({});
    setPeriodModalError('');
    setDeleteConfirm(false);
    onSaved(
      savedType === 'period'
        ? 'Financial period saved.'
        : savedType === 'template'
          ? 'Alert template saved successfully'
          : 'System parameter saved successfully',
    );
  }

  async function deletePeriod() {
    if (editor?.type !== 'period' || !editor.item) return;
    setPeriodDeleting(true);
    setPeriodModalError('');
    setPeriodFieldErrors({});
    try {
      await systemSettingsApi.deleteFinancialPeriod(editor.item.id);
      setEditor(null);
      setDeleteConfirm(false);
      setPeriodPage(1);
      setPeriodReload((value) => value + 1);
      onSaved('Financial period deleted.');
    } catch (reason) {
      const errors = fieldErrorsFrom(reason);
      setPeriodModalError(errors.detail ?? (reason instanceof Error ? reason.message : 'Unable to delete financial period.'));
    } finally {
      setPeriodDeleting(false);
    }
  }

  const actionText =
    tab === 'Financial periods'
      ? 'Add year / period'
      : tab === 'Alert templates'
        ? 'Add template'
        : 'Add parameter';

  return (
    <div className="system-settings">
      <div className="system-settings-heading">
        <div>
          <h1>System settings</h1>
          <p>Define financial years and the budget periods (terms) inside them.</p>
        </div>
        <button className="primary-button" type="button" onClick={openAdd}>
          <LuPlus size={16} aria-hidden="true" />
          {actionText}
        </button>
      </div>
      <div className="system-settings-tabs" role="tablist" aria-label="System settings sections">
        {(['Financial periods', 'Alert templates', 'System parameters'] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => {
              setTab(item);
              setQuery('');
            }}
          >
            {item}
          </button>
        ))}
      </div>
      {tab !== 'Financial periods' && apiLoading && (
        <p role="status" className="settings-api-message">
          Loading alert templates and system parameters…
        </p>
      )}
      {tab !== 'Financial periods' && apiError && (
        <p role="alert" className="settings-api-error">
          {apiError}
        </p>
      )}

      {tab === 'Financial periods' && periodLoading && (
        <p role="status" className="settings-api-message">Loading financial periods…</p>
      )}
      {tab === 'Financial periods' && periodError && (
        <div role="alert" className="settings-api-error">
          <span>{periodError}</span>
          <button type="button" className="text-button" onClick={() => setPeriodReload((value) => value + 1)}>Retry</button>
        </div>
      )}

      {tab === 'Financial periods' ? (
        <>
          <section className="settings-panel">
            <div className="settings-table-heading">
              <h2>Financial years &amp; budget periods</h2>
              <span>{displayedCount} {displayedCount === 1 ? 'record' : 'records'}</span>
            </div>
            <div className="system-settings-filters">
              <SearchInput value={query} onValueChange={(value) => { setQuery(value); setPeriodPage(1); }} placeholder="Search year or period" aria-label="Search year or period" />
              <SearchableSelect
                className="system-settings-year-filter"
                aria-label="Filter by year"
                value={yearFilter}
                onChange={(event) => { setYearFilter(event.target.value); setPeriodPage(1); }}
              >
                {years.map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </SearchableSelect>
              <SearchableSelect
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => { setStatusFilter(event.target.value); setPeriodPage(1); }}
              >
                <option>All statuses</option>
                <option>Active</option>
                <option>Closed</option>
                <option>Upcoming</option>
              </SearchableSelect>
            </div>
            <div className="settings-table-wrap">
              <table className="settings-table">
                <thead>
                  <tr>
                    <th>Year / period</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedPeriods.map((period) => (
                    <tr key={period.id}>
                      <td>
                        <div className={period.kind === 'Budget period' ? 'settings-period-term' : undefined}>
                          <strong>{period.name}</strong>
                          <small>{period.kind === 'Budget period'
                            ? `Budget period, ${availableFinancialYears.find((year) => year.id === period.parentId)?.code ?? period.code}`
                            : period.code}</small>
                          {period.kind === 'Financial year' && <small>{period.termCount ?? 0} terms</small>}
                        </div>
                      </td>
                      <td>{formatDate(period.startDate)}</td>
                      <td>{formatDate(period.endDate)}</td>
                      <td>
                        <span className={`settings-status ${statusClass(period.status)}`}>
                          {period.status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => openPeriod(period)}
                        >
                          Manage <LuArrowRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!periodLoading && !periodError && !displayedPeriods.length && (
                <div className="settings-empty">
                  <p>No financial years yet</p>
                  <button className="primary-button" type="button" onClick={openAdd}>Add year / period</button>
                </div>
              )}
            </div>
            <div className="settings-count">
              <span>Showing {displayedCount ? `${(periodPage - 1) * 20 + 1}–${(periodPage - 1) * 20 + displayedPeriods.length}` : '0'} of {displayedCount}</span>
              {isApiConfigured && <span className="settings-pagination">
                <button className="secondary-button" type="button" disabled={!periodPrevious || periodLoading} onClick={() => setPeriodPage((page) => Math.max(1, page - 1))}>Previous</button>
                <button className="secondary-button" type="button" disabled={!periodNext || periodLoading} onClick={() => setPeriodPage((page) => page + 1)}>Next</button>
              </span>}
            </div>
          </section>
          <section className="settings-panel settings-calendar">
            <div>
              <h2>Financial calendar</h2>
              <p>
                Authorised finance administrators configure years, periods and transaction controls.
              </p>
              <small>Budget amounts stay with authorised budget roles.</small>
            </div>
            <button
              className="secondary-button"
              type="button"
              onClick={() => openPeriod(displayedPeriods.find((period) => period.kind === 'Budget period'))}
            >
              Manage period <LuArrowRight size={14} aria-hidden="true" />
            </button>
          </section>
        </>
      ) : tab === 'Alert templates' ? (
        <section className="settings-panel">
          <div className="settings-table-heading"><h2>Alert templates</h2><span>{templates.length} {templates.length === 1 ? 'template' : 'templates'}</span></div>
          <div className="settings-table-wrap">
            <table className="settings-table">
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Event</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((template) => (
                  <tr key={template.id}>
                    <td>
                      <strong>{template.name}</strong>
                      <small>{template.subject}</small>
                    </td>
                    <td>
                      {notificationEvents.find(([value]) => value === template.event)?.[1] ??
                        template.event}
                    </td>
                    <td>{displayChannel(template.channel)}</td>
                    <td>
                      <span className={`settings-status ${template.active ? 'active' : 'closed'}`}>
                        {template.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => setEditor({ type: 'template', item: template })}
                      >
                        Manage <LuArrowRight size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!templates.length && (
              <p className="settings-empty">No alert templates are configured.</p>
            )}
          </div>
        </section>
      ) : (
        <section className="settings-panel">
          <div className="settings-table-heading"><h2>System parameters</h2><span>{parameters.length} {parameters.length === 1 ? 'parameter' : 'parameters'}</span></div>
          <div className="settings-table-wrap">
            <table className="settings-table">
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th>Value</th>
                  <th>Group</th>
                  <th>Description</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {parameters.map((parameter) => (
                  <tr key={parameter.id}>
                    <td>
                      <strong>{parameter.label}</strong>
                      <small>{parameter.key}</small>
                    </td>
                    <td>{parameter.isSecret ? '••••••••' : parameter.value}</td>
                    <td>{displayGroup(parameter.group)}</td>
                    <td className="settings-description">{parameter.description}</td>
                    <td>
                      <button
                        className="text-button"
                        type="button"
                        disabled={!parameter.isEditable || parameter.isSecret}
                        onClick={() => setEditor({ type: 'parameter', item: parameter })}
                      >
                        Manage <LuArrowRight size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!parameters.length && (
              <p className="settings-empty">No system parameters are configured.</p>
            )}
          </div>
        </section>
      )}

      {editor && (
        <div
          className="settings-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditor(null);
          }}
        >
          <section
            className="settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-editor-title"
          >
            <div className="card-heading">
              <h2 id="settings-editor-title">
                {editor.item ? 'Manage' : 'Add'}{' '}
                {editor.type === 'period'
                  ? 'financial year / period'
                  : editor.type === 'template'
                    ? 'alert template'
                    : 'system parameter'}
              </h2>
              <button
                className="icon-button"
                type="button"
                aria-label="Close dialog"
                onClick={() => setEditor(null)}
              >
                <LuX size={20} />
              </button>
            </div>
            <form onSubmit={saveForm} className="settings-form">
              {editor.type === 'period' && (
                <>
                  {periodModalError && <p role="alert" className="settings-api-error">{periodModalError}</p>}
                  <label>Type
                    <SearchableSelect name="kind" value={periodKind} onChange={(event) => setPeriodKind(event.target.value as FinancialPeriodKind)}>
                      <option value="financial_year">Financial year</option>
                      <option value="budget_period">Budget period</option>
                    </SearchableSelect>
                    <small>Choose a year or a term within a financial year.</small>
                  </label>
                  <label>Name
                    <input name="name" required defaultValue={editor.item?.name ?? ''} />
                    <small>Use a clear name for this financial period.</small>
                    {periodFieldErrors.name && <small className="settings-field-error" role="alert">{periodFieldErrors.name}</small>}
                  </label>
                  <label>Code
                    <input name="code" required readOnly value={periodCode} />
                    <small>Filled in automatically.</small>
                    {periodFieldErrors.code && <small className="settings-field-error" role="alert">{periodFieldErrors.code}</small>}
                  </label>
                  {periodKind === 'budget_period' && <label>Parent financial year
                    <SearchableSelect name="parentId" required defaultValue={editor.item && 'parentId' in editor.item ? editor.item.parentId ?? '' : ''}>
                      <option value="">Select a financial year</option>
                      {availableFinancialYears.map((year) => <option key={year.id} value={year.id}>{year.name} ({year.code})</option>)}
                    </SearchableSelect>
                    <small>Terms must fall inside their financial year.</small>
                    {periodFieldErrors.parentId && <small className="settings-field-error" role="alert">{periodFieldErrors.parentId}</small>}
                  </label>}
                  <div className="settings-date-fields">
                    <label>Start date
                      <input name="startDate" type="date" required defaultValue={editor.item?.startDate ?? ''} />
                      <small>Must be before the end date.</small>
                      {periodFieldErrors.startDate && <small className="settings-field-error" role="alert">{periodFieldErrors.startDate}</small>}
                    </label>
                    <label>End date
                      <input name="endDate" type="date" required defaultValue={editor.item?.endDate ?? ''} />
                      <small>Terms must stay within the parent year dates.</small>
                      {periodFieldErrors.endDate && <small className="settings-field-error" role="alert">{periodFieldErrors.endDate}</small>}
                    </label>
                  </div>
                </>
              )}
              {editor.type === 'template' && (
                <>
                  <label>
                    Template name
                    <input name="name" required defaultValue={editor.item?.name ?? ''} />
                  </label>
                  <label>
                    Event
                    <SearchableSelect name="event" required defaultValue={editor.item?.event ?? 'general'}>
                      {notificationEvents.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </SearchableSelect>
                  </label>
                  <label>
                    Channel
                    <SearchableSelect name="channel" defaultValue={editor.item?.channel ?? 'in_app'}>
                      <option value="in_app">In-app</option>
                      <option value="email">Email</option>
                      <option value="sms">SMS</option>
                    </SearchableSelect>
                  </label>
                  <label>
                    Subject
                    <input name="subject" defaultValue={editor.item?.subject ?? ''} />
                  </label>
                  <label>
                    Message
                    <textarea name="body" required defaultValue={editor.item?.body ?? ''} />
                  </label>
                  <label className="settings-checkbox">
                    <input
                      name="active"
                      type="checkbox"
                      defaultChecked={editor.item?.active ?? true}
                    />{' '}
                    Active
                  </label>
                </>
              )}
              {editor.type === 'parameter' && (
                <>
                  <label>
                    Key
                    <input
                      name="key"
                      required
                      defaultValue={editor.item?.key ?? ''}
                      placeholder="e.g. finance.year_start"
                    />
                  </label>
                  <label>
                    Label
                    <input name="label" required defaultValue={editor.item?.label ?? ''} />
                  </label>
                  <label>
                    Value type
                    <SearchableSelect name="valueType" defaultValue={editor.item?.valueType ?? 'string'}>
                      <option value="string">String</option>
                      <option value="integer">Integer</option>
                      <option value="decimal">Decimal</option>
                      <option value="boolean">Boolean</option>
                      <option value="json">JSON</option>
                    </SearchableSelect>
                  </label>
                  <label>
                    Value
                    <input
                      name="value"
                      required
                      defaultValue={editor.item?.isSecret ? '' : (editor.item?.value ?? '')}
                      placeholder={
                        editor.item?.isSecret ? 'Secret values cannot be viewed or edited here' : ''
                      }
                      disabled={editor.item?.isSecret || (editor.item && !editor.item.isEditable)}
                    />
                  </label>
                  <label>
                    Group
                    <SearchableSelect
                      name="group"
                      defaultValue={editor.item?.group ?? 'general'}
                      disabled={editor.item && !editor.item.isEditable}
                    >
                      <option value="general">General</option>
                      <option value="procurement">Procurement</option>
                      <option value="approvals">Approvals</option>
                      <option value="notifications">Notifications</option>
                      <option value="finance">Finance</option>
                      <option value="security">Security</option>
                    </SearchableSelect>
                  </label>
                  <label>
                    Description
                    <textarea
                      name="description"
                      defaultValue={editor.item?.description ?? ''}
                      disabled={editor.item && !editor.item.isEditable}
                    />
                  </label>
                </>
              )}
              {editor.type === 'period' && editor.item && isApiConfigured && (
                <div className="settings-delete-row">
                  {deleteConfirm ? <>
                    <span>Delete this financial period?</span>
                    <button className="secondary-button" type="button" onClick={() => setDeleteConfirm(false)}>Cancel</button>
                    <button className="danger-button" type="button" disabled={periodDeleting} onClick={() => void deletePeriod()}>{periodDeleting ? 'Deleting…' : 'Confirm delete'}</button>
                  </> : <button className="danger-button" type="button" onClick={() => { setPeriodModalError(''); setDeleteConfirm(true); }}>Delete period</button>}
                </div>
              )}
              <div className="settings-modal-actions">
                <button className="secondary-button" type="button" onClick={() => setEditor(null)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit" disabled={periodSaving || periodDeleting}>
                  {periodSaving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
