import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  InboxBadPasswordError, InboxNoPasswordError, InboxOfflineError, InboxUpstreamError, inboxAuthMode, inboxRequest, resetInboxSession,
} from './inboxClient';
import { jsonRes } from '../test/fetchStub';

function loginRes(token: string): Response {
  return new Response(null, { status: 204, headers: { 'set-cookie': `inbox_session=${token}; Path=/` } });
}

beforeEach(() => {
  process.env.INBOX_PASSWORD = 'pw1';
  resetInboxSession();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.INBOX_PASSWORD;
  delete process.env.INBOX_TOKEN;
});

describe('inboxRequest re-login', () => {
  it('reuses a cookie refreshed by another request instead of logging in again', async () => {
    let logins = 0;
    const cookieOf = (init?: RequestInit): string => (init?.headers as Record<string, string>).cookie;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        if (String(input).endsWith('/login')) {
          logins += 1;
          return loginRes('old');
        }
        return jsonRes({ ok: true });
      }),
    );
    await inboxRequest('GET', '/items'); // caches 'old'; logins === 1

    // From here the inbox rejects 'old'. B's first send stalls until released.
    let releaseB: (r: Response) => void = () => undefined;
    const bGate = new Promise<Response>((resolve) => {
      releaseB = resolve;
    });
    let oldSends = 0;
    const fn = vi.fn(async (input: string | URL, init?: RequestInit): Promise<Response> => {
      if (String(input).endsWith('/login')) {
        logins += 1;
        return loginRes('new');
      }
      if (cookieOf(init).endsWith('=new')) return jsonRes({ ok: true });
      oldSends += 1;
      return oldSends === 1 ? bGate : jsonRes({ error: 'no' }, 401);
    });
    vi.stubGlobal('fetch', fn);

    const b = inboxRequest('GET', '/items');
    await vi.waitFor(() => expect(oldSends).toBe(1)); // B is parked on its first send
    // A runs to completion: 401, re-login ('new'), retry OK.
    expect(await inboxRequest('GET', '/items')).toEqual({ ok: true });
    expect(logins).toBe(2);

    // B's 401 arrives only now, after A's re-login finished.
    releaseB(jsonRes({ error: 'no' }, 401));
    expect(await b).toEqual({ ok: true });
    expect(logins).toBe(2); // B reused 'new' rather than logging in a third time
  });

  it('remembers a rejected password and stops posting logins until it changes', async () => {
    const fn = vi.fn(async () => jsonRes({ error: 'Wrong password.' }, 401));
    vi.stubGlobal('fetch', fn);
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxBadPasswordError);
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxBadPasswordError);
    expect(fn).toHaveBeenCalledTimes(1);

    process.env.INBOX_PASSWORD = 'pw2';
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxBadPasswordError);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('inboxRequest body parsing', () => {
  const okBody = (body: () => Promise<unknown>): Response => {
    const res = new Response(null, { status: 200 });
    Object.defineProperty(res, 'json', { value: body });
    return res;
  };
  const stub = (res: () => Response): void => {
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => (String(input).endsWith('/login') ? loginRes('t') : res())));
  };

  it('maps a non-JSON 200 body to a 502 InboxUpstreamError', async () => {
    stub(() => new Response('<html>nope</html>', { status: 200 }));
    const err = await inboxRequest('GET', '/items').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InboxUpstreamError);
    expect(err).toMatchObject({ status: 502, message: 'Inbox sent a non-JSON response.' });
  });

  it('maps a timeout while reading the body to InboxOfflineError', async () => {
    stub(() => okBody(async () => { throw new DOMException('timed out', 'TimeoutError'); }));
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxOfflineError);
  });
});

describe('inboxRequest with INBOX_TOKEN', () => {
  beforeEach(() => {
    process.env.INBOX_TOKEN = 'nish_inbox_abc';
  });

  it('picks the mode: token over password, then password, then none', () => {
    expect(inboxAuthMode()).toBe('token');
    delete process.env.INBOX_TOKEN;
    expect(inboxAuthMode()).toBe('password');
    delete process.env.INBOX_PASSWORD;
    expect(inboxAuthMode()).toBe('none');
  });

  it('sends one Bearer request to /v1/inbox and never logs in', async () => {
    const fn = vi.fn(async (_input: string | URL, _init?: RequestInit) => jsonRes({ ok: true }));
    vi.stubGlobal('fetch', fn);
    expect(await inboxRequest('POST', '/items/2/handle', {})).toEqual({ ok: true });
    expect(fn).toHaveBeenCalledTimes(1);
    const [url, init] = fn.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8805/api/v1/inbox/items/2/handle');
    expect(init?.headers).toEqual({
      authorization: 'Bearer nish_inbox_abc',
      accept: 'application/json',
      'content-type': 'application/json',
    });
  });

  it('throws InboxBadPasswordError on 401 without a retry or a login, every time', async () => {
    const fn = vi.fn(async () => jsonRes({ error: 'Unauthorized' }, 401));
    vi.stubGlobal('fetch', fn);
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxBadPasswordError);
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxBadPasswordError);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn.mock.calls.every((c: unknown[]) => !String(c[0]).endsWith('/login'))).toBe(true);
  });

  it('throws a 403 InboxUpstreamError naming the missing scope', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ error: 'Forbidden' }, 403)));
    const err = await inboxRequest('GET', '/items').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(InboxUpstreamError);
    expect(err).toMatchObject({ status: 403, message: 'The Inbox token is missing a scope.' });
  });

  it('throws InboxNoPasswordError with neither credential, without a fetch', async () => {
    delete process.env.INBOX_TOKEN;
    delete process.env.INBOX_PASSWORD;
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    await expect(inboxRequest('GET', '/items')).rejects.toBeInstanceOf(InboxNoPasswordError);
    expect(fn).not.toHaveBeenCalled();
  });
});
