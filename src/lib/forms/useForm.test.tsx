import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { email, required } from './rules.ts';
import { useForm } from './useForm.ts';

function Form({ onSave }: { onSave: (values: { name: string; email: string }) => void }) {
  const form = useForm(
    { name: '', email: '' },
    { name: [required('Enter a name.')], email: [email()] },
  );
  return (
    <form onSubmit={form.handleSubmit(onSave)} noValidate>
      <label>
        Name <input {...form.field('name')} />
      </label>
      {form.errors.name && <p>{form.errors.name}</p>}
      <label>
        Email <input {...form.field('email')} />
      </label>
      {form.errors.email && <p>{form.errors.email}</p>}
      <button type="submit">Save</button>
    </form>
  );
}

describe('useForm', () => {
  it('shows errors only after a submit and focuses the first bad field', async () => {
    const onSave = vi.fn();
    render(<Form onSave={onSave} />);
    await userEvent.type(screen.getByLabelText('Email'), 'bad');
    expect(screen.queryByText('Enter a valid email address.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('clears errors as the person fixes them and saves valid values', async () => {
    const onSave = vi.fn();
    render(<Form onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Anitah');
    expect(screen.queryByText('Enter a name.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({ name: 'Anitah', email: '' });
  });
});
