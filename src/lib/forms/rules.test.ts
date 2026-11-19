import { describe, expect, it } from 'vitest';
import {
  email,
  hasErrors,
  maxLength,
  notBefore,
  phone,
  positiveNumber,
  required,
  validate,
} from './rules.ts';

type Values = { name: string; email: string; from: string; to: string; amount: string };
const base: Values = { name: 'Paper', email: '', from: '2026-11-01', to: '2026-11-30', amount: '' };

describe('form rules', () => {
  it('requires a value and ignores spaces', () => {
    expect(required()('  ', base)).toBe('This field is required.');
    expect(required('Enter a name.')('', base)).toBe('Enter a name.');
    expect(required()('x', base)).toBeUndefined();
    expect(required()([], base)).toBe('This field is required.');
  });

  it('lets optional fields stay empty', () => {
    for (const rule of [
      email<Values>(),
      phone<Values>(),
      maxLength<Values>(3),
      positiveNumber<Values>(),
    ]) {
      expect(rule('', base)).toBeUndefined();
    }
  });

  it('checks email, phone, length and numbers', () => {
    expect(email()('anita@greenhill', base)).toBe('Enter a valid email address.');
    expect(email()(' anita@greenhill.ac.ug ', base)).toBeUndefined();
    expect(phone()('+256 700 123456', base)).toBeUndefined();
    expect(phone()('call me', base)).toBe('Enter a valid phone number.');
    expect(maxLength(3)('abcd', base)).toBe('Use 3 characters or fewer.');
    expect(positiveNumber()('0', base)).toBe('Enter a number greater than zero.');
    expect(positiveNumber()('12.5', base)).toBeUndefined();
  });

  it('compares a date with another field', () => {
    const rule = notBefore<Values>('from');
    expect(rule('2026-10-31', base)).toBe('Choose a later date.');
    expect(rule('2026-11-01', base)).toBeUndefined();
  });

  it('keeps the first message per field', () => {
    const errors = validate(
      { ...base, name: '', email: 'nope' },
      { name: [required(), maxLength(2)], email: [required(), email()], to: [notBefore('from')] },
    );
    expect(errors).toEqual({
      name: 'This field is required.',
      email: 'Enter a valid email address.',
    });
    expect(hasErrors(errors)).toBe(true);
    expect(hasErrors({})).toBe(false);
  });
});
