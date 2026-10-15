import { useEffect, useMemo, useState } from 'react';
import { LuArrowRight, LuPlus, LuSearch, LuX } from 'react-icons/lu';
const isApiConfigured = import.meta.env.VITE_DATA_SOURCE !== 'demo';
import {
  systemSettingsApi,
  type AlertTemplateRecord,
  type SystemParameterRecord,
} from '../api/systemSettings';

type PeriodStatus = 'Active' | 'Closed' | 'Upcoming';
type PeriodKind = 'Financial year' | 'Budget period';
interface FinancialPeriod {
  id: string;
  name: string;
  code: string;
  kind: PeriodKind;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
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
  },
  {
    id: 'term-1-2026',
    name: 'Term 1 Â· 2026',
    code: 'Budget period Â· FY-2026',
    kind: 'Budget period',
    startDate: '2026-01-01',
    endDate: '2026-04-30',
    status: 'Closed',
  },
  {
    id: 'term-2-2026',
    name: 'Term 2 Â· 2026',
    code: 'Budget period Â· FY-2026',
    kind: 'Budget period',
    startDate: '2026-05-01',
    endDate: '2026-08-31',
    status: 'Closed',
  },
  {
    id: 'term-3-2026',
    name: 'Term 3 Â· 2026',
    code: 'Budget period Â· FY-2026',
    kind: 'Budget period',
    startDate: '2026-09-01',
    endDate: '2026-12-31',
    status: 'Active',
  },
  {
    id: 'fy-2027',
    name: 'Financial year 2027',
    code: 'FY-2027',
    kind: 'Financial year',
    startDate: '2027-01-01',
    endDate: '2027-12-31',
    status: 'Upcoming',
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
  | { type: 'period'; item?: FinancialPeriod }
  | { type: 'template'; item?: AlertTemplateRecord }
  | { type: 'parameter'; item?: SystemParameterRecord };

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Kampala',
  });
}

function statusClass(status: string) {
  return status.toLowerCase().replaceAll(' ', '-');
}

function displayGroup(group: string) {
  return group.charAt(0).toUpperCase() + group.slice(1);
}

