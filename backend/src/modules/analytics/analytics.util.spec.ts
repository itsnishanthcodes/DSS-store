import { addDays, dateInZone, hasOptedOut, isLikelyBot, isValidVisitorId, visitorHash } from './analytics.util';

describe('analytics util', () => {
  const salt = 'x'.repeat(40);
  const fallback = { ip: '203.0.113.7', userAgent: 'Mozilla/5.0', day: '2026-11-26' };

  it('hashes a visitor id the same way every time, and never returns the raw id', () => {
    const id = '3f2b8c1e-1d2a-4f5b-9c8d-7e6f5a4b3c2d';
    const a = visitorHash(salt, id, fallback);
    const b = visitorHash(salt, id, { ...fallback, ip: '198.51.100.1', day: '2026-11-27' });
    expect(a).toBe(b);
    expect(a).toHaveLength(32);
    expect(a).not.toContain(id);
  });

  it('changes with the salt', () => {
    const id = '3f2b8c1e-1d2a-4f5b-9c8d-7e6f5a4b3c2d';
    expect(visitorHash(salt, id, fallback)).not.toBe(visitorHash('y'.repeat(40), id, fallback));
  });

  it('falls back to a per-day key without the raw IP when no valid id is sent', () => {
    const today = visitorHash(salt, undefined, fallback);
    const tomorrow = visitorHash(salt, undefined, { ...fallback, day: '2026-11-27' });
    expect(today).not.toBe(tomorrow);
    expect(today).not.toContain('203.0.113.7');
    expect(visitorHash(salt, 'bad id!', fallback)).toBe(today);
  });

  it('validates visitor ids', () => {
    expect(isValidVisitorId('3f2b8c1e-1d2a-4f5b-9c8d-7e6f5a4b3c2d')).toBe(true);
    expect(isValidVisitorId('short')).toBe(false);
    expect(isValidVisitorId('<script>alert(1)</script>xxxxxxxx')).toBe(false);
    expect(isValidVisitorId(42)).toBe(false);
  });

  it('detects bots and opt-out headers', () => {
    expect(isLikelyBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isLikelyBot('')).toBe(true);
    expect(isLikelyBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36')).toBe(false);
    expect(hasOptedOut({ dnt: '1' })).toBe(true);
    expect(hasOptedOut({ 'sec-gpc': '1' })).toBe(true);
    expect(hasOptedOut({})).toBe(false);
  });

  it('formats dates in the store time zone', () => {
    // 20:00 UTC on Nov 25 is already Nov 26 in India
    expect(dateInZone('Asia/Kolkata', new Date('2026-11-25T20:00:00Z'))).toBe('2026-11-26');
    expect(addDays('2026-11-26', -29)).toBe('2026-10-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
