import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from './Card.tsx';

describe('Card', () => {
  it('renders the chosen element with its content', () => {
    render(
      <Card as="section" aria-label="Budget summary">
        <p>UGX 21,350,000 available</p>
      </Card>,
    );
    expect(screen.getByRole('region', { name: 'Budget summary' })).toHaveTextContent(
      'UGX 21,350,000 available',
    );
  });

  it.each([
    ['md', 'p-6'],
    ['sm', 'p-4'],
  ] as const)('uses %s padding', (padding, expected) => {
    render(<Card padding={padding}>Content</Card>);
    expect(screen.getByText('Content').className).toContain(expected);
  });

  it('can be raised and never sets an outer margin', () => {
    render(<Card raised>Content</Card>);
    const card = screen.getByText('Content');
    expect(card.className).toContain('shadow-card');
    expect(card.className).not.toMatch(/(^|\s)-?m[trblxy]?-/);
  });
});
