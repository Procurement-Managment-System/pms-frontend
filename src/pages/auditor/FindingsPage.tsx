import { useState } from 'react';
import {
  LuArrowUpRight,
  LuCircleCheck,
  LuDownload,
  LuFileText,
  LuNotebookPen,
  LuPlus,
  LuTriangleAlert,
} from 'react-icons/lu';
import { auditorApi, auditUnavailableMessage, type AuditFinding } from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { Badge, Button, SearchInput, Select, TableToolbar } from '../../design-system/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { AuditMetrics, AuditNotice, AuditorFrame, ServerListTable } from './auditorShared.tsx';
import {
  metricValue,
  severityLabel,
  severityTone,
  statusTone,
  useAuditResource,
  formatCount,
} from './auditorHelpers.ts';

const PAGE_SIZE = 10;

export function FindingsPage({
  revision,
  onNewFinding,
  onOpenFinding,
}: {
  revision: number;
  onNewFinding: () => void;
  onOpenFinding: (id: number) => void;
}) {
  const [search, setSearch] = useState('');
  const [area, setArea] = useState('');
  const [risk, setRisk] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [exportError, setExportError] = useState('');
  const filters = { search: search.trim(), area, risk, status, page };
  const findings = useAuditResource(
    (signal) => auditorApi.findings(filters, signal),
    [JSON.stringify(filters), revision],
    'audit findings',
  );
  const options = useAuditResource(
    (signal) => auditorApi.formOptions(signal),
    [],
    'finding options',
  );
  const summary = findings.data?.summary;
  const loading = findings.loading && !findings.data;
  const count = findings.data?.count ?? 0;
  const change =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const exportFindings = async () => {
    setExportError('');
    try {
      const rows: AuditFinding[] = [];
      for (let next = 1; next <= 50; next += 1) {
        const result = await auditorApi.findings({ ...filters, page: next, page_size: 100 });
        rows.push(...result.results);
        if (!result.next) break;
      }
      downloadCsv(
        'audit-findings',
        [
          'ID',
          'Finding',
          'Area',
          'Risk',
          'Linked records',
          'Linked exceptions',
          'Responsible',
          'Response due',
          'Status',
        ],
        rows.map((row) => [
          row.reference,
          row.title,
          row.area_label,
          severityLabel(row.risk),
          row.linked_records,
          row.linked_exceptions,
          row.responsible,
          row.response_due,
          row.status_label,
        ]),
      );
    } catch (reason) {
      setExportError(auditUnavailableMessage(reason, 'audit findings'));
    }
  };

  return (
    <AuditorFrame
      title="Findings"
      description="Formally documented audit findings and management responses."
      actions={
        <>
          <Button
            variant="outline"
            iconStart={<LuDownload aria-hidden="true" />}
            disabled={!count}
            onClick={() => void exportFindings()}
          >
            Export
          </Button>
          <Button iconStart={<LuPlus aria-hidden="true" />} onClick={onNewFinding}>
            Record finding
          </Button>
        </>
      }
    >
      {exportError && <AuditNotice>{exportError}</AuditNotice>}
      <AuditMetrics
        label="Findings summary"
        items={[
          {
            label: 'Total findings',
            value: metricValue(loading, summary?.total),
            detail: 'This audit',
            icon: LuNotebookPen,
          },
          {
            label: 'Issued',
            value: metricValue(loading, summary?.issued),
            detail: 'Sent to management',
            icon: LuCircleCheck,
          },
          {
            label: 'Drafts',
            value: metricValue(loading, summary?.drafts),
            detail: 'Not yet issued',
            icon: LuFileText,
          },
          {
            label: 'High risk open',
            value: metricValue(loading, summary?.high_risk_open),
            detail: 'Need a management response',
            icon: LuTriangleAlert,
          },
        ]}
      />
      <ServerListTable<AuditFinding>
        title="Findings register"
        countLabel={`${formatCount(count)} ${count === 1 ? 'finding' : 'findings'}`}
        label="Findings register"
        rows={findings.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={findings.loading}
        error={findings.error}
        onRetry={findings.reload}
        page={page}
        pageSize={PAGE_SIZE}
        count={count}
        onPageChange={setPage}
        minWidthClass="min-w-[960px]"
        empty={{
          title: 'No findings yet.',
          action: (
            <Button size="sm" iconStart={<LuPlus aria-hidden="true" />} onClick={onNewFinding}>
              Record finding
            </Button>
          ),
        }}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onValueChange={change(setSearch)}
                placeholder="Search findings…"
                aria-label="Search findings"
              />
            }
            filters={
              <>
                <Select
                  value={area}
                  onChange={(event) => change(setArea)(event.target.value)}
                  aria-label="Audit area"
                  options={[
                    { value: '', label: 'All areas' },
                    ...(options.data?.finding_areas ?? []),
                  ]}
                />
                <Select
                  value={risk}
                  onChange={(event) => change(setRisk)(event.target.value)}
                  aria-label="Risk rating"
                  options={[
                    { value: '', label: 'All risk ratings' },
                    { value: 'high', label: 'High' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'low', label: 'Low' },
                  ]}
                />
                <Select
                  value={status}
                  onChange={(event) => change(setStatus)(event.target.value)}
                  aria-label="Status"
                  options={[
                    { value: '', label: 'All statuses' },
                    { value: 'draft', label: 'Draft' },
                    { value: 'issued', label: 'Issued' },
                    { value: 'responded', label: 'Response received' },
                    { value: 'closed', label: 'Closed' },
                  ]}
                />
              </>
            }
          />
        }
        columns={[
          {
            key: 'id',
            header: 'ID',
            cell: (row) => <strong>{row.reference}</strong>,
            className: 'whitespace-nowrap',
          },
          {
            key: 'finding',
            header: 'Finding',
            cell: (row) => (
              <>
                <strong>{row.title}</strong>
                <span className="auditor-sub">{row.area_label}</span>
              </>
            ),
          },
          {
            key: 'risk',
            header: 'Risk',
            cell: (row) => <Badge tone={severityTone(row.risk)}>{severityLabel(row.risk)}</Badge>,
          },
          {
            key: 'linked',
            header: 'Linked',
            cell: (row) =>
              [
                `${row.linked_records} ${row.linked_records === 1 ? 'record' : 'records'}`,
                row.linked_exceptions
                  ? `${row.linked_exceptions} ${row.linked_exceptions === 1 ? 'exception' : 'exceptions'}`
                  : '',
              ]
                .filter(Boolean)
                .join(' · '),
            hideBelow: 'lg',
          },
          { key: 'responsible', header: 'Responsible', cell: (row) => row.responsible ?? '—' },
          {
            key: 'due',
            header: 'Response due',
            cell: (row) => formatDate(row.response_due),
            className: 'whitespace-nowrap',
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <Badge tone={row.status === 'draft' ? 'neutral' : statusTone(row.status)}>
                {row.status_label}
              </Badge>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            cell: (row) => (
              <Button
                size="sm"
                variant="outline"
                iconEnd={<LuArrowUpRight aria-hidden="true" />}
                aria-label={`Open ${row.reference}`}
                onClick={() => onOpenFinding(row.id)}
              >
                Open
              </Button>
            ),
          },
        ]}
      />
    </AuditorFrame>
  );
}
