import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { WorkActivityPanel, WorkActivitySummary, WorkActivityFilter, useWorkActivityFilter } from '../components/shared/WorkActivity.tsx';
import { useDashboardGreeting } from '../hooks/useDashboardGreeting.ts';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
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
  LuShieldCheck,
  LuX,
} from 'react-icons/lu';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { contractsApi, type ContractDetail, type ContractRecord } from '../api/contracts.ts';
import { download } from '../api/client.ts';
import { ContractTemplatePanel } from '../components/procurement/ContractTemplatePanel.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';
import { formatMoney } from '../lib/format/index.ts';
import { Button, SearchInput, SearchableSelect, Textarea } from '../design-system/ui/index.ts';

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
const colours = ['var(--color-brand-blue-500)', '#d9ad0d', '#2fa77b', '#e56a82', '#7a8ea8', '#53a5ce'];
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
        <SearchableSelect
          key={Array.isArray(children) ? children.flat().length : 0}
          name={name}
          defaultValue={value ?? ''}
          required={required}
        >
          {children}
        </SearchableSelect>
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
    | 'complete'
    | 'officer';
  action?: string;
  resource?: string;
  item?: number;
};
const editorTitle = (editor: Editor) =>
  ({
    new: 'Register a contract',
    edit: 'Edit contract',
    action: `${titleCase(editor.action || '')} contract`,
    milestone: editor.item ? 'Edit milestone' : 'Add milestone & obligation',
    document: 'Upload contract document',
    evidence: 'Submit service-delivery evidence',
    change: 'Propose a contract change',
    review: 'Record review decision',
    complete: 'Complete milestone',
    officer: 'Choose the contract officer',
  })[editor.kind];

function nextMilestoneLabel(record: ContractRecord) {
  if (!record.milestones) return 'Not recorded';
  const next = record.milestones
    .filter((item) => !item.completed_at && item.due_date)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  if (next) return `${next.title} · ${dateLabel(next.due_date)}`;
  return record.milestones.length ? 'No upcoming milestones' : 'No milestone recorded';
}

