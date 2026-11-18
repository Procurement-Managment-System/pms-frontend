import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { PageErrorFallback } from './PageErrorFallback.tsx';

let shouldThrow = true;
function Flaky() {
  if (shouldThrow) throw new Error('broken data');
  return <p>Page content</p>;
}

function Harness() {
  const [page, setPage] = useState('a');
  return (
    <>
      <button type="button" onClick={() => setPage(page === 'a' ? 'b' : 'a')}>
        Switch page
      </button>
      <ErrorBoundary
        resetKeys={[page]}
        fallback={({ reset }) => (
          <PageErrorFallback reset={reset} onGoHome={() => setPage('home')} />
        )}
      >
        <Flaky />
      </ErrorBoundary>
    </>
  );
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    shouldThrow = true;
    // React and the boundary log the caught error; keep test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows the fallback instead of blanking the screen', () => {
    render(<Harness />);
    expect(screen.getByRole('alert')).toHaveTextContent('This page couldn’t load');
    expect(screen.getByRole('button', { name: 'Switch page' })).toBeInTheDocument();
  });

  it('logs the error for developers', () => {
    render(<Harness />);
    expect(console.error).toHaveBeenCalledWith(
      'Screen failed to render:',
      expect.any(Error),
      expect.anything(),
    );
  });

  it('renders the content again on "Try again" once the problem is gone', async () => {
    render(<Harness />);
    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });

  it('resets by itself when the page changes', async () => {
    render(<Harness />);
    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: 'Switch page' }));
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });

  it('offers a way back to the dashboard', async () => {
    render(<Harness />);
    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: 'Go to dashboard' }));
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });
});
