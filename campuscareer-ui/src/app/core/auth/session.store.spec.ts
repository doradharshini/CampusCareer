import { isExpired } from './session.store';

/** Builds an unsigned fake JWT with the given payload (tests only). */
function fakeJwt(payload: object): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b64({ alg: 'none' })}.${b64(payload)}.sig`;
}

describe('isExpired', () => {
  const now = Date.UTC(2026, 11, 5, 12, 0, 0);

  it('is true when exp is in the past', () => {
    expect(isExpired(fakeJwt({ exp: now / 1000 - 60 }), now)).toBe(true);
  });

  it('is false when exp is in the future', () => {
    expect(isExpired(fakeJwt({ exp: now / 1000 + 60 }), now)).toBe(false);
  });

  it('is false for a token it cannot decode (the server decides)', () => {
    expect(isExpired('not-a-jwt', now)).toBe(false);
  });
});
