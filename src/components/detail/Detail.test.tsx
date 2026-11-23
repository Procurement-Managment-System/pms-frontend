import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DetailItem, DetailList, DetailSection } from './Detail.tsx';

describe('details', () => {
  it('pairs each label with its value in a description list', () => {
    render(
      <DetailList columns={2}>
        <DetailItem label="Requester" value="Amina" />
        <DetailItem label="Department">Science</DetailItem>
        <DetailItem label="Payment" value="" />
      </DetailList>,
    );
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    expect(terms).toEqual(['Requester', 'Department', 'Payment']);
    expect(values).toEqual(['Amina', 'Science', '—']);
  });

  it('titles a section of details', () => {
    render(
      <DetailSection title="Activity information">
        <DetailList>
          <DetailItem label="Module" value="Requisitions" />
        </DetailList>
      </DetailSection>,
    );
    const section = screen
      .getByRole('heading', { name: 'Activity information' })
      .closest('section')!;
    expect(within(section).getByRole('definition')).toHaveTextContent('Requisitions');
  });
});
