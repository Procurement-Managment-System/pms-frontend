import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Avatar } from './Avatar.tsx';
import { initials } from './initials.ts';

describe('initials', () => {
  it.each([
    ['Sarah Chen', 'SC'],
    ['Mike', 'M'],
    ['  anitah  margaret  n ', 'AN'],
    ['', '?'],
  ])('%j -> %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('Avatar', () => {
  it('shows initials named after the person when there is no photo', () => {
    render(<Avatar name="Sarah Chen" />);
    expect(screen.getByRole('img', { name: 'Sarah Chen' })).toHaveTextContent('SC');
  });

  it('shows the photo with the name as alt text', () => {
    render(<Avatar name="Sarah Chen" src="/sarah.png" />);
    expect(screen.getByRole('img', { name: 'Sarah Chen' }).tagName).toBe('IMG');
  });

  it('falls back to initials when the photo fails to load', () => {
    render(<Avatar name="Sarah Chen" src="/missing.png" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('img', { name: 'Sarah Chen' })).toHaveTextContent('SC');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Avatar name="Mike Anderson" />);
    await expectNoA11yViolations(container);
  });
});
