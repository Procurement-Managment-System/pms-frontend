import { useState } from 'react';
import { LuChevronRight, LuDownload } from 'react-icons/lu';
import {
  ISSUE_TABS,
  issueReference,
  issuesApi,
  type AuditIssue,
  type IssueStatus,
} from '../../api/audit/workspace.ts';
import { auditUnavailableMessage } from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { Button, SearchInput, TableToolbar } from '../../design-system/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { AuditNotice, AuditTabs, AuditorFrame, ServerListTable } from './auditorShared.tsx';
import { formatCount, useAuditResource } from './auditorHelpers.ts';
import { IssueFlag, SeverityDot } from './issueParts.tsx';
import { STATUS_TEXT, initials, severityText } from './issueFormatting.ts';

const PAGE_SIZE = 20;

const dueText = (issue: AuditIssue) => {
  if (issue.status === 'closed') return 'Closed';
  if (issue.status === 'to_review')
    return issue.replied_at ? `Replied ${formatDate(issue.replied_at)}` : 'Replied';
  if (!issue.due_date) return '—';
  return issue.overdue
    ? `Overdue · ${formatDate(issue.due_date)}`
    : `Due ${formatDate(issue.due_date)}`;
};

/**
 * The auditor's findings: replies to review, issues waiting for their owner, and closed ones.
 * The CFO and board use the same list, read-only, with their own title and tab order.
 */
export function IssuesPage({
  revision,
  onOpenIssue,
  title = 'Issues',
  description,
  eyebrow,
  tabs = ISSUE_TABS,
}: {
  revision: number;
  onOpenIssue: (id: number) => void;
  title?: string;
  description?: string;
  eyebrow?: string;
  tabs?: { value: IssueStatus; label: string }[];
}) {
  const [status, setStatus] = useState<IssueStatus>(tabs[0].value);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const issues = useAuditResource(
    (signal) =>
      issuesApi.list({ status, search: search.trim(), page, page_size: PAGE_SIZE }, signal),
    [status, search.trim(), page, revision],
    'issues',
  );
  const count = issues.data?.count ?? 0;
  const counts = issues.data?.counts;

  const exportIssues = async () => {
    setExporting(true);
    setExportError('');
    try {
      const rows: AuditIssue[] = [];
      for (const tab of tabs) {
        for (let next = 1; ; next += 1) {
          const result = await issuesApi.list({ status: tab.value, page: next, page_size: 100 });
          rows.push(...result.results);
          if (!result.next || !result.results.length) break;
        }
      }
      downloadCsv(
        'issues',
        [
          'Issue',
          'Title',
          'Severity',
          'Status',
          'Record',
          'Owner',
          'Due',
          'Escalated',
          'Follow-ups',
        ],
        rows.map((issue) => [
          issueReference(issue),
          issue.title,
          severityText(issue.severity),
          STATUS_TEXT[issue.status] ?? issue.status,
          issue.record_reference,
          issue.owner?.name ?? '',
          issue.due_date ? formatDate(issue.due_date) : '',
          issue.escalated ? 'Yes' : 'No',
          String(issue.follow_up_count),
        ]),
      );
    } catch (reason) {
      setExportError(auditUnavailableMessage(reason, 'issues'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <AuditorFrame
      title={title}
      description={description}
      eyebrow={eyebrow}
      actions={
        <Button
          variant="outline"
          iconStart={<LuDownload aria-hidden="true" />}
          loading={exporting}
          disabled={!issues.data}
          onClick={() => void exportIssues()}
        >
          Export
        </Button>
      }
    >
      {exportError && <AuditNotice>{exportError}</AuditNotice>}
      <section className="auditor-stack" aria-label="Issues">
        <AuditTabs<IssueStatus>
          label="Issue status"
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          items={tabs.map((tab) => ({ ...tab, count: counts?.[tab.value] ?? null }))}
        />
        <ServerListTable<AuditIssue>
          title={tabs.find((tab) => tab.value === status)?.label ?? STATUS_TEXT[status]}
          countLabel={`${formatCount(count)} ${count === 1 ? 'issue' : 'issues'}`}
          label="Issues"
          rows={issues.data?.results ?? []}
          rowKey={(row) => row.id}
          loading={issues.loading}
          error={issues.error}
          onRetry={issues.reload}
          page={page}
          pageSize={PAGE_SIZE}
          count={count}
          onPageChange={setPage}
          minWidthClass="min-w-[640px]"
          empty={{
            title:
              status === 'to_review'
                ? 'No replies to review.'
                : status === 'awaiting_reply'
                  ? 'No issues waiting for a reply.'
                  : 'No closed issues.',
          }}
          activeRow={{ activeKey: undefined, onActivate: (row) => onOpenIssue(row.id) }}
          toolbar={
            <TableToolbar
              search={
                <SearchInput
                  value={search}
                  onValueChange={(value) => {
                    setSearch(value);
                    setPage(1);
                  }}
                  placeholder="Search"
                  aria-label="Search issues"
                />
              }
            />
          }
          columns={[
            {
              key: 'issue',
              header: 'Issue',
              cell: (row) => (
                <div className="auditor-issue-cell">
                  <SeverityDot severity={row.severity} />
                  <div>
                    <strong>{row.title}</strong>
                    <span className="auditor-sub">
                      {[issueReference(row), row.record_reference, severityText(row.severity)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <IssueFlag issue={row} />
                  </div>
                </div>
              ),
            },
            {
              key: 'owner',
              header: 'Owner',
              cell: (row) =>
                row.owner ? (
                  <span className="auditor-person">
                    <span aria-hidden="true">{initials(row.owner.name)}</span>
                    {row.owner.name}
                  </span>
                ) : (
                  '—'
                ),
            },
            {
              key: 'due',
              header: 'Due',
              cell: (row) => (
                <span className={row.overdue ? 'auditor-text-danger' : undefined}>
                  {dueText(row)}
                </span>
              ),
              className: 'whitespace-nowrap',
            },
            {
              key: 'open',
              header: <span className="sr-only">Open</span>,
              align: 'end',
              cell: () => <LuChevronRight className="text-muted" aria-hidden="true" />,
            },
          ]}
        />
      </section>
    </AuditorFrame>
  );
}
