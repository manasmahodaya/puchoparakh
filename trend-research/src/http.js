// Shared HTTP helper for all source adapters. Uses the built-in fetch (no dependencies).
// Errors are classified into a small set of statuses so the dashboard can explain
// exactly why a platform returned nothing.

export class SourceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'SourceError';
    this.status = status; // ok | needs_auth | rate_limited | unavailable | error
  }
}

const USER_AGENT = 'trend-research-dashboard/1.0';

export async function getJson(url, { headers = {}, method = 'GET', body, timeoutMs = 15000, authHint = null } = {}) {
  const host = new URL(url).host;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      method,
      body,
      headers: { 'user-agent': USER_AGENT, accept: 'application/json', ...headers },
      signal: controller.signal,
    });
    if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
      throw new SourceError('rate_limited', `${host} rate limit reached (HTTP ${res.status}). Wait and retry, or add an API key.`);
    }
    if (res.status === 401 || res.status === 403) {
      throw new SourceError(authHint ? 'needs_auth' : 'error', `${host} refused the request (HTTP ${res.status}).${authHint ? ' ' + authHint : ''}`);
    }
    if (!res.ok) throw new SourceError('error', `${host} returned HTTP ${res.status}.`);
    return await res.json();
  } catch (err) {
    if (err instanceof SourceError) throw err;
    if (err.name === 'AbortError') throw new SourceError('unavailable', `${host} did not respond within ${timeoutMs / 1000}s.`);
    if (err instanceof SyntaxError) throw new SourceError('error', `${host} returned a response that is not JSON.`);
    const code = err.cause?.code || err.message;
    throw new SourceError('unavailable', `Could not reach ${host} (${code}). The environment's network policy may block this host.`);
  } finally {
    clearTimeout(timer);
  }
}

export function errorStatus(err) {
  return err instanceof SourceError ? err.status : 'error';
}
