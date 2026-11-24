import { useState } from 'react';
import type { IconType } from 'react-icons';
import {
  LuClipboardCheck,
  LuDownload,
  LuEye,
  LuFileChartColumn,
  LuFileDown,
  LuFlag,
  LuHistory,
  LuListChecks,
  LuNotebookPen,
} from 'react-icons/lu';
import {
  auditorApi,
  auditUnavailableMessage,
  type AuditReport,
  type ReportRequest,
} from '../../api/audit/auditor.ts';
import { download } from '../../api/client.ts';
import { DataTable } from '../../components/data/index.ts';
import {
  Badge,
  Button,
  Checkbox,
  DashboardPanel,
  DatePicker,
  FormField,
  RadioGroup,
  Select,
} from '../../design-system/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame } from './auditorShared.tsx';
import { financialYearRange, useAuditResource } from './auditorHelpers.ts';

interface ReportTemplate {
  value: string;
  label: string;
  description: string;
  icon: IconType;
  sections: string[];
}

const SECTIONS: { value: string; label: string }[] = [
  { value: 'activity', label: 'Procurement activity overview' },
  { value: 'financial', label: 'Financial position' },
  { value: 'compliance', label: 'Compliance review results' },
  { value: 'exceptions', label: 'Exceptions' },
  { value: 'findings', label: 'Findings and recommendations' },
  { value: 'approvals', label: 'Approval history extract' },
  { value: 'audit_trail', label: 'Audit trail extract' },
  { value: 'documents', label: 'Supporting document index' },
];

const TEMPLATES: ReportTemplate[] = [
  {
    value: 'summary',
    label: 'Audit summary report',
    description: 'Overview, review results, exceptions and findings',
    icon: LuFileChartColumn,
    sections: ['activity', 'financial', 'compliance', 'exceptions', 'findings'],
  },
  {
    value: 'exceptions',
    label: 'Exceptions report',
    description: 'All exceptions with status and responses',
    icon: LuFlag,
    sections: ['exceptions'],
  },
  {
    value: 'findings',
    label: 'Findings and recommendations',
    description: 'Findings register with management responses',
    icon: LuNotebookPen,
    sections: ['findings'],
  },
  {
    value: 'compliance',
    label: 'Compliance results',
    description: 'Checklist results for each sampled record',
    icon: LuClipboardCheck,
    sections: ['compliance'],
  },
  {
    value: 'approvals',
    label: 'Approval history extract',
    description: 'Approvers, dates and timings by record',
    icon: LuListChecks,
    sections: ['approvals'],
  },
  {
    value: 'audit_trail',
    label: 'Audit trail extract',
    description: 'Filtered system events with field changes',
    icon: LuHistory,
    sections: ['audit_trail'],
  },
];

const FORMATS = [
  { value: 'pdf', label: 'PDF', description: 'To share or print' },
  { value: 'xlsx', label: 'Excel', description: '.xlsx workbook' },
  { value: 'csv', label: 'CSV', description: 'Data tables only' },
];

const formatTone = { pdf: 'danger', xlsx: 'success', csv: 'neutral' } as const;
const extension = { pdf: 'pdf', xlsx: 'xlsx', csv: 'csv' } as const;

