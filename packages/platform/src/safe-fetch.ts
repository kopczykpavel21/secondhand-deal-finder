/**
 * Fetch a marketplace page only if it lives on an allowed domain.
 *
 * The listing-description routes take a URL from the browser and fetch it
 * server-side. They used to allow any URL whose *text* contained an allowed
 * domain (`url.includes('bazos.cz')`), so `https://anything.example/?bazos.cz`
 * or `http://169.254.169.254/?bazos.cz` passed and the server became an open
 * proxy into whatever it could reach. This checks the parsed host name instead,
 * and re-checks it on every redirect hop, because `redirect: 'follow'` would
 * otherwise let an allowed site bounce the request somewhere else.
 */

const MAX_REDIRECTS = 5;

/** True when `rawUrl` is an http(s) URL whose host is one of `allowedDomains` or a subdomain of one. */
export function isAllowedListingUrl(rawUrl: string, allowedDomains: readonly string[]): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  // user:pass@host can disguise the real host to a human reader; never needed here.
  if (parsed.username || parsed.password) return false;
  // Marketplace pages are served on the default port; anything else is a probe.
  if (parsed.port !== '') return false;

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  return allowedDomains.some((domain) => {
    const d = domain.toLowerCase();
    return host === d || host.endsWith(`.${d}`);
  });
}

/**
 * fetch() that follows at most MAX_REDIRECTS redirects itself, checking every
 * hop against the allow-list. Returns null when the URL or any redirect target
 * is not allowed.
 */
export async function fetchAllowedListingPage(
  rawUrl: string,
  allowedDomains: readonly string[],
  init: Omit<RequestInit, 'redirect'> = {},
): Promise<Response | null> {
  let current = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedListingUrl(current, allowedDomains)) return null;

    const res = await fetch(current, { ...init, redirect: 'manual' });
    const location = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    return res;
  }
  return null;
}
