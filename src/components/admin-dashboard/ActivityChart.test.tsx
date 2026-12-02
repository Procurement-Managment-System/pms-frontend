import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ActivityChart } from './ActivityChart.tsx';

const from = '2026-12-01';
const to = '2026-12-03';

function renderTrend(points: { label: string; date: string; value: number }[]) {
  const { container } = render(
    <ActivityChart
      title="Quotations trend"
      activity={{ total: points.reduce((sum, point) => sum + point.value, 0), changePercent: null, points, records: [] }}
      from={from}
      to={to}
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
    expect(chart.getAttribute('data-y-max')).toBe('2');
    expect([...chart.querySelectorAll('.axis-text text')].map((tick) => tick.textContent)).toEqual(['2', '1', '0']);
  });

  it('scales one quotation from zero without clipping its peak', () => {
    const chart = renderTrend([{ label: '02 Dec', date: '2026-12-02', value: 1 }]);
    const line = chart.querySelector('.chart-line')?.getAttribute('d') ?? '';

    expect(chart.getAttribute('data-y-min')).toBe('0');
    expect(chart.getAttribute('data-y-max')).toBe('2');
    expect(line).toContain('110');
  });

  it('grows the maximum from actual multi-quotation values while retaining zero', () => {
    const chart = renderTrend([
      { label: '01 Dec', date: '2026-12-01', value: 2 },
      { label: '03 Dec', date: '2026-12-03', value: 5 },
    ]);
    const ticks = [...chart.querySelectorAll('.axis-text text')].map((tick) => tick.textContent);

    expect(chart.getAttribute('data-y-min')).toBe('0');
    expect(chart.getAttribute('data-y-max')).toBe('6');
    expect(ticks).toEqual(['6', '3', '0']);
  });
});
