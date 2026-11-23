import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { FormField } from '../FormField/index.ts';
import { NumberInput } from './NumberInput.tsx';
import { clampNumber, formatNumber, parseNumber } from './numberFormat.ts';

describe('number helpers', () => {
  it.each([
    [2800000, 0, '2,800,000'],
    [0, 0, '0'],
    [-1500, 0, '-1,500'],
    [1250.5, 2, '1,250.50'],
    [null, 0, ''],
  ])('formatNumber(%j, %i) -> %j', (value, decimals, expected) => {
    expect(formatNumber(value, decimals)).toBe(expected);
  });

  it.each([
    ['2,800,000', 2800000],
    [' 850 000 ', 850000],
    ['', null],
    ['-', null],
    ['abc', null],
    ['12.5', 12.5],
  ])('parseNumber(%j) -> %j', (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });

  it('clamps and rounds', () => {
    expect(clampNumber(150, { min: 1, max: 100 })).toBe(100);
    expect(clampNumber(-3, { min: 1 })).toBe(1);
    expect(clampNumber(2.345, { decimals: 2 })).toBe(2.35);
    expect(clampNumber(null, { min: 1 })).toBeNull();
  });
});

function Harness({
  initial = null as number | null,
  ...props
}: Partial<Parameters<typeof NumberInput>[0]> & { initial?: number | null }) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <>
      <FormField label="Unit cost">
        <NumberInput value={value} onValueChange={setValue} prefix="UGX" {...props} />
      </FormField>
      <output data-testid="value">{String(value)}</output>
    </>
  );
}

describe('NumberInput', () => {
  it('shows thousands separators when not editing', () => {
    render(<Harness initial={2800000} />);
    expect(screen.getByLabelText('Unit cost')).toHaveValue('2,800,000');
  });

  it('reports the typed number', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText('Unit cost'), '850000');
    expect(screen.getByTestId('value')).toHaveTextContent('850000');
    await userEvent.tab();
    expect(screen.getByLabelText('Unit cost')).toHaveValue('850,000');
  });

  it('keeps the value inside min and max when you leave the field', async () => {
    render(<Harness min={1} max={100} />);
    await userEvent.type(screen.getByLabelText('Unit cost'), '500');
    await userEvent.tab();
    expect(screen.getByTestId('value')).toHaveTextContent('100');
  });

  it('steps with the arrow keys', async () => {
    render(<Harness initial={2} min={1} />);
    await userEvent.click(screen.getByLabelText('Unit cost'));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowDown}');
    expect(screen.getByTestId('value')).toHaveTextContent('3');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(screen.getByTestId('value')).toHaveTextContent('1');
  });

  it('can be cleared', async () => {
    render(<Harness initial={5} />);
    await userEvent.clear(screen.getByLabelText('Unit cost'));
    expect(screen.getByTestId('value')).toHaveTextContent('null');
  });

  it('is right-aligned', () => {
    render(<Harness />);
    expect(screen.getByLabelText('Unit cost').className).toContain('text-right');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Harness initial={2800000} />);
    await expectNoA11yViolations(container);
  });
});
