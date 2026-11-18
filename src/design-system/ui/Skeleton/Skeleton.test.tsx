import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton.tsx';

describe('Skeleton', () => {
  it('is hidden from assistive technology', () => {
    const { container } = render(<Skeleton />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('stops animating for people who prefer reduced motion', () => {
    const { container } = render(<Skeleton />);
    expect((container.firstChild as HTMLElement).className).toContain('motion-reduce:animate-none');
  });

  it.each(['line', 'block', 'circle'] as const)('renders the %s shape', (shape) => {
    const { container } = render(<Skeleton shape={shape} className="w-40" />);
    expect((container.firstChild as HTMLElement).className).toContain('w-40');
  });
});