export function AuditReportsPage({ onNotify }: { onNotify: (message: string) => void }) {
  const defaults = financialYearRange();
  const [template, setTemplate] = useState(TEMPLATES[0]);
  const [dateFrom, setDateFrom] = useState(defaults.date_from);
  const [dateTo, setDateTo] = useState(defaults.date_to);
  const [school, setSchool] = useState('');
  const [sections, setSections] = useState<string[]>(TEMPLATES[0].sections);
  const [format, setFormat] = useState<ReportRequest['format']>('pdf');
  const [busy, setBusy] = useState<'preview' | 'generate' | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const options = useAuditResource(
    (signal) => auditorApi.formOptions(signal),
    [],
    'report options',
  );
  const reports = useAuditResource(
    (signal) => auditorApi.reports(signal),
    [revision],
    'generated reports',
  );

  const chooseTemplate = (next: ReportTemplate) => {
    setTemplate(next);
    setSections(next.sections);
    setError('');
  };
  const requestBody = (): ReportRequest | null => {
    if (!dateFrom || !dateTo || dateFrom > dateTo) {
      setError('Choose a period whose start is on or before its end.');
      return null;
    }
    if (!sections.length) {
      setError('Choose at least one section.');
      return null;
    }
    setError('');
    return {
      report_type: template.value,
      date_from: dateFrom,
      date_to: dateTo,
      schools: school ? [school] : [],
      sections,
      format,
    };
  };

  const preview = async () => {
    const body = requestBody();
    if (!body) return;
    setBusy('preview');
    try {
      const blob = await auditorApi.previewReport(body);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (reason) {
      setError(auditUnavailableMessage(reason, 'report previews'));
    } finally {
      setBusy(null);
    }
  };

  const generate = async () => {
    const body = requestBody();
    if (!body) return;
    setBusy('generate');
    try {
      const report = await auditorApi.generateReport(body);
      setRevision((value) => value + 1);
      onNotify(`${report?.name ?? template.label} generated`);
      if (report?.id)
        void download(
          `/api/audit/reports/${report.id}/download/`,
          `${report.name}.${extension[report.format] ?? format}`,
        );
    } catch (reason) {
      setError(auditUnavailableMessage(reason, 'report generation'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuditorFrame
      title="Audit reports"
      description="Generate and export audit results to share with management and the board."
    >
      <div className="auditor-grid auditor-grid--list-preview">
        <DashboardPanel title="Report type">
          {TEMPLATES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.value}
                type="button"
                className="auditor-template"
                aria-pressed={template.value === item.value}
                onClick={() => chooseTemplate(item)}
              >
                <span className="auditor-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </span>
              </button>
            );
          })}
        </DashboardPanel>

        <DashboardPanel title={template.label}>
          <div className="flex flex-col gap-4">
            <div className="auditor-form-grid">
              <FormField label="From" required>
                <DatePicker
                  value={dateFrom}
                  max={dateTo}
                  onChange={(event) => setDateFrom(event.target.value)}
                />
              </FormField>
              <FormField label="To" required>
                <DatePicker
                  value={dateTo}
                  min={dateFrom}
                  onChange={(event) => setDateTo(event.target.value)}
                />
              </FormField>
              <FormField label="Schools" className="is-full">
                <Select
                  value={school}
                  onChange={(event) => setSchool(event.target.value)}
                  options={[
                    { value: '', label: 'All schools' },
                    ...(options.data?.schools ?? []).map((name) => ({ value: name, label: name })),
                  ]}
                />
              </FormField>
            </div>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 text-sm font-semibold">Sections</legend>
              <div className="auditor-form-grid gap-y-2">
                {SECTIONS.map((section) => (
                  <Checkbox
                    key={section.value}
                    label={section.label}
                    checked={sections.includes(section.value)}
                    onChange={(event) =>
                      setSections((current) =>
                        event.target.checked
                          ? [...current, section.value]
                          : current.filter((value) => value !== section.value),
                      )
                    }
                  />
                ))}
              </div>
            </fieldset>
            <RadioGroup
              legend="Format"
              orientation="horizontal"
              value={format}
              onValueChange={(value) => setFormat(value as ReportRequest['format'])}
              options={FORMATS}
            />
            {error && <AuditNotice tone="danger">{error}</AuditNotice>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                iconStart={<LuEye aria-hidden="true" />}
                loading={busy === 'preview'}
                disabled={busy !== null}
                onClick={() => void preview()}
              >
                Preview
              </Button>
              <Button
                iconStart={<LuFileDown aria-hidden="true" />}
                loading={busy === 'generate'}
                disabled={busy !== null}
                onClick={() => void generate()}
              >
                Generate report
              </Button>
            </div>
          </div>
        </DashboardPanel>
      </div>

      <DashboardPanel
        title="Generated reports"
        description={
          reports.data
            ? `${reports.data.count} ${reports.data.count === 1 ? 'report' : 'reports'}`
            : undefined
        }
      >
        <DataTable<AuditReport>
          framed={false}
          label="Generated reports"
          rows={reports.data?.results ?? []}
          rowKey={(row) => row.id}
          loading={reports.loading}
          error={reports.error}
          onRetry={reports.reload}
          empty={{ title: 'No reports generated yet.' }}
          minWidthClass="min-w-[760px]"
          columns={[
            {
              key: 'report',
              header: 'Report',
              cell: (row) => (
                <>
                  <strong>{row.name}</strong>
                  {row.size != null && (
                    <span className="auditor-sub">
                      {row.size >= 1048576
                        ? `${(row.size / 1048576).toFixed(1)} MB`
                        : `${Math.max(1, Math.round(row.size / 1024))} KB`}
                    </span>
                  )}
                </>
              ),
            },
            {
              key: 'period',
              header: 'Period',
              cell: (row) => `${formatDate(row.date_from)} – ${formatDate(row.date_to)}`,
              className: 'whitespace-nowrap',
            },
            { key: 'by', header: 'Generated by', cell: (row) => row.generated_by ?? '—' },
            {
              key: 'at',
              header: 'Generated',
              cell: (row) => formatDateTime(row.generated_at),
              className: 'whitespace-nowrap',
            },
            {
              key: 'format',
              header: 'Format',
              cell: (row) => (
                <Badge tone={formatTone[row.format] ?? 'neutral'}>
                  {row.format === 'xlsx' ? 'Excel' : row.format.toUpperCase()}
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
                  iconStart={<LuDownload aria-hidden="true" />}
                  aria-label={`Download ${row.name}`}
                  onClick={() =>
                    void download(
                      `/api/audit/reports/${row.id}/download/`,
                      `${row.name}.${extension[row.format] ?? 'pdf'}`,
                    )
                  }
                >
                  Download
                </Button>
              ),
            },
          ]}
        />
      </DashboardPanel>
    </AuditorFrame>
  );
}
