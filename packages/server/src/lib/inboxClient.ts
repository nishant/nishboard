import { cred } from './env';

// Client for the local Inbox service (loopback 127.0.0.1:8805).
// With the INBOX_TOKEN credential set, every request goes to the service-token
// API `/api/v1/inbox/*` with `authorization: Bearer <token>`, and no login is
// ever made. Without a token it falls back to the legacy password login →
// `inbox_session` cookie, which we keep in MEMORY only. Plain global fetch
// sends no Origin header and a loopback Host, which is exactly what the inbox
// requires. Only `/api/*` is ever called — never `/ingest/*`. The token,
// password and cookie are never logged.

export const INBOX_API = process.env.INBOX_API_URL || 'http://127.0.0.1:8805/api';

const TIMEOUT_MS = 2000;
const COOKIE_NAME = 'inbox_session';

/** Unreachable service or timeout. */
export class InboxOfflineError extends Error {}
/** Neither cred('INBOX_TOKEN') nor cred('INBOX_PASSWORD') is set. */
export class InboxNoPasswordError extends Error {}
/** The login (or a retried request) answered 401, or the token was rejected. */
export class InboxBadPasswordError extends Error {}
export class InboxUpstreamError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export type InboxAuthMode = 'token' | 'password' | 'none';

/** Which credential inboxRequest will use: the token wins over a password. */
export function inboxAuthMode(): InboxAuthMode {
  if (cred('INBOX_TOKEN')) return 'token';
  if (cred('INBOX_PASSWORD')) return 'password';
  return 'none';
}

let sessionToken: string | null = null;
let loginInFlight: Promise<string> | null = null;
// Password value the inbox rejected: no further login POSTs until it changes
// (saving a new password restarts the server, which also clears this).
let badPassword: string | null = null;

/** Clears the cached cookie + in-flight login. Exported for tests. */
export function resetInboxSession(): void {
  sessionToken = null;
  loginInFlight = null;
  badPassword = null;
}

async function doLogin(password: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${INBOX_API}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ password }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new InboxOfflineError('Inbox is not reachable.');
  }
  if (res.status === 401) throw new InboxBadPasswordError('Wrong password.');
  if (res.status === 429) throw new InboxUpstreamError(429, 'Too many Inbox login tries. Wait a minute.');
  if (!res.ok) throw new InboxUpstreamError(res.status >= 500 ? 502 : res.status, `Inbox login ${res.status}`);
  const prefix = `${COOKIE_NAME}=`;
  const entry = res.headers.getSetCookie().find((c) => c.startsWith(prefix));
  const token = entry ? entry.slice(prefix.length).split(';')[0] : '';
  if (!token) throw new InboxUpstreamError(502, 'Inbox login returned no session.');
  return token;
}

/** Single-flight: concurrent callers share one login fetch. */
function login(password: string): Promise<string> {
  if (!loginInFlight) {
    const p = doLogin(password).then(
      (t) => {
        sessionToken = t;
        badPassword = null;
        return t;
      },
      (e: unknown) => {
        if (e instanceof InboxBadPasswordError) badPassword = password;
        throw e;
      },
    );
    const clear = (): void => {
      if (loginInFlight === p) loginInFlight = null;
    };
    p.then(clear, clear);
    loginInFlight = p;
  }
  return loginInFlight;
}

async function send(
  method: 'GET' | 'POST',
  url: string,
  auth: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<Response> {
  const headers: Record<string, string> = { ...auth, accept: 'application/json' };
  const init: RequestInit = { method, headers, signal: AbortSignal.timeout(timeoutMs) };
  if (method === 'POST') {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body ?? {});
  }
  try {
    return await fetch(url, init);
  } catch {
    throw new InboxOfflineError('Inbox is not reachable.');
  }
}

const cookieAuth = (token: string): Record<string, string> => ({ cookie: `${COOKIE_NAME}=${token}` });

/** Service-token mode: one request, no login and no retry. */
async function tokenRequest(method: 'GET' | 'POST', path: string, token: string, body: unknown, timeoutMs: number): Promise<Response> {
  const res = await send(method, `${INBOX_API}/v1/inbox${path}`, { authorization: `Bearer ${token}` }, body, timeoutMs);
  if (res.status === 401) throw new InboxBadPasswordError('The Inbox token was not accepted.');
  if (res.status === 403) throw new InboxUpstreamError(403, 'The Inbox token is missing a scope.');
  return res;
}

/** Legacy password mode: cookie from a login, one re-login and retry on 401. */
async function passwordRequest(method: 'GET' | 'POST', path: string, password: string, body: unknown, timeoutMs: number): Promise<Response> {
  if (badPassword !== null && badPassword === password) {
    throw new InboxBadPasswordError('The Inbox password was not accepted.');
  }

  let token = sessionToken ?? (await login(password));
  let res = await send(method, INBOX_API + path, cookieAuth(token), body, timeoutMs);
  if (res.status === 401) {
    // Cached cookie rejected: log in once more and retry once, no loop.
    if (sessionToken && sessionToken !== token) {
      // Another request already refreshed the cookie: reuse it, no extra login.
      token = sessionToken;
    } else {
      sessionToken = null;
      token = await login(password);
    }
    res = await send(method, INBOX_API + path, cookieAuth(token), body, timeoutMs);
    if (res.status === 401) {
      if (sessionToken === token) sessionToken = null;
      throw new InboxBadPasswordError('The Inbox password was not accepted.');
    }
  }
  return res;
}

/** `timeoutMs` defaults to 2s; item actions pass more, since the service waits up to 8s on the action's target. */
export async function inboxRequest<T>(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = TIMEOUT_MS): Promise<T> {
  const token = cred('INBOX_TOKEN');
  let res: Response;
  if (token) {
    res = await tokenRequest(method, path, token, body, timeoutMs);
  } else {
    const password = cred('INBOX_PASSWORD');
    if (!password) throw new InboxNoPasswordError('Inbox token is not set.');
    res = await passwordRequest(method, path, password, body, timeoutMs);
  }
  if (res.status === 204) return undefined as T;
  if (res.ok) {
    try {
      return (await res.json()) as T;
    } catch (err) {
      // The 2s timeout also covers reading the body.
      if (err instanceof DOMException && err.name === 'TimeoutError') {
        throw new InboxOfflineError('Inbox is not reachable.');
      }
      throw new InboxUpstreamError(502, 'Inbox sent a non-JSON response.');
    }
  }
  let message = `Inbox ${res.status}`;
  try {
    const j = (await res.json()) as { error?: unknown };
    if (typeof j.error === 'string' && j.error) message = j.error;
  } catch {
    // non-JSON error body: keep the fallback
  }
  throw new InboxUpstreamError(res.status, message);
}
