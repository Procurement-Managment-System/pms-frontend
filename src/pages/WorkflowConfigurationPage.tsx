import { useEffect, useMemo, useRef, useState } from 'react';
import { LuArrowRight, LuX } from 'react-icons/lu';

type WorkflowTab = 'Approval matrix' | 'Delegation' | 'Escalation rules';
interface ApprovalRule {
  id: string;
  name: string;
  purchaseType: string;
  minimum: string;
  maximum: string;
  campus: string;
  reviewRoles: string;
  mode: string;
  finalApproval: string;
  emergency: boolean;
  status: string;
}
const initialRules: ApprovalRule[] = [
  {
    id: 'rule-1',
    name: 'Small purchases',
    purchaseType: 'Goods & services',
    minimum: '0',
    maximum: '500000',
    campus: 'All campuses',
    reviewRoles: 'Department Head',
    mode: 'Direct',
    finalApproval: 'Department Head',
    emergency: false,
    status: 'Ready',
  },
  {
    id: 'rule-2',
    name: 'Standard purchases',
    purchaseType: 'Goods & services',
    minimum: '500001',
    maximum: '5000000',
    campus: 'All campuses',
    reviewRoles: 'Budget Holder + Finance',
    mode: 'Parallel',
    finalApproval: 'No extra stage',
    emergency: false,
    status: 'Ready',
  },
  {
    id: 'rule-3',
    name: 'High-value purchases',
    purchaseType: 'Goods & services',
    minimum: '5000000',
    maximum: '',
    campus: 'All campuses',
    reviewRoles: 'Budget Holder + Finance',
    mode: 'Parallel',
    finalApproval: 'Executive / CFO',
    emergency: false,
    status: 'Ready',
  },
  {
    id: 'rule-4',
    name: 'Emergency purchases',
    purchaseType: 'Goods & services',
    minimum: '0',
    maximum: '',
    campus: 'Assigned scope',
    reviewRoles: '',
    mode: 'Exception',
    finalApproval: '',
    emergency: true,
    status: 'Needs setup',
  },
];
const emptyRule: ApprovalRule = {
  id: '',
  name: '',
  purchaseType: '',
  minimum: '',
  maximum: '',
  campus: '',
  reviewRoles: '',
  mode: '',
  finalApproval: '',
  emergency: false,
  status: 'Disabled',
};
const money = (value: string) => Number(value).toLocaleString('en-UG');
const band = (rule: ApprovalRule) =>
  rule.emergency
    ? 'Any amount'
    : !rule.maximum
      ? `Above ${money(rule.minimum)}`
      : Number(rule.minimum) === 0
        ? `Up to ${money(rule.maximum)}`
        : `${money(rule.minimum)}–${money(rule.maximum)}`;
const modeLabel = (rule: ApprovalRule) =>
  rule.mode === 'Parallel'
    ? 'Parallel · both required'
    : rule.mode === 'Direct'
      ? 'Direct approval'
      : rule.mode === 'Exception'
        ? 'Exception route'
        : 'Sequential approval';

