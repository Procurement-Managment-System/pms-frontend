import { render } from '@testing-library/react';
import { LuClock3, LuWallet } from 'react-icons/lu';
import { expect, it } from 'vitest';
import { CHART_COLOURS } from '../../lib/chart/colours.ts';
import { DepartmentSpendBars } from './DepartmentSpendBars.tsx';
import { OverviewGauge, OverviewStatusChart } from './OverviewCharts.tsx';
import { RoleDashboardLayout } from './RoleDashboardLayout.tsx';

/*
 * Finance, Department Head and the other overviews use these shared components without the
 * Budget Holder options. These snapshots were taken before the Budget Holder card work, so any
 * change to their default output fails here.
 */

it('keeps the default overview metric cards unchanged', () => {
  const { container } = render(
    <RoleDashboardLayout eyebrow="Finance workspace" title="Overview" description="A quick look at your procurements, approvals and spend."
      metrics={[
        { label: 'Requests for Finance', value: 3, detail: 'Waiting for Finance review', icon: LuClock3, tone: 'amber', onClick: () => undefined },
        { label: 'Budget Remaining', value: 'UGX 316,600,000', icon: LuWallet, tone: 'green' },
      ]}>
      <p>Panels</p>
    </RoleDashboardLayout>,
  );
  expect(container.innerHTML).toMatchSnapshot();
});

it('keeps the default department spend bars unchanged', () => {
  const { container } = render(<DepartmentSpendBars departments={[
    { id: 1, name: 'Sciences', spent: 50000000 },
    { id: 2, name: 'Humanities and Social Studies', spent: 30000000 },
    { id: 3, name: 'Sports', spent: 0 },
  ]} />);
  expect(container.innerHTML).toMatchSnapshot();
});

it('keeps the default department spend bars unchanged for small and zero values', () => {
  const { container } = render(<DepartmentSpendBars departments={[{ id: 1, name: 'Sciences', spent: 0 }, { id: 2, name: 'Arts', spent: 0 }]} />);
  expect(container.innerHTML).toMatchSnapshot();
});

it('keeps the default utilisation gauge unchanged', () => {
  const { container } = render(<OverviewGauge percent={15.4} caption="Utilized" left={{ value: 'UGX 80,000,000', label: 'Spent' }}
    right={{ value: 'UGX 516,600,000', label: 'Allocated' }} description="Spent against allocated" />);
  expect(container.innerHTML).toMatchSnapshot();
});

it('keeps the default status chart unchanged', () => {
  const { container } = render(<OverviewStatusChart label="Payment settlement status" value={3} caption="payments" items={[
    { name: 'Paid', value: 1, colour: CHART_COLOURS.green },
    { name: 'Partially paid', value: 0, colour: CHART_COLOURS.amber },
    { name: 'Unpaid', value: 2, colour: CHART_COLOURS.coral },
  ]} />);
  expect(container.innerHTML).toMatchSnapshot();
});
