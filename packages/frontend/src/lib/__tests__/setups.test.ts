import { describe, expect, it } from 'vitest';
import { passwordProblem } from '@/components/shared/account-form';
import { freeName } from '@/context/setups';

describe('freeName', () => {
  it('keeps a free name, numbers a taken one and fits the limit', () => {
    expect(freeName(' Dutch ', [])).toBe('Dutch');
    expect(freeName('', [])).toBe('My setup');
    expect(freeName('Dutch', ['Dutch', 'Dutch (2)'])).toBe('Dutch (3)');
    const long = 'x'.repeat(64);
    expect(freeName(long, [long.slice(0, 58)]).length).toBeLessThanOrEqual(64);
  });
});

describe('passwordProblem', () => {
  it('wants enough characters, twice the same', () => {
    expect(passwordProblem('short', 'short', 8)).toBeTruthy();
    expect(passwordProblem('long-enough', 'long-enougj', 8)).toBeTruthy();
    expect(passwordProblem('long-enough', 'long-enough', 8)).toBeFalsy();
  });
});