function ContractTable({
  records,
  onOpen,
  compact = false,
  comments = {},
  onCommentChange,
  onCommentSave,
  savingCommentId = null,
  showComments = false,
}: {
  records: ContractRecord[];
  onOpen: (id: number) => void;
  compact?: boolean;
  comments?: Record<number, string>;
  onCommentChange?: (id: number, value: string) => void;
  onCommentSave?: (id: number, value: string) => void;
  savingCommentId?: number | null;
  showComments?: boolean;
}) {
  if (!records.length && compact)
    return <Empty>No contracts match this view. Registered contracts will appear here.</Empty>;
  return (
    <div className="operations-table-scroll">
      <table
        className={`operations-table ${compact ? 'operations-table--compact' : `contract-register-table${showComments ? ' contract-register-table--comments-preview' : ''}`}`}
      >
        <thead>
          <tr>
            <th>Contract</th>
            {!compact && <th>Supplier</th>}
            <th className="contract-value-cell">Value</th>
            {!compact && <th>End date</th>}
            {!compact && <th>Next milestone</th>}
            {compact && <th>Status</th>}
            <th>{compact ? 'Updated' : 'Status'}</th>
            {!compact && showComments && <th>Comments</th>}
          </tr>
        </thead>
        <tbody>
          {!records.length && (
            <tr>
              <td colSpan={compact ? 4 : showComments ? 7 : 6}>
                <Empty>No contracts match your search or selected status.</Empty>
              </td>
            </tr>
          )}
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
                </small><WorkActivitySummary record={row}/>
              </td>
              {!compact && <td>{row.supplier_name}</td>}
              <td className="whitespace-nowrap contract-value-cell">{formatMoney(row.value)}</td>
              {!compact && <td className="whitespace-nowrap">{dateLabel(row.end_date)}</td>}
              {!compact && (
                <td className="contract-milestone-cell" title={nextMilestoneLabel(row)}>
                  {nextMilestoneLabel(row)}
                </td>
              )}
              {compact && (
                <td>
                  <Status value={row.display_status} />
                </td>
              )}
              <td className="whitespace-nowrap">
                {compact ? dateLabel(row.updated_at) : <Status value={row.display_status} />}
              </td>
              {!compact && showComments && (
                <td className="min-w-36">
                  <Textarea
                    aria-label={`Comments for ${row.reference}`}
                    rows={2}
                    maxLength={1000}
                    value={comments[row.id] ?? row.comments ?? ''}
                    onChange={(event) => onCommentChange?.(row.id, event.target.value)}
                    placeholder="Add a comment"
                    className="min-w-36 text-sm"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    loading={savingCommentId === row.id}
                    disabled={!((comments[row.id] ?? row.comments ?? '').trim())}
                    onClick={() => onCommentSave?.(row.id, comments[row.id] ?? row.comments ?? '')}
                  >
                    Save comment
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ContractOfficerWorkspace({
  page,
  navigate,
  readOnly = false,
  showComments = false,
  contractId,
  onClose,
}: {
  page: string;
  navigate: Navigate;
  readOnly?: boolean;
  showComments?: boolean;
  /** Show only this contract's details (with every action), not the register. */
  contractId?: number;
  /** Called when the details opened through `contractId` are closed. */
  onClose?: () => void;
}) {
  const sessionUser = useCurrentSessionUser();
  const greeting = useDashboardGreeting();
  const collection = useApiCollection<ContractRecord>('/api/contracts/');
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [savingCommentId, setSavingCommentId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(() => {
    if (contractId !== undefined) return contractId;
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
  const detail = detailResult.key === detailKey ? detailResult.data : null;
  const detailError = detailResult.key === detailKey ? detailResult.error : '';
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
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
  const suppliers = useApiCollection<{ id: number; name: string }>(
    '/api/contracts/lookups/suppliers/',
    editor?.kind === 'new' || editor?.kind === 'edit',
  );
  const departments = useApiCollection<{ id: number; name: string }>(
    '/api/contracts/lookups/departments/',
    editor?.kind === 'new' || editor?.kind === 'edit',
  );
  // The person chosen to manage a contract cannot hand it to someone else: procurement does.
  const isAssignedOfficer = Boolean(detail?.contract_officer) && String(detail?.contract_officer) === String(sessionUser?.id ?? '');
  const choosesOfficer = editor?.kind === 'edit' && Boolean(detail) && !isAssignedOfficer;
  const canChangeOfficer = !readOnly && !isAssignedOfficer && ['DRAFT', 'RETURNED', 'PENDING', 'APPROVED'].includes(detail?.status ?? '');
  const officers = useApiCollection<{ id: number; name: string }>(
    '/api/contracts/lookups/officers/',
    choosesOfficer || editor?.kind === 'officer',
  );
  useEffect(() => {
    if (editor) dialog.current?.showModal();
    else {
      dialog.current?.close();
      extractionRequest.current?.abort();
    }
  }, [editor]);
  useEffect(() => () => extractionRequest.current?.abort(), []);
  useEffect(() => {
    if (selected === null) return;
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
  }, [selected, detailKey]);
  useEffect(() => {
    const onHistory = () => {
      const value = new URLSearchParams(location.search).get('contractId');
      setSelected(value && /^\d+$/.test(value) ? Number(value) : null);
    };
    window.addEventListener('popstate', onHistory);
    return () => window.removeEventListener('popstate', onHistory);
  }, []);
  function open(id: number | null, nextTab = 'Overview') {
    if (contractId !== undefined) {
      if (id === null) onClose?.();
      else setSelected(id);
      setTab(nextTab);
      setNotice('');
      return;
    }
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
    if (readOnly) return;
    extractionRequest.current?.abort();
    setRegistrationStep('upload');
    setAgreementFile(null);
    setExtraction(null);
    setReadError('');
    setReading(false);
    setFormError('');
    setEditor(next);
  }
  async function saveComment(id: number, value: string) {
    const comment = value.trim();
    if (!comment || savingCommentId !== null) return;
    setSavingCommentId(id);
    setNotice('');
    try {
      await contractsApi.comment(id, comment);
      setCommentDrafts((current) => ({ ...current, [id]: comment }));
      collection.reload();
      setNotice('Comment saved.');
    } catch (reason) {
      setNotice(errorMessage(reason));
    } finally {
      setSavingCommentId(null);
    }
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
  const editingMilestone = editor?.kind === 'milestone' && editor.item
    ? detail?.milestones.find((item) => item.id === editor.item)
    : undefined;
  const milestoneTotal = (detail?.milestones ?? []).reduce((sum, item) => sum + Number(item.amount ?? 0), 0);
  const milestonesChangeable = ['DRAFT', 'RETURNED'].includes(detail?.status ?? '');

  async function removeMilestone(item: number, title: string) {
    if (!selected || !window.confirm(`Remove the milestone “${title}”?`)) return;
    try {
      await contractsApi.removeMilestone(selected, item);
      refresh();
      setNotice('Milestone removed.');
    } catch (reason) {
      setNotice(errorMessage(reason));
    }
  }

  function refresh() {
    collection.reload();
    setRevision((value) => value + 1);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || !editor || saving) return;
    if (editor.kind === 'new' && registrationStep === 'upload') return;
    const data = new FormData(event.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(data.entries());
    setSaving(true);
    setFormError('');
    try {
      if (editor.kind === 'new' || editor.kind === 'edit') {
        for (const key of ['supplier', 'notice_days']) body[key] = Number(body[key]);
        // A contract from a request without a department keeps no department.
        body.department = body.department ? Number(body.department) : null;
        if ('contract_officer' in body) body.contract_officer = body.contract_officer ? Number(body.contract_officer) : null;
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
      } else if (selected && editor.kind === 'officer') {
        await contractsApi.edit(selected, {
          contract_officer: body.contract_officer ? Number(body.contract_officer) : null,
          reason: body.reason,
        });
      } else if (selected) {
        if (editor.kind === 'action')
          await contractsApi.action(selected, { action: editor.action, reason: body.reason });
        if (editor.kind === 'milestone') {
          if (!body.amount) delete body.amount;
          if (editor.item) await contractsApi.editMilestone(selected, editor.item, body);
          else await contractsApi.add(selected, 'milestones', body);
        }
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
  const activity = useWorkActivityFilter(records);
  const pending = records.filter((item) => item.status === 'PENDING');
  const expiring = records.filter((item) => item.display_status === 'Expiring soon');
  const approved = records.filter((item) => item.status === 'APPROVED');
  const recent = records.slice(0, 5);
  const workQueue = [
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
          ];
  const statuses = Array.from(new Set(records.map((item) => item.display_status)));
  const filtered = records.filter(
    (item) =>
      activity.matches(item) && (status === 'All statuses' || item.display_status === status) &&
      `${item.reference} ${item.title} ${item.supplier_name} ${item.added_by}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const statusColours: Record<string, string> = {
    Active: 'var(--color-brand-300)',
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
        record.department_name || 'No department',
        (totals.get(record.department_name || 'No department') || 0) + Number(record.value),
      );
    return Array.from(totals, ([name, value]) => ({ name, value }));
  }, [records]);
  const current = approved.filter(
    (item) => !['Expired', 'Scheduled'].includes(item.display_status),
  );
  const complianceRate = records.length
    ? Math.round((approved.length / records.length) * 100)
    : null;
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
  const action = (label: string, actionName: string) => readOnly ? null : (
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
      title={greeting}
      description=""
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
            : formatMoney(approved.reduce((total, row) => total + Number(row.value), 0)),
          icon: LuFileText,
          tone: 'green',
          detail: `${current.length} currently active`,
        },
      ]}
    >
      {feedback}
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
          {workQueue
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
          {!collection.loading && !collection.error && !workQueue.length && <Empty>No contract actions are waiting.</Empty>}
        </Panel>
      </div>
      <div className="operations-chart-grid">
        <Panel title="Contract status">
          {records.length ? (
            <OverviewStatusChart
              label="Contract status distribution"
              value={records.length}
              caption="Contracts"
              items={outcomeData}
            />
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
                  <Tooltip
                    {...chartTooltipProps}
                    formatter={(value) => formatMoney(Number(value))}
                  />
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
          <OverviewGauge
            percent={complianceRate}
            caption="Contracts approved"
            left={{ value: approved.length, label: 'Approved' }}
            right={{ value: records.length, label: 'Registered' }}
          />
        </Panel>
      </div>
    </RoleDashboardLayout>
  );

  return (
    <div className="contract-workspace">
      {contractId !== undefined ? null : page === 'Contract Overview' ? (
        overview
      ) : (
        <DashboardPageLayout
          eyebrow="Contract management"
          title="Contracts"
          description="Manage agreements, reviews and supplier follow-up."
          className="contract-register-page"
        >
          {feedback}
          <div className="contract-workspace-body">
            <ContractTemplatePanel />
            <Panel title="All contracts">
              <div className="operations-toolbar contract-register-toolbar">
                <div className="contract-register-search">
                  <SearchInput
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Find a contract, supplier or owner"
                    aria-label="Find a contract, supplier or owner"
                  />
                </div>
                <div className="contract-register-status-filter">
                  <SearchableSelect
                    aria-label="Filter contracts by status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    <option>All statuses</option>
                    {statuses.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </SearchableSelect>
                </div>
              </div>
              <WorkActivityFilter filter={activity}/>
              <ContractTable
                records={filtered}
                onOpen={(id) => open(id)}
                comments={commentDrafts}
                onCommentChange={(id, value) => setCommentDrafts((current) => ({ ...current, [id]: value }))}
                onCommentSave={(id, value) => void saveComment(id, value)}
                savingCommentId={savingCommentId}
                showComments={showComments}
              />
            </Panel>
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
              <>
                {detail && (
                  // UAT 22 Dec: the contract in GreenHill's Word template, to review and edit before dispatch.
                  <button type="button" className={buttonClass} onClick={() => {
                    void download(`/api/contracts/${detail.id}/export/`, `${detail.reference}.docx`)
                      .then(() => setNotice('Contract downloaded in the GreenHill template. Review it, then upload the signed copy under Documents.'))
                      .catch((reason) => setNotice(errorMessage(reason)));
                  }}>
                    <LuDownload size={16} />
                    Download contract (Word)
                  </button>
                )}
                <button type="button" className={buttonClass} onClick={() => open(null)}>
                  <LuArrowLeft size={16} />
                  Close details
                </button>
              </>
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
                <WorkActivityPanel record={detail}/>
                <section className="operations-contract-summary">
                  <Status value={detail.display_status} />
                  <span>
                    <small>Contract value</small>
                    <strong>{formatMoney(detail.value)}</strong>
                  </span>
                  <span>
                    <small>Contract period</small>
                    <strong>
                      {dateLabel(detail.start_date)} – {dateLabel(detail.end_date)}
                    </strong>
                  </span>
                  <span>
                    <small>Department</small>
                    <strong>{detail.department_name || 'None'}</strong>
                  </span>
                  <span>
                    <small>Supplier</small>
                    <strong>
                      {detail.supplier_acknowledged_at
                        ? `Acknowledged ${dateLabel(detail.supplier_acknowledged_at)}`
                        : ['APPROVED'].includes(detail.status)
                          ? 'Not yet acknowledged'
                          : 'Sees it once approved'}
                    </strong>
                    {detail.supplier_acknowledgement_note && <small>{detail.supplier_acknowledgement_note}</small>}
                  </span>
                  <span>
                    <small>Contract officer</small>
                    <strong>{detail.contract_officer_name || 'Not chosen yet'}</strong>
                    {canChangeOfficer && (
                      <button
                        type="button"
                        className={buttonClass}
                        aria-label={detail.contract_officer ? 'Change contract officer' : 'Choose contract officer'}
                        onClick={() => begin({ kind: 'officer' })}
                      >
                        {detail.contract_officer ? 'Change' : 'Choose'}
                      </button>
                    )}
                  </span>
                </section>
                {!readOnly && <div className="operations-toolbar operations-actions">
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
                </div>}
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
                        <Empty>{readOnly ? 'No milestones have been recorded.' : 'Add milestones to monitor supplier obligations.'}</Empty>
                      )}
                    </Panel>
                  </div>
                )}
                {tab === 'Milestones' && (
                  <Panel
                    title="Milestones & supplier obligations"
                    action={
                      !readOnly && <button
                        type="button"
                        className={buttonClass}
                        onClick={() => begin({ kind: 'milestone' })}
                      >
                        <LuPlus size={15} />
                        Add milestone
                      </button>
                    }
                  >
                    {detail.milestones.length > 0 && (
                      <p
                        className={`operations-message ${milestoneTotal === Number(detail.value) ? '' : 'operations-message--warning'}`}
                        role="status"
                      >
                        Milestones total {formatMoney(milestoneTotal)} of the {formatMoney(detail.value)} contract value
                        {milestoneTotal === Number(detail.value)
                          ? '.'
                          : `: ${formatMoney(Number(detail.value) - milestoneTotal)} is not yet in a milestone. They must add up to the value before the contract can close.`}
                      </p>
                    )}
                    {detail.milestones.map((item) => (
                      <div key={item.id} className="operations-task">
                        <LuCircleCheck size={21} />
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {dateLabel(item.due_date)}
                            {item.amount ? ` · ${formatMoney(item.amount)}` : ''} ·{' '}
                            {item.obligation || 'No additional obligation'}
                          </small>
                          {item.completion_notes && <small>{item.completion_notes}</small>}
                        </span>
                        {!readOnly && !item.completed_at && (milestonesChangeable || detail.status === 'APPROVED') && (
                          <button
                            type="button"
                            className={buttonClass}
                            aria-label={`Edit milestone ${item.title}`}
                            onClick={() => begin({ kind: 'milestone', item: item.id })}
                          >
                            Edit
                          </button>
                        )}
                        {!readOnly && milestonesChangeable && (
                          <button
                            type="button"
                            className={buttonClass}
                            aria-label={`Remove milestone ${item.title}`}
                            onClick={() => void removeMilestone(item.id, item.title)}
                          >
                            Remove
                          </button>
                        )}
                        {item.completed_at ? (
                          <Status value="Completed" />
                        ) : detail.status === 'APPROVED' && !readOnly ? (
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
                    {!detail.milestones.length && (
                      <Empty>{readOnly ? 'No milestones have been recorded.' : 'Add milestones to monitor supplier obligations.'}</Empty>
                    )}
                  </Panel>
                )}
                {tab === 'Documents' && (
                  <Panel
                    title="Contract repository"
                    action={
                      !readOnly && <button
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
                      <Empty>{readOnly ? 'No contract documents have been recorded.' : 'Upload the agreement before sending this contract for approval.'}</Empty>
                    )}
                  </Panel>
                )}
                {tab === 'Changes' && (
                  <Panel
                    title="Variations, renewals & extensions"
                    action={
                      !readOnly && detail.status === 'APPROVED' && (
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
                            ? ` · Proposed value: ${formatMoney(item.proposed_value)}`
                            : ''}
                        </small>
                        {item.decision_reason && <p>Decision: {item.decision_reason}</p>}
                        {!readOnly && item.status === 'PENDING' && detail.status === 'APPROVED' && (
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
                      !readOnly && detail.status === 'APPROVED' && (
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
                      {readOnly
                        ? 'Review service-delivery evidence recorded for this contract.'
                        : 'Approve evidence only after confirming that the supplier delivered the agreed service. Sign-off is recorded here; payment processing remains in Finance.'}
                    </p>
                    {detail.evidence.map((item) => (
                      <div key={item.id} className="operations-review-record">
                        <header>
                          <strong>{item.title}</strong>
                          <Status value={item.status} />
                        </header>
                        <p>{item.description}</p>
                        <small>
                          {(() => {
                            const milestone = detail.milestones.find((entry) => entry.id === item.milestone);
                            return milestone ? `${milestone.title} · ` : '';
                          })()}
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
                              void download(
                                `/api/contracts/${detail.id}/evidence/${item.id}/download/`,
                                item.file.split('/').pop() || 'Service evidence',
                              ).catch((reason) => setNotice(errorMessage(reason)));
                            }}
                          >
                            <LuDownload size={15} />
                            View evidence
                          </button>
                          {!readOnly && item.status === 'PENDING' && detail.status === 'APPROVED' && (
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
        {editor && !readOnly && (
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
                      editor.kind === 'edit' ? (detail?.department ?? '') : (suggested.department ?? '')
                    }
                    required={!(editor.kind === 'edit' && detail?.requisition && !detail.department)}
                  >
                    <option value="">{editor.kind === 'edit' && detail?.requisition && !detail.department ? 'No department (as on the request)' : 'Select department'}</option>
                    {departments.records.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Field>
                  {choosesOfficer && (
                    <Field
                      name="contract_officer"
                      label="Contract officer"
                      value={detail?.contract_officer ?? ''}
                    >
                      <option value="">Not chosen yet</option>
                      {officers.records.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </Field>
                  )}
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
              {editor.kind === 'officer' && (
                <>
                  <Field
                    name="contract_officer"
                    label="Contract officer"
                    value={detail?.contract_officer ?? ''}
                    required
                  >
                    <option value="">Choose a staff member</option>
                    {officers.records.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </Field>
                  <p className="operations-message">
                    They manage this contract: approval, milestones, evidence and closing. Choose someone
                    other than the person who drafted it, so they can approve it.
                  </p>
                </>
              )}
              {editor.kind === 'milestone' && (
                <Fragment key={editor.item ?? 'new'}>
                  <Field name="title" label="Milestone title" value={editingMilestone?.title} required />
                  <Field
                    name="due_date"
                    label="Due date"
                    type="date"
                    value={editingMilestone?.due_date}
                    min={detail?.start_date}
                    max={detail?.end_date}
                    required
                  />
                  <Field
                    name="amount"
                    label="Amount (UGX)"
                    type="number"
                    value={editingMilestone?.amount ?? ''}
                    min="0.01"
                    step="0.01"
                    required={Boolean(detail?.requisition)}
                  />
                  <Field
                    name="obligation"
                    label="Supplier obligation / acceptance criteria"
                    type="textarea"
                    value={editingMilestone?.obligation}
                    required
                  />
                </Fragment>
              )}
              {(editor.kind === 'document' || editor.kind === 'evidence') && (
                <>
                  <Field name="title" label="Document title" required />
                  <Field name="file" label="File (up to 10 MB)" type="file" required />
                  {editor.kind === 'evidence' && (
                    <>
                      {Boolean(detail?.milestones.length) && (
                        // A contract prepared from a request pays by milestone, so its evidence must name one.
                        <Field name="milestone" label="Milestone" required={Boolean(detail?.requisition)}>
                          <option value="">Choose a milestone</option>
                          {detail?.milestones.map((milestone) => (
                            <option key={milestone.id} value={milestone.id}>
                              {milestone.title} · due {dateLabel(milestone.due_date)}
                            </option>
                          ))}
                        </Field>
                      )}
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
              {['edit', 'action', 'change', 'review', 'complete', 'officer'].includes(editor.kind) && (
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
                          milestone: editor.item ? 'Save milestone' : 'Add milestone',
                          document: 'Upload document',
                          evidence: 'Submit evidence',
                          change: 'Send change for review',
                          review: 'Record decision',
                          complete: 'Confirm completion',
                          officer: 'Save contract officer',
                        }[editor.kind]}
              </button>
            </footer>
          </form>
        )}
      </dialog>
    </div>
  );
}
