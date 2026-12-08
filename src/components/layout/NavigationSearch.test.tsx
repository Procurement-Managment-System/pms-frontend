import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { NavigationSearch } from './NavigationSearch.tsx';

it('finds a tab by its own name and opens the page that holds it', async () => {
  const onNavigate = vi.fn();
  render(
    <NavigationSearch
      items={[
        { label: 'Procurement configuration', destination: 'Procurement configuration' },
        { label: 'Catalogue', destination: 'Procurement configuration' },
        { label: 'Catalogue', destination: 'Procurement configuration' },
      ]}
      onNavigate={onNavigate}
    />,
  );
  await userEvent.type(screen.getByRole('searchbox', { name: 'Find a page' }), 'catal');
  const results = screen.getAllByRole('button', { name: 'Catalogue' });
  expect(results).toHaveLength(1);
  await userEvent.click(results[0]);
  expect(onNavigate).toHaveBeenCalledWith('Procurement configuration');
});
