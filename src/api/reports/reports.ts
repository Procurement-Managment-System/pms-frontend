import { request, requestWithoutAuth } from '../client.ts';
import { downloadReportPdf } from './reportPdf.ts';

export interface ReportType {
  report_type: string;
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

export interface DepartmentReportSummary {
  department: string;
  currency: string;
  turnaround: { month: string; label: string; average_days: number | null; completed_count: number }[];
  spend_by_category: { category: string; amount: string }[];
  priced_request_count: number;
  unpriced_request_count: number;
  spend_total: string;
}

export const reportsApi = {
  departmentSummary: (withoutAuth = false, departmentId?: number) => {
    const query = departmentId ? `?department=${encodeURIComponent(String(departmentId))}` : '';
    return (withoutAuth ? requestWithoutAuth : request)<DepartmentReportSummary>(`/api/reports/department-summary/${query}`);
  },
  types: (withoutAuth = false) =>
    (withoutAuth ? requestWithoutAuth : request)<ReportType[]>('/api/reports/types/'),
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
  download: async (id: number, format: 'csv' | 'json' | 'pdf', withoutAuth = false) => {
    const report = await (withoutAuth ? requestWithoutAuth : request)<ReportRun>(`/api/reports/${id}/`);
    if (format === 'pdf') {
      downloadReportPdf(report);
      return;
    }
    const columns = report.columns.length ? report.columns : ['message'];
    const rows = report.results.length ? report.results : [{ message: 'No records matched the selected filters.' }];
    const escapeCsv = (value: unknown) => {
      const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
      return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
    };
    const csv = [columns.map(escapeCsv).join(','), ...rows.map((row) => columns.map((column) => escapeCsv(row[column])).join(','))].join('\r\n');
    const content = format === 'json' ? JSON.stringify(report.results, null, 2) : `\uFEFF${csv}`;
    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${report.id}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
