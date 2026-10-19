import { request } from '../../../api/client';
import { downloadReportPdf } from './reportPdf';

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

export const reportsApi = {
  types: () => request<ReportType[]>('/api/reports/types/'),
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
  history: (page = 1) => {
    const query = new URLSearchParams({ page: String(page) });
    return request<ReportHistoryPage>(`/api/reports/?${query}`);
  },
  generate: (filters: Record<string, string>) =>
    request<ReportRun>('/api/reports/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(filters),
    }),
  get: (id: number) => request<ReportRun>(`/api/reports/${id}/`),
  download: async (id: number, format: 'csv' | 'json' | 'pdf') => {
    if (format === 'pdf') {
      downloadReportPdf(await request<ReportRun>(`/api/reports/${id}/`));
      return;
    }
    const base = (import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL)?.trim();
    if (!base) throw new Error('Set VITE_API_URL or VITE_API_BASE_URL to connect the data service.');
    const response = await fetch(
      `${base.replace(/\/$/, '')}/api/reports/${id}/export/?export_format=${format}`,
      { credentials: 'include' },
    );
    if (!response.ok) throw new Error('Unable to download this report. Please try again.');
    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition');
    const filename = disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? `report-${id}.${format}`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