function displayChannel(channel: string) {
  return channel === 'in_app' ? 'In-app' : channel.toUpperCase();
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
  const [periods, setPeriods] = useState(initialPeriods);
  const [templates, setTemplates] = useState<AlertTemplateRecord[]>(initialTemplates);
  const [parameters, setParameters] = useState<SystemParameterRecord[]>(initialParameters);
  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('All years');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [apiLoading, setApiLoading] = useState(isApiConfigured);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!isApiConfigured) return;
    const controller = new AbortController();
    setApiLoading(true);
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

  const years = useMemo(
    () => ['All years', ...new Set(periods.map((period) => period.startDate.slice(0, 4)))],
    [periods],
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

  function openAdd() {
    if (tab === 'Financial periods') setEditor({ type: 'period' });
    else if (tab === 'Alert templates') setEditor({ type: 'template' });
    else setEditor({ type: 'parameter' });
  }

  async function saveForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const form = new FormData(event.currentTarget);
    if (editor.type === 'period') {
      const kind = String(form.get('kind')) as PeriodKind;
      const name = String(form.get('name')).trim();
      const period: FinancialPeriod = {
        id: editor.item?.id ?? `period-${crypto.randomUUID()}`,
        name,
        kind,
        code: String(form.get('code')).trim(),
        startDate: String(form.get('startDate')),
        endDate: String(form.get('endDate')),
        status: String(form.get('status')) as PeriodStatus,
      };
      setPeriods((current) =>
        editor.item
          ? current.map((item) => (item.id === period.id ? period : item))
          : [...current, period].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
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
    onSaved(
      savedType === 'period'
        ? 'Financial period saved successfully'
        : savedType === 'template'
          ? 'Alert template saved successfully'
          : 'System parameter saved successfully',
    );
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
          <p>Configure financial periods, alerts and procurement-wide defaults.</p>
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
      {apiLoading && (
        <p role="status" className="settings-api-message">
          Loading alert templates and system parametersâ€¦
        </p>
      )}
      {apiError && (
        <p role="alert" className="settings-api-error">
          {apiError}
        </p>
      )}

      {tab === 'Financial periods' ? (
        <>
          <div className="system-settings-filters">
            <label>
              <LuSearch size={18} aria-hidden="true" />
              <input
                aria-label="Search year or period"
                placeholder="Search year or period"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <select
              aria-label="Filter by year"
              value={yearFilter}
              onChange={(event) => setYearFilter(event.target.value)}
            >
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option>All statuses</option>
              <option>Active</option>
              <option>Closed</option>
              <option>Upcoming</option>
            </select>
          </div>
          <section className="settings-panel">
            <h2>Financial years &amp; budget periods</h2>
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
                  {filteredPeriods.map((period) => (
                    <tr key={period.id}>
                      <td>
                        <strong>{period.name}</strong>
                        <small>{period.code}</small>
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
                          onClick={() => setEditor({ type: 'period', item: period })}
                        >
                          Manage <LuArrowRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredPeriods.length && (
                <p className="settings-empty">No financial periods match these filters.</p>
              )}
            </div>
            <div className="settings-count">
              Showing {filteredPeriods.length ? `1â€“${filteredPeriods.length}` : '0'} of{' '}
              {filteredPeriods.length}
            </div>
          </section>
          <section className="settings-panel settings-calendar">
            <div>
              <h2>Financial calendar</h2>
              <p>
                Authorised finance administrators configure years, periods and transaction controls.
              </p>
              <small>
                Term dates are illustrative. Budget amounts stay with authorised budget roles.
              </small>
            </div>
            <button
              className="secondary-button"
              type="button"
              onClick={() =>
                setEditor({
                  type: 'period',
                  item: periods.find((period) => period.kind === 'Budget period'),
                })
              }
            >
              Manage period <LuArrowRight size={14} aria-hidden="true" />
            </button>
          </section>
        </>
      ) : tab === 'Alert templates' ? (
        <section className="settings-panel">
          <h2>Alert templates</h2>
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
          <h2>System parameters</h2>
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
                    <td>{parameter.isSecret ? 'â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢' : parameter.value}</td>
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
                  <label>
                    Type
                    <select name="kind" defaultValue={editor.item?.kind ?? 'Financial year'}>
                      <option>Financial year</option>
                      <option>Budget period</option>
                    </select>
                  </label>
                  <label>
                    Name
                    <input
                      name="name"
                      required
                      defaultValue={editor.item?.name ?? ''}
                      placeholder="e.g. Financial year 2028"
                    />
                  </label>
                  <label>
                    Code / parent year
                    <input
                      name="code"
                      required
                      defaultValue={editor.item?.code ?? ''}
                      placeholder="e.g. FY-2028"
                    />
                  </label>
                  <div className="settings-date-fields">
                    <label>
                      Start date
                      <input
                        name="startDate"
                        type="date"
                        required
                        defaultValue={editor.item?.startDate ?? ''}
                      />
                    </label>
                    <label>
                      End date
                      <input
                        name="endDate"
                        type="date"
                        required
                        defaultValue={editor.item?.endDate ?? ''}
                      />
                    </label>
                  </div>
                  <label>
                    Status
                    <select name="status" defaultValue={editor.item?.status ?? 'Upcoming'}>
                      <option>Active</option>
                      <option>Closed</option>
                      <option>Upcoming</option>
                    </select>
                  </label>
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
                    <select name="event" required defaultValue={editor.item?.event ?? 'general'}>
                      {notificationEvents.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Channel
                    <select name="channel" defaultValue={editor.item?.channel ?? 'in_app'}>
                      <option value="in_app">In-app</option>
                      <option value="email">Email</option>
                      <option value="sms">SMS</option>
                    </select>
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
                    <select name="valueType" defaultValue={editor.item?.valueType ?? 'string'}>
                      <option value="string">String</option>
                      <option value="integer">Integer</option>
                      <option value="decimal">Decimal</option>
                      <option value="boolean">Boolean</option>
                      <option value="json">JSON</option>
                    </select>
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
                    <select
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
                    </select>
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
              <div className="settings-modal-actions">
                <button className="secondary-button" type="button" onClick={() => setEditor(null)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Save changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
