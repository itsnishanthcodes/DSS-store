import * as crypto from 'crypto';

/** Looks like a crawler, uptime monitor or headless browser. These visits are not counted. */
const BOT_PATTERN =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|discordbot|pingdom|uptimerobot|statuscake|headlesschrome|lighthouse|pagespeed|gtmetrix|curl|wget|python-requests|axios|node-fetch|go-http-client|postman/i;

/** Browser-generated visitor ids: UUIDs or similar random tokens only. */
const VISITOR_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

export function isLikelyBot(userAgent: string | undefined | null): boolean {
  if (!userAgent) return true;
  return BOT_PATTERN.test(userAgent);
}

/** Honours Do Not Track and Global Privacy Control. */
export function hasOptedOut(headers: Record<string, string | string[] | undefined>): boolean {
  const dnt = headers['dnt'];
  const gpc = headers['sec-gpc'];
  return dnt === '1' || gpc === '1';
}

export function isValidVisitorId(id: unknown): id is string {
  return typeof id === 'string' && VISITOR_ID_PATTERN.test(id);
}

/**
 * Turns a visitor id into a non-reversible 32-character key. When the browser sent no id,
 * a key is derived from the IP and user agent for that day only, so it can't be used to
 * follow anyone across days. The raw IP and user agent are never stored.
 */
export function visitorHash(
  salt: string,
  visitorId: string | undefined | null,
  fallback: { ip: string; userAgent: string; day: string },
): string {
  const input = isValidVisitorId(visitorId)
    ? `v1:id:${visitorId}`
    : `v1:anon:${fallback.day}:${fallback.ip}:${fallback.userAgent}`;
  return crypto.createHmac('sha256', salt).update(input).digest('hex').slice(0, 32);
}

/** YYYY-MM-DD for "now" in the given IANA time zone. */
export function dateInZone(timeZone: string, at: Date = new Date()): string {
  try {
    // en-CA formats as YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

/** Adds whole days to a YYYY-MM-DD string. */
export function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
