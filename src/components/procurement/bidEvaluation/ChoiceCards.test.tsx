import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChoiceCards } from './ChoiceCards.tsx';

describe('ChoiceCards', () => {
  it('names each choice by its title and reads the description as a hint', () => {
    render(<ChoiceCards label="Who scores the bids" value="self" onValueChange={() => {}} options={[
      { value: 'self', title: 'I’ll score', description: 'For smaller purchases you evaluate alone.' },
      { value: 'committee', title: 'Committee scores', description: 'Invite members by email.' },
    ]} />);
    expect(screen.getByRole('radiogroup', { name: 'Who scores the bids' })).toBeVisible();
    const committee = screen.getByRole('radio', { name: 'Committee scores' });
    expect(committee).toHaveAccessibleDescription('Invite members by email.');
    expect(screen.getByRole('radio', { name: 'I’ll score' })).toHaveAttribute('aria-checked', 'true');
  });
});
