import { describe, expect, it } from 'vitest';
import { cx } from './cx.ts';

describe('cx', () => {
  it('joins class names and drops empty values', () => {
    expect(cx('a', false, 'b', null, undefined, '', 'c')).toBe('a b c');
  });
});