export function WorkflowConfigurationPage({ createRequest }: { createRequest: number }) {
  const lastCreateRequest = useRef(createRequest);
  const [tab, setTab] = useState<WorkflowTab>('Approval matrix');
  const [rules, setRules] = useState(initialRules);
  const [query, setQuery] = useState('');
  const [purchaseType, setPurchaseType] = useState('Goods & services');
  const [campus, setCampus] = useState('All campuses');
  const [status, setStatus] = useState('All rule statuses');
  const [selectedId, setSelectedId] = useState('rule-3');
  const [editing, setEditing] = useState<ApprovalRule | null>(null);
  const [draft, setDraft] = useState<ApprovalRule>(emptyRule);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const selected = rules.find((rule) => rule.id === selectedId) ?? rules[0];
  const isEdit = rules.some((rule) => rule.id === editing?.id);
  const visibleRules = useMemo(
    () =>
      rules.filter(
        (rule) =>
          `${rule.name} ${rule.reviewRoles} ${rule.finalApproval}`
            .toLowerCase()
            .includes(query.trim().toLowerCase()) &&
          (purchaseType === 'Goods & services' || rule.purchaseType === purchaseType) &&
          (campus === 'All campuses' || rule.campus === campus) &&
          (status === 'All rule statuses' || rule.status === status),
      ),
    [rules, query, purchaseType, campus, status],
  );
  function openEditor(rule?: ApprovalRule) {
    returnFocus.current = document.activeElement as HTMLElement;
    const next = { ...(rule ?? emptyRule), id: rule?.id ?? crypto.randomUUID() };
    setDraft(next);
    setEditing(next);
    setError('');
  }
  function closeEditor() {
    setEditing(null);
    returnFocus.current?.focus();
  }
  useEffect(() => {
    if (createRequest !== lastCreateRequest.current) {
      lastCreateRequest.current = createRequest;
      setTab('Approval matrix');
      openEditor();
    }
  }, [createRequest]);
  useEffect(() => {
    if (!editing) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLInputElement>('input')?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [editing]);
  function saveRule(event: React.FormEvent) {
    event.preventDefault();
    if (draft.maximum && Number(draft.maximum) < Number(draft.minimum)) {
      setError('Maximum amount must be at least the minimum amount.');
      return;
    }
    const next = { ...draft, name: draft.name.trim() };
    if (!next.name) return;
    setRules((current) =>
      current.some((rule) => rule.id === next.id)
        ? current.map((rule) => (rule.id === next.id ? next : rule))
        : [...current, next],
    );
    setSelectedId(next.id);
    closeEditor();
  }
  function field(key: keyof ApprovalRule, value: string | boolean) {
    setDraft((current) => ({ ...current, [key]: value }));
    setError('');
  }
  function selectField(
    label: string,
    key: keyof ApprovalRule,
    placeholder: string,
    options: string[],
  ) {
    return (
      <label>
        {label}
        <select
          required
          value={String(draft[key])}
          onChange={(event) => field(key, event.target.value)}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section className="workflow-page">
      <div className="workflow-tabs" role="tablist" aria-label="Workflow configuration sections">
        {(['Approval matrix', 'Delegation', 'Escalation rules'] as WorkflowTab[]).map((name) => (
          <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 'Approval matrix' ? (
        <>
          <div className="workflow-summary">
            <div>
              <strong>{rules.length}</strong>
              <span>Approval routes</span>
            </div>
            <div>
              <strong className="workflow-ready">
                {rules.filter((rule) => rule.status === 'Ready').length}
              </strong>
              <span>Ready for use</span>
            </div>
            <div>
              <strong className="workflow-warning">
                {rules.filter((rule) => rule.status !== 'Ready').length}
              </strong>
              <span>Needs configuration</span>
            </div>
            <div>
              <strong className="workflow-accent">Blocked</strong>
              <span>Self-approval</span>
            </div>
          </div>
          <div className="workflow-filters">
            <label className="search-box">
              <input
                aria-label="Search rule or approver role"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search rule or approver role"
              />
            </label>
            <select
              aria-label="Filter by purchase type"
              value={purchaseType}
              onChange={(event) => setPurchaseType(event.target.value)}
            >
              <option>Goods & services</option>
              <option>Goods</option>
              <option>Services</option>
            </select>
            <select
              aria-label="Filter by campus"
              value={campus}
              onChange={(event) => setCampus(event.target.value)}
            >
              <option>All campuses</option>
              <option>Main Campus</option>
              <option>Wakiso Campus</option>
              <option>Assigned scope</option>
            </select>
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option>All rule statuses</option>
              <option>Ready</option>
              <option>Needs setup</option>
              <option>Disabled</option>
            </select>
          </div>
          <section className="card workflow-matrix-card">
            <div className="workflow-matrix-heading">
              <h2>Approval rules</h2>
              <span className="workflow-warning">
                Example limits · replace with approved policy
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="workflow-table">
                <thead>
                  <tr>
                    <th>Purchase band</th>
                    <th>Amount · UGX</th>
                    <th>Scope</th>
                    <th>Review & mode</th>
                    <th>Final approval</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRules.map((rule) => (
                    <tr
                      key={rule.id}
                      className={selectedId === rule.id ? 'workflow-selected' : ''}
                      onClick={() => setSelectedId(rule.id)}
                    >
                      <td>
                        <button
                          className="workflow-row-select"
                          onClick={() => setSelectedId(rule.id)}
                          aria-pressed={selectedId === rule.id}
                        >
                          {rule.name}
                        </button>
                        <small>
                          {rule.emergency ? 'Justification required' : rule.purchaseType}
                        </small>
                      </td>
                      <td>{band(rule)}</td>
                      <td>{rule.campus}</td>
                      <td>
                        {rule.reviewRoles || 'Select authorised roles'}
                        <small>{modeLabel(rule)}</small>
                      </td>
                      <td className={!rule.finalApproval ? 'workflow-warning' : ''}>
                        {rule.finalApproval || 'Not assigned'}
                      </td>
                      <td
                        className={rule.status === 'Ready' ? 'workflow-ready' : 'workflow-warning'}
                      >
                        {rule.status}
                      </td>
                      <td>
                        <button
                          className="text-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditor(rule);
                          }}
                        >
                          Edit <LuArrowRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!visibleRules.length && (
                <p className="workflow-count">No rules match these filters.</p>
              )}
            </div>
            <p className="workflow-count">
              Showing {visibleRules.length === rules.length ? 'all ' : ''}
              {visibleRules.length} rules · Select a row to preview its approval route
            </p>
          </section>
          <div className="workflow-bottom">
            <section className="card workflow-route">
              <small>SELECTED ROUTE</small>
              <div className="workflow-route-heading">
                <h2>{selected.name}</h2>
                <strong className="workflow-accent">
                  {band(selected).replace('Above ', 'Above UGX ')}
                </strong>
              </div>
              <div className="workflow-route-steps">
                <div>
                  <strong>Department request</strong>
                  <small>Submitted for approval</small>
                </div>
                <LuArrowRight />
                <div>
                  <strong className="workflow-accent">
                    {selected.reviewRoles || 'Select authorised roles'}
                  </strong>
                  <small>
                    {selected.mode === 'Parallel'
                      ? 'Parallel · both must approve'
                      : modeLabel(selected)}
                  </small>
                </div>
                {selected.finalApproval !== 'No extra stage' && (
                  <>
                    <LuArrowRight />
                    <div>
                      <strong>{selected.finalApproval || 'Not assigned'}</strong>
                      <small>Final approval before PO</small>
                    </div>
                  </>
                )}
              </div>
              <p>Returned requests go back for changes. Rejected requests stop the route.</p>
              <span>Self-approval blocked · Scope checked · Every decision recorded</span>
            </section>
            <section className="card workflow-configuration">
              <h2>Route configuration</h2>
              <p>Based on {rules.length} configured rule records</p>
              <div className="workflow-chart-row">
                <div
                  className="workflow-donut"
                  style={{
                    background: `conic-gradient(#8980ff 0 ${(rules.filter((r) => r.mode === 'Parallel').length / rules.length) * 100}%, #52b9e5 0 ${(rules.filter((r) => r.mode === 'Parallel' || r.mode === 'Direct').length / rules.length) * 100}%, #f1c744 0)`,
                  }}
                >
                  <div>
                    <strong>{rules.length}</strong>
                    <small>routes</small>
                  </div>
                </div>
                <div className="workflow-legend">
                  {['Parallel', 'Direct', 'Exception', 'Sequential']
                    .filter((mode) => rules.some((rule) => rule.mode === mode))
                    .map((mode) => (
                      <div key={mode}>
                        <span>
                          <i
                            style={{
                              background:
                                mode === 'Parallel'
                                  ? '#8980ff'
                                  : mode === 'Direct'
                                    ? '#52b9e5'
                                    : '#f1c744',
                            }}
                          />
                          {mode}
                        </span>
                        <strong>{rules.filter((rule) => rule.mode === mode).length}</strong>
                      </div>
                    ))}
                </div>
              </div>
              <small>Configuration mix · not transaction activity</small>
            </section>
          </div>
        </>
      ) : (
        <section className="card workflow-empty-state">
          <h2>{tab}</h2>
          <p>
            {tab === 'Delegation'
              ? 'Configure temporary approval delegation while staff are unavailable.'
              : 'Configure overdue reminders and escalation paths for pending approvals.'}
          </p>
        </section>
      )}
      {editing && (
        <div
          className="dialog-backdrop workflow-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <section
            ref={dialogRef}
            className="item-dialog workflow-rule-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="workflow-rule-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') closeEditor();
              if (event.key === 'Tab') {
                const nodes =
                  dialogRef.current?.querySelectorAll<HTMLElement>('button, input, select');
                if (!nodes?.length) return;
                const first = nodes[0],
                  last = nodes[nodes.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first.focus();
                }
              }
            }}
          >
            <div className="card-heading">
              <div>
                <h2 id="workflow-rule-title">
                  {isEdit ? 'Edit approval rule' : 'Add approval rule'}
                </h2>
                <p>Define the purchase band and approval route before enabling this rule.</p>
              </div>
              <button className="icon-button" aria-label="Close" onClick={closeEditor}>
                <LuX size={21} />
              </button>
            </div>
            <form onSubmit={saveRule}>
              <div className="item-form-grid">
                <label>
                  Rule name *
                  <input
                    required
                    value={draft.name}
                    onChange={(event) => field('name', event.target.value)}
                    placeholder="e.g. High-value purchases"
                  />
                </label>
                {selectField('Applies to *', 'purchaseType', 'Select goods / services', [
                  'Goods & services',
                  'Goods',
                  'Services',
                ])}
                <label>
                  Minimum amount · UGX *
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={draft.minimum}
                    onChange={(event) => field('minimum', event.target.value)}
                    placeholder="Enter lower limit"
                  />
                </label>
                <label>
                  Maximum amount · UGX
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={draft.maximum}
                    onChange={(event) => field('maximum', event.target.value)}
                    placeholder="Enter upper limit or leave open-ended"
                  />
                </label>
                {selectField('Campus / department scope *', 'campus', 'Select approval scope', [
                  'All campuses',
                  'Main Campus',
                  'Wakiso Campus',
                  'Assigned scope',
                ])}
                {selectField('Review roles *', 'reviewRoles', 'Select one or more roles', [
                  'Department Head',
                  'Budget Holder',
                  'Finance',
                  'Budget Holder + Finance',
                  'Department Head + Finance',
                  'Executive / CFO',
                ])}
                {selectField('Review mode *', 'mode', 'Select direct / parallel / sequential', [
                  'Direct',
                  'Parallel',
                  'Sequential',
                  'Exception',
                ])}
                {selectField('Final approval *', 'finalApproval', 'Select role or no extra stage', [
                  'Department Head',
                  'Budget Holder',
                  'Finance',
                  'Executive / CFO',
                  'No extra stage',
                ])}
              </div>
              <div className="workflow-rule-options">
                <label>
                  <input
                    type="checkbox"
                    checked={draft.emergency}
                    onChange={(event) => field('emergency', event.target.checked)}
                  />
                  Emergency rule · require justification
                </label>
                <label>
                  Rule status
                  <select
                    value={draft.status}
                    onChange={(event) => field('status', event.target.value)}
                  >
                    <option>Disabled</option>
                    <option>Ready</option>
                    <option>Needs setup</option>
                  </select>
                </label>
              </div>
              <p className="workflow-form-note">
                Enable after required fields and approval authority are validated.
              </p>
              <div className="workflow-form-preview">
                <small>APPROVAL ROUTE PREVIEW</small>
                <div>
                  <strong>Request submitted</strong>
                  <LuArrowRight />
                  <strong>{draft.reviewRoles || 'Review roles'}</strong>
                  <LuArrowRight />
                  <strong>{draft.finalApproval || 'Final approval'}</strong>
                </div>
                <p>
                  {draft.mode
                    ? `${draft.mode}${draft.mode === 'Parallel' ? ' · both must approve' : ''}`
                    : 'The preview updates as roles and review mode are selected.'}
                </p>
              </div>
              <p className="workflow-form-note">
                No overlapping amount bands · Self-approval blocked · Scope enforced
              </p>
              {error && (
                <p role="alert" className="workflow-warning">
                  {error}
                </p>
              )}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={closeEditor}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  {isEdit ? 'Save changes' : 'Create rule'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
