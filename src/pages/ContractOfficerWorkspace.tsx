import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  LuArrowLeft,
  LuCalendarClock,
  LuChevronRight,
  LuCircleCheck,
  LuClock3,
  LuDownload,
  LuFilePlus2,
  LuFileText,
  LuFolderOpen,
  LuPlus,
  LuRefreshCw,
  LuSearch,
  LuShieldCheck,
  LuX,
} from 'react-icons/lu';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { contractsApi, type ContractDetail, type ContractRecord } from '../api/contracts.ts';
import { download } from '../api/client.ts';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import { contractPreviewData } from '../data/contractPreviewData.ts';

const money = (value: number | string) =>
  new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    maximumFractionDigits: 0,
  }).format(Number(value));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });
const daysLeft = (date: string) =>
  Math.round((Date.parse(date + 'T12:00:00Z') - Date.parse(today() + 'T12:00:00Z')) / 86400000);
const dateLabel = (value: string) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Africa/Kampala',
      }).format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value))
    : 'Not recorded';
const titleCase = (value: string) =>
  value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const colours = ['#704cf3', '#d9ad0d', '#2fa77b', '#e56a82', '#7a8ea8', '#53a5ce'];
const chartTooltipProps = {
  contentStyle: {
    backgroundColor: 'var(--panel)',
    border: '1px solid var(--line)',
    borderRadius: 8,
    color: 'var(--content)',
  },
  labelStyle: { color: 'var(--content)' },
  itemStyle: { color: 'var(--content)' },
};
const errorMessage = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'The request could not be completed.';
const buttonClass = 'operations-button';

