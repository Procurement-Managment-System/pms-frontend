import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { catalogueChanges } from '../../utils/catalogueChanges.ts';
import { CatalogueGroupedRows } from './CatalogueGroupedRows.tsx';

const baseline = {
  name: 'Chalk',
  category: 'Stationery and Office Supplies',
  type: 'goods',
  code: 'ITM-1007',
  unit: 'Box',
  unit_price: null,
  description: '',
  is_active: true,
};
const row = { ...baseline, item_id: 1007, unit_price: '4000.00', baseline };

describe('CatalogueGroupedRows', () => {
  it('lists only the fields an edit changes', () => {
    expect(catalogueChanges(row)).toEqual([
      { label: 'Price', before: 'Not set', after: 'UGX 4,000' },
    ]);
    expect(catalogueChanges({ ...row, unit_price: null })).toEqual([]);
  });

  it('shows the old and new price to the reviewer', () => {
    render(<CatalogueGroupedRows rows={[row]} />);
    expect(screen.getByText('Changes')).toBeInTheDocument();
    expect(screen.getByText('Not set')).toBeInTheDocument();
    expect(screen.getAllByText('UGX 4,000').length).toBeGreaterThan(0);
  });

  it('says when an edit changes nothing', () => {
    render(<CatalogueGroupedRows rows={[{ ...baseline, item_id: 1007, baseline }]} />);
    expect(screen.getByText('No changes to the saved item.')).toBeInTheDocument();
  });
});
