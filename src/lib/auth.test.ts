import { describe, expect, it } from 'vitest';
import { safeNextPath } from './auth';

describe('post sign-in redirects', () => {
  it('accepts internal paths with their query string', () => {
    expect(safeNextPath('/account')).toBe('/account');
    expect(safeNextPath('/admin/orders?state=paid')).toBe('/admin/orders?state=paid');
  });

  it('rejects off-site and protocol-relative targets', () => {
    expect(safeNextPath('https://evil.example/account', '/admin')).toBe('/admin');
    expect(safeNextPath('//evil.example/account', '/admin')).toBe('/admin');
    expect(safeNextPath('account', '/admin')).toBe('/admin');
    expect(safeNextPath(undefined, '/admin')).toBe('/admin');
  });

  it('falls back to the site root by default', () => {
    expect(safeNextPath(undefined)).toBe('/');
    expect(safeNextPath('https://evil.example')).toBe('/');
  });
});
