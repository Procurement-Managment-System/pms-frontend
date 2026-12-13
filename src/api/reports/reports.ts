import { download, request, requestWithoutAuth } from '../client.ts';
import { downloadReportPdf } from './reportPdf.ts';
import { downloadCsv, downloadExcel } from './tabularExport.ts';

/** Formats `GET /api/reports/{id}/export/` accepts (backend `REPORT_EXPORT_FORMATS`). */
export const SERVER_EXPORT_FORMATS = ['csv', 'json'] as const;
export type ServerExportFormat = (typeof SERVER_EXPORT_FORMATS)[number];

/** The server formats a report type advertises, falling back to every server format. */
export function serverExportFormats(type: Pick<ReportType, 'export_formats'> | undefined): ServerExportFormat[] {
  const advertised = SERVER_EXPORT_FORMATS.filter((format) => type?.export_formats?.includes(format));
  return advertised.length ? advertised : [...SERVER_EXPORT_FORMATS];
}

export interface ReportType {
  report_type: string;
  audience?: 'administrator' | 'department_head' | 'finance' | 'reviewer';
  name: string;
  description: string;
  filters: string[];
  export_formats: string[];
}

export interface ReportRun {
  id: number;
  report_type: string;
  report_type_label: string;
  title: string;
  status: string;
  filters: Record<string, string>;
  columns: string[];
  results: Record<string, unknown>[];
  record_count: number;
  is_truncated: boolean;
  generated_by: { id: number; username: string } | null;
  generated_at: string;
}

export interface ReportHistoryItem extends Omit<ReportRun, 'columns' | 'results' | 'generated_by'> {
  generated_by_username: string | null;
}

export function orderedReportResults(report: Pick<ReportRun, 'report_type' | 'results'>) {
  if (report.report_type !== 'system_activity') return report.results;
  return [...report.results].sort((left, right) => Number(left.id) - Number(right.id));
}

export interface ReportHistoryPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: ReportHistoryItem[];
}

export interface ReportOverview {
  activity_total: number;
  activity_change_percent: number | null;
  activity_points: { date: string; count: number }[];
  recent_activity: {
    id: number;
    actor: string;
    action: string;
    module: string;
    details: string;
    created_at: string;
  }[];
}

export const reportsApi = {
  async types(
    audienceOrWithoutAuth?: ReportType['audience'] | boolean,
    withoutAuthOption = false,
  ) {
    const withoutAuth = typeof audienceOrWithoutAuth === 'boolean' ? audienceOrWithoutAuth : withoutAuthOption;
    const audience = typeof audienceOrWithoutAuth === 'string' ? audienceOrWithoutAuth : undefined;
    const apiRequest = withoutAuth ? requestWithoutAuth : request;
    const records = await apiRequest<ReportType[]>('/api/reports/types/');
    return audience ? records.filter((record) => record.audience === audience) : records;
  },
  async overview() {
    const dashboard = await request<{
      system_activity: {
        available: boolean;
        total: number;
        change_percent: number | null;
        series: { date: string; count: number }[];
      };
      recent_admin_activity: {
        available: boolean;
        items: {
          id: number;
          performed_by: string | null;
          action: string;
          module: string;
          details: string | null;
          created_at: string;
        }[];
      };
    }>('/api/admin/dashboard/summary/');

    return {
      activity_total: dashboard.system_activity.total,
      activity_change_percent: dashboard.system_activity.change_percent,
      activity_points: dashboard.system_activity.series,
      recent_activity: dashboard.recent_admin_activity.items.map((item) => ({
        id: item.id,
        actor: item.performed_by ?? 'System',
        action: item.action,
        module: item.module,
        details: item.details ?? '',
        created_at: item.created_at,
      })),
    } satisfies ReportOverview;
  },
  history: (page = 1, withoutAuth = false) => {
    const query = new URLSearchParams({ page: String(page) });
    return (withoutAuth ? requestWithoutAuth : request)<ReportHistoryPage>(`/api/reports/?${query}`);
  },
  generate: (filters: Record<string, string>, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<ReportRun>('/api/reports/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(filters),
    }),
  get: (id: number, withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<ReportRun>(`/api/reports/${id}/`),
  /**
   * Downloads the saved snapshot through `GET /api/reports/{id}/export/`, so the file is rendered,
   * scoped and audited by the server. The server exports only the formats in SERVER_EXPORT_FORMATS.
   */
  exportFile: (id: number, format: ServerExportFormat, title = 'report') =>
    download(`/api/reports/${id}/export/?export_format=${format}`, `${title}-${id}.${format}`),
  download: async (id: number, format: 'csv' | 'excel' | 'pdf', withoutAuth = false) => {
    const report = await (withoutAuth ? requestWithoutAuth : request)<ReportRun>(`/api/reports/${id}/`);
    const results = orderedReportResults(report);
    const orderedReport = { ...report, results };
    if (format === 'pdf') downloadReportPdf(orderedReport);
    else if (format === 'csv') downloadCsv(`${report.title}-${report.id}.csv`, report.columns, results.map((row) => report.columns.map((column) => row[column])));
    else downloadExcel(`${report.title}-${report.id}.xls`, report.columns, results.map((row) => report.columns.map((column) => row[column])));
  },
};
