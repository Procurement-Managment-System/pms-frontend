import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActivityChart } from './ActivityChart.tsx';

const from = '2026-12-01';
const to = '2026-12-03';

function renderTrend(points: { label: string; date: string; value: number }[], summaryUnavailable = false) {
  const { container } = render(
    <ActivityChart
      title="Quotations trend"
      activity={{ total: points.reduce((sum, point) => sum + point.value, 0), changePercent: null, points, records: [] }}
      from={from}
      to={to}
      referenceStyle
      summaryUnavailable={summaryUnavailable}
    />,
  );
  const svg = container.querySelector('svg[role="img"]');
  if (!svg) throw new Error('Trend chart SVG was not rendered');
  return svg;
}

describe('ActivityChart quotation scale', () => {
  it('starts at zero and keeps an empty quotation series on a neutral scale', () => {
    const chart = renderTrend([]);

    expect(chart.getAttribute('data-y-min')).toBe('0');
    expect(chart.getAttribute('data-y-max')).toBe('3');
    expect([...chart.querySelectorAll('.axis-text text')].map((tick) => tick.textContent)).toEqual(['3', '2', '1', '0']);
  });

  it('renders a zero baseline while quotation data is still unavailable', () => {
    const chart = renderTrend([], true);
    expect(chart.getAttribute('data-y-min')).toBe('0');
    expect(chart.querySelector('.chart-line')).toBeTruthy();
  });

  it('lets the user select a different quotation period', () => {
    const onPeriodChange = vi.fn();
    render(<ActivityChart
      title="Quotations trend"
      activity={{ total: 0, changePercent: null, points: [], records: [] }}
      from={from}
      to={to}
      days={30}
      onPeriodChange={onPeriodChange}
      periodLabel="01 Dec 2026 – 03 Dec 2026"
      referenceStyle
    />);

    fireEvent.click(screen.getByText('01 Dec 2026 – 03 Dec 2026'));
    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));
    expect(onPeriodChange).toHaveBeenCalledWith(7);
  });

  it('scales one quotation from zero without clipping its peak', () => {
    const chart = renderTrend([{ label: '02 Dec', date: '2026-12-02', value: 1 }]);
    const line = chart.querySelector('.chart-line')?.getAttribute('d') ?? '';

    expect(chart.getAttribute('data-y-min')).toBe('0');
    expect(chart.getAttribute('data-y-max')).toBe('3');
    expect(line).toContain('136.666');
  });

  it('grows the maximum from actual multi-quotation values while retaining zero', () => {
    const chart = renderTrend([
      { label: '01 Dec', date: '2026-12-01', value: 2 },
      { label: '03 Dec', date: '2026-12-03', value: 5 },
    ]);
    const ticks = [...chart.querySelectorAll('.axis-text text')].map((tick) => tick.textContent);

    expect(chart.getAttribute('data-y-min')).toBe('0');
    expect(chart.getAttribute('data-y-max')).toBe('6');
    expect(ticks).toEqual(['6', '4', '2', '0']);
  });
});