function Status({ value }: { value: string }) {
  const tone = /active|approved|complete/i.test(value)
    ? 'success'
    : /pending|expiring|returned|draft/i.test(value)
      ? 'warning'
      : /rejected|expired|terminated/i.test(value)
        ? 'danger'
        : 'neutral';
  return (
    <span className={`operations-status operations-status--${tone}`}>
      <i aria-hidden="true" />
      {titleCase(value)}
    </span>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="operations-empty">
      <LuFolderOpen size={27} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="operations-panel">
      <header className="operations-panel-heading">
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
function Field({
  name,
  label,
  type = 'text',
  value,
  required = false,
  children,
  min,
  max,
  step,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string | number;
  required?: boolean;
  children?: ReactNode;
  min?: string | number;
  max?: string | number;
  step?: string;
}) {
  return (
    <label className={`operations-field ${type === 'textarea' ? 'operations-field--wide' : ''}`}>
      <span>
        {label}
        {required ? ' *' : ''}
      </span>
      {children ? (
        <select
          key={Array.isArray(children) ? children.flat().length : 0}
          name={name}
          defaultValue={value ?? ''}
          required={required}
        >
          {children}
        </select>
      ) : type === 'textarea' ? (
        <textarea name={name} defaultValue={value} required={required} rows={3} maxLength={5000} />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={type === 'file' ? undefined : value}
          required={required}
          min={min}
          max={max}
          step={step}
          maxLength={type === 'text' ? 200 : undefined}
          accept={type === 'file' ? '.pdf,.docx,.xlsx,.csv,.png,.jpg,.jpeg' : undefined}
        />
      )}
    </label>
  );
}

type Editor = {
  kind:
    | 'new'
    | 'edit'
    | 'action'
    | 'milestone'
    | 'document'
    | 'evidence'
    | 'change'
    | 'review'
    | 'complete';
  action?: string;
  resource?: string;
  item?: number;
};
const editorTitle = (editor: Editor) =>
  ({
    new: 'Register a contract',
    edit: 'Edit contract',
    action: `${titleCase(editor.action || '')} contract`,
    milestone: 'Add milestone & obligation',
    document: 'Upload contract document',
    evidence: 'Submit service-delivery evidence',
    change: 'Propose a contract change',
    review: 'Record review decision',
    complete: 'Complete milestone',
  })[editor.kind];

function ContractTable({
  records,
  onOpen,
  compact = false,
}: {
  records: ContractRecord[];
  onOpen: (id: number) => void;
  compact?: boolean;
}) {
  if (!records.length)
    return <Empty>No contracts match this view. Registered contracts will appear here.</Empty>;
  return (
    <div className="operations-table-scroll">
      <table className={`operations-table ${compact ? 'operations-table--compact' : ''}`}>
        <thead>
          <tr>
            <th>Contract</th>
            {!compact && <th>Supplier</th>}
            <th>Value</th>
            <th>Status</th>
            <th>{compact ? 'Updated' : 'End date'}</th>
            {!compact && (
              <th>
                <span className="sr-only">Open contract</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {records.map((row) => (
            <tr key={row.id}>
              <td>
                <button
                  className="operations-record-link"
                  type="button"
                  onClick={() => onOpen(row.id)}
                >
                  {row.title}
                </button>
                <small>
                  {row.reference} · {row.department_name}
                </small>
              </td>
              {!compact && <td>{row.supplier_name}</td>}
              <td className="whitespace-nowrap">{money(row.value)}</td>
              <td>
                <Status value={row.display_status} />
              </td>
              <td className="whitespace-nowrap">
                {dateLabel(compact ? row.updated_at : row.end_date)}
              </td>
              {!compact && (
                <td>
                  <button
                    type="button"
                    className="operations-icon-button"
                    aria-label={`Open ${row.reference}`}
                    onClick={() => onOpen(row.id)}
                  >
                    <LuChevronRight size={18} />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ContractOfficerWorkspace({ page, navigate }: { page: string; navigate: Navigate }) {
  const [preview, setPreview] = useState(
    () => new URLSearchParams(window.location.search).get('contractPreview') !== 'off',
  );
  const liveCollection = useApiCollection<ContractRecord>('/api/contracts/', !preview);
  const collection = preview
    ? { ...liveCollection, records: contractPreviewData, loading: false, error: '' }
    : liveCollection;
  const [selected, setSelected] = useState<number | null>(() => {
    const value =
      typeof window === 'undefined'
        ? null
        : new URLSearchParams(window.location.search).get('contractId');
    return value && /^\d+$/.test(value) ? Number(value) : null;
  });
  const [detailResult, setDetailResult] = useState<{
    key: string;
    data: ContractDetail | null;
    error: string;
  }>({ key: '', data: null, error: '' });
  const [revision, setRevision] = useState(0);
  const detailKey = `${selected}:${revision}`;
  const detail = preview
    ? (contractPreviewData.find((item) => item.id === selected) ?? null)
    : detailResult.key === detailKey
      ? detailResult.data
      : null;
  const detailError = preview ? '' : detailResult.key === detailKey ? detailResult.error : '';
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [workspaceView, setWorkspaceView] = useState(
    () =>
      ({
        'Contract Reviews': 'Reviews',
        'Contract Lifecycle': 'Lifecycle',
        'Contract Documents': 'Documents',
        'Contract Sign-off': 'Service sign-off',
        'Contract Alerts': 'Alerts',
      })[page] || 'All contracts',
  );
  const [presentation, setPresentation] = useState<'Cards' | 'Table'>('Cards');
  const [tab, setTab] = useState('Overview');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [registrationStep, setRegistrationStep] = useState<'upload' | 'review'>('upload');
  const [agreementFile, setAgreementFile] = useState<File | null>(null);
  const [extraction, setExtraction] = useState<Awaited<
    ReturnType<typeof contractsApi.extract>
  > | null>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState('');
  const extractionRequest = useRef<AbortController | null>(null);
  const suggested = extraction?.fields ?? {};
  const dialog = useRef<HTMLDialogElement>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (selected !== null) detailDialog.current?.showModal();
    else detailDialog.current?.close();
  }, [selected]);
  const liveSuppliers = useApiCollection<{ id: number; name: string }>(
    '/api/suppliers/',
    !preview && (editor?.kind === 'new' || editor?.kind === 'edit'),
  );
  const liveDepartments = useApiCollection<{ id: number; name: string }>(
    '/api/departments/',
    !preview && (editor?.kind === 'new' || editor?.kind === 'edit'),
  );
  const suppliers = preview
    ? {
        records: contractPreviewData.map((item) => ({
          id: item.supplier,
          name: item.supplier_name,
        })),
        loading: false,
        error: '',
      }
    : liveSuppliers;
  const departments = preview
    ? {
        records: contractPreviewData.map((item) => ({
          id: item.department,
          name: item.department_name,
        })),
        loading: false,
        error: '',
      }
    : liveDepartments;
  useEffect(() => {
    if (editor) dialog.current?.showModal();
    else {
      dialog.current?.close();
      extractionRequest.current?.abort();
    }
  }, [editor]);
  useEffect(() => () => extractionRequest.current?.abort(), []);
  useEffect(() => {
    if (selected === null || preview) return;
    const controller = new AbortController();
    void contractsApi
      .detail(selected, controller.signal)
      .then((record) => {
        if (!controller.signal.aborted)
          setDetailResult({ key: detailKey, data: record, error: '' });
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setDetailResult({ key: detailKey, data: null, error: errorMessage(reason) });
      });
    return () => controller.abort();
  }, [selected, detailKey, preview]);
  useEffect(() => {
    const onHistory = () => {
      const value = new URLSearchParams(location.search).get('contractId');
      setSelected(value && /^\d+$/.test(value) ? Number(value) : null);
    };
    window.addEventListener('popstate', onHistory);
    return () => window.removeEventListener('popstate', onHistory);
  }, []);
  function open(id: number | null, nextTab = 'Overview') {
    const url = new URL(window.location.href);
    if (id === null) url.searchParams.delete('contractId');
    else url.searchParams.set('contractId', String(id));
    window.history.pushState(
      { ...window.history.state, appPage: page },
      '',
      url.pathname + url.search,
    );
    setSelected(id);
    setTab(nextTab);
    setNotice('');
  }
  function begin(next: Editor) {
    extractionRequest.current?.abort();
    setRegistrationStep('upload');
    setAgreementFile(null);
    setExtraction(null);
    setReadError('');
    setReading(false);
    setFormError('');
    setEditor(next);
  }
  async function readAgreement(file: File) {
    extractionRequest.current?.abort();
    if (file.size > 10 * 1024 * 1024 || !/\.(pdf|docx|txt)$/i.test(file.name)) {
      setAgreementFile(null);
      setExtraction(null);
      setReading(false);
      setReadError('Choose a PDF, Word (.docx) or text (.txt) document smaller than 10 MB.');
      return;
    }
    const controller = new AbortController();
    extractionRequest.current = controller;
    setAgreementFile(file);
    setExtraction(null);
    setReadError('');
    setFormError('');
    setReading(true);
    try {
      const result = await contractsApi.extract(file, controller.signal);
      if (!controller.signal.aborted) {
        setExtraction(result);
        setRegistrationStep('review');
      }
    } catch (reason) {
      if (!controller.signal.aborted) setReadError(errorMessage(reason));
    } finally {
      if (!controller.signal.aborted) setReading(false);
    }
  }
  function refresh() {
    if (!preview) collection.reload();
    setRevision((value) => value + 1);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    if (editor.kind === 'new' && registrationStep === 'upload') return;
    if (preview) {
      setFormError(
        'This is sample data for the design preview. Switch to Live data to save a real contract.',
      );
      return;
    }
    const data = new FormData(event.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(data.entries());
    setSaving(true);
    setFormError('');
    try {
      if (editor.kind === 'new' || editor.kind === 'edit') {
        for (const key of ['supplier', 'department', 'notice_days']) body[key] = Number(body[key]);
        body.currency = 'UGX';
        if (editor.kind === 'new') {
          let payload: Record<string, unknown> | FormData = body;
          if (agreementFile) {
            const multipart = new FormData();
            for (const [key, value] of Object.entries(body)) multipart.set(key, String(value));
            multipart.set('file', agreementFile);
            payload = multipart;
          }
          const created = await contractsApi.create(payload);
          open(created.id, 'Documents');
        } else if (selected) await contractsApi.edit(selected, body);
      } else if (selected) {
        if (editor.kind === 'action')
          await contractsApi.action(selected, { action: editor.action, reason: body.reason });
        if (editor.kind === 'milestone') await contractsApi.add(selected, 'milestones', body);
        if (editor.kind === 'document' || editor.kind === 'evidence')
          await contractsApi.add(
            selected,
            editor.kind === 'document' ? 'documents' : 'evidence',
            data,
          );
        if (editor.kind === 'change') {
          if (!body.proposed_end_date) delete body.proposed_end_date;
          if (!body.proposed_value) delete body.proposed_value;
          await contractsApi.add(selected, 'changes', body);
        }
        if ((editor.kind === 'review' || editor.kind === 'complete') && editor.item)
          await contractsApi.review(selected, editor.resource || 'milestones', editor.item, body);
      }
      setEditor(null);
      refresh();
      setNotice('Saved successfully. The register and history have been updated.');
    } catch (reason) {
      setFormError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }
  const records = collection.records;
  const pending = records.filter((item) => item.status === 'PENDING');
  const expiring = records.filter((item) => item.display_status === 'Expiring soon');
  const approved = records.filter((item) => item.status === 'APPROVED');
  const recent = records.slice(0, 5);
  const statuses = Array.from(new Set(records.map((item) => item.display_status)));
  const filtered = records.filter(
    (item) =>
      (status === 'All statuses' || item.display_status === status) &&
      `${item.reference} ${item.title} ${item.supplier_name} ${item.department_name}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const statusColours: Record<string, string> = {
    Active: '#a18aff',
    'Pending approval': '#ffc64d',
    'Expiring soon': '#e9a447',
    Returned: '#78a9ef',
    Rejected: '#ff9f80',
    Closed: '#2fa77b',
    Expired: '#d9698d',
    Draft: '#9aa7bc',
    Scheduled: '#57b8bb',
    Terminated: '#aa789b',
  };
  const outcomeData = statuses.map((name) => ({
    name,
    colour: statusColours[name] || '#7a8ea8',
    value: records.filter((item) => item.display_status === name).length,
  }));
  const departmentData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const record of records.filter((item) => item.status === 'APPROVED'))
      totals.set(
        record.department_name,
        (totals.get(record.department_name) || 0) + Number(record.value),
      );
    return Array.from(totals, ([name, value]) => ({ name, value }));
  }, [records]);
  const current = approved.filter(
    (item) => !['Expired', 'Scheduled'].includes(item.display_status),
  );
  const reviewCount = records.filter(
    (item) => item.status === 'PENDING' || (item.pending_changes ?? 0) > 0,
  ).length;
  const evidenceCount = records.reduce((total, item) => total + (item.pending_evidence ?? 0), 0);
  const deadlines = records
    .filter((item) => ['Expiring soon', 'Expired'].includes(item.display_status))
    .sort((a, b) => a.end_date.localeCompare(b.end_date));
  const workspaceRecords = filtered.filter((item) =>
    workspaceView === 'Reviews'
      ? item.status === 'PENDING' || (item.pending_changes ?? 0) > 0
      : workspaceView === 'Alerts'
        ? ['Expiring soon', 'Expired'].includes(item.display_status)
        : workspaceView === 'Service sign-off'
          ? (item.pending_evidence ?? 0) > 0
          : true,
  );
  const workspaceTab =
    workspaceView === 'Lifecycle'
      ? 'Milestones'
      : workspaceView === 'Reviews'
        ? 'Changes'
        : workspaceView === 'Alerts'
          ? 'Changes'
          : workspaceView === 'Documents'
            ? 'Documents'
            : workspaceView === 'Service sign-off'
              ? 'Service sign-off'
              : 'Overview';
  const complianceRate = records.length
    ? Math.round((approved.length / records.length) * 100)
    : null;
  const newButton = (
    <button
      type="button"
      className="operations-button operations-button--primary"
      onClick={() => begin({ kind: 'new' })}
    >
      <LuPlus size={17} />
      New contract
    </button>
  );
  const feedback = (
    <>
      {collection.loading && (
        <p role="status" className="operations-message">
          Loading contract register...
        </p>
      )}
      {collection.error && (
        <div role="alert" className="operations-message operations-message--error">
          {collection.error}
          <button type="button" className={buttonClass} onClick={refresh}>
            Retry
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="operations-message">
          {notice}
        </p>
      )}
    </>
  );
  const action = (label: string, actionName: string) => (
    <button
      type="button"
      className={buttonClass}
      onClick={() => begin({ kind: 'action', action: actionName })}
    >
      {label}
    </button>
  );

  const overview = (
    <RoleDashboardLayout
      eyebrow="Contract management"
      title="Overview"
      description="A clear view of your contracts, approvals and supplier commitments."
      actions={newButton}
      metrics={[
        {
          label: 'Registered contracts',
          value: collection.error ? '—' : records.length,
          icon: LuFolderOpen,
          tone: 'violet',
          detail: 'All recorded contracts',
        },
        {
          label: 'Awaiting approval',
          value: collection.error ? '—' : pending.length,
          icon: LuShieldCheck,
          tone: 'amber',
          detail: 'Ready for review',
        },
        {
          label: 'Expiring soon',
          value: collection.error ? '—' : expiring.length,
          icon: LuCalendarClock,
          tone: 'blue',
          detail: 'Within each contract’s notice period',
        },
        {
          label: 'Approved value',
          value: collection.error
            ? '—'
            : money(approved.reduce((total, row) => total + Number(row.value), 0)),
          icon: LuFileText,
          tone: 'green',
          detail: `${current.length} currently active`,
        },
      ]}
    >
      {feedback}
      <div className="operations-chart-grid">
        <Panel title="Contract status">
          {records.length ? (
            <div className="operations-donut">
              <div
                role="img"
                aria-label="Contract status distribution"
                className="operations-chart operations-status-donut"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={outcomeData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="62%"
                      outerRadius="94%"
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {outcomeData.map((item) => (
                        <Cell key={item.name} fill={item.colour} />
                      ))}
                    </Pie>
                    <Tooltip {...chartTooltipProps} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="operations-donut-centre" aria-label={`${records.length} contracts`}>
                  <strong>{records.length}</strong>
                  <span>Contracts</span>
                </div>
              </div>
              <ul>
                {outcomeData.map((item) => (
                  <li key={item.name}>
                    <i style={{ backgroundColor: item.colour }} />
                    {item.name}
                    <strong>{item.value}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty>No contracts recorded yet.</Empty>
          )}
        </Panel>
        <Panel title="Approved value by department">
          {departmentData.length ? (
            <div
              role="img"
              aria-label="Approved contract value by department"
              className="operations-chart"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentData}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <YAxis
                    width={48}
                    tickFormatter={(value: number) =>
                      new Intl.NumberFormat('en', { notation: 'compact' }).format(value)
                    }
                    tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  />
                  <Tooltip {...chartTooltipProps} formatter={(value) => money(Number(value))} />
                  <Bar dataKey="value" name="Approved value" radius={[6, 6, 0, 0]}>
                    {departmentData.map((item, index) => (
                      <Cell key={item.name} fill={colours[index % colours.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty>Approved contract values will appear here.</Empty>
          )}
        </Panel>
        <Panel title="Approval coverage">
          <div
            className="operations-gauge"
            role="img"
            aria-label={
              complianceRate === null
                ? 'No approval coverage data'
                : `${complianceRate}% of registered contracts approved`
            }
          >
            <svg viewBox="0 0 240 140" aria-hidden="true">
              {Array.from({ length: 24 }, (_, index) => {
                const start = Math.PI + (index * Math.PI) / 24 + 0.018;
                const end = start + Math.PI / 24 - 0.036;
                return (
                  <path
                    key={index}
                    d={`M ${120 + 96 * Math.cos(start)} ${120 + 96 * Math.sin(start)} A 96 96 0 0 1 ${120 + 96 * Math.cos(end)} ${120 + 96 * Math.sin(end)}`}
                    fill="none"
                    stroke={
                      index / 24 < (complianceRate || 0) / 100
                        ? 'var(--operations-positive)'
                        : 'var(--table)'
                    }
                    strokeWidth="22"
                  />
                );
              })}
            </svg>
            <div>
              <strong>{complianceRate === null ? '—' : `${complianceRate}%`}</strong>
              <span>Contracts approved</span>
            </div>
          </div>
          <div className="operations-split-values">
            <span>
              <strong>{approved.length}</strong>Approved
            </span>
            <span>
              <strong>{records.length}</strong>Registered
            </span>
          </div>
        </Panel>
      </div>
      <div className="operations-bottom-grid">
        <Panel
          title="Recent contracts"
          action={
            <button
              type="button"
              className="operations-text-link"
              onClick={() => navigate('Contract Register')}
            >
              View all <LuChevronRight size={15} />
            </button>
          }
        >
          <ContractTable records={recent} onOpen={(id) => open(id)} compact />
        </Panel>
        <Panel
          title="My work queue"
          action={
            <button
              type="button"
              className="operations-text-link"
              onClick={() => navigate('Contract Reviews')}
            >
              View all <LuChevronRight size={15} />
            </button>
          }
        >
          {[
            ...pending.map((item) => ({
              ...item,
              task: 'Review pending contract',
              targetTab: 'Overview',
            })),
            ...records
              .filter((item) => (item.pending_changes ?? 0) > 0)
              .map((item) => ({
                ...item,
                task: 'Review proposed contract changes',
                targetTab: 'Changes',
              })),
            ...records
              .filter((item) => (item.pending_evidence ?? 0) > 0)
              .map((item) => ({
                ...item,
                task: 'Review service-delivery evidence',
                targetTab: 'Service sign-off',
              })),
            ...expiring.map((item) => ({
              ...item,
              task: 'Review renewal or expiry',
              targetTab: 'Changes',
            })),
          ]
            .slice(0, 5)
            .map((item) => (
              <button
                key={`${item.id}-${item.task}`}
                type="button"
                className="operations-task"
                onClick={() => open(item.id, item.targetTab)}
              >
                <LuClock3 size={20} />
                <span>
                  <strong>{item.task}</strong>
                  <small>
                    {item.title} ·{' '}
                    {item.status === 'PENDING'
                      ? 'Awaiting a decision'
                      : `${daysLeft(item.end_date)} days remaining`}
                  </small>
                </span>
                <LuChevronRight size={16} />
              </button>
            ))}
          {!pending.length && !expiring.length && <Empty>No contract actions are waiting.</Empty>}
        </Panel>
      </div>
    </RoleDashboardLayout>
  );

  return (
    <div className="contract-workspace">
      <div className="operations-preview-bar">
        <span>{preview ? 'Sample data · Design preview' : 'Live data'}</span>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            const next = !preview;
            const url = new URL(window.location.href);
            url.searchParams.set('contractPreview', next ? 'on' : 'off');
            url.searchParams.delete('contractId');
            window.history.replaceState(window.history.state, '', url.pathname + url.search);
            setSelected(null);
            setEditor(null);
            setNotice('');
            setPreview(next);
          }}
        >
          {preview ? 'Use live data' : 'Show sample data'}
        </button>
      </div>
      {page === 'Contract Overview' ? (
        overview
      ) : (
        <DashboardPageLayout
          eyebrow="Contract management"
          title="Contracts"
          description="Manage agreements, reviews and supplier follow-up in one workspace."
          controls={newButton}
        >
          {feedback}
          <section className="contract-workspace-hero" aria-label="Contract portfolio">
            <div>
              <span className="contract-hero-eyebrow">YOUR CONTRACT PORTFOLIO</span>
              <h2>Keep every agreement on track.</h2>
              <p>
                Review decisions, follow delivery and plan renewals without leaving this workspace.
              </p>
            </div>
            <div className="contract-hero-total">
              <LuFolderOpen size={25} />
              <strong>{records.length}</strong>
              <span>registered contracts</span>
            </div>
          </section>
          <div className="contract-focus-grid">
            {[
              {
                title: 'Waiting for review',
                count: reviewCount,
                caption: 'Contracts and proposed changes',
                view: 'Reviews',
                icon: LuShieldCheck,
                tone: 'violet',
              },
              {
                title: 'Renewal & expiry',
                count: deadlines.length,
                caption: 'Agreements that need attention',
                view: 'Alerts',
                icon: LuCalendarClock,
                tone: 'amber',
              },
              {
                title: 'Service sign-off',
                count: evidenceCount,
                caption: 'Delivery evidence awaiting a decision',
                view: 'Service sign-off',
                icon: LuCircleCheck,
                tone: 'green',
              },
            ].map(({ title, count, caption, view, icon: Icon, tone }) => (
              <button
                type="button"
                key={view}
                className={`contract-focus-card contract-focus-card--${tone}`}
                onClick={() => {
                  setWorkspaceView(view);
                  setQuery('');
                  setStatus('All statuses');
                }}
              >
                <span className={`role-dashboard-icon role-dashboard-icon--${tone}`}>
                  <Icon size={22} />
                </span>
                <span>
                  <small>{title}</small>
                  <strong>{count}</strong>
                  <small>{caption}</small>
                </span>
                <LuChevronRight size={18} />
              </button>
            ))}
          </div>
          <div className="contract-workspace-body">
            <Panel
              title="Your contracts"
              action={
                <button type="button" className={buttonClass} onClick={refresh}>
                  <LuRefreshCw size={15} />
                  Refresh
                </button>
              }
            >
              <nav
                className="operations-tabs contract-workspace-tabs"
                aria-label="Contract workspace views"
              >
                {[
                  'All contracts',
                  'Reviews',
                  'Lifecycle',
                  'Documents',
                  'Service sign-off',
                  'Alerts',
                ].map((view) => (
                  <button
                    type="button"
                    key={view}
                    aria-current={workspaceView === view ? 'page' : undefined}
                    onClick={() => setWorkspaceView(view)}
                  >
                    {view}
                  </button>
                ))}
              </nav>
              <div className="operations-toolbar">
                <label className="operations-search">
                  <LuSearch size={17} />
                  <input
                    aria-label="Search contracts"
                    placeholder="Find a contract, supplier or department"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <select
                  aria-label="Filter contract status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option>All statuses</option>
                  {statuses.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                <div className="contract-view-switch" aria-label="Contract display">
                  {(['Cards', 'Table'] as const).map((view) => (
                    <button
                      type="button"
                      key={view}
                      aria-pressed={presentation === view}
                      onClick={() => setPresentation(view)}
                    >
                      {view}
                    </button>
                  ))}
                </div>
              </div>
              <p className="contract-view-description">
                {
                  {
                    'All contracts':
                      'Your complete portfolio. Open a contract to manage its documents, milestones, changes and history.',
                    Reviews:
                      'Review pending agreements and proposed changes. Record the decision inside the contract.',
                    Lifecycle: 'Follow contract periods, milestones and supplier obligations.',
                    Documents:
                      'Open a contract to upload or download its agreement and supporting documents.',
                    'Service sign-off':
                      'Review submitted delivery evidence and record acceptance, return or rejection.',
                    Alerts:
                      'Prioritise expiring and expired agreements, then plan the next action.',
                  }[workspaceView]
                }
              </p>
              {presentation === 'Table' ? (
                <ContractTable records={workspaceRecords} onOpen={(id) => open(id, workspaceTab)} />
              ) : (
                <div className="contract-card-grid">
                  {workspaceRecords.map((item) => {
                    const duration = Date.parse(item.end_date) - Date.parse(item.start_date);
                    const elapsed =
                      duration > 0
                        ? Math.max(
                            0,
                            Math.min(
                              100,
                              ((Date.parse(today()) - Date.parse(item.start_date)) / duration) *
                                100,
                            ),
                          )
                        : 0;
                    return (
                      <article className="contract-portfolio-card" key={item.id}>
                        <header>
                          <span className="contract-card-symbol">
                            <LuFileText size={23} />
                          </span>
                          <Status value={item.display_status} />
                        </header>
                        <small>
                          {item.reference} &middot; {item.department_name}
                        </small>
                        <h3>
                          <button type="button" onClick={() => open(item.id, workspaceTab)}>
                            {item.title}
                          </button>
                        </h3>
                        <p>{item.supplier_name}</p>
                        <strong className="contract-card-value">{money(item.value)}</strong>
                        <div className="contract-card-period">
                          <span>Contract period elapsed</span>
                          <span>{Math.round(elapsed)}%</span>
                          <progress
                            max={100}
                            value={elapsed}
                            aria-label={`${item.title}: contract period elapsed`}
                          />
                        </div>
                        <div className="contract-card-deadline">
                          <LuCalendarClock size={15} />
                          <span>Ends {dateLabel(item.end_date)}</span>
                        </div>
                        {((item.pending_changes ?? 0) > 0 || (item.pending_evidence ?? 0) > 0) && (
                          <p className="contract-card-attention">
                            {(item.pending_changes ?? 0) > 0
                              ? 'Proposed changes need review'
                              : 'Delivery evidence needs sign-off'}
                          </p>
                        )}
                        <footer>
                          <button
                            type="button"
                            className="operations-link"
                            onClick={() => open(item.id, workspaceTab)}
                          >
                            {workspaceView === 'Reviews'
                              ? 'Review contract'
                              : workspaceView === 'Documents'
                                ? 'Open documents'
                                : workspaceView === 'Lifecycle'
                                  ? 'Manage milestones'
                                  : workspaceView === 'Service sign-off'
                                    ? 'Review evidence'
                                    : 'Open contract'}
                            <LuChevronRight size={15} />
                          </button>
                          <button
                            type="button"
                            className="contract-history-button"
                            aria-label={`History for ${item.title}`}
                            onClick={() => open(item.id, 'History')}
                          >
                            <LuClock3 size={17} />
                          </button>
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
              {!workspaceRecords.length && presentation === 'Cards' && (
                <Empty>No contracts match this view.</Empty>
              )}
            </Panel>
            <div className="contract-workspace-rail">
              <Panel title="Coming up">
                {deadlines.slice(0, 4).map((item) => (
                  <button
                    type="button"
                    className="contract-deadline-item"
                    key={item.id}
                    onClick={() => open(item.id, 'Changes')}
                  >
                    <span className="contract-deadline-date">
                      <strong>{new Date(item.end_date + 'T12:00:00Z').getUTCDate()}</strong>
                      <small>
                        {new Date(item.end_date + 'T12:00:00Z').toLocaleDateString('en-GB', {
                          month: 'short',
                          timeZone: 'UTC',
                        })}
                      </small>
                    </span>
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {daysLeft(item.end_date) < 0
                          ? 'Expired'
                          : `${daysLeft(item.end_date)} days remaining`}
                      </small>
                    </span>
                  </button>
                ))}
                {!deadlines.length && <Empty>No renewal deadlines need attention.</Empty>}
              </Panel>
              <Panel title="Quick actions">
                <div className="contract-quick-actions">
                  <button type="button" onClick={() => begin({ kind: 'new' })}>
                    <LuPlus size={18} />
                    Register an agreement
                    <LuChevronRight size={15} />
                  </button>
                  <button type="button" onClick={() => setWorkspaceView('Documents')}>
                    <LuFolderOpen size={18} />
                    Manage documents
                    <LuChevronRight size={15} />
                  </button>
                  <button type="button" onClick={() => setWorkspaceView('Lifecycle')}>
                    <LuClock3 size={18} />
                    Track milestones
                    <LuChevronRight size={15} />
                  </button>
                </div>
              </Panel>
            </div>
          </div>
        </DashboardPageLayout>
      )}
      <dialog
        ref={detailDialog}
        className="contract-detail-drawer"
        aria-label={detail?.title || 'Contract details'}
        onCancel={() => {
          setEditor(null);
          open(null);
        }}
      >
        {selected !== null && (
          <DashboardPageLayout
            eyebrow="Contract management / Register"
            title={detail?.title || 'Contract details'}
            description={
              detail
                ? `${detail.reference} · ${detail.supplier_name}`
                : 'Loading the selected contract.'
            }
            controls={
              <button type="button" className={buttonClass} onClick={() => open(null)}>
                <LuArrowLeft size={16} />
                Close details
              </button>
            }
          >
            {notice && (
              <p role="status" className="operations-message">
                {notice}
              </p>
            )}
            {detailError ? (
              <div role="alert" className="operations-message operations-message--error">
                {detailError}
                <button type="button" className={buttonClass} onClick={refresh}>
                  Retry
                </button>
              </div>
            ) : !detail ? (
              <p role="status">Loading contract...</p>
            ) : (
              <>
                <section className="operations-contract-summary">
                  <Status value={detail.display_status} />
                  <span>
                    <small>Contract value</small>
                    <strong>{money(detail.value)}</strong>
                  </span>
                  <span>
                    <small>Contract period</small>
                    <strong>
                      {dateLabel(detail.start_date)} – {dateLabel(detail.end_date)}
                    </strong>
                  </span>
                  <span>
                    <small>Department</small>
                    <strong>{detail.department_name}</strong>
                  </span>
                </section>
                <div className="operations-toolbar operations-actions">
                  {['DRAFT', 'RETURNED'].includes(detail.status) && (
                    <>
                      <button
                        className={buttonClass}
                        type="button"
                        onClick={() => begin({ kind: 'edit' })}
                      >
                        Edit contract
                      </button>
                      {action('Send for approval', 'SUBMIT')}
                    </>
                  )}
                  {detail.status === 'PENDING' && (
                    <>
                      {action('Approve contract', 'APPROVE')}
                      {action('Return for revision', 'RETURN')}
                      {action('Reject contract', 'REJECT')}
                    </>
                  )}
                  {detail.status === 'APPROVED' && (
                    <>
                      <button
                        className={buttonClass}
                        type="button"
                        onClick={() => begin({ kind: 'change' })}
                      >
                        Propose a change
                      </button>
                      {action('Close contract', 'CLOSE')}
                    </>
                  )}
                </div>
                <nav className="operations-tabs" aria-label="Contract sections">
                  {[
                    'Overview',
                    'Milestones',
                    'Documents',
                    'Changes',
                    'Service sign-off',
                    'History',
                  ].map((label) => (
                    <button
                      type="button"
                      key={label}
                      aria-current={tab === label ? 'page' : undefined}
                      onClick={() => setTab(label)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                {tab === 'Overview' && (
                  <div className="operations-bottom-grid">
                    <Panel title="Contract information">
                      <dl className="operations-description">
                        <dt>Description & scope</dt>
                        <dd>{detail.description}</dd>
                        <dt>Type</dt>
                        <dd>{titleCase(detail.kind)}</dd>
                        <dt>Supplier obligations</dt>
                        <dd>{detail.obligations || 'No additional obligations recorded.'}</dd>
                        <dt>Renewal notice</dt>
                        <dd>{detail.notice_days} days before expiry</dd>
                        <dt>Added by</dt>
                        <dd>{detail.added_by}</dd>
                        <dt>Last updated</dt>
                        <dd>{dateLabel(detail.updated_at)}</dd>
                      </dl>
                    </Panel>
                    <Panel title="Performance monitoring">
                      <div className="operations-split-values">
                        <span>
                          <strong>
                            {detail.milestones.filter((item) => item.completed_at).length}/
                            {detail.milestones.length}
                          </strong>
                          Milestones completed
                        </span>
                        <span>
                          <strong>
                            {detail.evidence.filter((item) => item.status === 'APPROVED').length}
                          </strong>
                          Approved service records
                        </span>
                      </div>
                      <p className="text-muted">
                        Progress is based on recorded milestones and reviewed service-delivery
                        evidence.
                      </p>
                      {detail.milestones
                        .filter((item) => !item.completed_at && daysLeft(item.due_date) < 0)
                        .map((item) => (
                          <p
                            key={item.id}
                            className="operations-message operations-message--warning"
                          >
                            Overdue: {item.title} · {dateLabel(item.due_date)}
                          </p>
                        ))}
                      {!detail.milestones.length && (
                        <Empty>Add milestones to monitor supplier obligations.</Empty>
                      )}
                    </Panel>
                  </div>
                )}
                {tab === 'Milestones' && (
                  <Panel
                    title="Milestones & supplier obligations"
                    action={
                      <button
                        type="button"
                        className={buttonClass}
                        onClick={() => begin({ kind: 'milestone' })}
                      >
                        <LuPlus size={15} />
                        Add milestone
                      </button>
                    }
                  >
                    {detail.milestones.map((item) => (
                      <div key={item.id} className="operations-task">
                        <LuCircleCheck size={21} />
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {dateLabel(item.due_date)} ·{' '}
                            {item.obligation || 'No additional obligation'}
                          </small>
                          {item.completion_notes && <small>{item.completion_notes}</small>}
                        </span>
                        {item.completed_at ? (
                          <Status value="Completed" />
                        ) : detail.status === 'APPROVED' ? (
                          <button
                            type="button"
                            className={buttonClass}
                            onClick={() => begin({ kind: 'complete', item: item.id })}
                          >
                            Mark complete
                          </button>
                        ) : (
                          <Status value="Pending" />
                        )}
                      </div>
                    ))}
                    {!detail.milestones.length && <Empty>No milestones have been recorded.</Empty>}
                  </Panel>
                )}
                {tab === 'Documents' && (
                  <Panel
                    title="Contract repository"
                    action={
                      <button
                        type="button"
                        className={buttonClass}
                        onClick={() => begin({ kind: 'document' })}
                      >
                        <LuPlus size={15} />
                        Upload document
                      </button>
                    }
                  >
                    {detail.documents.map((item) => (
                      <div key={item.id} className="operations-task">
                        <LuFileText size={21} />
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {item.added_by} · {dateLabel(item.uploaded_at)}
                          </small>
                        </span>
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() => {
                            if (preview) {
                              setNotice(
                                'This sample agreement is for the design preview; no file has been uploaded.',
                              );
                              return;
                            }
                            void download(
                              `/api/contracts/${detail.id}/documents/${item.id}/download/`,
                              item.file.split('/').pop() || item.title,
                            ).catch((reason) => setNotice(errorMessage(reason)));
                          }}
                        >
                          <LuDownload size={15} />
                          Download
                        </button>
                      </div>
                    ))}
                    {!detail.documents.length && (
                      <Empty>Upload the agreement before sending this contract for approval.</Empty>
                    )}
                  </Panel>
                )}
                {tab === 'Changes' && (
                  <Panel
                    title="Variations, renewals & extensions"
                    action={
                      detail.status === 'APPROVED' && (
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() => begin({ kind: 'change' })}
                        >
                          <LuPlus size={15} />
                          Propose change
                        </button>
                      )
                    }
                  >
                    {detail.change_requests.map((item) => (
                      <div key={item.id} className="operations-review-record">
                        <header>
                          <strong>{titleCase(item.kind)}</strong>
                          <Status value={item.status} />
                        </header>
                        <p>{item.reason}</p>
                        <small>
                          {item.added_by} · {dateLabel(item.created_at)}
                          {item.proposed_end_date
                            ? ` · Proposed end: ${dateLabel(item.proposed_end_date)}`
                            : ''}
                          {item.proposed_value
                            ? ` · Proposed value: ${money(item.proposed_value)}`
                            : ''}
                        </small>
                        {item.decision_reason && <p>Decision: {item.decision_reason}</p>}
                        {item.status === 'PENDING' && detail.status === 'APPROVED' && (
                          <button
                            type="button"
                            className={buttonClass}
                            onClick={() =>
                              begin({ kind: 'review', resource: 'changes', item: item.id })
                            }
                          >
                            Review change
                          </button>
                        )}
                      </div>
                    ))}
                    {!detail.change_requests.length && (
                      <Empty>No contract changes have been proposed.</Empty>
                    )}
                  </Panel>
                )}
                {tab === 'Service sign-off' && (
                  <Panel
                    title="Service-delivery evidence"
                    action={
                      detail.status === 'APPROVED' && (
                        <button
                          type="button"
                          className={buttonClass}
                          onClick={() => begin({ kind: 'evidence' })}
                        >
                          <LuFilePlus2 size={15} />
                          Add evidence
                        </button>
                      )
                    }
                  >
                    <p className="operations-message">
                      Approve evidence only after confirming that the supplier delivered the agreed
                      service. Sign-off is recorded here; payment processing remains in Finance.
                    </p>
                    {detail.evidence.map((item) => (
                      <div key={item.id} className="operations-review-record">
                        <header>
                          <strong>{item.title}</strong>
                          <Status value={item.status} />
                        </header>
                        <p>{item.description}</p>
                        <small>
                          Delivered {dateLabel(item.delivered_on)} · {item.submitted_by_name}
                        </small>
                        {item.reason && (
                          <p>
                            Decision: {item.reason} · {item.reviewed_by_name}
                          </p>
                        )}
                        <div className="operations-actions">
                          <button
                            type="button"
                            className={buttonClass}
                            onClick={() => {
                              if (preview) {
                                setNotice(
                                  'This sample evidence is for the design preview; no file has been uploaded.',
                                );
                                return;
                              }
                              void download(
                                `/api/contracts/${detail.id}/evidence/${item.id}/download/`,
                                item.file.split('/').pop() || 'Service evidence',
                              ).catch((reason) => setNotice(errorMessage(reason)));
                            }}
                          >
                            <LuDownload size={15} />
                            View evidence
                          </button>
                          {item.status === 'PENDING' && detail.status === 'APPROVED' && (
                            <button
                              type="button"
                              className={buttonClass}
                              onClick={() =>
                                begin({ kind: 'review', resource: 'evidence', item: item.id })
                              }
                            >
                              Review sign-off
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {!detail.evidence.length && (
                      <Empty>No service-delivery evidence has been submitted.</Empty>
                    )}
                  </Panel>
                )}
                {tab === 'History' && (
                  <Panel title="Decision & activity history">
                    {detail.events.map((item) => (
                      <div className="operations-task" key={item.id}>
                        <LuClock3 size={19} />
                        <span>
                          <strong>{titleCase(item.action)}</strong>
                          <small>
                            {item.actor_name} · {dateLabel(item.created_at)}
                          </small>
                          {item.reason && <p>{item.reason}</p>}
                          {Object.keys(item.changes).length > 0 && (
                            <details>
                              <summary>View recorded changes</summary>
                              <pre className="operations-json">
                                {JSON.stringify(item.changes, null, 2)}
                              </pre>
                            </details>
                          )}
                        </span>
                      </div>
                    ))}
                  </Panel>
                )}
              </>
            )}
          </DashboardPageLayout>
        )}
      </dialog>

      <dialog
        ref={dialog}
        className="operations-dialog"
        aria-labelledby="contract-editor-title"
        onCancel={(event) => {
          if (saving) event.preventDefault();
          else setEditor(null);
        }}
        onClose={() => {
          if (!saving) setEditor(null);
        }}
      >
        {editor && (
          <form
            onSubmit={(event) => {
              void save(event);
            }}
          >
            <header>
              <div>
                <small>Contract management</small>
                <h2 id="contract-editor-title">{editorTitle(editor)}</h2>
              </div>
              <button
                type="button"
                className="operations-icon-button"
                aria-label="Close form"
                disabled={saving}
                onClick={() => setEditor(null)}
              >
                <LuX size={20} />
              </button>
            </header>
            {editor.kind === 'new' && (
              <>
                <div className="contract-upload-steps" aria-label="Contract registration steps">
                  <span aria-current={registrationStep === 'upload' ? 'step' : undefined}>
                    1. Upload agreement
                  </span>
                  <LuChevronRight size={15} />
                  <span aria-current={registrationStep === 'review' ? 'step' : undefined}>
                    2. Review & save
                  </span>
                </div>
                {registrationStep === 'upload' ? (
                  <section className="contract-document-upload">
                    <span className="contract-card-symbol">
                      <LuFileText size={28} />
                    </span>
                    <h3>Start with your contract document</h3>
                    <p>Upload the agreement and we’ll read it to suggest the contract details.</p>
                    <label className="operations-field">
                      <span>Contract document</span>
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt"
                        aria-label="Upload contract document"
                        disabled={reading}
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          if (file) void readAgreement(file);
                        }}
                      />
                    </label>
                    <small>
                      PDF with selectable text, Word (.docx) or text (.txt) · Up to 10 MB
                    </small>
                    {reading && <p role="status">Reading your agreement…</p>}
                    {readError && (
                      <p role="alert" className="operations-message operations-message--error">
                        {readError}
                      </p>
                    )}
                    <button
                      type="button"
                      className="operations-link"
                      disabled={reading}
                      onClick={() => setRegistrationStep('review')}
                    >
                      {agreementFile
                        ? 'Fill in the details for this document'
                        : 'Enter details manually'}
                    </button>
                  </section>
                ) : (
                  <section className="contract-extraction-review">
                    <div>
                      <LuFileText size={20} />
                      <span>
                        <strong>{agreementFile?.name || 'Manual registration'}</strong>
                        <small>
                          {extraction
                            ? 'Review the suggested details below, then save the contract.'
                            : 'Fill in the contract details below.'}
                        </small>
                      </span>
                      <button
                        type="button"
                        className={buttonClass}
                        onClick={() => setRegistrationStep('upload')}
                      >
                        Change document
                      </button>
                    </div>
                    {extraction && (
                      <>
                        <ul>
                          {extraction.warnings.map((message) => (
                            <li key={message}>{message}</li>
                          ))}
                        </ul>
                        <details>
                          <summary>View text read from the document</summary>
                          <pre>{extraction.text_preview}</pre>
                        </details>
                      </>
                    )}
                  </section>
                )}
              </>
            )}
            <div className="operations-form-grid">
              {(editor.kind === 'edit' ||
                (editor.kind === 'new' && registrationStep === 'review')) && (
                <>
                  <Field
                    name="title"
                    label="Contract title"
                    value={editor.kind === 'edit' ? detail?.title : (suggested.title ?? '')}
                    required
                  />
                  <Field
                    name="kind"
                    label="Contract type"
                    value={editor.kind === 'edit' ? detail?.kind : (suggested.kind ?? 'SERVICES')}
                    required
                  >
                    <option value="SERVICES">Services</option>
                    <option value="GOODS">Goods</option>
                    <option value="WORKS">Works</option>
                  </Field>
                  <Field
                    name="supplier"
                    label="Supplier"
                    value={editor.kind === 'edit' ? detail?.supplier : (suggested.supplier ?? '')}
                    required
                  >
                    <option value="">Select supplier</option>
                    {suppliers.records.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Field>
                  <Field
                    name="department"
                    label="Department"
                    value={
                      editor.kind === 'edit' ? detail?.department : (suggested.department ?? '')
                    }
                    required
                  >
                    <option value="">Select department</option>
                    {departments.records.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Field>
                  <Field
                    name="value"
                    label="Contract value (UGX)"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={editor.kind === 'edit' ? detail?.value : (suggested.value ?? '')}
                    required
                  />
                  <Field
                    name="notice_days"
                    label="Renewal notice (days)"
                    type="number"
                    min="1"
                    max="365"
                    value={
                      editor.kind === 'edit' ? detail?.notice_days : (suggested.notice_days ?? 30)
                    }
                    required
                  />
                  <Field
                    name="start_date"
                    label="Start date"
                    type="date"
                    value={
                      editor.kind === 'edit' ? detail?.start_date : (suggested.start_date ?? '')
                    }
                    required
                  />
                  <Field
                    name="end_date"
                    label="End date"
                    type="date"
                    value={editor.kind === 'edit' ? detail?.end_date : (suggested.end_date ?? '')}
                    required
                  />
                  <Field
                    name="description"
                    label="Scope & description"
                    type="textarea"
                    value={
                      editor.kind === 'edit' ? detail?.description : (suggested.description ?? '')
                    }
                    required
                  />
                  <Field
                    name="obligations"
                    label="Supplier obligations"
                    type="textarea"
                    value={
                      editor.kind === 'edit' ? detail?.obligations : (suggested.obligations ?? '')
                    }
                  />
                  {(suppliers.error || departments.error) && (
                    <p role="alert">{suppliers.error || departments.error}</p>
                  )}
                  <p className="operations-field--wide text-muted">
                    Review the details before saving. Your uploaded agreement will stay with this
                    contract. Its reference and status are assigned by the system.
                  </p>
                </>
              )}
              {editor.kind === 'milestone' && (
                <>
                  <Field name="title" label="Milestone title" required />
                  <Field
                    name="due_date"
                    label="Due date"
                    type="date"
                    min={detail?.start_date}
                    max={detail?.end_date}
                    required
                  />
                  <Field
                    name="obligation"
                    label="Supplier obligation / acceptance criteria"
                    type="textarea"
                    required
                  />
                </>
              )}
              {(editor.kind === 'document' || editor.kind === 'evidence') && (
                <>
                  <Field name="title" label="Document title" required />
                  <Field name="file" label="File (up to 10 MB)" type="file" required />
                  {editor.kind === 'evidence' && (
                    <>
                      <Field
                        name="delivered_on"
                        label="Delivery date"
                        type="date"
                        max={today()}
                        required
                      />
                      <Field
                        name="description"
                        label="What was delivered and how it was verified"
                        type="textarea"
                        required
                      />
                    </>
                  )}
                </>
              )}
              {editor.kind === 'change' && (
                <>
                  <Field name="kind" label="Change type" value="VARIATION" required>
                    <option value="VARIATION">Variation</option>
                    <option value="RENEWAL">Renewal</option>
                    <option value="EXTENSION">Extension</option>
                    <option value="TERMINATION">Termination</option>
                  </Field>
                  <Field
                    name="proposed_end_date"
                    label="Proposed end date (renewal / extension)"
                    type="date"
                    min={detail?.start_date}
                  />
                  <Field
                    name="proposed_value"
                    label="Proposed total value (UGX, if changing)"
                    type="number"
                    min="0.01"
                    step="0.01"
                  />
                  <p className="operations-field--wide text-muted">
                    The current contract remains unchanged until this proposal is approved.
                  </p>
                </>
              )}
              {editor.kind === 'review' && (
                <Field name="decision" label="Decision" required>
                  <option value="">Choose a decision</option>
                  <option value="APPROVED">Approve</option>
                  <option value="RETURNED">Return for revision</option>
                  <option value="REJECTED">Reject</option>
                </Field>
              )}
              {['edit', 'action', 'change', 'review', 'complete'].includes(editor.kind) && (
                <Field
                  name="reason"
                  label={editor.kind === 'complete' ? 'Completion evidence / notes' : 'Reason'}
                  type="textarea"
                  required
                />
              )}
            </div>
            {formError && (
              <p role="alert" className="operations-message operations-message--error">
                {formError}
              </p>
            )}
            <footer>
              <button
                type="button"
                className={buttonClass}
                disabled={saving}
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="operations-button operations-button--primary"
                disabled={
                  saving ||
                  reading ||
                  (editor.kind === 'new' && registrationStep !== 'review') ||
                  ((editor.kind === 'new' || editor.kind === 'edit') &&
                    (suppliers.loading ||
                      departments.loading ||
                      Boolean(suppliers.error || departments.error)))
                }
              >
                {saving
                  ? 'Saving...'
                  : editor.kind === 'new'
                    ? 'Register contract'
                    : editor.kind === 'action'
                      ? editor.action === 'SUBMIT'
                        ? 'Send for approval'
                        : `${titleCase(editor.action || 'Record')} contract`
                      : {
                          edit: 'Save changes',
                          milestone: 'Add milestone',
                          document: 'Upload document',
                          evidence: 'Submit evidence',
                          change: 'Send change for review',
                          review: 'Record decision',
                          complete: 'Confirm completion',
                        }[editor.kind]}
              </button>
            </footer>
          </form>
        )}
      </dialog>
    </div>
  );
}
