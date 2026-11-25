import { beforeEach, describe, expect, it, vi } from 'vitest';
import { download } from '../client.ts';
import { reportsApi, serverExportFormats } from './reports.ts';

vi.mock('../client.ts', () => ({ request: vi.fn(), requestWithoutAuth: vi.fn(), download: vi.fn() }));

describe('server report export', () => {
  beforeEach(() => vi.mocked(download).mockReset());

  it('offers only the formats the server exports', () => {
    expect(serverExportFormats({ export_formats: ['csv', 'json', 'pdf', 'excel'] })).toEqual(['csv', 'json']);
    expect(serverExportFormats({ export_formats: ['json'] })).toEqual(['json']);
    expect(serverExportFormats(undefined)).toEqual(['csv', 'json']);
  });

  it('downloads the saved snapshot from the export endpoint', async () => {
    await reportsApi.exportFile(7, 'json', 'Department spending');
    expect(download).toHaveBeenCalledWith('/api/reports/7/export/?export_format=json', 'Department spending-7.json');
  });
});
