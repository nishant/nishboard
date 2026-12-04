import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { InboxFeedData } from '@dash/shared';
import { InboxWidget } from './InboxWidget';
import { useInboxUiStore } from '../../store/inboxUiStore';
import { useOverlayStore } from '../../store/overlayStore';

// The credential states name the credential the server is using: the token
// wording unless the token is unset and a password is set.

function renderWidget(page: InboxFeedData) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(['inbox', 'open', null], { pages: [page], pageParams: [null] });
  return render(
    <QueryClientProvider client={queryClient}>
      <InboxWidget />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  useInboxUiStore.setState({ view: 'open', source: null });
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('network disabled in test'))));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('InboxWidget credential states', () => {
  it('asks for the token when nothing is set, with a Settings → Developer shortcut', () => {
    renderWidget({ state: 'no-password', auth: 'none' });
    expect(screen.getByText('Add the Inbox token')).toBeTruthy();
    expect(screen.getByText('Settings → Developer → Inbox.')).toBeTruthy();
    expect(screen.queryByText(/password/i)).toBeNull();
    screen.getByRole('button', { name: /open settings/i }).click();
    expect(useOverlayStore.getState().settingsOpen).toBe(true);
    expect(useOverlayStore.getState().settingsTab).toBe('dev');
  });

  it('says the token was not accepted in token mode', () => {
    renderWidget({ state: 'bad-password', auth: 'token' });
    expect(screen.getByText('Inbox token not accepted')).toBeTruthy();
    expect(screen.getByText('Update it in Settings → Developer → Inbox.')).toBeTruthy();
    expect(screen.queryByText(/password/i)).toBeNull();
  });

  it('keeps the password wording when only a password is set', () => {
    renderWidget({ state: 'bad-password', auth: 'password' });
    expect(screen.getByText('Inbox password not accepted')).toBeTruthy();
    expect(screen.queryByText(/token/i)).toBeNull();
  });

  it('shows the quiet offline state whatever the credential', () => {
    renderWidget({ state: 'offline', auth: 'token' });
    expect(screen.getByText('Inbox is on the PC')).toBeTruthy();
  });
});
