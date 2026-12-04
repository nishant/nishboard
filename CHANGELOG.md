# Changelog

All changes organized by pull request, newest first. Format is documented under **Changelog Format** in [CLAUDE.md](./CLAUDE.md).

---

## [PR #211] feat: inbox service token
**Branch:** feat/inbox-token → master
**Date:** 2026-12-04

### Context
The inbox moves into Control Room on port 8805, and no password login is left there. Nishboard reads it through a service token instead.

### Added
- `INBOX_TOKEN` credential (Settings → Developer → Inbox, label Token). Not baked into builds; `claudeCli` strips it from the CLI child env with the other credential keys.
- `inboxClient.ts`: with a token, every request goes to `${INBOX_API}/v1/inbox<path>` with `authorization: Bearer <token>`, and `/login` is never called. A 401 throws `InboxBadPasswordError` with no retry; a 403 throws `InboxUpstreamError(403, 'The Inbox token is missing a scope.')`. The token wins over a password. `inboxAuthMode()` reports `token`, `password` or `none`.
- `InboxFeedData.auth` (`'token' | 'password' | 'none'`) on `GET /api/inbox/items`.

### Changed
- Inbox widget copy: `Add the Inbox token` and `Inbox token not accepted`. The password wording stays only when the token is unset and a password is set.
- Mutation errors name the token: `Add the Inbox token in Settings → Developer.`, and a rejected credential says token or password to match the one in use.

### Notes
- Without a token, the legacy password login is unchanged. `INBOX_PASSWORD` stays for one release.

---

## [PR #202] audit-p3: fix 28 audit findings (secrets, stale widget state, loop and validation bugs)
**Branch:** audit-burn1 → master
**Date:** 2026-11-11

### Fixed
- Main: per-child server log streams, a secret-free PowerShell environment, a trading URL allowlist, validated backup/import, bounded updater and popout handling, safer Claude login watching.
- Renderer: alert and CPU evaluator loop fix, validated Claude store state, Spotify/YouTube/Twitch/Discord/calendar/hardware/sound widget state and error handling, settings and alerts panel fixes.
- Server: input validation and error paths for the calendar, spotify, youtube, twitch, discord, crypto, stocks, sound and network routes; Claude usage and CLI hardening.
- Findings NISHBOARD-083, 091, 092, 101, 114, 131, 133, 141, 149, 161, 174, 184, 185, 193, 202, 203, 208, 216, 222, 238, 245, 246, 247, 248, 249, 261, 282, 283.
- ROADMAP: removed the finished audit follow-ups; the command palette and disk I/O entries remain.

---

## [PR #200] fix: lower the YouTube search budget to 55 a day and drop fold.yml's serve override
**Branch:** audit-xr → master
**Date:** 2026-11-10

### Fixed
- `packages/server/src/lib/youtubeSearchCache.ts`: DAILY_SEARCH_LIMIT 90 -> 55. nishboard's 90 plus streams' 30 searches came to 12,000 units against the shared 10,000-unit key before any list call, so a heavy day ran both apps into quotaExceeded until midnight Pacific; 55 + 30 = 8,500 leaves about 1,500 for list and info calls (XR-043).
- `.github/workflows/fold.yml`: dropped the `serve:` override, which repeated the `fold:serve` script that fold-check runs by default (XR-044).

---

## [PR #195] fix: deflake the crash-restart backoff test and guard the server log stream
**Branch:** fix/spawn-test-flake → master
**Date:** 2026-11-09

### Fixed
- `apps/main/src/server/spawn.test.ts` "respawns after 1s, 2s, 4s, 8s, 16s, then gives up" used `vi.useFakeTimers({ shouldAdvanceTime: true })`, so real elapsed milliseconds leaked into the fake clock and a backoff timer could fire during `advanceTimersByTimeAsync(delay - 1)` on a slow runner (master CI red after #193, which blocked the @nish/ui 3.1.0 bump). It now uses plain fake timers.
- `apps/main/src/server/spawn.ts`: the server log `WriteStream` had no `'error'` listener, so an async open or write failure (log dir removed, disk full) became an unhandled error that could crash the main process, despite the "best-effort" comment. `createLogStream()` now drops logging on error. This also showed up as an unhandled ENOENT in CI once the test's `afterEach` removed the logs dir.

## [PR #191] docs: audit follow-ups in ROADMAP and CLAUDE.md
**Branch:** docs/audit-1108-followups → master
**Date:** 2026-11-09

### Changed
- ROADMAP.md: the 2026-11-08 audit's open medium, low and nit findings, grouped by area (deferred under the overnight usage cut).
- CLAUDE.md: the Timer/Countdown rows name `TimerEvaluator`, and a new gotcha covers the main window's `backgroundThrottling: false` and the `SYNCED_STORES` cross-window rule.

## [PR #190] fix: audit wave 1 — high-severity fixes
**Branch:** `audit-1108` → `master`
**Date:** 2026-11-09

### Fixed
- **NISHBOARD-001:** a failed or slow server start no longer leaves a windowless process. `spawnServer()` errors are caught and logged, so IPC, the window, tray, hotkey and updates still start, and a final `.catch` on `whenReady()` shows an error box and quits.
- **NISHBOARD-002:** server restart race. Each child's exit handler ignores events from children that are no longer tracked, `stopServer()` resolves on exit (SIGKILL after 3s) and `restartServer()` awaits it, and the previous log stream is closed before a new one opens. New `spawn.test.ts`.
- **NISHBOARD-003:** the main window and popouts now rehydrate the theme, settings, tasks, notes, timers, countdown, world clock and alerts stores on cross-window `storage` events.
- **NISHBOARD-004:** the alert evaluator's queries set `refetchIntervalInBackground`, so alerts keep polling while the window is hidden (stocks, crypto, hardware hooks). Widgets still pause when hidden.
- **NISHBOARD-005:** the command palette orders groups by best match for a non-empty query, so Enter runs the top-scoring row.
- **NISHBOARD-006:** the Claude permission card shows the full command, path, URL or pattern (wrapped, scrollable, capped at 4000 characters with a `...truncated` marker) via the new `input` field and `toolFullInput`.
- **NISHBOARD-007:** Spotify playlist infinite scroll keeps working after navigating back (the observer is rebuilt when the sentinel node changes).
- **NISHBOARD-008:** timers, alarms and countdowns fire from one app-level `TimerEvaluator` (main window only), so collapsed or unpinned tiles still ring and popouts cannot double-fire. A stale backlog is summarised as one "Missed alerts" alert.
- **NISHBOARD-009:** Ask mode no longer pre-allows `WebFetch` and `WebSearch`; they raise a permission card (`Read Glob Grep` only).
- **NISHBOARD-010:** the Claude CLI child env drops credentials and Nishboard-injected variables (`buildChildEnv`), keeping `CLAUDE_CODE_OAUTH_TOKEN`, PATH and system variables.
- **NISHBOARD-011:** a transient failure during Discord AUTHENTICATE (timeout, closed pipe) no longer clears the stored grant; only a Discord rejection does.
- **NISHBOARD-012:** Spotify transport routes (`pause`, `next`, `previous`, `seek`, `volume`, `shuffle`, `repeat`) now report upstream failures (404 as "No Spotify device found"), and `/play` wakes an inactive device.
- **Review follow-ups (NISHBOARD-008):** the live `TimerEvaluator` uses a 5 minute grace (not the 30s launch grace), the "Missed alerts" summary lists the labels and covers countdowns, and the main window sets `backgroundThrottling: false` so timers are not run up to a minute late when hidden.
- **Review follow-ups (NISHBOARD-003):** cross-window sync now also covers `crypto-watchlist`, `hardware-config`, `dashboard-netmon`, `dashboard-launcher-ui` and `dashboard-inbox-ui`.
- **Review follow-ups (NISHBOARD-007):** the Spotify sentinel re-checks after each page lands, so a tall panel keeps loading until the list overflows.
- **Review follow-ups (NISHBOARD-002):** overlapping `restartServer()` calls are serialized; `spawn.test.ts` and the electron test stub use a temp dir instead of `/tmp/nishboard-test` (which left stray state in `C:	mp` and made `windowTheme.test.ts` order-dependent).
- **Review follow-ups (NISHBOARD-010):** `buildChildEnv` also drops any `*SECRET*`, `*TOKEN*`, `*PASSWORD*`, `*API_KEY*` and similar variables (except `CLAUDE_CODE_OAUTH_TOKEN`).
- **Review follow-ups (NISHBOARD-006):** Allow is disabled (Deny stays) when the permission input was truncated, and the label no longer repeats a command already shown in the input block.
- **Review follow-ups (NISHBOARD-012):** Spotify transport mutations show the server's error as a toast and roll back the optimistic now-playing value.

### Notes
- A timers rehydrate triggered by another window also runs the stale-item sweep (items older than 30s settle silently).
- Deferred items (a per-child server log stream, the env filter for PowerShell/osascript spawns, a server-sent `truncated` flag) are in ROADMAP.md.

## [PR #188] chore: move to @nish/ui subpath imports and Switch onCheckedChange
**Branch:** `chore/ui-3-prep` → `master`
**Date:** 2026-11-07

### Context
@nish/ui 3.0 drops the fleet-only names (Inbox and its helpers and types) from the root entry and removes `Switch onChange`. Both replacements already exist on the pinned 2.x, so moving now lets the 3.0 bump land with no code.

### Changed
- `InboxWidget.tsx` imports `Inbox`, `INBOX_SOURCE_LABELS`, `InboxAction` and `InboxItem` from `@nish/ui/inbox`.
- The eight Switches in `SettingsModal.tsx` and the one in `AlertsPanel.tsx` use `onCheckedChange`. No behavior change.

## [PR #177] chore: patch Dependabot security alerts
**Branch:** `dep-alerts` → `master`
**Date:** 2026-11-02

### Context
Ten open Dependabot alerts, all in `pnpm-lock.yaml` (two classed runtime, eight dev; every consumer turned out to be dev-side tooling). No `package.json` dependency spec changed; `@nish/ui` stays `npm:nish-ui@1.5.0` and the lockfile still resolves it from registry.npmjs.org.

### Changed
- **Lockfile upgrades** (`pnpm update -r --depth Infinity <pkgs>`, in-range, no override needed): `undici` 7.28.0 → 7.30.1 (via `@electron/get` and `jsdom`), `source-map-js` 1.2.1 → 1.2.2 (via Tailwind and `jsdom`; the old 1.2.1 entry is gone), `js-yaml` 4.1.1 → 4.3.2, `@xmldom/xmldom` 0.9.10 → 0.9.12 (0.8.15 is outside the alert range and stays), `baseline-browser-mapping` 2.10.32 → 2.11.34, `browserslist` 4.28.2 → 4.29.5, `form-data` 4.0.5 → 4.0.6, `@babel/core` 7.29.0 → 7.29.7 (plus the `@babel/*` packages it pulls), `tmp` 0.2.5 → 0.2.7. The refresh also moved `caniuse-lite`, `electron-to-chromium`, `node-releases`, `update-browserslist-db` and `hasown` forward as dependents. `undici` 6.29.1 is untouched (outside the alert range).
- **Override** (`pnpm-workspace.yaml` `overrides`, because pnpm 11 reads overrides from the workspace file, where `allowBuilds` already lives): `minimatch: ^11.0.4`. Every minimatch (3.1.5, 5.1.9, 9.0.9, 10.2.6) now resolves to 11.0.4 for eslint 10, typescript-eslint, electron-builder (`app-builder-lib`, `@electron/asar`, `@electron/universal`, `dir-compare`, `filelist`) and `glob@7`.
- `minimumReleaseAgeExclude` gains `minimatch@11.0.4` (published the same day; pnpm added it itself). Drop that line once the version is a day old.

### Notes
- Verified: `pnpm typecheck`, `lint`, `test` and `build` green; `pnpm package` builds the Windows installer locally with the new `tmp`, `minimatch` and `@xmldom/xmldom`.

## [PR #174] chore: Fold check for the renderer, actions pinned by SHA
**Branch:** `ci-supply-chain` → `master`
**Date:** 2026-11-02

### Context
Two hosting ROADMAP items: every UI repo runs the shared Fold check (nishant/ui), and the CI supply-chain hardening (audit item 7).

### Added
- **Fold check** (`.github/workflows/fold.yml`): runs on `ui/*` PRs, Dependabot PRs and PRs labeled `fold`. `scripts/fold-serve.mjs` builds the renderer with `VITE_API_BASE=/` and serves it with fixed fixture answers for every `/api` route the default dashboard calls, so the base and the PR render side by side without Electron, network or keys. `fold.visual.json` covers the dashboard at 360, 840 and 1440 in light and dark, plus three scroll positions of the stacked phone layout.
- `resolveApiBase()` in `apiClient.ts`: `VITE_API_BASE` overrides the API origin at build time (`/` = same origin); unset, every normal and release build still calls `http://127.0.0.1:7432`.

### Changed
- Every action in `ci.yml` and `release.yml` is pinned by full commit SHA with a version comment; `ci.yml` has read-only top-level permissions. Dependabot gets a `github-actions` entry to keep the pins current.

## [PR #170] feat: cheaper YouTube search, Twitch videos and games, shared MediaRow rows
**Branch:** `feat/media-browse` → `master`
**Date:** 2026-11-01

### Context
streams.nish.software shares the YouTube key's 10,000 daily units with Nishboard, so every search Nishboard repeats also costs streams. streams just gained saved searches, cheap channel uploads, Twitch videos/clips/games and the shared `MediaRow` (@nish/ui 1.3.0); this brings the same to Nishboard.

### Added
- **Saved YouTube searches** (`lib/youtubeSearchCache.ts`): results are kept in `~/.dash/youtube_search_cache.json` (500 entries, written on every change) and reused for 24 h (2 h for `live=1`), across restarts. A saved hit costs nothing and carries `cachedAt`, and the widget shows "Saved Xh ago · Refresh" (`refresh=1` spends a search on purpose). A saved page older than 2 h drops its live flags. The 90/day search budget lives in the same file, so a restart no longer resets it, and it resets at midnight Pacific like YouTube's quota; a search YouTube never answered (network, 5xx) is given back, and identical concurrent searches share one call. `/search` validates `q` (1-100), `live`, `refresh` and `pageToken`.
- **YouTube live flag**: search, browse and every enriched list carry `isLive` (the duration lookup now asks for `snippet` too, still 1 unit per 50 ids); rows show a Live badge and channel uploads list live videos first.
- **Twitch browse** (app token, no sign-in): `/api/twitch/videos` (a channel's past broadcasts, highlights or last-30-days clips), `/categories` (game search), `/top-games`, `/category-streams` (live streams in a game). `/api/twitch/embed` also plays `?video=` (VOD) and `?clip=`; `clips.twitch.tv` joins `player.twitch.tv` in main's frame-ancestors CSP strip. Helix calls share a `helixApp` helper that refreshes the app token once on a 401.
- **Twitch widget**: a Games tab (top games, each opening its live streams); a search also lists the top 3 matching games above the channels; inside a game, rows show the stream title; clicking a channel name opens its Past broadcasts / Highlights / Clips; VODs and clips play inline.
- **Embed widget**: folder sub-tabs (`folderTabs`), folder matches in search (`useSearchFolders`), and a folder stack, so Back from a channel opened inside a game returns to the game.

### Changed
- YouTube and Twitch rows (results and folders) are `@nish/ui` `MediaRow` with the new `compact` size (@nish/ui 1.4.0), replacing the local `ResultRow`/`FolderRow` markup at the same 11px/10px text. The channel-name link and the live state are kept; live is now a Live badge.
- `/channel-videos` caches the channel's uploads-playlist id for 24 h (one unit less per re-open).

## [PR #156] fix: build the macOS release on macos-15
**Branch:** `fix/macos-15-runner` → `master`
**Date:** 2026-10-31

### Fixed
- `release.yml` builds the DMG on `macos-15` (arm64, same artifact name). v0.23.3's macOS job was cancelled by GitHub's scheduled `macos-14` brownout (the image retires 2026-11-02), so that release shipped the EXE only, and v0.24.0 (#155) stayed a draft for the same reason; this merge's release carries both installers.

## [PR #155] feat: modernise Nishboard (Electron 45, auto-update, responsive grid, hardening)
**Branch:** `feat/modernise` → `master`
**Date:** 2026-10-31

### Context
Audit item 21 (2026-10-31 portfolio audit) plus Nishboard's parts of items 13, 18 and 19: an unsupported Electron, no real auto-update, a fixed 24-column grid, plain-JSON OAuth tokens, no renderer CSP, shipped source maps, hand-built copies of `@nish/ui` components, eager widgets and a PowerShell spawn every 5s.

### Added
- **Auto-update (Windows):** electron-updater with the GitHub provider; checks 30s after launch and every 6h, downloads in the background, installs on quit or via Settings → About → **Restart to update**; native notification when ready. macOS stays check-only (unsigned) with the DMG link.
- **Releases are draft → build → publish** with `SHA256SUMS`; the release gate runs typecheck, lint, test and build.
- **Responsive grid:** 1 column under 600px, 2 under 900px, 3 under 1200px, derived from the desktop layout and never saved (no drag/resize, the grid scrolls); titlebar fits at 360px.
- **Window bounds:** the main window remembers size, position and maximized state (`userData/window-bounds.json`); every window is moved back onto a connected display at open, on show and when a monitor is removed. Min size 360×480.
- **Encrypted OAuth tokens:** `~/.dash/*_tokens.json` are AES-256-GCM encrypted with a key kept in `~/.dash/.token-key` (protected by `safeStorage`), passed to the server as `DASH_TOKEN_KEY` and deleted from its env; files are written atomically with mode 0600. Plaintext files migrate on first read; `pnpm dev` (no key) keeps plaintext.
- **Renderer CSP** (meta, build only) with a hash for the inline theme script; `object-src 'none'`, `base-uri 'none'`.
- Dependabot opens Electron major PRs (second npm entry for `/apps/main`).

### Changed
- Electron 33 → 45.2.1, electron-builder 25 → 26; `apps/main` is esbuild-bundled to `dist/index.js` + `dist/preload.js` (`@dash/shared` inlined; no `node_modules` shipped). Clipboard and safeStorage use the async APIs.
- `@nish/ui` `CommandPalette` (nishboard keeps recents, group order, Ctrl/Cmd+K toggle, double-Shift and parameterised commands), `Inbox` (local Ack as an item action, severity order, links via `openExternal`) and `LineChart` (Stocks detail) replace the hand-built versions; `recharts` and `react-is` removed.
- Widgets are lazy-loaded (one chunk per widget, `widgets/registry.tsx`); markdown libs load with their widgets.
- Sound uses one long-lived PowerShell process (WASAPI compiled once; started on demand, stopped after 60s idle, restarted on crash/timeout).
- Net Monitor polls every 5s (20s in low power) and the server sampler ticks every 5s.
- NSIS installer is `Nishboard-Setup-<ver>.exe` (no spaces). Root `engines.node` is `>=22.12`.

### Fixed
- A second launch no longer registers anything (the old `whenReady` ran even without the single-instance lock and could kill the first instance's server); `killStaleOnPort` matches `:7432` exactly.
- The update check compares semver (a newer local build no longer reports an "update").
- No `*.map` files ship in the installer.

### Removed
- `scripts/prepare-wincodesign.cjs` (electron-builder 26 no longer needs it).

## [PR #154] fix: lock the local server to the app with a per-launch token
**Branch:** `fix/local-server-auth` → `master`
**Date:** 2026-10-31

### Context
Portfolio audit 2026-10-31, item 3: `127.0.0.1:7432` had no auth and no Host check, and CORS allowed `null`, so a sandboxed iframe on any web page (or a DNS-rebinding page) could drive `/api/claude/chat` in auto mode (`bypassPermissions`) and read calendar, inbox and Discord data.

### Added
- `packages/server/src/lib/access.ts`: one onRequest guard. Host must be `127.0.0.1:7432` or `localhost:7432` (403), then `Authorization: Bearer <token>` in constant time (401). Open without the token, by route pattern and GET only: `/health`, the YouTube/Twitch/radar embeds and the four OAuth callbacks. Unmatched routes need the token, so new routes are protected by default. `ALLOWED_ORIGINS` (`app://nishboard`, `http://localhost:5173`) is the one origin list for CORS, the hijacked SSE routes and the inbox guard.
- `apps/main/src/apiToken.ts`: a random token per launch, to the server as env `DASH_API_TOKEN` and to the renderer through preload (`window.electron.apiToken`, sync IPC answered for our own top frame only). `pnpm dev` shares `~/.dash/dev-api-token` instead.
- `apps/main/src/appProtocol.ts`: the packaged renderer and popouts load from `app://nishboard` (standard, secure scheme serving `renderer/dist`, traversal-checked) instead of `file://`.
- `apps/main/src/storageMigration.ts`: on the first launch, copies every `file://` localStorage key to `app://nishboard` (`file://` values win), marker `userData/storage-origin.json`; a failure or a 10 s timeout destroys the hidden window, is retried next launch, and never blocks startup.
- Tests: `lib/access.integration.test.ts`, `appProtocol.test.ts`, `storageMigration.test.ts`, `apiToken.test.ts`, renderer `apiClient.test.ts`; `src/test/server.ts` builds the server for the existing integration tests.

### Changed
- `buildServer()` takes `apiToken` and `port`, refuses to start without a token, and deletes `DASH_API_TOKEN` from its env once read, so the claude CLI and PowerShell never inherit it.
- `apiClient` and `streamClient` send the token on every request, SSE included.
- `window-all-closed` is ignored until the main window exists: closing the migration's hidden window quit the app on Windows (found in a packaged test run).
- The tray's Spotify play/pause (a main-process fetch) sends the token too.
- CORS preflights are cached for 10 minutes (`maxAge: 600`): the Authorization header makes every poll non-simple. `http://localhost:5173` is allowed only outside production.

### Removed
- The `null` and `file://` CORS origins.
## [PR #152] chore: allow add_repo in cloud sessions
**Branch:** `ccr-88e656c5-bsa5vm` → `master`
**Date:** 2026-10-31

### Changed
- New `.claude/settings.json` with `permissions.allow: ["mcp__claude-code-remote__add_repo"]`, so a Claude cloud session started on this repo (e.g. a coordinator's child session) can attach other repos, push included, without the auto-mode classifier denying it. Config only, `[skip release]`. Same rule added to every fleet repo.

## [PR #148] feat: Stocks widget reads its watchlist from trading

**Branch:** `feat/trading-watchlist` → `master`
**Date:** 2026-10-30

### Context
nishant/trading's watchlist is now the single source of truth (workstream S3). Trading issues a read-only API token (generated, shown and rotated in trading → Settings → API Access; stored there only as a SHA-256 hash) accepted only on its GET watchlist routes. Nishboard stops keeping its own list.

### Added
- `GET /api/stocks/watchlist` (Fastify, `lib/trading.ts`): one call to trading's `GET /api/watchlist/summary` with `Authorization: Bearer <TRADING_API_TOKEN>`, mapped to `TradingWatchlistData` (shared). Always 200 with a `connected` discriminant: `not-configured` (no token), `unauthorized` (401: wrong, rotated or revoked token), `unreachable` (network/timeout; trading is tailnet-only), `error` (403 caller bug, 404 trading too old, non-JSON body). Cached 60s when connected, 3s when not (so Retry really retries). The token is sent only in the header; it never reaches the renderer, a log or an error message.
- Credentials `TRADING_API_URL` (optional, default `https://trading.nish.software`; `http://127.0.0.1:7433` on trading's own PC) and `TRADING_API_TOKEN` in Settings → Developer under "Stocks (Trading watchlist)", write-only via safeStorage like the other keys. Deliberately not in `build.mjs` BUILTIN_KEYS: personal endpoint + token never get baked into installers.
- Stocks quote cards show trading's per-ticker badges: ★ top-pick composite score (0..100; tooltip has the exact score and strategy; no badge when trading has no candidate, never 0) and a briefcase for an open option position.
- Not-connected states in the widget: "Not connected to trading" / "Trading token rejected" / "Trading error" with an Open Settings → Developer button (hidden in popouts, which have no Settings), and "Trading unreachable" with Retry. An empty trading watchlist says so.
- Tests: `lib/trading.test.ts` (mapping, status → reason, default URL, bearer header, no token leak), route tests in `stocks.integration.test.ts`, `StocksWidget.test.tsx` (not-connected states, badges).

### Changed
- `useStocks` takes its symbols from trading's watchlist (`useTradingWatchlist` / `useWatchlistTickers`, query key `['stocks', 'watchlist']`, 5-min gated poll; the alerts evaluator's hidden-window interval carries through to the watchlist too); Alpaca quotes, bars, news and the market calendar are unchanged. The header refresh covers both.
- Settings → Alerts: stock rules flag tickers not on trading's watchlist ("won't fire") instead of adding them to a local list; the ticker suggestions come from trading.

### Removed
- The watchlist editor (pencil + modal), `stocksStore` (`stocks-watchlist` localStorage) and `stocksUiStore`; the `ticker <symbol>` command-palette action; `stocks-watchlist` from settings backup/auto-export (old backups' copy is ignored on import).

### Notes
- Read-only by design: nishboard never writes to trading, so no composite score can move from here.
- Needs one step on the PC: paste trading's token into Settings → Developer → Stocks (Trading watchlist) → Read-only API token. Until then the widget shows "Not connected to trading".

---

## [PR #149] feat: Inbox widget

**Branch:** `feat/inbox-widget` → `master`
**Date:** 2026-10-30

### Context
The PC runs the inbox service (`nishant/inbox`, loopback `127.0.0.1:8805`) that collects events from every app. Nishboard now shows it as a widget.

### Added
- **Inbox widget**: open items grouped Urgent → Normal → Info, with Ack (Nishboard-local, lapses when the item repeats), Snooze, Resolve, Snoozed/Handled views, source filter, Resolve all. Shows a quiet "Inbox is on the PC" state when the service is unreachable (the Mac).
- `/api/inbox/*` Fastify proxy to the inbox's `/api/*` (never `/ingest/*`): password login with an in-memory cookie, one re-login on 401, offline/no-password/bad-password as 200 states, CSRF and DNS-rebinding guards.
- Item actions (S5 contract, optional `actions`/`lastAction`): buttons → `POST /api/inbox/items/:id/actions/:actionId`. Inert until the inbox service ships actions.
- `INBOX_PASSWORD` credential (Settings → Developer → Inbox). Not baked into builds.

---

## [PR #138] refactor: @nish/ui v0.7.1 and its shared formatters, hooks and opaque panels

**Branch:** `refactor/ui-v0.7.1` → `master`
**Date:** 2026-10-28

### Context
@nish/ui v0.7.0 (PR #137, a bump with no entry of its own) added the layout contract, phone navigation, `@nish/ui/format`, `useNow`, `RelativeTime` and `useScrollEdges`, and made sticky chrome opaque. v0.7.1 changes only the docs site. This PR moves to v0.7.1 and replaces the local code those pieces cover.

### Changed
- `@nish/ui` v0.7.0 → v0.7.1 (codeload tag); lockfile regenerated; `gen:themes` re-run (no change).
- "5m ago" text in News, Stocks news and Clipboard is `<RelativeTime>`: a `<time>` element with the full date in its tooltip that keeps itself current (it was computed once per render).
- Numbers use `@nish/ui/format`: Stocks prices (`num`), change (`signed`) and change percent (`pct`, signed); alert rule summaries (`num`); Claude token counts (`num` compact, so 200000 reads "200k", not "200.0k"). Negative values now use a true minus sign (−).
- The Stocks market countdown and the Claude "thinking" timer tick through `useNow` (pauses while the window is hidden) instead of their own `setInterval`.
- The Calendar day panel and the Discord screen-share picker are opaque `bg-th-surface` (were 95% with a backdrop blur), matching v0.7's no-see-through-chrome rule.
- The Notes tab strip and the Weather hourly strip fade at the edge that has more to scroll (`nish-scroll-fade` + `useScrollEdges`); drag and wheel scrolling are unchanged.

### Removed
- `relTimeAgo` from `lib/time.ts` (and its test); `ago()` / `<RelativeTime>` replace it. `fmtMs`, `fmtDuration`, `fmtRemaining`, `fmtUptime` and `relTimeUntil` stay: `@nish/ui/format`'s `duration()` shows two units and skips zero ones ("1h 5s"), which reads wrong for countdowns.

### Notes
- Not adopted, on purpose: BottomNav, MoreSheet and NavRail (a single-screen desktop dashboard with a titlebar menu has no top-level destinations to switch between), `CommandPalette` (Nishboard's palette parses arguments and runs actions; the shared one only lists and navigates), `ResponsiveTable`, `LineChart`/`BarChart` (Recharts stays) and the layout-contract variables (no sticky header, bottom bar or app-level Toaster offset to publish or read; the Toaster already uses the default inset).
- Checked in the browser at 1440, 840 and 360 wide in light and dark: no horizontal page scroll, Calendar day panel opaque, Notes strip wired. At 360 the 24-column grid squeezes every widget, as it did before this PR.

---

## [PR #136] fix: @nish/ui v0.6.1, autonomy rule and Galaxy Z Fold 7 target

**Branch:** `docs/fold7-target` → `master`
**Date:** 2026-10-26

### Changed
- `@nish/ui` v0.6.0 → v0.6.1 (codeload tag); lockfile regenerated; `gen:themes` re-run (no change). v0.6.1: Segmented option tips and `Tooltip` open only on mouse hover or keyboard focus and close on any press (a hint trigger still opens on tap); `base.css` drops the focus box Recharts drew on tap and makes the Recharts tooltip cursor a quiet theme color; `visual-check.mjs` defaults to 360px / fold 840px / desktop.
- v0.6.0 (PR #135, no entry of its own): `ThemeToggle` shows a compact cycling button below 640px unless `phone="segmented"`. The labeled theme toggles in the Themes panel and Settings → Appearance now pass `phone="segmented"`, so they stay a labeled radio group in narrow windows.
- `CLAUDE.md` / `README.md`: new **Autonomy** section (Nish, 2026-10-26): Claude sessions build, commit, push, merge, release and deploy on their own judgment; work is done only when merged and the Release is green. Replaces the old "Do NOT auto-merge, wait for Nish to say merge" rule.
- `CLAUDE.md` (Testing): every Nish UI targets a Samsung Galaxy Z Fold 7. Windows, popouts and pages must look right with no horizontal page scroll at 360px, ~840px and desktop width, in light and dark, with 44px touch targets, checked in a browser before UI work is called done.

### Notes
- No app code relied on a tip opening when its control is tapped: the Tooltips (weather sunrise/sunset/AQI/extra alerts, the Settings auto-export path) are hover help on plain text. The Stocks sparkline's explicit cursor stroke is now overridden by the theme cursor, which is the intended quiet look.

---

## [PR #134] fix: @nish/ui v0.5.3

**Branch:** `refactor/ui-v0.5.3` → `master`
**Date:** 2026-10-25

### Changed
- `@nish/ui` v0.5.0 → v0.5.3 (codeload tag); lockfile regenerated; `gen:themes` re-run (no change).

### Notes
- v0.5.1–v0.5.3 add `KeyValueItem wrap="words"`, `confirmDialog()` and the `.nish-tooltip` class. Nishboard uses none of them yet (no `window.confirm` calls, no label/value lists), so no code changes. typecheck, lint, tests and build pass; ds-gates hard gates stay at 0.

---

## [PR #133] refactor: @nish/ui v0.5.0 (shared pieces replace the local gap wrappers)

**Branch:** `refactor/ds-ui-v0.4.0` → `master`
**Date:** 2026-10-25

### Context
PR #132 covered seven things @nish/ui v0.3.0 lacked with thin local wrappers and reported them upstream. All seven shipped in @nish/ui v0.4.0 (gap round 1), so the wrappers go.

### Changed
- `@nish/ui` v0.3.0 → v0.5.0 (codeload tag); lockfile regenerated; `gen:themes` re-run (no change). v0.5.0 only adds `KeyValueItem.wrap`; Nishboard has no label/value list for it, so it needs no code change.
- Input, Select, SearchInput and the Claude composer Textarea come straight from `@nish/ui`: v0.4.0 keys the 16px iOS rule on `pointer-coarse`, so the 420px popouts keep their dense field text without a wrapper.
- Row-level icon buttons (menus, Launcher, Tasks, World Clock, Weather, Claude copy, Calendar day-view close) and `HeaderAction` use `IconButton size="2xs"` (20px) instead of `size-5` / `size-[22px]` overrides. WidgetShell's action row and the popout titlebar hold `min-h-5.5` (22px), so `TITLEBAR_PX` is unchanged.
- Titlebar menu rows (Themes, Layouts, saved items) use `menuItemClass()`.
- The custom-layout tile editor uses `Popover dismissOnOutside={false}` while it is open; the capture keydown/pointerdown listeners are gone. Escape and Tab-out still close it.
- Hardware swap uses `Meter tone="neutral"`.
- The Claude mode switch: Auto uses `SegmentedOption.tone="warn"` instead of a className override, and the three mode hints are `tip`s (a Tooltip on hover and keyboard focus) instead of `title`.
- Timer and YouTube/Twitch browse tabs use `Tabs size="xs"`.

### Removed
- `components/nishGaps.tsx` (Input/Select/SearchInput wrappers, `menuRowClass`, `METER_NEUTRAL`).

---

## [PR #132] feat: @nish/ui v0.3.0 shared components, menus and native theme sync

**Branch:** `refactor/ds-adoption` → `master`
**Date:** 2026-10-25

### Context
The @nish/ui adoption round (hosting `docs/design-system/SPEC.md`, WP-NISHBOARD). Nishboard had 170 raw buttons, 133 `title=` tooltips, 287 arbitrary font sizes, nine local segmented controls, four menus with no Escape or roles, and copies of @nish/ui's hex tables in `lib/themeVars.ts`. Everything that has a shared piece now uses it.

### Changed
- `@nish/ui` `v0.2.4` → `v0.3.0` (codeload tarball).
- Role fixes, `cn()` instead of template-literal classNames, stale z-index comments updated.
- EmptyState / ErrorState (with Retry) / SkeletonLines across Spotify, Discord, Embed, Calendar, Claude, Stocks and the grid. `ConfirmDialog` replaces the local ConfirmDeleteDialog and the Spotify and Discord confirms. The Crypto, Stocks and Launcher editors and Spotify search are the shared `Modal`.
- `HeaderAction` wraps `IconButton` xs (held at 22px, so `TITLEBAR_PX` is unchanged). Titlebar controls and every unnamed or title-only icon button are `IconButton` with a label. Hover-revealed controls also show on keyboard focus.
- Buttons are `Button` xs/sm with `subtle`, `link` and `loading` (D6: filled chips map to `subtle`). Fields are `Input`, `Select`, `Textarea`, `SearchInput` and `Field`. `Switch`, `Checkbox`, `Segmented`, `ThemeToggle labels`, `Meter` + `toneFor`, `StatusDot`, `Callout`, `Tabs`, `Card variant="inset"` and `Sparkline` replace their local versions.
- Titlebar menus: Themes, Widgets and Layouts are the shared `Popover` (role=dialog, Escape, outside press, focus return) behind a trigger with `aria-haspopup`/`aria-expanded`; the pinned-layout quick switch is `DropdownMenu` + `MenuItem`. Panels keep `app-region-no-drag`. The custom-layout tile editor still ignores outside presses so the grid stays draggable.
- The Claude model/effort and usage panels are the shared `Popover`; the slash menu is a listbox driven from the composer (`aria-activedescendant`).
- The command palette is the shared `Modal` (`placement="top"`, search header) with combobox/listbox/option roles. It now sits at z-50 like the other dialogs.
- `text-[11px]`/`text-[10px]` → `text-2xs`/`text-3xs` everywhere; the 8px and 9px labels move up to `text-3xs`. Small-caps section headings use `Label`.
- `lib/themeVars.ts` reads status, fill, chart and hue colors from `@nish/ui/tokens` instead of local copies. Accent and status text must now also reach 4.5:1 on their own `-soft` tint, which fixes the Solarized selected Segmented (3.79:1) and nudges Dracula, Nord, Sandstorm and Arctic slightly. `styles/app-themes.css` regenerated.
- Tooltips (not `title=`) for the weather sunrise, sunset, AQI and extra alerts, and the backup folder path.

### Added
- **Native theme sync (Windows + macOS):** new `app:set-theme` IPC (`setNativeTheme` in the preload API). The renderer sends the theme choice (`'system'` stays `'system'`, never the resolved scheme) and the applied `--nish-bg`; main (`apps/main/src/windowTheme.ts`) sets `nativeTheme.themeSource` and every window's background, and saves both to `userData/window-theme.json`, so a light theme no longer flashes dark at launch. The default launch color is @nish/ui dark `#0a0b0f` (was zinc `#09090b`).
- Tests: Titlebar menu open/Escape/no-drag, `deriveThemeColors` reading shared tokens and soft-tint contrast, `syncNativeTheme`, `parseWindowTheme`/`setWindowTheme`. `nativeTheme` added to the main test stub.

### Removed
- Local `Switch`/`ToggleRow`, `ThemeModeSwitch`, the duplicate Hardware/NetMon cards, `ConfirmDeleteDialog`, the menu `Backdrop`/`menuBtn`/`menuPanel`, and the Recharts sparklines.

### Notes
- `components/nishGaps.tsx` holds the thin wrappers for pieces @nish/ui does not have yet (dense field text in narrow mouse-driven windows, a neutral Meter fill, a menu-row recipe for Popover menus). Each is reported upstream and goes away when ui ships it.
- Unchanged by decision: Windows popouts stay `transparent: true` (D11) and Spotify keeps ok-green for "active" (D12).
- Native theme sync and the launch background are packaged-build behavior and were **not** verified in a packaged build (`pnpm package` was not run).

---

## [PR #131] fix: @nish/ui v0.2.4 (wrapping dialog titles, 44px toast dismiss on touch)

**Branch:** `fix/nish-ui-0.2.4` → `master`
**Date:** 2026-10-25

### Fixed
- `@nish/ui` `v0.2.3` → `v0.2.4`. `Modal` titles (Settings, delete confirmation) wrap to two lines instead of cutting off after one, and the toast's Dismiss button is 44px on touch screens (it was 30px).

### Notes
- The release also adds `Textarea`, `Checkbox`, a `Modal` `subtitle` and a `Skeleton` `style`; none is adopted here, so this is a dependency bump only.

---

## [PR #130] fix: @nish/ui v0.2.3 (theme switch reachable by keyboard while a preset is active)

**Branch:** `fix/nish-ui-0.2.3` → `master`
**Date:** 2026-10-25

### Fixed
- `@nish/ui` `v0.2.2` → `v0.2.3`. While a preset or Custom theme is active, none of System / Light / Dark is checked; `Segmented` used to take every option out of the Tab order then, so the theme switch was mouse-only (the follow-up noted in #129). It now keeps the first option as the Tab stop, and the arrow keys start from the ends.

### Notes
- Checked with Playwright against `vite preview` with the Rose preset active: one Tab from the Themes button lands on System, and ArrowRight selects it.

---

## [PR #129] fix: @nish/ui v0.2.2 (clearer theme toggle, 44px dialog close on touch)

**Branch:** `fix/nish-ui-0.2.2` → `master`
**Date:** 2026-10-25

### Changed
- `@nish/ui` `v0.2.1` → `v0.2.2`.
- The System / Light / Dark switch (`ThemeModeSwitch`, in the Themes menu and Settings → App → Appearance) is the shared `Segmented`: the selected mode takes the accent tint and ring instead of a white chip, which was hard to pick out on light themes.
- Settings' `SegmentedRow` (close button, weather alert notify, units, density, low power) uses the shared `Segmented` instead of its own button row, so those choices are a radio group with arrow-key movement and 44px touch targets.
- `Modal`'s close button (Settings, delete confirmation) is 44px on touch screens.

### Notes
- The Claude widget's Ask / Auto / Plan switch stays local: Auto's warn tint and the composer footer's small size aren't something `Segmented` offers.
- While a preset or Custom is active no mode is checked, and `Segmented` then takes every option out of the Tab order (`tabIndex=-1`), so the mode switch is mouse-only until a mode is picked. Follow-up for nishant/ui.

---

## [PR #128] feat: shared nish.software theme (@nish/ui) + React 19 / Vite 8 / Tailwind 4

**Branch:** `ui/nish-ui` → `master`
**Date:** 2026-10-25

### Context
Every *.nish.software app now shares one theme package, `@nish/ui` (tokens, light/dark + presets, theme switching, small components). Nishboard had its own `--t-*` palette, raw palette classes (`red-400`, `emerald-400`, hex in widgets) and local copies of the shared components.

### Changed
- Renderer stack: React 19.3, Vite 8, Tailwind 4 via `@tailwindcss/vite` (no `tailwind.config.ts` / PostCSS / autoprefixer), Recharts 3, vitest 4. react-grid-layout stays on 1.5.3 (works on React 19 — it passes `nodeRef` to react-draggable, so no `findDOMNode`; 2.x is an API rewrite) with react-resizable 4.
- Every color is a `@nish/ui` role class (`bg-th-surface`, `text-th-hi2`, `text-th-loss`, `bg-th-scrim/60`, …). Hardware / Net Monitor / Stocks / Crypto / World Clock chart and SVG colors read `--nish-*` through `tk()` (`lib/tokens.ts`) and follow theme switches live. Ghost-colored body text moved to `hi3` so it passes WCAG AA in every theme.
- Shared components replace local copies: `SkeletonLines`/`Skeleton` (was `WidgetSkeleton`), `EmptyState`, `ErrorState` (thin wrapper keeps the query-key Retry), `Toaster` + `toast()` (`lib/alerts.ts` `toast(title, body, kind)` kept on top of it; error toasts now stay until dismissed), `cn`, and `Modal`/`Button`/`Select` for Settings and the delete confirmation (focus trap, Escape, scrim).
- Themes: System / Light / Dark switch at the top of the Themes menu and in Settings → App → Appearance (plus a preset picker). Presets: the shared Slate (dark), Terminal, Mocha, Ocean, High contrast, and Nishboard's own Rose, Forest, Sunset, Dracula, Nord, Solarized, Crimson, Neon, Sandstorm, Arctic, now defined as full `--nish-*` sets (`lib/appPresets.ts` → generated `styles/app-themes.css`). Custom themes derive the full role set from the 4 picked colors and stay readable.
- Bars, meters, status dots and chart lines use `@nish/ui`'s `-fill` status colors (brighter than the text ones in light themes). Settings switches: a light knob on a neutral track when off, accent track when on, in every theme.
- Narrow windows: under 520px the titlebar brand hides and the clock joins the row instead of sitting under the menu buttons; small Crypto cards wrap the change % under the name.
- The saved theme is applied before first paint (inline `theme-init` in `index.html`), and popout windows follow theme changes made in the main window.

### Migration
- `dashboard-theme` store v0 → v1: `midnight` → `dark`, `slate` (light in Nishboard) → `light`, `ocean`/`contrast`/`mocha` → the shared presets of the same name, the other presets keep their ids, unknown → `dark`.

### Notes
- Nishboard's own presets and Custom are registered with `@nish/ui`'s `registerThemes` / `window.__nishExtraThemes` (v0.1.2), so the shared `theme-init.js` paints them before first paint; `src/theme-init-app.js` only feeds it the app ids, the store's saved choice (with the v0 id mapping) and the Custom colors.

---

## [PR #127] feat: widgets menu categories + reordering, and disable-widgets in Settings

**Branch:** `feat/widget-menu-categories` → `master`
**Date:** 2026-07-15

### Context
The Widgets menu was a single flat 20-row list in `ALL_WIDGET_IDS` order — hard to scan, not user-arrangeable, and the only way to get rid of a widget was to unpin it (it still cluttered the menu and the command palette). Nish asked for category headings with indented rows, user reordering, and a Settings switch to disable widgets outright.

### Added
- **`WIDGET_CATEGORIES`** (`apps/renderer/src/lib/layouts.ts`): a fixed, ordered partition of `ALL_WIDGET_IDS` into Media (spotify/youtube/twitch/discord), Feeds (weather/stocks/crypto/news), Productivity (calendar/tasks/notes/timer/countdown/worldclock/clipboard/launcher), System (hardware/sound/netmon), and AI (claude). A unit test asserts the categories partition `ALL_WIDGET_IDS` exactly — adding a widget without categorizing it fails the suite.
- **Categorized Widgets menu**: `WidgetPinList` (`components/menus/primitives.tsx`) now renders uppercase micro-label category headings with the widget rows indented beneath. Both call sites — the titlebar Widgets menu and the custom-layout editor in `LayoutsMenu` — get the grouping for free (their props are unchanged).
- **Row reordering**: hover a row for ChevronUp/ChevronDown buttons (before the Pin toggle) that move the widget within its category. Persisted in `widgetUiStore` (`dashboard-widget-ui`) as `menuOrder: Partial<Record<string, WidgetId[]>>` + a `moveWidget(categoryId, id, direction)` action. Display order = persisted order merged with defaults via the pure helper `orderedCategoryWidgets`: persisted first, ids missing from it (new widgets after app updates) appended in default order, ids no longer in the category filtered; `onRehydrateStorage` prunes stale ids and unknown category keys (same spirit as layoutStore's `pinnedCustomLayouts` prune). Boundary moves no-op; arrows at the edges render hidden.
- **Disable widgets entirely**: `settingsStore` gains `disabledWidgets: WidgetId[]` + `toggleWidgetDisabled(id)` (new key shallow-merges — no version bump). New Settings → App → **Widgets** section lists every widget grouped by the same categories with an enabled toggle. Disabling also immediately unpins the widget (`hideWidget` — BSP layouts reflow gap-free) and closes its popout window if open.

### Changed
- Disabled widgets are excluded everywhere: the Widgets menu + layout-editor pin list (`WidgetPinList`), the grid (`DashboardGrid`'s `visibleLayout` filter — also covers stale persisted `visibleWidgets` containing a disabled id), and the command palette's show/hide widget actions (`paletteActions.ts`).
- The Widgets menu panel is slightly wider (`min-w-[190px]`) to fit the two reorder arrows.

### Notes
- Re-enabling a widget does **not** auto-pin it — it just returns to the Widgets menu; pin from there. Pin state in layoutStore is otherwise untouched by disabling.
- Disabling the Discord widget does NOT unmount `DiscordHost` — the host self-hides at 0×0 when the tile disappears (deliberate: abrupt webview destruction = Discord logout), exactly like unpinning.
- `moveWidget` swaps within the full merged category order (which can include disabled ids); reorder arrows are hidden at displayed-list boundaries, so a swap across a hidden disabled neighbor may need a second click — accepted edge case to keep the store decoupled from settings.

---

## [PR #126] fix: GitHub Release notes no longer duplicated [skip release]

**Branch:** `fix/release-notes-dupe` → `master`
**Date:** 2026-07-14

### Context
Every GitHub Release body showed its "What's Changed" section twice: both matrix build jobs (Windows + macOS) ran `softprops/action-gh-release` with `generate_release_notes: true` against the same tag — whichever finished second appended a second copy of the generated notes.

### Fixed
- `release.yml`: a new `create-release` job makes the release ONCE with generated notes; the build matrix jobs now only attach their assets (no body writes). Existing releases' bodies were deduplicated in place via the API.

---

## [PR #125] fix: packaged builds baked ZERO keys when .env has CRLF line endings

**Branch:** `fix/env-crlf-bake` → `master`
**Date:** 2026-07-14

### Context
Nish installed v0.18.0 and every keyed widget failed at once — YouTube `/auth-url` 503, Spotify "no client id", Discord native "not configured". The baked-credentials map (`BUILTINS_JSON`) in the packaged server bundle was **empty**: `build.mjs` split `.env` on `'\n'`, so with CRLF line endings every line kept a trailing `\r` — and since `\r` is a JS regex line terminator, `(.*)$` can't match past it, so the key=value regex failed on EVERY line and zero keys were baked. Dev never noticed (dotenv parses CRLF fine) — a packaged-build-only failure, the class CLAUDE.md warns about.

### Fixed
- `packages/server/build.mjs` splits `.env` on `/\r?\n/` — CRLF and LF both parse. Verified post-fix: all 11 BUILTIN_KEYS bake with non-empty values.

---

## [PR #124] feat: Discord native mode — RPC voice controls + live chat feed via the desktop client

**Branch:** `feat/discord-native-rpc` → `master`
**Date:** 2026-07-14

### Context
The `<webview>` embed is full Discord, but it's heavy for the ambient at-a-glance case and its controls live inside Discord's own UI. Discord's **local RPC API** — a JSON protocol over a named pipe to the RUNNING desktop client — exposes exactly the ambient feature set: browse, read, voice control, speaking state. Nish owns the Discord application (owner accounts get RPC access with no tester allowlist), so no approval process applies. The embed stays as the second mode for DMs/replying/full Discord; `DiscordHost` internals are untouched.

### Added
- **Server pipe client** `packages/server/src/lib/discordRpc.ts` (no new dependencies): `net.connect` across `discord-ipc-0…9` — Windows-only `\\?\pipe\…`, macOS/Linux-only `$XDG_RUNTIME_DIR`/`$TMPDIR`/`/tmp` — with LE `int32 op`+`int32 len`+JSON framing (`encodeRpcFrame` + chunk-safe `RpcFrameDecoder`, both pure and unit-tested against split/coalesced/empty frames). HANDSHAKE→READY, nonce-matched commands, DISPATCH fan-out, PING answered with PONG defensively (keepalive verified optional). Wire gotcha pinned in code: **SUBSCRIBE/UNSUBSCRIBE carry the event name top-level as `evt`, not in `args`**.
- **Auth**: AUTHORIZE over the pipe (scopes `rpc rpc.voice.read rpc.voice.write rpc.notifications.read messages.read`) pops Discord's own consent modal → code exchange at `discord.com/api/oauth2/token` (the registered redirect `http://localhost:7432/api/discord/callback` is required by the exchange even though no browser visits it) → AUTHENTICATE. Tokens persist to `~/.dash/discord_rpc_tokens.json` via the shared `UserTokenStore` (single-flight refresh; definitive refresh rejection clears → widget shows Connect). Silent re-auth on status polls makes sessions survive dashboard restarts.
- **Routes** `packages/server/src/routes/discord.ts`: `/status` (`configured`/`running`/`connected` + user — expected failure states are clean booleans, never 5xx), `/connect`, `/disconnect`, `/guilds`, `/guilds/:id/channels`, `/channels/:id` (lean mapped messages, oldest-first), `/voice/selected`, `/voice/select` (join/leave, `force:true`), `/voice/settings` (GET/POST mute+deafen), `/select-text-channel` ("Reply in Discord" — jumps the desktop client), and `/stream`.
- **`GET /api/discord/stream`** — hijacked SSE exactly like `/api/claude/chat`: mirrors the ALLOWED_ORIGINS list manually (CORS plugin bypassed) and reaps on **`reply.raw` 'close', never `req.raw`** (the PR #110 gotcha). Frames: `state`, `voice-roster` (full resync), `speaking` (ring flips), `message`/`message-delete` (for the queried channel), `notification`. The hub resubscribes VOICE_STATE_*/SPEAKING_* when VOICE_CHANNEL_SELECT fires and follows the newest stream's text channel; pipe close ends every stream after a `state` frame.
- **Renderer native mode** (`DiscordNative.tsx` + `useDiscordNative.ts` + pure `nativeLib.ts`): guild rail (icons/initials) → channel list (text/voice sections, hover-Join) → read-only live chat feed (newest at bottom, plain-text render — React-escaped, no markdown lib) with a "Reply in Discord" header button and a read-only composer note; voice footer with channel name, member avatars, **green speaking rings**, mute/deafen/leave. States for not-configured / Discord-not-running / Connect (with "approve inside Discord" hint). SSE consumed via a new `getEventStream` in `streamClient.ts` (shares the frame parser with `postEventStream`).
- **`discordUiStore`** (`dashboard-discord-ui`, persisted, partialized to `{ mode }`): `mode: 'embed' | 'native'`, default `'embed'` so existing setups don't change. The ephemeral `discordStore` (host rects/controls) stays non-persisted.
- **Credentials plumbing**: `DISCORD_CLIENT_ID`/`DISCORD_CLIENT_SECRET` in `CREDENTIAL_KEYS`/`CREDENTIAL_DEFS` (auto-appears in Settings → Developer), in `build.mjs` `BUILTIN_KEYS`, and documented in `.env.example`.
- **Tests**: framing/pipe-path/mapping units + a `DiscordRpcClient` integration suite against a REAL fake pipe server (platform-appropriate named pipe/unix socket — handshake, nonce matching, ERROR rejection, dispatch, teardown); route tests incl. the SSE lifecycle over a real `listen()` (state/roster/message frames, cross-channel filtering, client-disconnect unsubscribe, pipe-close stream ending); renderer store persistence + feed/speaking reducer tests.

### Changed
- `DiscordWidget` is now a mode switch: embed keeps the exact activator/rect-publisher body (the rAF effect is gated on `mode === 'embed'`; its cleanup pushes `setHostRect(null)`, parking the still-alive host at 0×0 on switch), native renders `DiscordNative` inline — which also works in the plain-browser dev renderer, unlike the webview. `DiscordActions`: Home/Reload/Sign-out are embed-only; native shows Disconnect (when connected) + the mode toggle.
- `apps/main` is untouched — native mode is pure server+renderer.

### Notes
- **Verified live**: a HANDSHAKE-only probe against the real running Discord desktop client (Nish's client id) got READY in ~200 ms. AUTHORIZE/voice/chat flows deliberately NOT exercised — they pop UI in the live client; manual checklist in the PR.
- Discord must be RUNNING for native mode (`running:false` panel otherwise); the widget polls status every 15 s and connects automatically once it appears.

---

## [PR #123] fix: Discord embed feels like a widget — live resize handles, gesture-frozen resizing, auto zoom, compact CSS

**Branch:** `fix/discord-embed-polish` → `master`
**Date:** 2026-07-14

### Context
The Discord `<webview>` lives in an app-lifetime `position:fixed z-30` host overlaying the tile's rAF-tracked rect (load-bearing: the guest must never unmount/`display:none` or Discord logs out — see `discordStore`). Three defects made it feel like a foreign window instead of a widget: RGL's resize handles render INSIDE each grid item (a transform-created stacking context, so no z-index can lift them above the root-level host) — every handle under the webview (s/se/sw/e/w) was dead; the rAF loop resized the host per mousemove during grid gestures, forcing the guest WebContents into async relayouts (tearing, Discord breakpoint thrash); and the guest rendered desktop-width Discord into narrow tiles with a theme-colored splash flash. The host architecture is unchanged — this is polish on top of it.

### Fixed
- **Dead resize handles — padded frame.** The tile body now wraps a `p-2` gutter and publishes the INNER div's rect, so the fixed host floats ~8px inside the tile: RGL's edge/corner hit areas are exposed all around, and the tile's own border/background visibly frames the embed. Host corners are now `rounded-md` on all four (all are visible inside the gutter).
- **Resize/drag jank — gesture freeze + settle debounce.** New ephemeral `discordStore.interacting` flag, set by `DashboardGrid`'s `onDragStart`/`onResizeStart` and cleared in `onDragStop`/`onResizeStop` (any tile's gesture — harmless when Discord isn't around). While interacting, the host applies rect x/y per frame but FREEZES width/height at the last settled size and goes `pointer-events:none` (grid mousemoves must not hit the guest); the final size applies once on gesture end. Outside gestures, size changes settle via a 120 ms trailing debounce (window resizes stream per-frame rects) — position always tracks live. The style/settle decision is a pure helper `nextHostStyle(rect, interacting, settledSize)` in `widgets/discord/lib.ts`, unit-tested.

### Added
- **Auto zoom.** `zoomForWidth(width)` steps the guest zoom by SETTLED tile width — ≥900px → 1.0, ≥700 → 0.9, ≥550 → 0.85, else 0.75 — applied on webview `dom-ready` and re-applied only when the settled width crosses a breakpoint or after a reload (never per frame). `setZoomFactor`/`insertCSS` added to the `DiscordWebviewElement` interface, signatures pinned against electron@33.4.11 `WebviewTag` typings.
- **Compact CSS.** `DISCORD_COMPACT_CSS` hides the members list (`[class*="membersWrap"]`) via `insertCSS` on every `dom-ready` (inserted CSS doesn't survive reload/navigation). FAIL-SOFT: Discord's hashed class names keep semantic prefixes; if the prefix rots the selector matches nothing and the stock layout shows. Server rail + channel sidebar deliberately kept ("see a server"). No settings toggle yet — Settings files are owned by another in-flight PR; a toggle can follow.

### Changed
- Loading splash background is now Discord's own dark chrome (`#313338`) instead of the app theme surface — no white/theme flash before the guest paints.

### Notes
- Unit tests cover `zoomForWidth` breakpoint boundaries and all `nextHostStyle` branches (hidden, first-show, mid-gesture freeze, hold, debounce) in `lib.test.ts`.
- Not verifiable in unit tests (real `<webview>` needed): handle hit-areas around the gutter, gesture-frozen resizing feel, zoom steps, and the members-list hide — verify in `pnpm dev` / a packaged build.

---

## [PR #122] feat: accordion collapse/expand exchanges space with the widget below (no full-grid reflow)

**Branch:** `feat/accordion-space-steal` → `master`
**Date:** 2026-07-14

### Context
Expanding a collapsed widget used to push everything below it down, growing the grid's total rows — and because `rowHeight` is viewport-derived, the WHOLE dashboard rescaled on every chevron click. Nish wants the accordion to be local: take the space from the widget directly below, leave everything else alone.

### Changed
- **`layoutStore.setWidgetCollapsed` is now an in-place accordion.** Collapse **gifts** the freed rows to the visible widgets directly below (`y -= delta, h += delta` — they grow upward, bottom edges fixed); expand **steals** the rows back (`y += delta, h -= delta`), provided every neighbor stays ≥ its `WIDGET_CONSTRAINTS` minH (read from the constants, not the item's possibly-stale `minH`). The layout stays gap-free, so react-grid-layout's vertical compaction is a no-op and the viewport-derived `rowHeight` never changes — nothing else on the grid moves.
- New pure helper `exactNeighborsBelow(layout, visibleWidgets, item, savedHeights)` (exported for tests): qualifies the row below only when every candidate starts exactly at the widget's bottom edge, lies fully inside its x-span, tiles that span exactly (no gaps/overlap/overhang), is visible, and isn't itself collapsed (height-locked).
- **Fallback preserved:** any disqualification — nothing below, partial tiling, a neighbor sticking out of the span, a collapsed neighbor, or a neighbor without enough spare rows (possible if tiles were rearranged while collapsed) — falls back to the previous behavior: plain shrink/restore + RGL compaction reflow.

### Notes
- Because collapse gifts exactly the rows expand later takes back, a collapse→expand cycle round-trips to the exact original geometry (unit-tested), and the expand's minH check only fails if the user rearranged things in between.
- Unchanged semantics: `savedHeights` stash/restore, the collapse lock (`minH=maxH=h`, `isResizable:false`), `activePreset`/`activeCustomLayoutId` cleared on collapse, hidden widgets ignored by grid geometry, and `DashboardGrid`'s rowHeight-reconciliation effect for collapsed items.
- Unit tests: neighbor qualification (sorting, overhang, gaps, wrong row), single- and multi-neighbor give/take, exact round-trip, all fallback paths, hidden-widget adjacency (`layoutStore.test.ts`).

---

## [PR #121] feat: one-click Claude CLI login from Settings

**Branch:** `feat/claude-login-button` → `master`
**Date:** 2026-07-14

### Context
The Claude widget needs the Claude Code CLI to be logged in (it bills the claude.ai Max subscription via the CLI's own OAuth). Until now Nish had to open a terminal himself and run the login flow by hand. Probing the installed CLI (2.1.201) found a dedicated non-interactive entry point — `claude auth login` — which opens the browser, waits for the OAuth callback, prints success, and **exits**; no keystroke automation or interactive `/login` session needed.

### Added
- **"Log in to Claude CLI" button** in Settings → App → Claude, and in the Claude widget's "not available" panel. One click opens a real terminal window running `claude auth login --claudeai` (`--claudeai` pins subscription billing — never Console/API keys); the user finishes sign-in in the browser.
- **Main module `apps/main/src/claudeLogin.ts`** (clipboardHistory-style singleton, one flow at a time):
  - **Windows-only** terminal spawn: hidden PowerShell helper → `Start-Process cmd -ArgumentList '/k',… -PassThru` — ShellExecute guarantees a NEW visible console (direct `spawn('cmd')` would attach to the parent console under `pnpm dev`) and `-PassThru` yields the cmd PID: the killable root of the window's process tree. Deliberately **not `wt.exe`**: the wt alias hands off to WindowsTerminal.exe and exits, so its PID can't close the window (and killing WindowsTerminal.exe would nuke every open tab); on Win11 the default-terminal setting routes the cmd window into Windows Terminal anyway. Spawn + `taskkill /T /F` verified live on this machine.
  - **macOS-only** spawn: `osascript` driving Terminal.app; the `do script` result ("tab 1 of window id N…") is parsed so the exact window can be closed later.
  - **Credentials watcher** (2 s poll, 5 min timeout): Windows/Linux watch `~/.claude/.credentials.json` mtime (where the CLI writes OAuth tokens); **macOS-only** the CLI stores creds in the keychain, so it polls `security find-generic-password -s "Claude Code-credentials"` **without `-w`** — metadata only, the "mdat" (modified-date) attribute; the secret never enters the process. On fresh creds: close the terminal after a 1.5 s grace (Windows `taskkill /PID <cmd> /T /F`; macOS best-effort window close) and broadcast `claude:login-finished`. Timeout leaves the terminal open. A Windows liveness probe stops the watch early if the user closed the window themselves.
- **IPC**: `claude:open-login` (invoke → `'opened' | 'already-open'`; second clicks while a flow is live don't spawn a second terminal) + `claude:login-finished` (push, broadcast to all windows) — typed end-to-end via `IpcChannels`/`ElectronAPI` (`ClaudeLoginOpenResult` in `packages/shared`).
- **Renderer**: `openClaudeCliLogin()` in `useClaude.ts` (toasts opened/already-open/errors); `useClaudeStatus` subscribes to `claude:login-finished` and invalidates `claude-status` + `claude-usage` so the widget flips available immediately instead of waiting out its 60 s poll (subscription lives in the hook, so it works in popouts too).
- Unit tests (`apps/main/src/claudeLogin.test.ts`): spawn-spec shapes per platform, PID/window-id/keychain-mdat parsers, credentials-change detection.

### Notes
- What stays manual: the browser OAuth approval itself ("I can take it from there"). The terminal needs no typing — the CLI auto-opens the browser.
- **macOS caveat**: auto-close depends on the keychain mdat attribute updating on re-login; if it doesn't fire, the watcher times out after 5 min and the window simply stays open showing the CLI's success message.
- Already logged in? The flow is harmless — re-running `claude auth login` just re-authenticates; fresh creds still trigger the auto-close.

---

## [PR #120] feat: pin custom layouts to the titlebar quick-switch bar

**Branch:** `feat/pin-custom-layouts` → `master`
**Date:** 2026-07-14

### Context
The top-left titlebar bar could only pin built-in presets — saved custom layouts were reachable only through Layouts → Custom. Nish wants his custom layouts one click away too.

### Added
- **Pin toggle on saved custom layouts** (Layouts → Custom → hover a saved layout): pins/unpins it to the titlebar bar, exactly like presets. Store: `pinnedCustomLayouts` (ids, not names — names aren't unique) + `pinCustomLayout`/`unpinCustomLayout`; deleting a layout also unpins it, and rehydrate prunes ids whose layout no longer exists.
- The titlebar quick-switch (inline chips when wide, dropdown when compact) now renders **presets first, then pinned customs**, each applying via its own path (`applyPreset` / `applyCustomLayout`) with the active one highlighted; `InlinePinnedPresets` renamed `InlinePinnedLayouts`.
- `SavedItemRow` (shared saved-layouts/saved-themes row) grew optional `pinned`/`onTogglePin` props — themes are unaffected.

### Notes
- Unit tests: pin idempotence, delete-unpins, rehydrate pruning (`layoutStore.test.ts`).

---

## [PR #119] fix: Discord stays signed in across layout switches — app-lifetime webview host

**Branch:** `fix/discord-persistent-session` → `master`
**Date:** 2026-07-14

### Context
Switching layouts (or unpinning) logged Nish out of the Discord widget every time. Root cause is a Discord anti-token-theft measure, not storage: Discord web reads its auth token OUT of localStorage into memory on startup and only writes it back on a **graceful unload** (`beforeunload`). Unmounting a `<webview>` destroys the guest **abruptly** — no unload ever fires, the token is never restored, and the next mount lands on the login screen. Partition persistence was never the problem; the guest simply must not be destroyed mid-session.

### Fixed
- **The webview moved out of the widget into `DiscordHost`** (`apps/renderer/src/widgets/discord/DiscordHost.tsx`) — mounted ONCE per window (App, and a discord popout's own shell), `position:fixed` at `z-30` (above grid tiles, below menus/portals). The grid tile is now just an activator + rect publisher: an rAF loop reads its body `getBoundingClientRect()` (rAF, not ResizeObserver — RGL animates tiles via CSS transforms observers can't see) and the host overlays that rect. Tile collapsed/unpinned/absent → host shrinks to **0×0, never `display:none`, never unmounted** → **signed-in session AND live voice calls survive layout switches, unpins, and collapse for the whole app run**.
- All widget overlays (screen-share picker, sign-out confirm, unread badge, loading/error) moved into the host with the webview.

### Removed
- `WidgetShell`'s `keepMounted` prop (added in #118 for Discord's collapse case) — dead code now: the tile placeholder is trivially cheap to unmount, and the guest's survival no longer depends on the tile staying mounted.

### Notes
- Popping Discord out gives the popout window its own host/webview (separate renderer); the main window's host hides but stays alive — two Discord clients run while popped out (same as two browser tabs). Closing the popout window is a graceful close.
- Quitting the app still ends the session's guest; whether the token survives a quit depends on Discord's unload handler getting to run. If restarts ever show a logout, the next lever is force-running graceful guest closes on `before-quit`.
- The share-picker/sign-out overlays are invisible while the tile is hidden (0×0 host) — pending share requests deny on the 60s timeout, unchanged.

---

## [PR #118] feat: Discord widget — embedded Discord web with voice + screen share

**Branch:** `feat/discord-widget` → `master`
**Date:** 2026-07-13

### Context
Nish wants Discord on the dashboard — servers, DMs/group messages, replying, voice channels, screen share. A hand-built client is impossible via official APIs (no user-account messaging/DMs/voice; the local RPC API is private-beta and has no send-message command; a user-token self-bot violates Discord ToS → ban risk). Decision: embed the **real discord.com web app** in an Electron `<webview>` — the WebCord-proven approach. Full feature set, **zero setup** (no Discord application, no keys): log in once inside the widget, the session persists on a dedicated `persist:discord` partition. Cost ≈ one Chrome tab of RAM.

### Added
- **Discord widget** (`apps/renderer/src/widgets/discord/`): `<webview src="https://discord.com/app" partition="persist:discord" allowpopups>` with loading shimmer, error card (main-frame failures only — `ERR_ABORTED`/subframe noise ignored), mention-count badge parsed from the guest title `(N)` (`page-title-updated`), and header actions Home / Reload / Sign out (in-body confirm → clears the partition). Ephemeral `discordStore` bridges the header actions to the webview ref.
- **Screen-share picker**: Discord's `getDisplayMedia` is intercepted main-side (`setDisplayMediaRequestHandler`) → `desktopCapturer` sources cross as data-URI thumbnails (`discord:screenshare-request` push) → in-widget screens/windows grid → `discord:screenshare-select` resolves the stream. Subscribe-while-mounted lifecycle (clipboard-poller pattern), 60 s unanswered → deny. **Windows-only** system audio via `audio: 'loopback'`; macOS shares video-only.
- **Main module `apps/main/src/discord.ts`**: `persist:discord` session init — full clean-Chrome UA (Electron-token stripping is NOT enough; the `Nishboard/x` app token trips Discord's unsupported-browser wall), permission request+**check** handlers (Discord gates notifications on the sync `Notification.permission` read) allowing media/display-capture/notifications/clipboard-write/fullscreen for `*.discord.com` only.
- **Webview hardening**: `webviewTag: true` on the main + popout windows, gated by an app-wide `will-attach-webview` guard — https `*.discord.com` src only (URL-parsed, lookalike hosts rejected), preload/nodeIntegration stripped; guest `window.open`/off-site navigations go to the system browser, never an Electron window.
- **`WidgetShell` `keepMounted` prop** (opt-in, registry-driven): collapsed children render in an `h-0 overflow-hidden` wrapper instead of unmounting — collapsing Discord keeps voice running (`display:none` would blank/kill a webview; `backgroundThrottling=false` keeps its timers live).
- Tests: `discord.test.ts` (UA shape, URL allowlist incl. `discord.com.evil.com` rejection, permission matrix, source serialization) + `lib.test.ts` (title-badge parsing); electron-stub grew `session`/`desktopCapturer`/`app.on`.
- macOS packaging: `mac.extendInfo` mic/camera usage strings (TCC would otherwise silently deny voice in packaged builds).

### Notes
- Webview pages are **top-level documents** — Discord's `frame-ancestors` CSP never applies, so no CSP stripping was needed (unlike the Twitch/RainViewer iframes).
- Known caveats: unpinning, pop-out toggling, or quitting remounts the webview → an active voice call drops (login persists). The picker overlay is invisible while collapsed → the 60 s timeout denies harmlessly. Mention badge counts mentions/DMs only (Discord's `(N)` title prefix); plain unread channels ("•") don't badge.
- Discord notifications render as native OS toasts once granted (dev builds attribute them to "Electron"; packaged builds are correct).

---

## [PR #117] feat: Claude widget interactive prompts — Allow/Deny cards, questions, plan approval, loose sandbox

**Branch:** `feat/claude-interactive-prompts` → `master`
**Date:** 2026-07-11

### Context
The widget's CLI ran non-interactively: permission checks dead-ended ("requires approval" with nowhere to approve), its file sandbox was just `~/.dash`, and AskUserQuestion didn't exist for it. Nish wants loose permissions and to be prompted when Claude needs something — including plan approval.

### Added
- **Interactive prompt cards** (in-message, with buttons): tool permissions (Allow / Deny), **AskUserQuestion** (options rendered as buttons, multi-select supported, answers keyed by question text), and **ExitPlanMode** (plan markdown + Approve plan / Keep planning — approval continues execution in the same turn). A pending prompt swaps the shimmer to "Waiting for you" and fires `fireAlert` (chime + toast + native notification). Resolved prompts collapse to one-line chips; prompts pending when a stream dies render as Cancelled/Expired.
- **Ask mode** replaces Chat as the default (persisted `'chat'` migrates, store v3): default permission mode + `--permission-prompt-tool stdio`, with reads pre-allowed (`--allowedTools Read Glob Grep WebFetch WebSearch`) so only writes/commands/skills prompt. Auto (bypassPermissions) and Plan unchanged in spirit; Plan now surfaces its approval.
- **Workspace settings** (Settings → App → Claude): CLI cwd (default `~/.dash`) and extra `--add-dir` folders (default `~` — the whole home dir, per Nish's "perms loose"). `~` expands server-side; relative paths rejected.
- Server: `--input-format stream-json` with stdin held open as the control channel (closed after the result frame — that's what exits the CLI; 5s grace kill). Pending-prompt map with 5-minute timeout → auto-deny. New `POST /api/claude/control`; new SSE frames `permission-request` / `permission-resolved`. Env `CLAUDE_CODE_ENABLE_ASK_USER_QUESTION_TOOL=1`.

### Fixed
- `--resume` of an unknown session id under stream-json input yields a stderr line + `is_error` result (no error frame) — now converted to an error event so the existing retry-without-resume works (wiped history / cross-machine / bogus persisted id previously produced a silent empty turn).

### Notes
- Control-protocol wire shapes pinned live against CLI 2.1.207 (captured frames are test fixtures); AskUserQuestion answers ride `updatedInput.answers` keyed by question text.
- Verified end-to-end with a real CLI: Ask-mode Write → card → Allow → file on disk; question card → click → model echoed the choice; Plan → Approve → in-turn Write prompt → file on disk; bogus-session retry streams fresh.
- Windows `.cmd`-wrapper stdin fidelity for control responses still needs a check on the Windows box (manual matrix item).

---

## [PR #115] fix: Claude widget polish — unclipped popovers, context meter, full GFM markdown

**Branch:** `fix/claude-widget-polish` → `master`
**Date:** 2026-07-11

### Context
The usage popover's bars looked mis-filled in narrow grid tiles: the `w-64` panel was absolutely positioned inside the tile and `WidgetShell`'s `overflow-hidden` clipped its left side — bars lost their left portion while the right-aligned % labels survived. Also: no way to see the current conversation's context consumption, and markdown lacked GFM (tables/strikethrough/task lists rendered as plain text).

### Fixed
- Model/effort + usage popovers render through a **portal** (`createPortal` to body, fixed positioning anchored to the trigger, viewport-clamped) — no widget bounds can clip them; bars now always match their labels. Defensive server-side normalization added for fraction-shaped (0–1) usage responses.

### Added
- **Context meter** in the usage popover: "Context — this chat X / 200.0k" with the same color-coded bar; fed by a new `contextTokens` field on the `done` frame (input + cache-read + cache-creation tokens from the CLI result frame), persisted as `lastContextTokens`.
- **Full GFM markdown** in the Claude widget *and* Notes preview: `remark-gfm` (tables, strikethrough, task lists, autolinks) + `.md-render` CSS for tables/del/task-list items; assistant-message links open in the system browser via `openExternal` (`window.open` fallback in dev).

### Notes
- `finishAssistant` signature gains `contextTokens`; a turn without usage keeps the previous meter value.
- 200k context window is an assumed constant (`CLAUDE_CONTEXT_WINDOW` in `@dash/shared`).

## [PR #114] fix: local `pnpm package` artifacts carry the real version, not the 0.1.0 placeholder

**Branch:** `fix/local-package-version` → `master`
**Date:** 2026-07-10

### Context
The committed package.json versions are placeholders (the latest `v*` tag is the source of truth); only CI stamped the real version before electron-builder. Local `pnpm package` therefore produced `Nishboard-0.1.0-arm64.dmg` regardless of the actual release line, and locally-built apps reported 0.1.0 in Settings → About (breaking the update-available comparison).

### Added
- `scripts/package-app.mjs` — local packaging wrapper: best-effort `git fetch --tags`, resolve the latest `v*` tag, `bump-version.mjs set` it into both package.json files, run electron-builder (`CSC_IDENTITY_AUTO_DISCOVERY=false`, `--publish never`), then restore the placeholder files bytewise (working tree stays clean even if the build fails). No tag found → builds with placeholders and says so.

### Changed
- Root `package` script: `pnpm build && node scripts/prepare-wincodesign.cjs && node scripts/package-app.mjs` (drops the inline `cross-env`; the wrapper sets the env var itself, same behavior on Windows and macOS).
- CLAUDE.md Versioning section documents the local-stamping behavior.

### Notes
- CI (`release.yml`) is untouched — it still checks out the fresh tag and calls `bump-version.mjs set` directly.
- Verified locally: `pnpm package` produced `release/Nishboard-0.12.0-arm64.dmg` and left both package.json files bytewise identical afterwards.


---

## [PR #113] feat: Claude widget v2 — model/effort controls, plan mode, slash autocomplete, usage, loading shimmer

**Branch:** `feat/claude-widget-v2` → `master`
**Date:** 2026-07-10

### Context
Brings the widget to near-parity with the Claude apps for a chat session: a proper streaming indicator, per-session model/effort, Claude-Code-style permission modes, `/` command discovery, and subscription usage — all riding the same local CLI bridge from #97/#112.

### Added
- **Loading shimmer** — animated ✻ + rotating whimsical status verb ("Pondering…", "Percolating…", …) with elapsed seconds and an *esc to stop* hint, shown for the whole streaming turn (covers the silent stretch before the first token).
- **Model picker + effort slider** (composer footer popover) — model aliases Default/Opus/Sonnet/Haiku/Fable via `--model`; effort low→max via the CLI's `--effort`; both persisted, both omitted by default so the CLI's own defaults apply. Footer chip shows the active pick (e.g. "Haiku · low"); panel also shows the resolved session model.
- **Chat / Auto / Plan mode switch** (composer footer, shift+tab cycles) → `--permission-mode`: Chat = tools denied, Auto = `bypassPermissions` (amber highlight), Plan = research + plan without mutations. Replaces the Settings → Claude "Allow tools" toggle.
- **Slash-command & skill autocomplete** — typing `/` opens a filtered menu (prefix first, then contains; ↑/↓ + Tab/Enter, skills badged). Backed by `GET /api/claude/meta`: the CLI init frame's `slash_commands`+`skills` are captured on every chat and persisted to `~/.dash/claude-meta.json`; before any first chat, `~/.claude/commands` + `~/.claude/skills` are scanned.
- **Usage popover** (pie icon) — 5-hour session + weekly windows with color-coded bars and "resets in…" times via `GET /api/claude/usage` (claude.ai OAuth usage endpoint, 60s server cache). Token sources: `CLAUDE_CODE_OAUTH_TOKEN` env → macOS keychain (`Claude Code-credentials`) → `~/.claude/.credentials.json`; never logged, and a missing/expired login degrades to an actionable hint.
- **Extended-thinking display** — `thinking_delta` frames render as a collapsed "✻ Thinking" block above the answer.
- **Per-response stats + copy** — hover reveals duration, output tokens (from the `result` frame), and a copy-response button.
- **Esc interrupts** the in-flight response (composer and widget-wide); the composer stays typable while streaming.

### Changed
- `POST /api/claude/chat` body: `allowTools` replaced by `mode` (`chat`/`auto`/`plan`) plus optional `model` and `effort` (schema-validated); spawn argv built by pure `buildChatArgs()` (unit-tested).
- `done` stream frame now carries `outputTokens`; `ClaudeChatMessage` gains `durationMs`/`outputTokens`; new `thinking` part kind in `claudeStore` (persist version unchanged — additive).
- Settings → App loses the Claude "Allow tools" toggle (`claudeAllowTools` removed from `settingsStore`); the widget's mode switch is the control now.
- README + CLAUDE.md widget rows updated accordingly.

### Notes
- Usage shows real bars only where the CLI has its own login (`claude /login`) or `CLAUDE_CODE_OAUTH_TOKEN` is set — machines running only the Claude desktop app get the hint instead.
- `--effort` requires a reasonably current CLI (verified against 2.1.207); leaving effort at "default" sends no flag, so older CLIs are unaffected.
- Verified end-to-end against a real CLI: init/meta capture, `--model haiku` resolution, error paths (not-logged-in renders inline), slash menu, popovers, shimmer, stats. Full test suite + typecheck + lint green.

---

## [PR #112] feat: Claude widget can run tools — write files, run commands, use skills (opt-in Full-access toggle + tool-activity chips)

**Branch:** `feat/claude-widget-tools` → `master`
**Date:** 2026-07-10

### Context
The widget could only chat. In non-interactive `-p` mode the CLI auto-denies `Write`/`Edit`/`Bash` (it can't show a permission prompt), so "output a markdown file" reported *"pending permission approval"* and wrote nothing. This makes file output / commands / skills actually work — gated behind an explicit, off-by-default toggle.

### Added
- **Settings → App → Claude → "Allow tools (write files, run commands)"** (`claudeAllowTools`, default **OFF**). When on, the chat request carries `allowTools: true` and the server spawns the CLI with `--permission-mode bypassPermissions`, so tools run autonomously. ⚠ This grants Claude full file + command access to the machine; off = chat only. Files land under the widget's cwd, `~/.dash`.
- **Tool-activity rendering** — an inline chip per tool call (spinner → green check / red ✗) with the tool name + a short detail (filename, command, pattern, …), interleaved with the streamed text in order.

### Changed
- **Stream event model** — `ClaudeStreamEvent` gains `tool-use` / `tool-result` and drops the `message` (authoritative-final-text) frame: a tool-using turn has several assistant turns, and replace-semantics text would clobber earlier ones, so text now comes purely from `delta` frames (the CLI already runs with `--include-partial-messages`). `parseStreamJsonLine` now returns `ClaudeStreamEvent[]` — one `assistant` line can carry several tool calls, `user` lines carry tool results.
- **claudeStore** — messages are now an ordered `parts` array (`text` runs + `tool` chips) instead of a flat `text` string, so tool steps interleave with prose. Persist bumped **v1 → v2** with a migration wrapping old `{ text }` messages into `{ parts: [{ kind: 'text', … }] }`.

### Notes
- `bypassPermissions` is the CLI's own flag; `ANTHROPIC_API_KEY` is still stripped from the child env, so this bills the **Max subscription**, not API credits.
- Slash commands work by typing them as the message; custom commands/skills are picked up from `~/.claude` and the cwd's `.claude/`.
- Verified end-to-end: `allowTools: true` writes a real file (green check chip); `allowTools: false` is denied (red ✗ chip, no file). Tests: server parser table rewritten for arrays + `tool-use`/`tool-result`/`toolDetail`; new `claudeStore` parts + migration tests; settings default coverage.

## [PR #110] fix: Claude widget streamed nothing — CLI child killed before it spawned

**Branch:** `fix/claude-widget-stream-premature-kill` → `master`
**Date:** 2026-07-10

### Context
The Claude widget accepted a message, `POST /api/claude/chat` returned 200, then nothing streamed back — no text, the input stayed disabled, only Stop worked. The CLI itself was fine (verified: it streams `init → delta → assistant → result` both from a shell and from a bare `spawn`, billing the Max subscription with `apiKeySource: none`). The bug was in the SSE route's lifecycle wiring, and only reproduced through the full Fastify request lifecycle — which is why it looked like a CLI/login problem.

### Fixed
- **`packages/server/src/routes/claude.ts`** — the disconnect-reaper was keyed off `req.raw`'s `'close'` event. An `http.IncomingMessage` fires `'close'` the instant its POST body is fully read — which for a body-bearing POST is immediately, while the response is still streaming. So every chat killed its own CLI child before `spawnClaudeChat` cleared its first `await` (`aborted=false` — not a real disconnect), and zero frames reached the renderer. Re-keyed the reaper to the **response** stream (`reply.raw`), guarded by `ended`, so it only fires on a genuine client disconnect. Verified end-to-end: chat streams again, and Stop/disconnect still reaps the child (single-flight slot released — no orphaned CLI process).

### Added
- **`packages/server/src/routes/claude.test.ts`** — a real-`listen()` regression test (not `app.inject()`, which can't reproduce the premature `req.raw` close): mocks `spawnClaudeChat` to emit frames on a delay and asserts the client receives `init/delta/done`; a second test asserts a mid-stream client abort still reaps the child. Both fail on the pre-fix code.

### Notes
- This restores **text chat only**. Tool use (writing markdown files, running commands, skills, slash-command side effects) still needs an explicit permission posture — the current `-p` invocation auto-denies `Write`/`Edit`/`Bash` because non-interactive mode can't show a permission prompt. Tracked as a follow-up.

## [PR #108] docs: upload every local build to the Google Drive builds folder

**Branch:** `docs/build-drive-upload` → `master`
**Date:** 2026-07-10

### Context
Nish wants every locally-packaged installer archived to a Google Drive folder automatically, without asking each time.

### Added
- **CLAUDE.md** — a "Local Build Uploads → Google Drive" standing instruction: after `pnpm package`, `rclone copy` the `release/` installer to the `nishboard-builds` remote (folder id `1Ey-_axm9G91rUCoALhBVqqP4XgEZCuhq`). Notes the one-time `rclone config` OAuth (Nish-only) and that the ~80 MB installer is too large for the Google Drive MCP tool.
- **README** — a short build-archive note in Building & Distributing.

### Notes
- rclone is installed on the Windows box; the `nishboard-builds` remote needs Nish's one-time browser OAuth before uploads can run.

## [PR #107] revert: restore the Claude chat widget (undo #106)

**Branch:** `revert/restore-claude-widget` → `master`
**Date:** 2026-07-10

### Context
PR #106 removed the Claude widget on the assumption Nish couldn't use it (Claude *desktop app* vs the Code CLI it needs). That was premature — Nish still wants the widget; the "not found" was just a login/setup diagnosis in progress. This reverts #106 in full, bringing the widget, `/api/claude` route, `claudeCli` bridge, shared types, and the `CLAUDE_CODE_OAUTH_TOKEN` credential back exactly as they were.

### Notes
- The widget still needs the Claude Code CLI installed + `claude /login` (bills the Max plan, no API key). The desktop app can't back it.
- The two defensive guards #106 added (DashboardGrid unknown-id skip + layoutStore rehydrate pruning) are reverted with it — back to the pre-#106 state.

---

## [PR #104] fix: native Windows window behavior (snap, double-click maximize, smooth resize)

**Branch:** `fix/windows-native-window` → `master`
**Date:** 2026-07-10

### Context
On Windows you couldn't drag the window to the top of the screen to maximize, double-clicking the titlebar didn't maximize, and corner-resizing was janky. Root cause: the Windows `BrowserWindow` was created `transparent: true` (only to enable CSS-rounded corners). A transparent frameless window on Windows disables Aero Snap and double-click-maximize, and forces slow per-pixel alpha compositing that makes resize stutter. There was also no maximize control at all.

### Fixed
- **`apps/main/src/index.ts`** — the Windows window is now **opaque** (`backgroundColor: '#09090b'`, no `transparent`), matching macOS. This restores native Aero Snap (drag-to-top / drag-to-side maximize), double-click-titlebar maximize, and the hardware-accelerated (smooth) resize path. Still frameless (custom titlebar).
- **`apps/renderer/src/index.css`** — dropped the `[data-platform="win32"]` transparency + `.app-shell` corner-rounding rules (a rounded shell over an opaque square window is pointless). Windows now draws square corners, standard for native apps. Scrollbar styling unchanged.

### Added
- **Maximize button** in the titlebar (between Minimize and Close) via a new `app:toggle-maximize` IPC (`toggleMaximize` on the bridge) that toggles maximize/restore.

### Notes
- Tradeoff: Windows loses the CSS-rounded corners. Native window behavior is worth more; can be revisited with a DWM corner-preference native call if desired.
- macOS is untouched (already opaque + natively rounded).

---

## [PR #103] feat: YouTube Subs tab — channel-list-only mode
**Branch:** `feat/youtube-subs-list` → `master`
**Date:** 2026-07-09

### Context
The Subs tab merges the newest uploads from every subscribed channel into one video feed. That's great for "what's new" but not for "open channel X" — you had to scroll the feed or search. A new opt-in setting flips the Subs tab to a plain channel list (avatar + name); clicking a channel drills into its uploads via the existing channel-uploads path. Off by default — the video feed is unchanged.

### Added
- **`GET /api/youtube/subscriptions-list`** (`routes/youtube.ts`) → `YoutubeChannel[]`. Reuses the same paginated `subscriptions.list?part=snippet&mine=true&maxResults=50` fetch the subs feed uses (≤2 pages / 100 channels), but maps the full snippet the API already returns — `{ channelId: resourceId.channelId, title, thumbnailUrl: thumbnails.medium?.url ?? default?.url ?? '' }` — instead of only the channelId. De-duped by channelId, sorted case-insensitively by title. No `channels.list` / `playlistItems` calls (≈1 quota unit/page). Same OAuth gating + 401 "Not connected" as the feed; own 30-min `SUBS_LIST_CACHE`, cleared on logout with the other user caches.
- **`YoutubeChannel`** interface in `packages/shared` (`{ channelId; title; thumbnailUrl }`), re-exported from the barrel.
- **`useYoutubeSubsList(enabled)`** (`useYoutube.ts`) — `useQuery<YoutubeChannel[]>`, key `['youtube-subs-list']`, `staleTime` 30min (matches the server cache), `retry: 1`. Added to the logout invalidation set.
- **`youtubeSubsChannelsOnly` app setting** (`settingsStore`, default `false`) + a "Subs tab: channel list only" ToggleRow under the existing **YouTube** section in Settings → App. Default asserted in `settingsStore.test.ts`.

### Changed
- **`YoutubeWidget.tsx`** — when the setting is on, the `YoutubeWidget` root rebuilds the adapter via `useMemo` to flip the **Subs** tab's `kind` to `'folders'`, reusing the exact same folders rendering + drill-in path the Playlists tab uses. `useYoutubeEmbedFolders` now serves two sources: playlists (unchanged) and, for the Subs tab, channels mapped to `channel:UC…` folders so opening one hits the existing `useYoutubeFolderVideos` → `/channel-videos` drill-in. The subs-list query is gated `authed && tab==='subs' && youtubeSubsChannelsOnly` so it never fetches when the setting is off; the subs **video feed** path is untouched in that case. Not-connected still shows the connect hint (via the folders `hint`), not an empty list.

### Notes
- No new rendering component — the channel list is the existing `EmbedSearchWidget` folders view (`FolderRow`), so channel avatars render in the same 16:9 folder thumb box as playlists.
- No persist version bump — the new boolean shallow-merges into existing persisted state.
- Unverified: couldn't exercise the live YouTube Data API or the Electron UI in this environment; changes are covered by typecheck/lint and the unit suite only.

## [PR #102] feat: collapsible widgets (accordion — title bar only)
**Branch:** `feat/collapsible-widgets` → master
**Date:** 2026-07-09

### Context
Running the dashboard all day, some widgets are only occasionally interesting. Rather than hide them (losing their grid slot) or shrink them by hand, every widget now collapses accordion-style to just its `WidgetShell` title bar via a header chevron, and the state persists across restarts. Because grid `rowHeight` is viewport-derived, collapsing can't merely hide the body — it has to shrink the grid item's `h`. Renderer-only; no server/main changes, no new dependencies.

### Added
- **`store/widgetUiStore.ts`** — new persisted store (`dashboard-widget-ui`, partialized to `{ collapsed }`): `collapsed: Record<WidgetId, boolean>` + `toggleCollapsed` / `setCollapsed`. This boolean is the source of truth for the collapsed flag (drives whether `WidgetShell` renders its body).
- **`layoutStore.setWidgetCollapsed(id, collapsed, rowHeight, gap)`** — mutates the grid item: on collapse it stashes the current `h` in a new persisted `savedHeights` map and locks the item tiny (`h = minH = maxH = collapsedRowsFor(rowHeight, gap)`, `isResizable:false`); on expand it restores `h`, drops `maxH`, and re-enables resizing. Marks the layout user-edited so it persists.
- **`collapsedRowsFor(rowHeight, gap)`** (exported) — `max(1, ceil((TITLEBAR_PX + gap)/(rowHeight + gap)))`, `TITLEBAR_PX = 34`. Unit-tested.
- **`WidgetShell`** — new `collapsed` / `onToggleCollapse` props; renders a chevron `HeaderAction` (first in the action row, ChevronDown expanded / ChevronRight collapsed) and drops the body `<div>` when collapsed. Header stays a drag handle in both states.
- Tests: `widgetUiStore.test.ts` (toggle/set + persisted `{ collapsed }` shape) and `layoutStore.test.ts` (`collapsedRowsFor` bounds + collapse/expand lock/restore).

### Changed
- **`DashboardGrid`** — passes `collapsed`/`onToggleCollapse` per widget (toggle flips both stores in lockstep); a new effect re-derives collapsed-item heights from the live viewport `rowHeight` (handles reload + window resize) by patching the lock via `syncLayout`.
- **`layoutStore` rehydrate** — after `applyConstraints` (which would unlock a persisted collapsed item by resetting `minH`), re-locks every item still present in `savedHeights` so collapsed widgets survive reload collapsed.
- Exported `WIDGET_CONSTRAINTS` from `lib/layouts.ts` (was module-private) for the expand-height floor.

### Notes
- Collapsed items stay **draggable** (never `static`) so they can still be reordered; RGL preserves each item's `minH`/`maxH`/`isResizable` through compaction, so dragging another widget won't grow a collapsed one.
- Collapsing unmounts the widget body, so a collapsed widget stops polling — desirable for an ambient dashboard.
- Caveat: viewport-derived `rowHeight` means an all-collapsed dashboard isn't pixel-perfect — each title bar occupies a small integer number of rows that depends on how many rows the grid resolves to.

## [PR #101] feat: hide YouTube Shorts (setting + server duration filter)
**Branch:** `feat/youtube-hide-shorts` → `master`
**Date:** 2026-07-09

### Context
The YouTube tabs (Subs feed, Trending/Music/Gaming, Search, Liked, playlist/channel drill-ins) mixed Shorts in with regular videos. YouTube exposes no official "isShort" flag, so we enrich every returned video with its `contentDetails` duration server-side and let the renderer drop ≤60s clips on a client toggle — instant, no refetch.

### Added
- **`packages/server/src/lib/youtubeDuration.ts`** — pure `parseIso8601Duration` (ISO-8601 time-part → seconds; malformed/empty → 0) and `isShortDuration` (`>0 && ≤60`). Covered by `youtubeDuration.test.ts` (h/m/s combos, `PT0S`, malformed, and the 60/61/0 boundary).
- **`attachDurations(videos)`** in `routes/youtube.ts` — batches ids ≤50/call to `videos.list?part=contentDetails` (1 quota unit/batch, plain API key — no OAuth needed), maps id→duration, and sets `durationSeconds` + `isShort = isShortDuration(d) || /#shorts/i.test(title)`. Missing duration → `0` / `false`. Every list-returning endpoint (subscriptions-feed, browse, search, liked, channel-videos, playlist-videos) now runs through it before caching. `/liked` already calls `videos.list`, so it folds `contentDetails` into the same request (+0 quota) and sets the fields inline instead of re-fetching.
- **`hideYoutubeShorts` app setting** (`settingsStore`, default `false`) + a "Hide YouTube Shorts" ToggleRow under a new **YouTube** section in Settings → App.

### Changed
- **`YoutubeVideo`** (`packages/shared`) gains required `durationSeconds: number` and `isShort: boolean` — the server always populates them.
- **Single render-filter** — `YoutubeWidget.tsx`'s list mapper (renamed `toEmbedState` → `useEmbedState`) reads the setting and drops `isShort` items in one place, covering every tab and drill-in. Callers restructured so the hook runs unconditionally (rules of hooks).

### Notes
- YouTube has no official Shorts flag — "≤60s duration OR a `#shorts` title tag" is a heuristic; a rare ≤60s non-Short (or a >60s clip tagged `#shorts`) can be misclassified.
- Quota impact is minimal (1 unit/50 ids; `/liked` adds none). Enriched items are cached like before, so the toggle never triggers a refetch.
- No persist version bump — booleans shallow-merge into existing persisted state.

## [PR #100] feat: uniform widget min-width (all widgets minW 3)

**Branch:** `feat/uniform-min-width` → `master`
**Date:** 2026-07-09

### Context
`WIDGET_CONSTRAINTS` had a 3→6 spread of `minW`, so some widgets could be dragged much narrower than others — hardware/youtube/twitch/netmon bottomed out at 6 columns while a timer or clock went to 3. Uniforming the floor makes resize behavior consistent across the grid.

### Changed
- **`apps/renderer/src/lib/layouts.ts`** — every widget's `minW` in `WIDGET_CONSTRAINTS` is now **3** (a quarter-ish of the 24-col grid); `minH` is unchanged (some widgets still need vertical room). The literal `minW` values baked into the 8 static `PRESETS` were synced to 3 as well (they're overridden by `renderTree`/`applyConstraints` at runtime, but stale literals were misleading).

### Notes
- Propagation is automatic: `layoutStore.onRehydrateStorage` re-clamps the active layout and every saved custom layout to the current `WIDGET_CONSTRAINTS` on next launch, so existing layouts adopt `minW: 3` without breaking.
- This *lowers* the floor for the previously-wide widgets — they can now be dragged to 3 columns; their content stays scrollable.

---

## [PR #99] docs: catch README + CLAUDE.md up to the 4-feature batch
**Branch:** `docs/batch3-features` → `master`
**Date:** 2026-07-06

### Changed
- **Widget tables** (README + CLAUDE.md) — Calendar row now documents the Google Calendar integration (shared Google OAuth client, own token file, `calendar.events` scope, second redirect URI); new rows for **Net Monitor** (server-side ping sampler + throughput) and **Claude** (installed Claude Code CLI, Max-subscription billing, API key stripped from child env).
- **README config table** — `YOUTUBE_CLIENT_ID`/`SECRET` now serves YouTube + Calendar (both redirect URIs, both APIs); added `CLAUDE_CODE_OAUTH_TOKEN` (optional, never baked into builds).
- **CLAUDE.md Secrets** — generalized the `~/.dash` token-file note to all user-OAuth services; documented why `CLAUDE_CODE_OAUTH_TOKEN` is excluded from `BUILTIN_KEYS`.
- **CLAUDE.md Gotchas** — new entry: SSE routes (`reply.hijack()`) bypass @fastify/cors; mirror the origin list manually.
- **CLAUDE.md Git Workflow** — new rule 6: feature PRs include unit tests for warranting logic and keep the README/CLAUDE.md tables current (per Nish, 2026-07-06).
- README feature blurb now mentions the palette's typed argument commands.

---

## [PR #98] feat: command palette v2 — typed argument commands
**Branch:** `feat/palette-v2` → `master`
**Date:** 2026-07-06

### Context
The palette could only run fixed actions ("Start 5-minute timer"). Anything needing an argument — an arbitrary timer length, a task, a volume level — meant opening the widget. This adds a parameterized-command layer beside the fuzzy list: type `timer 25m tea`, see a live-parsed preview pinned at the top, hit Enter. Renderer-only; no server or main-process changes, no new dependencies.

### Added
- **`lib/parse.ts`** — pure dep-free parsers with JSDoc grammars: `parseDuration` (compound `1h5m3s`/`1h 5m`, `90m`, `1.5h`, word units `25 min`, colon `1:30:00` h:m:s / `1:30` m:s, bare number = minutes; <1s or garbage → null), `parseTimeOfDay` (`7`, `7am`, `7:30pm`, `19:05`) + `nextOccurrence(h,m)` (today, or +1 day if past), `parseDateArg` (`12/25`, `12/25/2027`, `2026-12-25`, optional trailing time; MM/DD without year rolls to next occurrence; impossible dates like 2/30 or 2/29 in a non-leap year reject). 64 table-driven vitest cases in `parse.test.ts` (fake timers pin the clock for date/rollover tests).
- **Registry v2 (`lib/commandRegistry.ts`)** — `ParameterizedCommand` (`triggers`, `argHint`, `parse(args) → ParsedInvocation | null`), `registerParamCommands`, `matchParamCommand` (first-token match, case-insensitive: exact trigger always; unique trigger *prefix* only when followed by a space, so a bare "time" still fuzzy-matches "Start 5-minute timer"). Plus `registerSourceRefresher`/`refreshSources` for async-backed sources, and an optional `fill` on `PaletteAction` (prefills the input instead of running).
- **Param commands (`lib/paletteActions.ts`)** — `timer`/`t` (duration + optional label → add + start, longest-parsing token prefix wins so `1h 5m tea` splits right), `alarm` (time + label, preview shows the resolved wall clock + "(tomorrow)" when rolled), `countdown`/`cd` (date [time] [label]), `task`, `note`, `volume`/`vol` (0–100 → `/api/sound/volume`), `spotify volume|shuffle|repeat`, `ticker [remove] SYM` (`^[A-Za-z.]{1,6}$`), `coin <id>`, `zone <query>` (fuzzy over `Intl.supportedValuesOf('timeZone')`, guarded for older runtimes), `scale <80–150>` (stored as a factor, clamped to the Settings modal's 80–140%), `>`/`settings <tab>`. Each also registers a discoverability fill row ("Start a timer…" → prefills `timer `), sharing the command's id so executions surface it under Recent.
- **New plain actions** — Launcher items/groups (`Launch: X`, `Launch group: Y`) via a module-level snapshot of the async `launcher.getItems()` IPC, refreshed on palette open; `Tasks: Clear completed`; `Widgets: Reset layout`; World clock digital/analog view; settings one-shots (temp F/C, wind mph/km/h, 12/24h clock, density, compact titlebar) with stable ids + state-dependent titles.
- **`notesStore.addNoteWithText(text)`** — one atomic create: title word-boundary-truncated from the first ~30 chars, content = text, activated.

### Notes
- Palette UI: a matched command pins a `Command` group row at index 0 — parse success shows the preview and Enter runs it (+MRU); while args don't parse it's a non-selectable `argHint` ghost row and selection starts below it. Fill rows keep the palette open and refocus the input. Empty-query browse now orders sections by a stable `GROUP_ORDER` (Recent, Command, Layouts, Widgets, Timers, Tasks & Notes, Media, System, Appearance, Alerts, App) — the Spotify transport group was renamed to `Media` to fit it.
- Recents holding param-command ids rely on the existing "silently drop unknown ids" behavior; since fill rows reuse those ids, they resolve instead of dropping.
- `fuzzy.ts` scoring untouched; every existing palette behavior (fuzzy ranking, recents MRU, Esc/Enter, double-Shift) preserved.

---

## [PR #97] feat: Claude chat widget (Max-subscription via installed Claude Code CLI)
**Branch:** `feat/claude-widget` → master
**Date:** 2026-07-06

### Context
A chat widget on the ambient dashboard, powered by the `claude` CLI already installed and logged in on the machine — no SDK, no new npm dependencies, no API-key billing. The server spawns `claude -p --output-format stream-json --include-partial-messages --verbose` (`--verbose` is mandatory with `-p` + stream-json), writes the prompt to stdin (never argv), parses the CLI's stream-json stdout, and relays it to the renderer as SSE.

### Added
- **`packages/shared/src/types/claude.ts`** — `ClaudeStatusData`, `ClaudeStreamEvent` (discriminated union: `init` / `delta` / `message` / `done` / `error`), `ClaudeChatRequestBody`.
- **`packages/server/src/lib/claudeCli.ts`** — CLI discovery (Windows: `where.exe`, prefer `.exe` over `.cmd`; macOS: `which` + launchd-PATH fallbacks `~/.local/bin`, `/opt/homebrew/bin`, `/usr/local/bin`, `~/.claude/local`), cached path+version with re-probe on spawn failure. `.cmd` shims spawn via `cmd.exe /c` (Node ≥18.17 EINVAL guard) — injection-safe because no user data ever lands in argv. Buffered line-splitter + pure `parseStreamJsonLine` mapper (unknown event types ignored, forward-compatible). Windows kill uses `taskkill /T` so the real CLI process behind a `cmd.exe` wrapper dies too.
- **`packages/server/src/routes/claude.ts`** — `GET /api/claude/status` (60s TtlCache) and `POST /api/claude/chat`: single-flight (409 while a chat child is active), `reply.hijack()` + manual SSE headers with the CORS origin mirrored from app.ts's allowed set (hijacked replies bypass `@fastify/cors`), one `data:` frame per event, child killed on client disconnect. A `--resume` pointing at a session the CLI doesn't know retries once as a fresh conversation (client picks up the new session id from the fresh `init` frame).
- **`packages/server/src/lib/claudeCli.test.ts`** — 15 vitest cases: chunk-boundary splitting, every stream-json mapping row, unknown-type ignore, auth-error classification, resume-failure detection. No real spawns.
- **`apps/renderer/src/lib/streamClient.ts`** — `postEventStream<T>()`: POST + `ReadableStream` reader, `\n\n`-framed SSE parse, abortable. apiClient untouched.
- **`apps/renderer/src/store/claudeStore.ts`** — persisted `dashboard-claude` (messages / sessionId / model only — `isStreaming` deliberately not persisted).
- **`apps/renderer/src/widgets/claude/`** — `useClaude.ts` (status query + send/stop with abort) and `ClaudeWidget.tsx`: markdown-rendered assistant messages (`.md-render` styles shared with Notes), right-aligned user bubbles, pulsing cursor while streaming, auto-scroll with scroll-up suspend, Enter=send / Shift+Enter=newline, Stop while streaming, model chip footer, install hint when the CLI is missing. Header actions: New chat, Stop.
- **`claude` registered** in `WidgetId` / `ALL_WIDGET_IDS` / titles / constraints (`minW 4, minH 3`) and the DashboardGrid registry — preset trees untouched, so it lands via the bottom-row auto-fill.

### Notes
- **Billing:** chats bill the claude.ai **Max plan** through the CLI's own OAuth login — never API keys. `ANTHROPIC_API_KEY` is **stripped from the child env** (load-bearing: if it leaked through, the CLI would silently bill API credits instead of the subscription).
- `CLAUDE_CODE_OAUTH_TOKEN` is supported as a fallback (new optional credential in Settings → Developer, generated with `claude setup-token`) and is **intentionally NOT baked by `build.mjs`** — a personal token must never end up inside distributed installers.
- Chat child runs with `cwd=~/.dash`; CLI session history lives there, and `sessionId` + `--resume` keep multi-turn context across widget messages.
- Windows-only vs macOS-only branches are labeled inline in `claudeCli.ts` (discovery, `.cmd` spawn shape, process-tree kill).

---

## [PR #96] feat: Google Calendar events — day drill-in + quick add
**Branch:** `feat/calendar-events` → master
**Date:** 2026-07-06

### Context
The Calendar widget was pure date rendering — no way to see what a day actually holds without alt-tabbing to Google Calendar. This adds Google Calendar (primary calendar) on top of the existing month grid: event dots, a per-day drill-in overlay, and inline quick-add. The month-grid rendering itself is unchanged when signed out with no day selected.

### Added
- **`packages/server/src/routes/calendar.ts`** — Google OAuth (auth-code grant, `calendar.events` scope) cloned from the YouTube flow: `GET /auth-url` (CSRF state, 10-min expiry, `access_type=offline&prompt=consent`), `GET /callback` (code exchange + friendly HTML pages), `GET /auth-status`, `POST /logout`. Reuses the SAME Google Cloud OAuth client (`YOUTUBE_CLIENT_ID`/`YOUTUBE_CLIENT_SECRET`) but stores tokens in its own `~/.dash/google_calendar_tokens.json` — disconnecting Calendar never touches the YouTube session (and vice versa). Refresh via `rethrowRefreshFailure` so transient failures never wipe a valid session.
- **`GET /api/calendar/events?start&end`** — Calendar v3 `calendars/primary/events` with `singleEvents=true&orderBy=startTime&maxResults=250` (orderBy=startTime *requires* singleEvents), RFC3339 `timeMin`/`timeMax` built from local midnights (end + 1 day), mapped to `CalendarEventData`, 5-min `TtlCache` keyed on the range.
- **`POST /api/calendar/events`** — quick add with a Fastify runtime schema (summary 1–200, `date` YYYY-MM-DD, optional `time` HH:mm, optional `durationMinutes` 1–1440, default 60). All-day inserts use Google's EXCLUSIVE `end.date` (date + 1); clears the events cache and returns the created event.
- **`packages/shared/src/types/calendar.ts`** — `CalendarAuthStatus`, `CalendarEventData` (ISO dateTime, or YYYY-MM-DD for all-day; all-day end exclusive), `CalendarEventsData`.
- **`apps/renderer/src/widgets/calendar/useCalendarEvents.ts`** — `useCalendarAuthStatus` (15 s gated poll), `useCalendarConnect`/`useCalendarLogout`, `useCalendarEvents` (one query for the whole visible month range, 5-min staleTime + gated refetch, enabled only when signed in), `useAddCalendarEvent`.
- **CalendarWidget day drill-in** — day cells become clickable with a 3 px event dot (inverted on today's cell); `DayPanel` overlay (`absolute inset-0`, blurred surface) shows all-day chips then the timed list (HH:mm + title + location) with an inline title/time/Add form; signed-out it shows a Connect hint instead — and never fires the events query. `CalendarActions` header action (Connect/Disconnect) wired into `DashboardGrid`.
- **IPC `google:open-auth`** — new generic guarded channel (`typeof` check + `https://accounts.google.com/` prefix, mirrors `youtube:open-auth` which stays untouched) exposed as `openGoogleAuth` on the bridge.

### Notes
- Requires enabling the **Google Calendar API** in the Google Cloud project and adding a second redirect URI `http://localhost:7432/api/calendar/callback` to the existing Google OAuth client (the YouTube one) — the `YOUTUBE_CLIENT_ID` Settings hint now mentions both URIs.
- Calendar consent is separate from YouTube's: connecting YouTube does not sign in Calendar (different scope, different token file), so each widget shows its own Connect action.

---

## [PR #95] feat: network monitor widget (latency/jitter/loss + throughput)
**Branch:** `feat/network-monitor` → `master`
**Date:** 2026-07-06

### Context
The Hardware widget's network card shows raw Mbps but says nothing about connection *quality* — a saturated-yet-healthy link and a lossy Wi-Fi hop look identical. This adds a dedicated Net Monitor widget: per-host latency/jitter/loss from a server-side background ping sampler, plus the familiar interface throughput sparks.

### Added
- **`packages/server/src/routes/network.ts`** — `GET /api/network?hosts=a,b` (default `1.1.1.1,8.8.8.8`, max 4 hosts). Pings run in a module-level background `Sampler` on a 2s tick with a 30-sample ring buffer per host — NOT per request, so the renderer's 1s poll costs zero extra child processes. Lazy lifecycle: the first GET starts the sampler; it self-stops and clears buffers after 60s without a request; a changed `?hosts=` set swaps the buffers. Pings go through `execFile` (no shell) with a 1s ping timeout + 1.5s exec kill; non-zero exit / unparseable output → `null` sample (that IS the loss signal). Interface Mbps math mirrors `hardware.ts` exactly.
  - **Windows-only:** `ping -n 1 -w 1000` — output is *localized* (`Zeit=14ms` on German systems), so the parser matches the `=Nms`/`<Nms` token shape, never the word "time"; `<1ms` → 0.5.
  - **macOS-only:** BSD `ping -c 1 -W 1000` (`-W` in ms), parsed via `time=([\d.]+) ms`.
  - Host validation before argv: `^[a-zA-Z0-9]([a-zA-Z0-9.-]{0,251}[a-zA-Z0-9])?$` plus an explicit leading-`-` rejection (flag injection), 400 on violation.
- **`packages/server/src/routes/network.test.ts`** — 33 vitest cases: `computeStats` window math (avg/jitter over successes only, loss over the whole window, nulls, rounding), the host accept/reject table (incl. `-t`, overlong, underscore, trailing hyphen), and output-parsing fixtures for both platforms including the German `Antwort von 1.1.1.1: Bytes=32 Zeit=14ms TTL=57` and `Zeit<1ms` lines. No real spawns.
- **`packages/shared/src/types/network.ts`** — `PingHostStats` (latest/avg/jitter/loss/samples; jitter = mean |successive diff|, null under 2 successes) and `NetworkMonitorData` (hosts + totals + `NetworkIo[]` ifaces).
- **`apps/renderer/src/widgets/netmon/`** — `NetworkMonitorWidget` mirrors the Hardware widget's visual language (local copies of Spark/UsageBar/Card — hardware deliberately untouched): per-host latency cards (big latest ms colored <30 emerald / <80 amber / else red, ghost avg, spark or 200ms-scaled bar, "Sampling…" under 3 samples, em-dash on a lost latest), a Quality card (jitter + loss bar, red ≥5%), and a Throughput card (↑/↓ Mbps + twin sparks `#38bdf8`/`#34d399`, iface ghost row). All-pings-lost with live throughput (ICMP blocked) renders degraded per-host — never a widget-level error. `useNetwork` polls 1s gated with a 60-sample client history that skips lost samples (Loss carries the truth). Header actions: sparks/bars toggle, ping-targets config (client-side validation mirroring the server regex), refresh.
- **`apps/renderer/src/store/netmonStore.ts`** — persisted `dashboard-netmon` (hosts + view; `configOpen` excluded via partialize).

### Notes
- Widget registration only touches `layouts.ts` (id/title/constraints `minW 6, minH 2`) and the `DashboardGrid` registry — preset trees are untouched; the auto-append fallback rows it in.
- The sampler never holds the server process open (`timer.unref()`), and a slow ping batch can't overlap the next tick.

---

## [PR #94] refactor: server buildServer factory + integration test suite
**Branch:** `test/integration` → master
**Date:** 2026-07-05

### Context
Follow-up to #93's unit suite: route-level integration tests need an injectable app, but `packages/server/src/index.ts` was a module singleton that registered routes and called `listen()` in one shot. This splits construction from process concerns and adds 34 integration tests over the wired app. Deliberately released (no `[skip release]`) so the resulting patch release exercises the new test gate end-to-end.

### Changed
- **`packages/server/src/app.ts` (new)** — `buildServer()`: CORS, the central error handler, all 9 route registrations, `/health`, `/api/credentials/builtin`. No listen, no dotenv, no warmup.
- **`packages/server/src/index.ts`** — now just process bootstrap: dotenv, `await buildServer()`, `listen`, the systeminformation warmup. Behavior-identical; `build.mjs` entry unchanged.

### Added
- **Server integration tests (24)** — `buildServer()` + `app.inject()` with a URL-routed `fetch` stub (`src/test/fetchStub.ts`; unmatched URLs throw so tests can never hit real upstreams):
  - *weather*: full `WeatherData` shape from zippopotam + Open-Meteo + NWS fixtures; FNV-1a fallback id when NWS omits `properties.id`; NWS-down → `alerts: []` fail-soft; unknown ZIP → 422; dead forecast upstream → 502; TTL-cache hit makes zero upstream calls; radar-embed validation + HTML.
  - *crypto*: watchlist order preserved over CoinGecko's market-cap order; sparkline downsampling; nulls → 0; 429 → friendly rate-limit message; invalid ids → 400.
  - *stocks*: snapshot→quote mapping with env-cred auth headers asserted; missing keys → 503 Settings pointer; Alpaca 403 passthrough; detail daily-bars fallback + fail-soft news.
  - *news*: RSS parsing (CDATA, double-encoded entities, source-suffix strip, bad dates); upstream failure → 502.
  - *app*: `/health`, builtin keys (names only), 404, and the full error-handler matrix (401/403/404 pass through; 500/503/418 → 502; `HttpError` verbatim).
- **Renderer component regression tests (10, RTL + jsdom)** — `@testing-library/react`/`jest-dom`/`user-event` devDeps:
  - *Titlebar*: survives a malformed shared weather cache (the `data?.current?.temp` crash regression) and renders the temp from a healthy one.
  - *AlertsPanel*: adding a stock rule auto-adds the ticker to the stocks watchlist; invalid drafts stay disabled; stranded-rule warning.
  - *LauncherWidget*: groups render with counts + data:-URI icons, collapse hides members and persists, launch/launch-group go through the id-only bridge, non-Electron empty state.

### Notes
- Totals: **152 tests** (renderer 89, server 52, main 11) — all gating CI and releases per #93.
- Verified beyond the suite: the esbuild-bundled server (`dist/index.js`) boots, listens, warms up, and serves `/health`, `/api/credentials/builtin`, and the stocks 503 first-run pointer unchanged.

---

## [PR #93] chore: unit tests across all packages + test-gated releases
**Branch:** `chore/unit-tests` → master
**Date:** 2026-07-05

### Context
~90 merged PRs, multiple concurrent dev sessions, auto-merge everywhere — and until now no release was gated on any behavioral check (CI ran typecheck/lint/build only, and the release workflow tagged before validating anything). This adds the first automated test suite: 118 vitest unit tests over the pure logic where regressions actually hurt, wired into CI and blocking releases.

### Added
- **vitest across the monorepo** — per-package `vitest.config.ts` (renderer: jsdom + the vite aliases; main: node + an `electron` → `test/electron-stub.ts` alias so main-process modules import cleanly; server: node), `test` scripts in all three packages, a turbo `test` task (`dependsOn ^build`), and root `pnpm test`.
- **Renderer suite (79 tests, 9 files)** — `alertEval` (silent seeding, exactly-once edge fires, cooldown drop + re-fire, CPU sustain/gap/dip, malformed-payload guards, prune), `layouts` (every static preset and BSP-generated layout proven gap-free/overlap-free; hide-reflow; bottom-row fallback), `backup` import whitelisting (crafted files can't write arbitrary localStorage), `settingsStore`/`notesStore` persisted-state migrations, `alertsStore` describeRule/CRUD, `colorUtils`, `fuzzy`, `time`.
- **Server suite (28 tests, 5 files)** — `TtlCache` (TTL + FIFO eviction), `http` (`fetchJson` error mapping, timeout signal), `env` `cred()` precedence (runtime env → baked → ''), `rethrowRefreshFailure` classification (the #87 session-wipe bug class), route helpers `fnv1a`/`downsample`/`isMarketOpen`.
- **Main suite (11 tests, 2 files)** — `migrateLauncherFile` (v1 wrap, validation, dangling-group pruning, non-`data:` icon rejection), `updates` `normalize`/`pickAsset`.

### Changed
- **`ci.yml`** — `pnpm test` runs between lint and build.
- **`release.yml`** — new `test` job; `version` (the job that creates the tag) now `needs: test`, so a red suite means no tag, no build, no release — for merge-triggered and manual `workflow_dispatch` releases alike.
- **Test-only exports** (marked `/** Exported for tests. */`): `fnv1a` (weather), `downsample` (crypto), `isMarketOpen` (stocks), `normalize`/`pickAsset` (main updates).
- **`apps/main/tsconfig.json`** excludes `*.test.ts` + `test/` so the tsc build never emits tests into the packaged `dist/`.

### Notes
- vitest is pinned to v3 — v4 requires vite 6 and the renderer pins vite 5.
- Known limitation: these tests can't catch packaged-app-only failures (`file://` origin, chunk ordering, electron-builder file lists) — the gate stops logic regressions, not packaging regressions.
- Latent quirk found while testing (not fixed here, self-heals with one rule): with 2+ `cpu-sustained` rules, `evaluateCpuRules`'s seed/gap branches `return` instead of `continue`, skipping the remaining rules for that sample.

---

## [PR #92] fix: electron-builder must never self-publish (--publish never)
**Branch:** `fix/eb-publish-never` → master
**Date:** 2026-07-05

### Fixed
- **`package.json` package script** — electron-builder's default publish policy kicks in when CI builds from a tag: it tried to publish the release itself and died on a missing `GH_TOKEN` — *after* successfully building both installers. The workflow's `action-gh-release` step is the one publisher; `--publish never` pins electron-builder to build-only everywhere (local packaging is unaffected — it never published there anyway).

---

## [PR #91] fix: manual release dispatch must ignore the [skip release] marker
**Branch:** `fix/release-dispatch-skip` → master
**Date:** 2026-07-05

### Fixed
- **`release.yml`** — the `[skip release]` guard reads HEAD's commit message, so a `workflow_dispatch` fired while HEAD is a skipped merge (exactly the bootstrap case: #90 merged with the marker, then the first manual release) skipped too. The marker now only governs push-triggered releases; a manual dispatch is an explicit "release now".

---

## [PR #90] fix: tag-only releases — master branch protection rejected the version commit
**Branch:** `fix/release-tag-only` → master
**Date:** 2026-07-05

### Context
The first live run of #86's auto-release computed `minor → v0.2.0` correctly, then died pushing the version commit: `GH006: Protected branch update failed` — master's branch protection (rightly) refuses direct pushes, even from the Actions bot. Rather than weakening protection, releases are now **tag-only**.

### Changed
- **`release.yml` version job** — computes the current version from the **latest `v*` tag** (fallback 0.1.0) instead of package.json, and pushes **only the new tag** — no commits to master, no protection conflict, no rebase race.
- **`scripts/bump-version.mjs`** — split into `next <kind> <current>` (pure computation, prints the next version) and `set <version>` (writes root + apps/main package.json). The build jobs run `set` in their **CI workspace only** (uncommitted) right before `pnpm package`, so artifacts are named correctly and `app.getVersion()` reports the release version.
- **Version source of truth is the tag.** The repo's `package.json` `version` fields are placeholders now — never hand-edit them (CLAUDE.md + README updated).

### Notes
- Local `pnpm package` builds keep the placeholder version (0.1.0) in artifact names — dev builds, by design.
- The failed v0.2.0 run left nothing behind (no tag, no commit) — clean retry.

---

## [PR #89] feat: pop-out widgets — float any widget in its own window
**Branch:** `feat/popout-widgets` → master
**Date:** 2026-07-05

### Context
Phase 1 of the pop-out plan: every widget header gets a Pop out action (rightmost, uniform with #88's header actions) that floats the widget in a small frameless always-available window — pop out the YouTube/Twitch player and keep it playing while the grid does something else.

### Added
- **`apps/main/src/popout.ts`** — per-widget `BrowserWindow` manager: frameless, per-widget default sizes (fallback 360×320, min 220×160), position/size persisted per widget in `userData/popouts.json` and restored on reopen; re-opening an already-popped widget focuses it; same embed-hosting guards as the main window (deny window.open, will-navigate allowlist); Windows gets the transparent+rounded treatment, macOS opaque — matching `createWindow`. All popouts close when the main window truly closes (no orphaned floaters); hide-to-tray leaves them up by design.
- **IPC** — `popout:open / close / list / changed` channels + `ElectronAPI.popout` (send/send/invoke/subscribe). Ids validated main-side (`/^[a-z]{2,20}$/`).
- **Renderer entry branch** — `main.tsx` reads `?widget=<id>`: valid `WidgetId` → `PopoutShell` (micro-titlebar: drag region, the widget's own header `Actions`, close button — no grid, no command palette, **no alert notifiers** so notifications can't double-fire), anything else → the normal `App`.
- **Grid integration** — `PopoutAction` (ExternalLink icon) appended after each widget's own actions in `DashboardGrid` (hidden in a plain browser); while popped, the grid tile renders a `PoppedPlaceholder` ("Popped out · Bring back") instead of the live widget — no double polling, no double alarm chimes, no two competing players. `popoutStore` mirrors the main process's open list via `PopoutSync` (initial `list()` + `changed` broadcasts).

### Notes
- Verified in the browser preview: `?widget=weather` renders the micro-shell with live data + the widget's own header actions; invalid ids fall back to the full dashboard; main dashboard unaffected. Electron-side behavior (windows, persistence, placeholder swap) needs a `run`/`package` test.
- Known phase-2 items (planned): always-on-top pin, reopen-popouts-at-launch, cross-window live theme sync (zustand persist doesn't propagate between windows — a popout picks up theme changes on reopen).

---

## [PR #88] docs: README refresh + uniform widget header actions
**Branch:** `feat/uniform-header-actions` → master
**Date:** 2026-07-05

### Context
README had drifted badly (three widgets missing, "future user OAuth" for a shipped feature, no CI story), and widget-level actions were inconsistent: Spotify's logout lived in the widget header while YouTube/Twitch put Connect/logout inside the browse tab strip.

### Changed
- **README** — features table gains Crypto/Launcher/Clipboard and updates Spotify (♥, Recently Played), YouTube (account tabs, channel drill-in), Twitch (Live/All, go-live alerts); new **CI & Releases** section (workflows table, PR-title→semver rules, no-baked-keys note, in-app update check); config table adds `YOUTUBE_CLIENT_ID/_SECRET`, `COINGECKO_API_KEY`, `GITHUB_TOKEN` and fixes the stale "Twitch user OAuth is future work" footnote; secrets section reflects the `BUILTINS_JSON` bake and the three `~/.dash/*_tokens.json` files; conventions note load-bearing PR titles.
- **Uniform header actions** — widget-level actions (connect, logout, edit, refresh, …) all live in the WidgetShell top bar now: YouTube and Twitch Connect/disconnect moved from the browse tab strip to registry `Actions` (`YoutubeActions`, `TwitchActions` — LogIn/LogOut icons via `HeaderAction`); `SpotifyLogoutButton` became `SpotifyActions` and gains a Connect state for symmetry (the big in-widget Connect CTA stays). Signed-out browse hints now point at the widget header. The YouTube search icon stays in the tab strip by design.

### Removed
- `EmbedBrowse.HomeHeader` — the tab-strip control slot is unused now that both consumers moved to header actions.

---

## [PR #87] fix: token store no longer wipes sessions on transient refresh failures
**Branch:** `fix/token-refresh-clear` → master
**Date:** 2026-07-05

### Context
`UserTokenStore.getValidToken` cleared the persisted tokens (`~/.dash/<service>_tokens.json`) on **any** refresh error — including network failures, timeouts, and misconfiguration. This destroyed a valid Twitch session on 2026-07-05: a packaged build with missing client credentials (the then-broken `_BUILTIN` bake, fixed in PR #85) attempted a refresh with an empty `client_id`, got a 4xx from the token endpoint, and wiped the token file. The session was fine; only the credentials were missing.

### Fixed
- **`lib/userTokenStore.ts`** — the store now clears only on a new typed `RefreshAuthError` (extends `UpstreamError`, so the central error handler's status mapping applies unchanged). All other refresh failures — network errors, timeouts, 429/5xx, missing credentials — propagate without touching the stored tokens, so the session survives and the next call retries.
- **Refresh functions** (`spotify.ts refreshAccessToken`, `twitch.ts refreshUserToken`, `youtube.ts refreshYoutubeToken`) — each now (1) throws `HttpError(503)` **before** hitting the token endpoint when its client credential(s) are empty (an empty `client_id` guarantees a 4xx that would masquerade as a dead grant), and (2) maps a definitive token-endpoint rejection (`UpstreamError` 400/401/403) to `RefreshAuthError` via the shared `rethrowRefreshFailure` helper.

### Changed
- **Spotify refresh** switched from raw `fetch` (no timeout, generic `Error`) to the shared `fetchJson` — gains the standard 10s timeout and `UpstreamError` semantics the other two services already had.

### Notes
- The "definitive" statuses are 400/401/403 *from the token endpoint with credentials present* — the missing-credential guard runs first, so a 4xx can no longer be caused by empty client credentials.
- Behavior on a genuinely dead grant (e.g. token minted under a different `client_id`) is unchanged: store clears, widget flips to "Connect".

---

---

## [PR #86] chore: fully automated releases — semver bump from PR titles
**Branch:** `chore/auto-release` → master
**Date:** 2026-07-05

### Context
#84 required a manual `git tag vX.Y.Z && git push` to cut a release. Nish doesn't want to think about versioning at all — the app is written entirely by AI, so the release pipeline should be too.

### Added
- **`scripts/bump-version.mjs`** — bumps root + `apps/main` `package.json` in lockstep (they must never drift: electron-builder names artifacts from root; `app.getVersion()` reads apps/main) and prints the new version. Verified for patch/minor/patch + bad-arg rejection.
- **CLAUDE.md → "Versioning & Releases"** — the standing rules: PR titles are load-bearing (`<type>:` picks the bump), never hand-edit versions or push tags.

### Changed
- **`release.yml` rewritten** — trigger is now **every push to master** (was: `v*` tags). A `version` job reads the squash-commit subject (= PR title): `<type>!:`/`BREAKING CHANGE` → major, `feat:` → minor, else patch, `[skip release]` → no release; commits `chore(release): vX.Y.Z [skip release]`, tags, pushes (GITHUB_TOKEN pushes can't re-trigger workflows — the marker is belt-and-braces), then the existing mac/win matrix builds from that tag and attaches DMG + EXE to the Release. `workflow_dispatch` with a bump choice covers manual/off-cycle releases; a `release` concurrency group serializes racing merges.

### Notes
- Manual `git tag` pushes no longer trigger anything — use Actions → Release → Run workflow instead.
- First post-merge release will be v0.2.0 (this PR's own merge is `chore:` → …actually patch → v0.1.1; the first `feat:` merge after lands v0.2.0).

---

## [PR #85] feat: YouTube account — OAuth + Subs feed + Playlists/Liked + channel drill-in
**Branch:** `feat/youtube-account` → master
**Date:** 2026-07-05

### Context
Batch B of the accounts roadmap. YouTube was public-data only (API key: search/browse/embed). This adds Google sign-in and the personal surfaces the Data API actually exposes — subscriptions, playlists, liked videos — plus "click a channel → see its uploads" everywhere. (No watch history / home-feed recs: Google doesn't expose them; Watch Later API access was killed in 2016.)

### Added
- **Google OAuth (server)** — mirror of the Twitch flow: `/api/youtube/auth-url | callback | auth-status | logout`, auth-code grant with `access_type=offline&prompt=consent` (guarantees a refresh_token), scope `youtube.readonly`, `UserTokenStore('youtube_tokens.json')` (Google doesn't rotate refresh tokens). New credentials `YOUTUBE_CLIENT_ID`/`YOUTUBE_CLIENT_SECRET` (safeStorage + `_BUILTIN` bake + Settings → Developer rows). Guarded `youtube:open-auth` IPC (accounts.google.com only).
- **Subs feed** — `/api/youtube/subscriptions-feed`: subscriptions (≤100 channels) → uploads playlists (batched channels.list) → newest 5 per channel (concurrency 8, per-channel failures skipped) → merged newest-first (60). Quota ≈ N+3 units per cold refresh, 45-min cache.
- **Playlists + Liked** — `/api/youtube/my-playlists` + `/playlist-videos?playlistId=` (15-min caches); `/liked` via `videos.list?myRating=like` (the supported path — playlistItems on `LL` is dead).
- **Channel drill-in** — `/api/youtube/channel-videos?channelId=`: uploads playlist resolved properly, newest 30, 30-min cache. Public data: works with the plain API key, falls back to the user token when only OAuth is configured.
- **Embed framework: folders** — `EmbedSearchWidget` grows a generic drillable layer: `EmbedFolder`, `kind:'folders'` browse tabs (`useFolders`), `useFolderItems`, `FolderRow`, back-header view, and channel-clickable row subtitles (`EmbedItem.channel`, stop-propagation span). Optional hooks resolve to stable no-op hooks so hook order is preserved; Twitch is untouched.
- **Widget** — tabs now `Subs · Playlists · Liked · Trending · Music · Gaming` + Connect/disconnect header (Twitch pattern, 15s auth poll). `channelId` added to `YoutubeVideo` and populated by every mapper (search, browse, playlistItems via `videoOwnerChannel*`), so any row's channel name opens that channel's uploads.

### Fixed
- **Build-time key baking never worked** (pre-existing, found packaging this branch): `cred()` reads `process.env[key + '_BUILTIN']` *dynamically*, but esbuild `define` only rewrites *static* member expressions — so every `<KEY>_BUILTIN` define since the feature shipped was dead code and no packaged build ever carried baked keys (unnoticed: dev loads `.env`, and the only static `_BUILTIN` refs — the startup key list — got constant-folded). Rework: `build.mjs` injects ONE static define, a JSON blob replacing `process.env.BUILTINS_JSON` in `lib/env.ts`; `cred()` falls back to the parsed map; `/api/credentials/builtin` reads `builtinKeys()`. Verified: the bundled server with a **zero env** serves the correct Google auth-url and reports all 9 baked keys.
- **Turbo cache poisoning** (`turbo.json`): build outputs now include `*.tsbuildinfo` alongside `dist/**` — restoring dist without the matching incremental state makes the next tsc no-op-emit ("up to date") and turbo then caches that stale dist under the new input hash, corrupting every downstream typecheck until caches are hand-nuked. Hit while merging master into this branch.

### Notes
- Verified live: auth-url builds the correct Google URL; unauthed personal endpoints return clean 401s; `channel-videos` returned 30 real uploads via API key; UI: all 6 tabs render, Connect shows signed-out, channel-click on a Trending row opened the channel's uploads with working back navigation. **OAuth round-trip needs Nish's Google account** — left for manual testing before merge.
- Signed-out account tabs show "Connect your Google account to see this" — everything public keeps working with just the API key.
---

## [PR #84] chore: CI + tag-triggered releases + in-app download link
**Branch:** `chore/release-ci` → master
**Date:** 2026-07-05

### Context
The repo had zero CI, and the Settings → About update check polls `releases/latest` on a repo that never had a release — it could only ever say "No releases yet". This wires the publishing side and improves the check's payoff.

### Added
- **`.github/workflows/ci.yml`** — every PR/push to master runs `pnpm typecheck` + `lint` + full `turbo build` on ubuntu (pnpm from `packageManager`, Node 22, frozen lockfile).
- **`.github/workflows/release.yml`** — pushing a `v*` tag builds unsigned installers on a 2-OS matrix (macos-14 → arm64 DMG, windows-latest → NSIS EXE) via the existing `pnpm package` script and attaches both to a GitHub Release (`softprops/action-gh-release`, auto release notes). Both matrix jobs target the same tag → one release, two assets.
- **Direct download button** — `UpdateCheckData` gains `assetUrl`/`assetName`; `updates.ts` picks this platform's installer from the release assets (mac: prefer the current arch's `.dmg`; win: the `.exe`). Settings → About shows **Download vX.Y.Z (DMG/EXE)** next to the release-page link when an update exists.

### Notes
- **CI builds bake NO API keys**: `_BUILTIN` values come from the local `.env` at package time, and CI has none. CI-built installers work by entering keys once in Settings → Developer (safeStorage). Locally-built (`pnpm package`) installers keep baking from `.env` as before.
- Builds stay **unsigned** (`CSC_IDENTITY_AUTO_DISCOVERY=false` already in the package script) — macOS Gatekeeper needs right-click → Open on first launch. In-app auto-install (electron-updater) deliberately out of scope until code signing exists.
- Release flow: `git tag v0.2.0 && git push origin v0.2.0` → ~10 min → release with both installers → the in-app check lights up (24h memo per check).

---

## [PR #83] feat: Twitch followed-all + go-live alerts, Spotify ♥ + Recently Played
**Branch:** `feat/twitch-spotify-extras` → master
**Date:** 2026-07-05

### Context
Quick wins on the two already-connected accounts (Batch A of the accounts roadmap): Twitch user OAuth existed but only surfaced live channels; Spotify had playback/playlists but no way to like a track or see history.

### Added
- **Twitch — All tab**: the widget's browse strip is now `Live | All`. New `/api/twitch/followed-all` merges `channels/followed` (full follow list, ≤100) + `users` (profile avatars, batched) + the existing 60s live cache → every followed channel, live first (with game/title), then offline alphabetical. Follow/avatar set cached 5 min (`followsCache`), merged page 60s; both cleared on connect/logout. `/followed` refactored to share `fetchFollowedLive()`.
- **Twitch — go-live notifications**: new headless `TwitchLiveNotifier` (WeatherAlertNotifier pattern) diffs the live set from the same 60s `/followed` query the widget uses (shared query key → deduped) and fires chime + toast + native notification for channels that GO live. Seeds silently on first payload (already-live at launch = ambient, not news); a channel that goes offline re-notifies on its next live. Settings → App → Twitch: **Go-live alerts** toggle (`twitchLiveNotify`, default on; no-op unless connected).
- **Spotify — ♥ on now-playing**: heart in the action row saves/unsaves the current track (`/track-saved` + `/save-track` → `me/tracks`), optimistic toggle, invalidates Liked Songs list + count. Hidden for podcast episodes and when the saved-check 403s (see scope note).
- **Spotify — Recently Played**: synthetic playlist (History icon) pinned after Liked Songs; `/playlist-tracks?playlistId=recently-played` maps `me/player/recently-played` (50 events, deduped by track, newest first). No playable Spotify context exists for history, so its `uri` is `''` — rows play as bare tracks and whole-list Play/Shuffle buttons are hidden (row + header guards).

### Changed
- **Spotify scopes** now include `user-library-modify` + `user-read-recently-played`. ⚠️ **Existing tokens don't gain scopes** — the new endpoints 403 with "Disconnect → Connect to grant the new permission" until you re-consent (once, per machine). Everything pre-existing keeps working on old tokens.

### Notes
- Verified against live data: `/followed-all` → 37 channels (3 live-first, avatars resolved); All tab renders the full list; Settings toggle present (default on); unauthenticated Spotify endpoints return clean 401/400s.
- The notifier polls `/followed` only while the toggle is on AND Twitch is connected; `twitch-auth` status polling (15s, localhost) runs regardless — negligible.
---

---

## [PR #82] fix: packaged-app fixes — missing @dash/shared, circular recharts chunk, radar CSP
**Branch:** `fix/package-missing-shared-module` → master
**Date:** 2026-07-05

### Context
Three prod-only defects surfaced while testing the packaged DMG (dev mode masked all three — no bundling in dev, and the dev renderer is served over `http://localhost` rather than `file://`).

1. **Main process** crashed on launch with `Cannot find module '@dash/shared'` (require stack: `credentials.js` → `server/spawn.js` → `index.js`). `apps/main` is compiled with plain `tsc` (no bundler), so **type-only** imports from `@dash/shared` are erased but **value** imports survive as a runtime `require('@dash/shared')`. PR #63 flipped `credentials.ts` from `import type { CredentialKey }` to `import { CREDENTIAL_KEYS }` — the first value import — but the workspace package was never shipped into the packaged app.
2. **Renderer** white-screened with `Cannot read properties of undefined (reading '__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED')` at `recharts-*.js`. The `manualChunks` config split `recharts` and `react`/`react-dom` into separate chunks, producing a `recharts ↔ vendor` **circular chunk** (Rollup warned about it). Under `file://` the circular init order left React uninitialized when recharts' top-level code reached into React internals → the whole app failed to mount.
3. **Weather radar** refused to frame: `Refused to frame 'https://www.rainviewer.com/' because an ancestor violates … frame-ancestors *`. `frame-ancestors` validates the entire ancestor chain; the localhost embed proxy fixes the immediate parent, but the top-level renderer is `file://` and `*` matches only network schemes, so RainViewer blocks the frame.

### Fixed
- **`electron-builder.yml`** — ship the compiled `@dash/shared` into the packaged app under `node_modules/@dash/shared` (its `dist/` + `package.json`, whose `main` points at `dist/index.js`). Node module resolution walks up from `app/dist/*.js` to `app/node_modules/@dash/shared`, so the runtime `require('@dash/shared')` now resolves. Verified: packaged app launches without the main-process error dialog; `CREDENTIAL_KEYS` loads (8 keys).
- **`apps/renderer/vite.config.ts`** — replace the object-form `manualChunks` with a function that keeps **all** of `node_modules` in one `vendor` chunk (only `react-grid-layout`/`react-resizable` split off, which depend on vendor one-directionally). React and recharts now co-locate, so Rollup orders their init topologically. The "Circular chunk" build warning is gone. Verified against a `vite preview` of the built bundle: full dashboard renders (incl. the recharts-backed Stocks widget), importing the vendor chunk — running recharts' exact previously-throwing init line — raises zero errors.
- **`apps/main/src/index.ts`** — extend the existing `onHeadersReceived` CSP strip (already applied to `player.twitch.tv` for the same reason) to also cover `*://www.rainviewer.com/*`, removing the `frame-ancestors` header from the framed radar document so it loads under `file://`. Scoped to the map document host only — RainViewer's tile CDNs are untouched.

### Notes
- The server (`packages/server`) is esbuild-bundled with all deps inlined, so it was never affected by the module/chunk bugs. Only the tsc-compiled main process can leak a bare workspace `require`; `credentials.js` is currently its sole runtime importer of `@dash/shared`.
- Trade-off: `vendor` is now a single ~780 kB (gzip ~225 kB) chunk instead of three. Fine for a desktop app loaded from local disk; the win is a correct init order over marginally smaller parallel chunks.
- The radar CSP strip only runs inside Electron's session, so it can't be exercised by a browser-based preview — it mirrors the proven Twitch fix exactly. Radar already worked in `pnpm dev` (renderer is `http://localhost:5173`).
---

## [PR #81] feat: launcher groups + icons
**Branch:** `feat/launcher-groups-icons` → master
**Date:** 2026-07-05

### Context
Third post-slate batch. Launcher items were a flat lucide-icon grid; now they group into named folders with launch-all, and get real icons — all without ever letting a target (path/URL) or even a hostname cross the IPC bridge.

### Added
- **Groups**: `launcher.json` v2 (`{ version: 2, groups, items }`) with a pure exported `migrateLauncherFile()` — v1 flat arrays wrap one-way on first mutation, dangling group refs drop, garbage → empty. New IPC: `launcher:add-group / rename-group / remove-group / assign-group / launch-group / refresh-icons`. Deleting a group ungroups members (items never deleted); launch-all runs sequentially main-side with a 100ms stagger so apps don't fight over focus.
- **Icons, resolved main-side only**: apps via `app.getFileIcon(…, { size: 'normal' })` (32px; win32 `.lnk` resolves `shell.readShortcutLink().target` for the icon source while launching keeps the `.lnk` for args/cwd); URLs via google s2 favicon fetched with `net.fetch` + **3s AbortSignal timeout** (offline add must not hang the IPC) + content-type/64KB checks, inlined as a data: URI. `toData()` stays the single sanitizer: icon bytes pass, `target` never — a favicon *URL* would leak the hostname. The migration validator rejects any non-`data:` icon on disk. "Icons" refresh button in the edit modal doubles as the backfill for v1-migrated items.
- **Widget**: ungrouped grid first, then per-group sections — header with collapse chevron, member count, hover launch-all. Collapse state persists (`dashboard-launcher-ui`, `partialize` keeps `editing` ephemeral). `<img>` data-URI icons with the lucide Globe/AppWindow fallback.
- **Edit modal**: per-item group `<select>`, group list with double-click rename + delete ("items are kept"), "New group…" input. Flat reorder unchanged — group membership is a property, within-group order = flat order filtered.

### Changed
- `launcher:get-items` now returns `LauncherStateData { groups, items }` (internal version-locked contract; preload/renderer updated in the same commit).
- `Titlebar` temp read hardened to `data?.current?.temp` — with the weather query now shared by the Batch B notifier, a malformed cached payload must not unmount the shell.

### Notes
- `launcher.json` grows ~1–4KB per icon and is main-side — icons/groups don't ride the settings backup (pre-existing limitation, now more visible).
- `app.getFileIcon`, `.lnk` resolution, the native add-app dialog, and the favicon fetch only run in a real Electron main process — on-device items. Verified in-sandbox: 5/5 migration unit tests (electron stubbed), 14/14 renderer smokes (grouped render, collapse persistence across reload, launch/launch-all by id, data-URI icons + fallback, all modal flows).

---

## [PR #80] feat: weather alert push + hourly precip bars
**Branch:** `feat/weather-push-precip` → master
**Date:** 2026-07-05

### Context
Second post-slate batch. NWS severe-weather alerts were fetched and displayed passively in the widget banner; now NEW alerts push through the `fireAlert` path (chime + toast + native notification). Plus the hourly strip gets an always-present precipitation bar per hour.

### Added
- `WeatherAlert.id` (shared type) — NWS `properties.id` kept server-side, with an FNV-1a content-hash fallback (`nws-<hash>`) when NWS omits it, so the renderer's new-alert dedupe always has a stable key. Alerts fetch stays fail-soft.
- `components/WeatherAlertNotifier.tsx` — headless, in App, deliberately separate from `AlertsEvaluator` (seen-set model + settings gate, not user rules). Module-level `seenIds` (cap 300, insertion-order prune) + `seededZips`: a zip's **first payload seeds silently** — pre-existing alerts at launch, or on first visit to a newly cycled zip, are ambient state, not news. Id-less alerts from a warm pre-upgrade cache dedupe via an `event|headline` fallback key. Observes the same weather query as the widget (deduped); `off` forces no polling.
- Setting **Weather → Alert push**: `off / severe-only / all`, default severe-only (Extreme|Severe, matching the widget banner's threshold). No persist version bump needed — new keys shallow-merge.
- Hourly strip: constant-height vertical precip track per hour (`h-6 w-1`, blue fill at `precipChance%`), mirroring the 5-day bar idiom. The conditional `>20%` text is gone (it caused column-height jitter); the exact number moved to the column tooltip.

### Notes
- Server NWS parse verified by review only (api.weather.gov is proxy-blocked in the sandbox); renderer covered by fixtures including the id-less shape. On-device: needs a real active alert (or `all` mode + a minor advisory) to see a live push.
- Verified headless (11/11): silent seed, new-severe fires once with event/headline, seen-id no-refire, minor suppressed in severe-only, id-less fallback fires once then dedupes, 12 tracks with fill heights matching fixture, shell survives malformed payloads.

---

## [PR #79] feat: unified alerts engine
**Branch:** `feat/alerts-engine` → master
**Date:** 2026-07-05

### Context
First of three post-slate batches Nish picked from the widget-improvement brainstorm. User-defined alert rules ("AAPL above $250", "BTC moves ±5% in 24h", "CPU >90% for 5 min") evaluated against the data the widgets already poll, firing through the existing `fireAlert` path (chime + toast + native notification). Renderer-only — no server or IPC changes.

### Added
- `store/alertsStore.ts` — persisted (`dashboard-alerts`, rides the backup/auto-export via the `dashboard-*` prefix) discriminated-union rules: `stock-price` above/below, `crypto-price` above/below, `crypto-change` (|24h| ≥ N%), `cpu-sustained` (>N% for M min); per-rule cooldown (default 30 min). `describeRule()` powers the settings rows, palette titles, and alert titles.
- `lib/alertEval.ts` — pure edge-triggered state machine (in-memory, deliberately not persisted): first evaluable sample **seeds silently** (no launch-time fires), `armed` → fire on false→true (cooldown-suppressed fires are dropped, not queued) → `held` → re-arm when false again. `undefined` conditions (symbol missing, malformed payload) cause **no transition** — missing data is never treated as false, and malformed payloads degrade instead of crashing the shell (guarded `Array.isArray`/`typeof` checks; caught by smoke testing). CPU-sustained uses wall-clock tracking with a 60s **gap rule**: a sampling gap (sleep, hidden, server restart) restarts the run rather than firing spuriously on return.
- `components/AlertsEvaluator.tsx` — headless, mounted in App. Observes the *same* queries the widgets use (identical keys → TanStack dedupes); each observer is enabled only while a rule of its kind exists, so **zero rules of a kind forces zero polling** (verified: 0 `/api/hardware` requests with no CPU rule; ~1/s with one).
- `useAlertGatedInterval()` in `hooks/useGatedInterval.ts` — unlike the widget gate, a hidden window **slows polling ×4 instead of stopping it**: alerts are for when the dashboard is minimized/in the tray, where the native notification is the payoff. Consequence: an enabled CPU rule keeps `/api/hardware` polling at 4s while hidden.
- Settings → **Alerts** tab (third tab): rule list (enable toggle, summary, hover-delete, amber "not in watchlist — won't fire" note for stranded stock rules) + add-rule form (kind select → per-kind fields + cooldown).
- `components/settings/controls.tsx` — `ToggleRow`/`SegmentedRow` extracted from SettingsModal for reuse by panels in other files.
- Palette group **Alerts**: per-rule enable/disable + "Open alert settings" (opens Settings directly on the Alerts tab via new `overlayStore.openSettings(tab)`).

### Changed
- `useStocks`/`useCrypto` accept `(enabled, interval?)`; `useHardware` splits out `useHardwareQuery(enabled, interval?)` (widget wrapper unchanged — history + battery feed intact).
- Stock-rule form auto-adds the ticker to the Stocks watchlist on save — rules only evaluate watchlist symbols, so an off-watchlist rule would silently never fire. Crypto rules select from the crypto watchlist only (free-text CoinGecko ids are a typo trap).

### Notes
- AudioContext gesture policy: the chime may be silent before the first post-launch interaction; the toast + native notification still land.
- Verified headless (Playwright + fake clock): gating on/off, silent seed, exactly-once edge fire, held-no-refire, cooldown suppression, post-cooldown re-fire, CPU sustained + dip-reset, palette toggle, add-rule round-trip (18/18).

---

## [PR #78] feat: command palette (Ctrl/Cmd+K · double-Shift)
**Branch:** `feat/command-palette` → master
**Date:** 2026-07-05

### Context
Feature-slate batch 15 (the finale) — the Spotlight/IntelliJ-style palette Nish asked for. Deliberately last so its actions cover everything the previous 14 batches added. In-app only per scope (no global OS shortcut — that's the tray hotkey's job).

### Added
- `lib/fuzzy.ts` — dependency-free subsequence scorer (consecutive-run + word-start bonuses, light length normalization) so `mkt` ranks *Apply preset: Markets* first.
- `lib/commandRegistry.ts` — `PaletteAction { id, title, group, keywords?, run }` + `registerActionSource()`. Sources are re-evaluated on every palette open, so titles reflect live state (`Hide` vs `Show widget: X`); they call `useXStore.getState()` imperatively and are wired by a side-effect import in `main.tsx` — no import cycles.
- `lib/paletteActions.ts` — built-in sources: apply preset/saved layout, show/hide every widget, all themes + saved custom themes, Spotify transport (play/pause/next/prev via the local API, toast on failure), quick timers (5/10/25 min — added *and started*), Open Settings, low-power mode switch.
- `components/CommandPalette.tsx` — overlay on **Ctrl/Cmd+K** or **double-Shift** (<300 ms; any other key between the two Shifts breaks the chord, so Shift+letter typing never triggers it). Arrows/Enter/Esc, mouse hover tracks selection, section headers, footer hint. **Recents** (MRU, cap 8, localStorage) float on an empty query under a "Recent" header.
- `store/overlayStore.ts` — `settingsOpen` lifted out of Titlebar local state (the palette needs to open Settings) + `paletteOpen`.

### Notes
- Verified headless end-to-end: Ctrl+K opens; `mkt` → *Apply preset: Markets* top hit; Enter applies it (activePreset flips, palette closes); double-Shift reopens with Markets under "Recent"; "open settings" opens the Settings modal. No console/page errors.

---

## [PR #77] feat: QoL — About/update check, synced-folder auto-export, server logs
**Branch:** `feat/qol-updates-logs` → master
**Date:** 2026-07-05

### Context
Feature-slate batch 14 — the remaining QoL trio Nish picked: update check, auto-export to a synced folder, log viewer + restart button.

### Added
- **About + update check** (Settings → App): app version via `app:get-version`; "Check for updates" hits GitHub `releases/latest` main-side (`app:check-updates`) with a 24h memo. No releases yet → friendly "No releases yet / development build" message; keyless 404 on a private repo → hint to add a token. Optional **`GITHUB_TOKEN`** credential (Settings → Developer, fine-grained read-only; deliberately no `_BUILTIN` bake). When an update exists the result is a clickable release-page link.
- **Auto-export**: `buildBackupPayload()` split out of `lib/backup.ts` (manual Export now shares it); new `lib/autoExport.ts` subscribes every persisted zustand store, debounces 2s, and sends the secret-free payload over `backup:write` — the main process **atomically** (tmp+rename, JSON-validated, 5 MB cap) writes `nishboard-settings.json` into the folder chosen via `backup:choose-folder` (a native directory picker; path persisted in main `prefs.json` as `backupDir`). Point it at a Drive-for-Desktop/OneDrive/Dropbox folder and the OS client does the syncing. Settings → Backup gains the Auto-export row (choose/change/disable + current path).
- **Server logs**: `spawn.ts` tees the Fastify child's stdout/stderr to `userData/logs/server.log` (5 MB cap, one rotation to `server.log.1`, spawn markers, best-effort — logging failures never block the server). Settings → Developer gains **Open logs folder** (`logs:open-folder`) and **Restart server** (`server:restart` — resolves when healthy, then emits the existing `server:restarted` push so all queries refetch).

### Notes
- `AppPrefsData` gains `backupDir: string | null`; six new IPC channels, all with typed wrappers.
- Verified headless (mocked bridge): About shows version + "No releases yet" result, folder choose displays the path, a settings change produced the debounced `backup:write` with a valid payload, logs/restart buttons call through, GITHUB_TOKEN row renders in Developer. Log tee + real GitHub check + native folder picker are main-process — on-device pass.

---

## [PR #76] feat: tray icon, close-to-tray, global show/hide hotkey
**Branch:** `feat/tray-lifecycle` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 13 (QoL): keep the ambient dashboard reachable without keeping its window in the way.

### Added
- **Tray icon** (generated 16×16 four-square glyph, macOS template image): Show/Hide, **Spotify Play/Pause** (main-side `fetch` against localhost — works with the window hidden; silent no-op when not authenticated), **Restart server** (pushes `server:restarted` → renderer invalidates all queries), Quit. Single-click toggles the window on Windows/Linux.
- **Main-side prefs** (`userData/prefs.json`, read pre-renderer — that's why it's not localStorage): `closeAction: 'quit' | 'tray'` and `globalHotkey: boolean`, exposed via `prefs:get`/`prefs:set` IPC. Settings → App gains a **System** section (Close button: Quit / Hide to tray; hotkey toggle) that only renders inside Electron.
- **Close-to-tray**: `mainWindow.on('close')` intercepts when the pref says tray and it isn't a real quit; `before-quit` sets the `quitting` flag, unregisters shortcuts, destroys the tray, stops the server. The titlebar X (`app:close`) now closes the window instead of `app.quit()` so it follows the pref.
- **Global hotkey** `Ctrl/Cmd+Shift+D` (off by default; setting-gated): toggles show/hide from anywhere; registration re-syncs on every prefs change and unregisters on quit.

### Notes
- Verified headless (mocked bridge): System section renders, both prefs round-trip through `prefs:set`, and firing `server:restarted` triggered an immediate burst of 16 API refetches. Tray/hotkey/close-intercept are main-process — need an on-device pass (especially: Quit from tray stops the server exactly once).

---

## [PR #75] feat: clipboard history widget (text-only, in-memory, gated poller)
**Branch:** `feat/clipboard-history` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 12. Scope per Nish's call: text only, never persisted.

### Added
- `apps/main/src/clipboardHistory.ts` — 1s `clipboard.readText()` poller that runs **only while the widget is mounted and unpaused** (`clipboard:set-enabled` gates it; unmount/hide stops capture). Dedupes consecutive reads, caps 50 entries and 10k chars/entry, lives purely in module memory — nothing ever touches disk. Copying an entry pre-sets the dedupe marker so our own write isn't re-captured.
- IPC: `clipboard:get-history/copy/clear/set-enabled` + `clipboard:changed` push (sent to the subscribing window), typed `ElectronAPI.clipboardHistory` wrappers with an unsubscribe-returning `onChanged`.
- **Clipboard widget** (`WidgetId 'clipboard'`): live-filter search, click-to-copy rows (relative timestamps, 2-line clamp) with a success toast, header actions for pause/resume (with a "paused" badge) and clear. Browser build shows a placeholder.

### Notes
- Verified headless with a mocked bridge: rows/filter/copy-by-id/toast, pause drives `setEnabled(false)`, clear empties via the push event. The real Electron `clipboard` poller needs an on-device look.

---

## [PR #74] feat: quick launcher widget (apps + links, paths never cross the bridge)
**Branch:** `feat/quick-launcher` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 11: a shortcuts tile for apps and links, designed so the renderer never sees a filesystem path.

### Added
- `apps/main/src/launcher.ts` — items persist in `userData/launcher.json` as `{ id, label, kind, target }`; the renderer only ever receives sanitized `LauncherItemData` (`id`/`label`/`kind`) and launches **by id**. `shell.openPath`/`openExternal` happen main-side; URLs are validated `http(s)` at add time and re-validated at launch (the JSON on disk is user-editable).
- Seven typed IPC channels (`launcher:get-items/add-app/add-url/remove-item/rename-item/reorder/launch`) with `ElectronAPI.launcher` wrappers. `launcher:add-app` opens the native file dialog **in the main process** (platform filters: `.exe/.lnk/.bat/.cmd` on Windows, `.app` from /Applications on macOS).
- **Launcher widget** (`WidgetId 'launcher'`): auto-fill icon grid (app/globe icons + labels), click to launch; pencil header action opens the edit modal — Add app… (native dialog), label+URL adder, double-click rename, hover up/down reorder, remove. Browser (non-Electron) build shows a friendly placeholder.

### Notes
- Verified headless with a mocked `window.electron.launcher` bridge: grid renders, click launches by id, URL add/rename/reorder round-trip. Electron can't run in this sandbox — the native dialog + real `shell.openPath` need one on-device try.

---

## [PR #73] feat: twitch — user OAuth + Following tab (shared user-token store)
**Branch:** `feat/twitch-user-oauth` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 10: followed-live channels need user consent — an authorization-code OAuth flow (the client secret lives server-side; no PKCE needed), plus a shared token store so Spotify and Twitch don't duplicate refresh logic.

### Added
- `packages/server/src/lib/userTokenStore.ts` — file-backed (`~/.dash/<service>_tokens.json`) store with **single-flight refresh** (both services rotate refresh tokens; parallel refreshes race and can persist a dead pair) and **clear-on-dead-refresh** (auth-status flips to disconnected instead of looping errors). Supports service `meta` (Twitch persists `userId`).
- Twitch user OAuth: `GET /auth-url` (state + 10-min expiry), `GET /callback` (code exchange → `/helix/users` once for the user id → store), `GET /auth-status`, `POST /logout`, and `GET /followed` (`/helix/streams/followed`, 60s cache, 401 when not connected — an expected state, not an error).
- `twitch:open-auth` IPC channel (main-process guard: only `https://id.twitch.tv/` URLs open) + typed `openTwitchAuth` wrapper.
- Twitch widget gains a **Following** browse tab (via #72's adapter extension): purple **Connect** button in the tab strip when signed out (with a hint row), live followed channels with game names when signed in, small disconnect button. Auth status polls every 15s (gated) so the widget flips over automatically after the browser OAuth round-trip.

### Changed
- `spotify.ts` refactored onto `UserTokenStore` — behavior identical (same file path, same single-flight + clear semantics, formerly inline).
- `EmbedSearchState` gains optional `hint` (browse body copy when there's nothing to fetch yet).

### Notes
- **Nish action required before this works**: register `http://localhost:7432/api/twitch/callback` as an OAuth redirect URL for the app in the Twitch dev console.
- Verified: auth-url construction (exact params/scope/redirect on a scratch server with test creds), callback rejects bad state (400), `/followed` 401 when unauthenticated, Spotify auth-status/now-playing regression unchanged; widget UI in both auth states via fixtures (Connect + hint signed out; followed rows + disconnect signed in). The full browser OAuth round-trip needs real Twitch creds — on-device test.

---

## [PR #72] feat: youtube — cheap browse tabs (Trending / Music / Gaming)
**Branch:** `feat/youtube-browse` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 9. The YouTube widget's home was an empty hero + search button; each search costs 100 of the 10k/day quota units. Browse gives it a home feed at 1 unit per fetch.

### Added
- `GET /api/youtube/browse?category=trending|music|gaming` — `videos.list` `chart=mostPopular` (regionCode US; categoryId 10 = Music, 20 = Gaming). **1 quota unit per call vs 100 per search**; 45-min server cache per category (worst case ~96 units/day for all three tabs). Never touches the daily search budget.
- `EmbedServiceAdapter.browse?` extension: `{ tabs, useBrowse(tabId, enabled), HomeHeader? }`. `EmbedSearchWidget` renders a browse home (tab strip + the existing `ResultRow`s + a search icon) instead of the hero when the adapter has `browse` and the tile is ≥120px tall; short tiles keep the hero. Tabs fetch lazily — only the selected tab ever hits the API.
- YouTube adapter wires Trending/Music/Gaming. (`HomeHeader` is groundwork for batch 10's Twitch "Connect" button.)

### Notes
- Verified headless with fixture-intercepted `/browse`: trending rows on mount, per-tab lazy fetch (music never requested until clicked), rows play into the embed, search bar reachable from the strip.

---

## [PR #71] feat: crypto widget (CoinGecko watchlist + 7d sparklines)
**Branch:** `feat/crypto-widget` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 8: a crypto price widget in the stocks-widget mold.

### Added
- `GET /api/crypto?ids=` — CoinGecko `/coins/markets` with `sparkline=true`: price, 24h change, and the 7-day line in **one call**. 4-min `TtlCache` under the 5-min renderer poll; ids validated (`[a-z0-9-]`, max 25); watchlist order preserved; 7d hourly sparkline downsampled 168→42 points. 429 is remapped to a friendly "rate limit — resumes in a minute" message.
- `COINGECKO_API_KEY` credential (optional): full plumbing — `CREDENTIAL_KEYS`/`DEFS` (Settings → Developer, with a demo-tier hint), `build.mjs` `_BUILTIN` define, `/api/credentials/builtin` list. Sent as `x-cg-demo-api-key`; keyless works but is throttled (demo tier: 30 req/min, 10k/month).
- **Crypto widget**: 2-col coin cards (icon, name, 24h change, price with sub-dollar precision, 7d sparkline colored by direction), pencil header action → watchlist modal (CoinGecko coin *ids*, e.g. `bitcoin`), refresh action, skeleton/error/empty states. Default watchlist: bitcoin, ethereum, solana, dogecoin.
- Registered as `WidgetId 'crypto'` — `autoFillLayout` slots it in existing custom layouts automatically; presets place it via the bottom-row fallback.

### Notes
- CoinGecko is blocked by the sandbox proxy — UI verified with fixture-intercepted responses (cards, DOGE `$0.0842` precision, ±change colors, watchlist add normalizing "Chainlink Token" → `chainlink-token`); the route's upstream error path returns cleanly. Worth one live on-device look.
- CLAUDE.md widget table gains the Crypto row.

---

## [PR #70] feat: notes — multiple notes with tabs
**Branch:** `feat/notes-tabs` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 7: the single markdown scratchpad becomes a multi-note widget.

### Added
- `notesStore` v1: `{ notes: [{ id, title, content }], activeId }` with zustand persist `migrate` — a v0 `{ text }` scratchpad becomes one "Notes" tab, content intact.
- Tab strip: click to switch, `+` to add, double-click to rename inline (Enter/blur commits, Esc cancels), X on the active tab with a two-step confirm (arms for 2.5s, second click deletes). Deleting the last note resets to a fresh empty one.
- The textarea remounts per note (`key={id}`) so undo history and selection don't leak across tabs.

### Notes
- Verified headless: seeded v0 payload migrates (old text lands in the first tab), add/rename/two-step delete round-trip, localStorage ends at `version: 1`.

---

## [PR #69] feat: stocks — holiday-aware market calendar + open/close countdown
**Branch:** `feat/stocks-calendar` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 6. The session badge was a hardcoded ET-hours heuristic — wrong on market holidays and early closes.

### Added
- `GET /api/stocks/calendar` — Alpaca `/v2/calendar` (**trading** host, not the data host; paper-only keys 401/403 on live, so live→paper fallback with the working host remembered for the process). Day list cached 12h; `isOpen`/`nextOpen`/`nextClose` computed per request. ET↔UTC conversion is DST-safe via `Intl` `longOffset` (no timezone lib).
- Stocks badge is now a countdown: `Market Closed · opens in 2h 14m` / `Market Open · closes in 3h 5m`, ticking on a 30s interval. Early closes and holidays come straight from the calendar.

### Notes
- The Intl heuristic stays as the badge fallback when the calendar query has no data (missing keys / upstream error — the query fails silently) and still drives the pre-market/after-hours dot colors, which the calendar doesn't model.
- Countdown needed its own tick: `useMarketSession`'s 60s setState bails out when the label is unchanged, so it can't drive re-renders.
- Verified headless with fixture-intercepted `/calendar` (both states); ET offset math checked for EDT (July → -04:00) and EST (Jan → -05:00). Real Alpaca calendar needs keys + network — on-device sanity check worthwhile.

---

## [PR #68] feat: hardware — top-processes panel (lazy, CPU/RAM sort)
**Branch:** `feat/hardware-processes` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 5: top processes in the hardware monitor, behind a toggle so the expensive sampling never runs unasked.

### Added
- `GET /api/hardware/processes` — `si.processes()` grouped by process name (summed CPU%/RSS, `×n` instance count, Task-Manager style), returning the union of top-20-by-CPU and top-20-by-RAM so the renderer can flip sort keys without a round-trip. 4.5s `SimpleCache` against the 5s renderer poll.
- Hardware widget: new `ListTree` header action opens a **Top processes** card with a CPU/RAM sort toggle, 12 rows, `name ×count · cpu% · MB/GB`. The panel component mounts only while open — mounting starts the 5s poll (gated by low-power/hidden like everything else), unmounting stops it.

### Notes
- **Windows**: `si.processes()` shells into PowerShell CIM (hundreds of ms — hence cache + lazy-only polling), and CPU% is delta-based so the very first sample shows 0.0% for every process; it fills in from the second poll.
- Verified headless: 0 `/processes` requests while closed (before open and again after close, 6s windows), polling only while the panel is mounted, grouped rows render (`chrome ×7 · 722 MB`), sort toggle flips ordering client-side.

---

## [PR #67] feat: weather+ — AQI, pollen, sun times, radar, multi-location
**Branch:** `feat/weather-plus` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 4: the four weather upgrades Nish picked (AQI + pollen, sunrise/sunset, lazy radar view, multiple locations).

### Added
- **Air quality**: server fetches Open-Meteo's separate air-quality host (`us_aqi` + six pollen types) in parallel with the forecast, fail-soft like alerts — `WeatherData.airQuality?` is simply absent on failure. Widget shows a color-coded `AQI n · label` chip (EPA breakpoints).
- **Pollen**: requested everywhere but CAMS covers Europe only — the row (Tree/Grass/Weed gr/m³, tree = max of alder/birch/olive, weed = max of mugwort/ragweed) renders only when at least one type is non-null, so US locations never show an empty row.
- **Sunrise/sunset**: added to the existing `daily=` param (same API call); today's times render next to "Feels like" with `hourFormat` (24h-aware).
- **Radar**: `GET /api/weather/radar-embed?lat=&lon=` serves a minimal page wrapping RainViewer's animated radar (localhost-served per the standing embed pattern; vendor swappable server-side). Toggled by a new radar header action; the iframe mounts only while open — zero cost until used.
- **Multi-location**: `weatherZips: string[]` + `weatherZipIdx` replace `weatherZip` (zustand persist `version: 1` + `migrate` converts old installs). Settings takes comma-separated ZIPs (committed on blur/Enter); with >1 the widget shows a `‹ City, ST 1/n ›` cycler. Per-ZIP responses stay separately cached on both sides.

### Changed
- `WeatherLocation` gains `lat`/`lon` (renderer needs them for the radar embed URL).

### Notes
- Verified headless with fixture-intercepted `/api/weather` (real forecast hosts are proxy-blocked in the sandbox): cycler flips New York 1/2 ↔ Chicago 2/2, AQI chip + sun times render, radar iframe mounts on toggle. RainViewer content itself needs real network — worth one on-device look.

---

## [PR #66] feat: poll gate — hidden-window pause + low-power mode
**Branch:** `feat/poll-gate-low-power` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 3. The dashboard polls constantly (hardware every 1s, Spotify every 3s, …) even minimized to nothing — wasted CPU/network and needless API traffic on battery.

### Added
- `useGatedInterval(baseMs)` hook — single gate for every `refetchInterval`: returns `false` while the window is hidden (polling pauses entirely), `base × 4` while low-power is engaged, else the base interval.
- `usePowerStore` (non-persisted): `hidden` from a single module-level `visibilitychange` listener; `onBattery` fed by the hardware poll (`battery != null && !charging`).
- **Settings → App → Power → Low-power mode**: Off / On / Auto. Auto engages only on battery and needs the Hardware widget running for battery telemetry.
- `VisibilityKicker` in App — on hidden→visible, refetches active stale queries immediately, so widgets recover the moment the window returns instead of waiting out their (possibly 15-min) interval.

### Changed
- All polling hooks migrated to the gate: hardware 1s→4s in low power, Spotify now-playing 3s→12s, auth-status 5s→20s, devices 8s→32s, sound 5s→20s, stocks 5m→20m, news 10m→40m, weather 15m→60m.

### Notes
- Hardware history is 60 samples — 1 min of sparkline at base rate, 4 min in low power.
- Verified headless against dev servers: hardware polls measured 6/6s (off) → 1/6s (low power via the Settings UI) → 0/6s (hidden) → immediate kick refetch on return. Local UI ticks (world clock, timers) are untouched — pure JS, and Chromium already throttles hidden timers.

---

## [PR #65] feat: settings — temperature/wind units & 24-hour clock
**Branch:** `feat/settings-units-clock` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 2. Everything was hardcoded to °F/mph/12-hour; these are now app settings.

### Added
- **Settings → App → Units & time**: temperature (°F/°C), wind speed (mph/km/h) segmented pickers and a 24-hour clock toggle. All persist in `useAppSettingsStore` (localStorage) with imperial/12h defaults, so existing installs are unaffected.
- `GET /api/weather` accepts `temp=f|c` and `wind=mph|kmh`, forwarded to Open-Meteo (`temperature_unit`/`windspeed_unit`). Unrecognized values fall back to imperial rather than erroring. The server cache key is now `zip:temp:wind` — cached payloads carry unit-specific numbers.
- `hourFormat(clock24h)` helper in `lib/time.ts` — returns `{ hourCycle: 'h23' }` (never `hour12: false`, which can render midnight as "24") or `{ hour12: true }`, spread into `Intl.DateTimeFormat` options at every wall-clock display site.

### Changed
- `useWeather` puts units in the query key (`['weather', zip, tempUnit, windUnit]`) and query string; the widget's °F, mph and "Feels like" labels follow the setting, and the hourly strip shows "15:00"-style labels in 24h mode.
- 24-hour clock honored by: titlebar clock (AM/PM suffix dropped), world-clock digital view, timer/alarm times, countdown target dates, and the stocks intraday chart tooltip.
- `SettingsModal`: extracted a generic `SegmentedRow` (used by the new unit pickers and the pre-existing Density row).

### Notes
- Analog world clocks are inherently 12-hour; only the digital view changes.
- Sandbox verification covered the client side (clock flip to `16:55` live, weather request carrying `?temp=&wind=`); Open-Meteo's actual unit conversion is a passthrough of documented params.

---

## [PR #64] feat: UI system — skeletons, error/empty states, toasts, widget action rows
**Branch:** `feat/ui-system` → master
**Date:** 2026-07-04

### Context
Feature-slate batch 1 — the shared UI vocabulary every subsequent widget batch builds on: consistent loading/error/empty presentation, an in-app toast channel, a standardized per-widget header action row, and calmer grid animation.

### Added
- **Skeleton loaders** — `components/Skeleton.tsx` (`Skeleton` + `WidgetSkeleton`) with a theme-token shimmer; replaces the per-widget "Loading…" text in Weather, Stocks (grid + detail chart), Sound, News, Hardware, and Spotify's connect check.
- **`ErrorState` / `EmptyState`** — unified error presentation with a working **Retry** button (`queryClient.refetchQueries` scoped to the widget's key) and a matching empty-state component. Weather and Stocks surface the server's message (so the first-run "add keys in Settings → Developer" pointer and the weather ZIP hint reach the UI); Tasks/Timer/Alarm/Countdown/World Clock adopt `EmptyState`.
- **Toast system** — `store/toastStore.ts` + `ToastHost` (bottom-right, max 4, auto-dismiss); `lib/alerts.ts` gains `toast()` and `fireAlert` now does chime + in-app toast + native notification.
- **Widget header action row** — `WidgetShell`'s actions slot is now a hover-revealed row (also visible while focused, for keyboard users); new `HeaderAction` + `RefreshAction` primitives. `DashboardGrid`'s registry becomes `{ Component, Actions? }` per widget: Weather/News/Sound get refresh; Stocks gets pencil (watchlist) + refresh via a new non-persisted `stocksUiStore`; Hardware's sparks/bars toggle + section config move up via `hardwareUiStore` (its redundant in-body header removed); Spotify keeps its disconnect button.
- **Stocks route** — missing Alpaca keys now return a 503 with the Settings pointer, and the widget displays the server's message.

### Changed
- **Grid animation** — RGL's stock transitions are suppressed for ~350ms after mount (`.rgl-no-anim`) so tiles no longer fly in from the corner on launch; newly mounted tiles get an opacity fade-in (transform stays RGL's).

### Notes
- Verified in headless Chromium against the dev server: skeletons, ErrorState + Retry, EmptyStates, the hover-revealed action row, and the stocks first-run pointer all render.
- Pre-existing quirk noticed while testing: RGL's north resize handle overlaps a thin strip of the widget header at its horizontal center — harmless, noted for a future pass.

---

## [PR #63] fix: audit batch — hardening, behavior bugs, dedup refactors, perf, docs
**Branch:** `fix/full-app-audit` → master
**Date:** 2026-07-03

### Context
The complete full-app audit: two command-injection holes and an XSS in the server, Electron lifecycle gaps, four renderer behavior bugs, the systematic copy-paste cleanup (server route plumbing, renderer hooks, YouTube/Twitch unification, Titlebar extraction), perf hot paths, server resource usage, UX polish, docs drift — plus the four decision-gated items (resolved by Nish): stocks stays on its 5-min poll (docs/UI made honest), credentials became write-only, Spotify redirect URI standardized on the registered `127.0.0.1` form, and ESLint adopted for real.

### Fixed
- **mac command injection in `POST /api/sound/device`** — `SwitchAudioSource`/`osascript` ran through a shell with only `"` escaped, so a crafted `deviceId` (`$(…)`, backticks) executed arbitrary commands. All mac sound calls now use `execFile` (no shell); the PowerShell runner also invokes via `execFile`.
- **Windows PowerShell injection in `POST /api/sound/sessions/volume`** — `pid` was interpolated into the generated script without validation (TS `number` is compile-time only). Now enforced by a runtime JSON schema + an integer re-check before interpolation; all four sound mutation routes gained body schemas.
- **Spotify token-refresh race** — concurrent requests near expiry each ran their own refresh; Spotify rotates refresh tokens, so last-write-wins could persist a dead token and force a re-auth. `getValidToken()` now single-flights the refresh (all callers await the same promise).
- **Reflected XSS on `/api/spotify/callback`** — the `error` query param and upstream error text were interpolated raw into the returned HTML (same-origin with the whole localhost API). Now HTML-escaped.
- **Second launch killed the running app's server** — no single-instance lock meant instance 2's prod `killStaleOnPort(7432)` SIGKILLed instance 1's server. Added `requestSingleInstanceLock()`; a second launch now focuses the existing window.
- **macOS: reopening the window left every widget dead** — `window-all-closed` stopped the server but `activate` only re-created the window. `stopServer()` moved to `before-quit` (fires on both platforms; Windows/Linux quit path unchanged).
- **Server crash was permanent until app restart** — `spawn.ts` now auto-respawns the Fastify child on unexpected exit with 1s/2s/4s… backoff (max 5 attempts, counter resets after 60s healthy); intentional stops (quit, credential-save restart) don't trigger it.
- **Active preset/layout highlight wiped on launch** — react-grid-layout echoes `onLayoutChange` on mount and after `applyPreset`, and `setLayout` unconditionally cleared the markers. Split into `syncLayout` (geometry only, used by `onLayoutChange`) + `markUserEdited` (called from `onDragStop`/`onResizeStop`), so the highlight survives launch and preset application and clears only on a real gesture.
- **Alarm/countdown chime burst on relaunch** — items that elapsed while the app was closed all fired on the first tick. Both stores now settle stale items (>30s past) silently in `onRehydrateStorage` and show one aggregate notification; items <30s past still fire normally.
- **Calendar stuck on yesterday after midnight** — `today` was computed only at render. A 60s tick now re-renders when the date changes.
- **Alarm DST drift** — "next occurrence" added a flat +24h; now advances by wall-clock day (`setDate`), keeping the entered local time across DST transitions.
- **Countdown accepted past datetimes** (which fired immediately) — now rejected on submit.

### Changed
- **Credential storage whitelisted** — `readCredentials`/`writeCredentials` only accept `CREDENTIAL_KEYS`, so the renderer can no longer persist arbitrary keys that get injected into the spawned server's env (`NODE_OPTIONS`, `PATH`, …).
- **Window hardening** — `setWindowOpenHandler` denies all popups; `will-navigate` blocks navigation away from the app; `spotify:open-auth` only opens `https://accounts.spotify.com/…` URLs.
- **DevTools shortcut** now window-scoped via `before-input-event` (Cmd+Opt+I / Ctrl+Alt+I, still available in packaged builds) instead of a system-wide `globalShortcut` that stole the combo from every app while Nishboard ran.
- **Server shared lib** (`packages/server/src/lib/`) — `HttpError`/`UpstreamError` + a central `setErrorHandler` replace ~30 per-route try/catch→502 blocks; `fetchJson`/`fetchText` add a 10s timeout to every upstream call (a hung API can no longer stall a route); `TtlCache<K,V>` replaces the four ad-hoc `Map` cache idioms; `cred()` centralizes the env-then-`_BUILTIN` fallback. All routes converted; `SpotifyApiError` folded into `UpstreamError` (informative upstream statuses 401/403/404/429 now pass through on every route, not just now-playing). Dead `ws` dependency removed.
- **Renderer API base** — `apiClient` exports `API_BASE` (`http://127.0.0.1:7432` — matches the server's v4-only bind; Windows can resolve `localhost` to `::1`) and everything fetches through it (`useYoutube`/`useTwitch` raw-fetch copies and the SettingsModal hardcoded URL removed). Embed iframes intentionally stay on `localhost` via `embedUrl()` — Twitch's `parent=` param rejects bare IPs. CORS adds the `'null'` origin defensively.
- **Shared renderer hooks** — `useElementSize` (callback-ref + retry-RAF + ResizeObserver, was copy-pasted 4×), `useDeferredSlider` (drag-safe polled sliders, 3×), `useDragScroll` (2×), and `lib/time` (six scattered formatters, two byte-identical). Spotify's ProgressBar keeps `onTick` in a ref so its 1s interval survives poll re-renders (stutter fix).
- **YouTube/Twitch unified** — both widgets were ~90% identical; a generic `widgets/embed/EmbedSearchWidget` owns the state machine/search/iframe-kept-mounted logic and each service is now a small adapter. Search-error copy now points at Settings → Developer instead of `.env` (which doesn't exist in packaged builds).
- **Titlebar extracted** — the 1053-line component split into `components/menus/` (ThemeMenu, LayoutsMenu, WidgetsMenu, PinnedLayouts + shared primitives: `WidgetPinList`, `SaveAsForm`, `SavedItemRow`, `ConfirmDeleteDialog`); the duplicated delete modals and editor footers are now single implementations. Titlebar itself is ~120 lines. No behavior change.

### Added
- **Minimize button** in the titlebar (the IPC existed unused); **`credentials:encryption-available` IPC** — Settings shows an explicit "stored unencrypted" warning when safeStorage has no OS keychain instead of falsely claiming keychain encryption.
- **YouTube server-side quota budget** — 90 searches/day (429 with a clear message past that) + a 10-min server response cache; a stuck client can no longer burn the ~100/day quota.

### Perf
- **ThemeManager null-component** — theme/scale changes (incl. live color-picker drags) no longer re-render the whole widget tree; `data-theme` + custom vars move to `<html>`.
- **WorldClock** 1s tick isolated to the clock list; **Hardware** cards memoized + history snapshots copy-on-write (fixes the stale-array-identity trap); config/view toggles stop redrawing all six Recharts charts.
- **Server hardware route** — fsSize cached 60s, battery 30s, graphics 10s on macOS only (Windows keeps 1s for live nvidia-smi GPU util).
- **Bundle** — vite `manualChunks` splits recharts/react-grid-layout/vendor (app chunk 973kB → 288kB); sourcemaps `'hidden'` (no 4MB map referenced from the packaged bundle). Root `engines: node >=20`.
- Deliberately skipped: blanket narrow-Zustand-selector conversion — the flagged widgets consume every field of their small stores; per-field selectors would be churn with no re-render benefit.

### Decisions (final batch)
- **Stocks cadence** — kept at 5-min (deliberate; minimal Alpaca usage). CLAUDE.md/SPEC interval tables corrected from the stale "5s"; the market-session dot no longer pulses (it marks the session, not a live feed) and tooltips the refresh rate. Missing Alpaca keys now yield a 503 pointing at Settings → Developer instead of a raw upstream 403.
- **Credentials are write-only** — `credentials:get-all` removed; `credentials:get-status` returns booleans and the status check never decrypts. Settings shows stored keys masked with Replace (inline, cancelable) / Clear (undo-able before save); `writeCredentials` merges (`''` clears, absent keeps) so stored values never round-trip through the renderer. Trade-off: keys can't be viewed in the app anymore.
- **Spotify redirect URI = `http://127.0.0.1:7432/api/spotify/callback`** everywhere (code default was `localhost` — mismatched the URI registered in the Spotify dashboard; exact-match). Verify the Connect flow once on-device.
- **ESLint adopted** — root flat config (typescript-eslint recommended + react-hooks in the renderer; the React-Compiler-era rules are off with in-config rationale), per-package `lint` scripts make `turbo lint` real, and the codebase lints clean. First pass caught dead code in `colorUtils` and a component-defined-during-render in `SpotifySearchDialog` (hoisted).

### Notes
- `winSwitchDevice`'s `''`-escaping was audited and is safe (single-quoted inside a `-File` script, never through cmd.exe) — now documented in-code.
- Settings polish: credential save now shows "Restarting server…" and invalidates all queries once the server is back (widgets used to sit in error until their next poll); import errors are inline (no `window.alert`); backup import validates `app`/`version` and only restores known/`dashboard-*` keys.
- `window.electron` is now typed optional (it is, outside Electron); hardware config toggles are real keyboard-focusable checkboxes; sound master slider stays usable while muted; news dot indicator replaced by an n/total counter past 8 items; `index.html` title → Nishboard.
- Docs: PROJECT_INSTRUCTIONS.md replaced with a pointer to CLAUDE.md (all four of its architecture claims had drifted); SPEC.md fixed (Spotify tokens are plain JSON at `~/.dash/`, IPC table completed, env list completed); README rename leftovers.
- Verify on Windows: single-instance focus behavior and the sound mixer after the `execFile` switch. Verify on macOS: window close → Dock reopen keeps widgets alive.

---

## [PR #61] feat: responsive titlebar + compact-mode toggle
**Branch:** `feat/titlebar-responsive` → `master`
**Date:** 2026-07-03

### Context
#59 made the compact (icon-only + pinned-layouts dropdown) titlebar the *only* mode, so it applied even full-screen. It should compact only when the window is narrow (so the left content stops crowding the centered clock), with an opt-in to force it always.

### Added
- **Compact-titlebar setting** — `settingsStore.compactTitlebar` (persisted, default off) + a **Compact titlebar** toggle in Settings → App → Top bar. On = always compact regardless of width.

### Changed
- **Titlebar is now responsive** — below `COMPACT_BREAKPOINT` (900px, via a `useIsNarrow` window-resize hook) **or** when the setting is on, it compacts: right-side menus become icon-only squares and the left pinned presets collapse into the `PinnedLayoutsMenu` dropdown. At/above the breakpoint with the setting off, it shows the full labeled menus + inline pinned-preset buttons (`InlinePinnedPresets`, restored from pre-#59). `menuBtn` gains a `compact` flag; the three menu components + Settings button take a `compact` prop.

## [PR #60] docs: sync widget catalog in README / CLAUDE.md / SPEC
**Branch:** `docs/sync-widget-catalog` → `master`
**Date:** 2026-07-03

### Context
The batch work (Notes/Tasks/World Clock, Timer/Alarm/Countdown, News, weather alerts, stocks detail) had landed in code + CHANGELOG, but the feature/widget catalogs in the docs still listed only the original eight widgets.

### Changed
- **README** — Features table adds News, Notes, Tasks, World Clock, Timer & Alarm, Countdown; Weather now notes severe-weather alerts and Stocks the click-through detail chart + headlines. Project-structure `widgets/` list updated.
- **CLAUDE.md** — Widgets & APIs table adds the six new widgets and updates the Weather (NWS alerts) and Stocks (detail + Benzinga news) rows.
- **SPEC.md** — "Out of Scope" corrected: shipped phase-2 items (notifications/alerts, news) moved out; Google Calendar integration + a generic widget-config UI flagged as still-unbuilt; added a note that SPEC's per-widget sections need a fuller behavior refresh (CLAUDE.md table + CHANGELOG are the current source of truth).

---

## [PR #59] feat: compact titlebar — icon-only menus + pinned-layouts dropdown
**Branch:** `feat/titlebar-compact` → `master`
**Date:** 2026-07-03

### Context
On narrower windows the titlebar overflowed: the inline pinned-layout buttons on the left collided with the centered clock, and the labeled menu buttons on the right ate too much room. This compacts both sides.

### Changed
- **Right side is now icon-only** — `Titlebar.tsx`: the Themes / Widgets / Layouts / Settings buttons drop their text labels and become uniform 24px square icon buttons, right-aligned in the corner (labels moved to `title` tooltips). The Themes button keeps the active-theme color as a small corner-swatch badge. `menuBtn` restyled to a centered square accordingly.
- **Left pinned layouts collapsed into a dropdown** — the inline per-preset buttons are replaced by a single `PinnedLayoutsMenu`: a compact trigger showing the active pinned preset (or "Layouts" once the layout's been modified) that opens a menu of the pinned presets; selecting one calls `applyPreset`. Rendered only when at least one preset is pinned.

### Notes
- Pinning/unpinning still lives in the right-side Layouts menu; the new left menu is just a quick-switcher for already-pinned presets.

---

## [PR #58] chore: package.json name → nishboard + Windows memory path
**Branch:** `chore/nishboard-name` → `master`
**Date:** 2026-07-03

### Context
Salvages the two still-relevant bits from the abandoned #45 (the rest was superseded by #47's docs rewrite): the project is branded **Nishboard** everywhere — README, app title, installer — *except* the root `package.json`, and CLAUDE.md's Memory Protocol only documented the macOS auto-memory path even though Nish develops on both machines.

### Changed
- Root **`package.json`** `name`: `desktop-dashboard` → `nishboard` (the package `name` field only — no deps or scripts touched).
- **CLAUDE.md → Memory Protocol** now lists the local auto-memory directory for **both** machines (macOS + Windows), noting the dir is derived from the checkout path so it differs per machine.

---

## [PR #57] feat: stocks ticker detail — intraday chart + recent news
**Branch:** `feat/stocks-detail` → `master`
**Date:** 2026-06-30

### Context
Batch 3, part 3 — click a stock to drill into an intraday chart + recent headlines. Uses the **existing Alpaca keys** (the News API is included with them); no new API.

### Added
- **Detail route** — `packages/server/src/routes/stocks.ts`: `GET /api/stocks/detail?symbol=` returns chart bars + recent news (Alpaca News API `/v1beta1/news`, Benzinga), 2-min cache. Bars come from a `start`-windowed Alpaca `/stocks/bars` query (`sort=desc` → reversed to chronological) so the **most recent session renders even when the market is closed**; if intraday is empty it falls back to ~2 months of **daily** closes. `StockBar` / `StockNewsItem` / `StockDetail` (with a `range: 'intraday' | 'daily'` discriminator) shared types + `useStockDetail(symbol)` hook.
- **Detail panel** — `StocksWidget.tsx`: clicking a quote card opens an in-widget panel with a Recharts area chart (emerald/red by direction, hover tooltip, date-vs-time axis by range) + a small range label (`Intraday` / `Daily · ~2mo`) + a list of recent headlines (click → browser); a back arrow returns to the grid.
- **`openExternal` IPC** — `app:open-external` → `shell.openExternal` (http(s) only), exposed as `window.electron.openExternal`. (Shared with the News widget; identical addition.)

### Fixed
- **"No intraday data" on a closed market** — the original detail query had no `start`, so the Alpaca IEX feed returned nothing once the market had been closed a while. Now a 5-day `start` window (last ~100 5-min bars) reliably shows the last session, with a daily-close fallback for long-closed / illiquid symbols; the empty state only fires when *both* are empty.

---

## [PR #56] feat: weather severe-weather alerts (NWS)
**Branch:** `feat/weather-alerts` → `master`
**Date:** 2026-06-30

### Context
Batch 3, part 2 — surface active US severe-weather alerts in the Weather widget. Keyless (NWS api.weather.gov); the previous Open-Meteo forecast has no alerts.

### Added
- **NWS alerts** — `packages/server/src/routes/weather.ts`: `fetchAlerts(lat, lon)` queries `api.weather.gov/alerts/active?point=…` (keyless, US-only, requires a descriptive User-Agent), fetched in parallel with the forecast; returns `[]` on any failure / non-US. `WeatherData.alerts: WeatherAlert[]` (`event`, `severity`, `headline`) added in `packages/shared`.
- **Alert banner** — `WeatherWidget.tsx`: when alerts exist, a banner above the current conditions shows the top alert's `event` + "+N more" (full headlines on hover), colored **red** for Extreme/Severe and **amber** otherwise.

### Fixed
- **Weather 502 on geolocation failure** — the route had a single catch-all that returned a bare **502** whenever anything failed, including ip-api being unable to locate the user (reserved/private IP, downtime). Now failures are split: auto-geolocation failure with no ZIP set returns **422** with an actionable message — *"Couldn't detect your location automatically. Add a ZIP code in Settings → App."* (the ZIP path uses zippopotam.us over HTTPS, a different provider that **bypasses ip-api**); an unknown ZIP returns its own 422; only a genuine forecast-provider failure returns 502 (*"Weather service is unavailable, try again shortly."*). `getGeoFromIp` now also checks ip-api's `status` field and **serves the last-known location on a transient blip** instead of erroring. `WeatherWidget` renders the server's message (via the query `error`) rather than a generic "Failed to load weather".
- Repaired the CHANGELOG: the `## [PR #53]` header + a separator had been dropped by an earlier merge reorder, leaving a malformed entry + orphan `---`.

### Notes
- `WeatherWidget` defaults `alerts` to `[]` defensively, so a cached pre-update response can't crash the widget.

---

## [PR #55] feat: News widget (Google News RSS) + open-external IPC
**Branch:** `feat/news-widget` → `master`
**Date:** 2026-06-30

### Context
Batch 3 (info & markets), part 1 — a keyless news-headline widget. No API key or developer app needed; the server reads Google News RSS directly.

### Added
- **News route** — `packages/server/src/routes/news.ts`: `GET /api/news?topic=` fetches Google News RSS (keyless), parses items with a small regex (title with the trailing source stripped, link, source, `pubDate` → ISO), 10-minute cache keyed by topic. Registered at `/api/news`.
- **`NewsItem` / `NewsData`** types (`packages/shared`).
- **News widget** — `widgets/news/NewsWidget.tsx` + `useNews`: a rotating-headline ticker (auto-advances every 6s, pauses on hover, prev/next + dots); shows source + relative time; clicking opens the article in the default browser.
- **`openExternal` IPC** — new `app:open-external` channel → `shell.openExternal` (http(s) only), exposed as `window.electron.openExternal`. Reusable for any external link.
- Wired via the add-widget pattern (`lib/layouts.ts` + `DashboardGrid.tsx`).

### Notes
- Google News `<link>` values are Google redirect URLs that resolve to the article on click — expected, and keyless.

---

## [PR #54] feat: Timer, Alarm & Countdown widgets + notification IPC
**Branch:** `feat/time-tools` → `master`
**Date:** 2026-06-30

### Context
Batch 2 of the roadmap — time tools. Adds the app's first native desktop-notification capability plus an asset-free chime, then two widgets that use them.

### Added
- **Notification IPC** — new `app:notify` channel: `preload.notify(title, body)` → `apps/main/src/ipc/index.ts` shows a native `Notification` (with the OS sound). `apps/renderer/src/lib/alerts.ts` adds `playAlarm()` (a Web Audio three-beep chime, no audio asset) and `fireAlert()` that does toast + chime.
- **Timer / Alarm widget** — `widgets/timer/TimerWidget.tsx` + `store/timersStore.ts` (persist `dashboard-timers`). Tabs: **Timer** (multiple countdowns; start/pause/reset; fires at zero; survives reload via an absolute `endsAt` timestamp) and **Alarm** (multiple; set a time — defaults to today / next occurrence — fires at that time).
- **Countdown widget** — `widgets/countdown/CountdownWidget.tsx` + `store/countdownStore.ts` (persist `dashboard-countdown`): add events with a datetime, shows time remaining, fires a notification + chime when reached while the app is open.
- Both widgets wired via the add-widget pattern (`lib/layouts.ts` + `DashboardGrid.tsx`).

### Fixed
- `autoFillLayout` / `generateLayout` no longer place auto-appended widgets narrower than their `minW` (which made react-grid-layout warn `minWidth larger than item width`). New `appendWidgets()` helper gives each appended widget at least its `minW` and wraps to a new row when a row fills — surfaced once the widget count crossed 12.

### Notes
- Alerts fire only while the app is running; the native toast plays the OS notification sound, backed by an in-app Web Audio chime.

---

## [PR #53] feat: settings export/import + UI scale & density
**Branch:** `feat/settings-export-scale` → `master`
**Date:** 2026-06-29

### Context
Batch 1B — dual-machine portability (export/import all non-secret settings) plus display preferences (UI scale + grid density), all under Settings → App.

### Added
- **Settings export/import** — `apps/renderer/src/lib/backup.ts`: serializes all non-secret prefs (layout, theme, app settings, watchlist, hardware config, any `dashboard-*` widget store) into one JSON; import writes them back and reloads. **Secrets excluded** — API keys live in the main process via safeStorage, never in localStorage. Buttons in Settings → App → Backup.
- **UI scale** — `settingsStore.uiScale` (persisted); a stepper (80–140%) in Settings → App → Display, applied via Electron `webFrame.setZoomFactor` (`ElectronAPI.setZoom` in `preload.ts`/`ipc.ts`, called from `App.tsx`) so everything scales correctly including the grid. No-op outside Electron.
- **Density** — `settingsStore.density` (`comfortable` | `compact`); a toggle in Settings → App → Display; `DashboardGrid` uses it for the grid margin/padding (8px ↔ 4px).

### Changed
- `SettingsModal.tsx` — the App tab gains **Display** (UI scale + density) and **Backup** (export/import) sections; added a defensive guard so a missing `window.electron` can't crash the modal.

### Notes
- The zoom effect is Electron-only; in a plain browser the `setZoom` call still fires but does nothing.

---

## [PR #52] feat: Notes, Tasks, and World Clock widgets
**Branch:** `feat/widgets-notes-tasks-clock` → `master`
**Date:** 2026-06-29

### Context
First batch of the feature roadmap (Batch 1A) — three self-contained widgets, no server/API, with state persisted to localStorage. Adding a widget is cheap (the grid auto-places new widgets and the Widgets menu auto-lists them), so this is mostly widget UI + per-widget stores.

### Added
- **Tasks widget** — `widgets/tasks/TasksWidget.tsx` + `store/tasksStore.ts` (persist `dashboard-tasks`): add (Enter or +), checkbox toggle with strikethrough, per-row delete, "Clear completed", remaining count.
- **World Clock widget** — `widgets/worldclock/WorldClockWidget.tsx` + `store/worldClockStore.ts` (persist `dashboard-worldclock`): digital ↔ analog (SVG) toggle, add/remove timezones from a curated list, live per-second tick, defaults to the local zone.
- **Notes widget** — `widgets/notes/NotesWidget.tsx` + `store/notesStore.ts` (persist `dashboard-notes`): textarea ↔ rendered-markdown toggle via `react-markdown` (lists, headings, bold, code, links). Added `.md-render` styles in `index.css` (Tailwind preflight strips list styling).
- Wired via the add-widget pattern: `lib/layouts.ts` (`WidgetId`, `ALL_WIDGET_IDS`, `WIDGET_TITLES`, `WIDGET_CONSTRAINTS` at `minW:3, minH:2`) + `DashboardGrid.tsx` (`WIDGET_COMPONENTS`). Fresh layouts show them automatically; existing layouts toggle them on from the Widgets menu.

### Notes
- New renderer dependency: `react-markdown`.

---

## [PR #51] feat: Windows UX parity — rounded corners + mac-style scrollbars
**Branch:** `fix/windows-ux` → `master`
**Date:** 2026-06-29

### Context
On Windows the frameless window showed square corners around the rounded content, and scrollbars were the chunky stock grey-with-arrows bars — both jarring next to macOS's rounded window + thin scrollbars. macOS handles both natively; these changes bring Windows to parity **without touching macOS**.

### Added
- **Platform exposed to the renderer** — `apps/main/src/preload.ts` exposes `process.platform`; `ElectronAPI.platform` added in `packages/shared/src/types/ipc.ts`; `App.tsx` tags `<html data-platform="…">` so CSS can target the OS. Falls back to `web` outside Electron.

### Changed
- **Mac-style scrollbars (Windows only)** — `apps/renderer/src/index.css`: under `[data-platform="win32"]`, `::-webkit-scrollbar` becomes thin (8px) with a rounded, theme-colored thumb and no arrow buttons. macOS keeps its native overlay scrollbars; the existing `.scrollbar-none` hidden areas are unaffected.
- **Rounded window corners (Windows only)** — `apps/main/src/index.ts` creates the BrowserWindow `transparent` on Windows; `index.css` rounds the `.app-shell` (`border-radius: 10px; overflow: hidden`) and makes `body`/`#root` transparent so the desktop shows through the corners, matching macOS's native rounded frameless window. macOS stays opaque (it rounds natively).

### Notes / verify on Windows
- Mac-untestable by nature. Verified on macOS via the `data-platform="win32"` CSS path: `.app-shell` `border-radius: 10px` + `overflow: hidden`, transparent `body`/`#root`, 8px scrollbar; default platform is `web`/`darwin`, so macOS is untouched.
- Transparent frameless windows on Windows lose the native drop shadow and edge-resize near the rounded corners may need tuning; maximized-state rounding isn't special-cased — flagged for on-device iteration.

---

## [PR #50] fix: every widget can shrink to a minimal vertical size
**Branch:** `fix/widget-sizing` → `master`
**Date:** 2026-06-29

### Context
Several widgets couldn't be resized below a tall floor (Spotify/Stocks ≥ 5 rows, YouTube/Twitch ≥ 6), so they hogged vertical space. Every widget should shrink vertically as far as is practical.

### Changed
- `apps/renderer/src/lib/layouts.ts` — `WIDGET_CONSTRAINTS` `minH` lowered to **2** for every widget (≈ a header + sliver); `minW` unchanged (horizontal sizing was fine). The 8 static presets' `minH` props lowered to 2 to match, and `autoFillLayout` now derives appended widgets' mins from `WIDGET_CONSTRAINTS` instead of a hardcoded `minH: 3`.
- Added `applyConstraints(layout)` — clamps each item's `minW`/`minH` to the authoritative `WIDGET_CONSTRAINTS`.
- `apps/renderer/src/store/layoutStore.ts` — `onRehydrateStorage` now runs `applyConstraints` over the persisted active layout **and** every saved custom layout, so existing users' stored layouts adopt the new, smaller floors instead of staying stuck at the old ones.

### Known / TODO
- **Windows resize jank (off-by-pixels)** is *not* addressed here. `DashboardGrid` already uses react-grid-layout's `WidthProvider` (measured width), so it isn't a width-measurement bug — the offset is almost certainly fractional display scaling (`devicePixelRatio` ≠ 1) and can't be reproduced on macOS. Needs on-device diagnosis on the Windows machine.
---
## [PR #49] fix: dev server no longer killed on Electron restart
**Branch:** `fix/dev-server-kill-race` → `master`
**Date:** 2026-06-29

### Context
In `pnpm dev`, the Electron main process restarts whenever a main/shared file recompiles (and during a launch race). `spawnServer()` ran `killStaleOnPort(7432)` **unconditionally** — including in dev — which killed the externally-managed `tsx watch` dev server, leaving the whole API dead (`Server on :7432 did not start within 15000ms`, widgets stuck on "Failed to load").

### Fixed
- `apps/main/src/server/spawn.ts` — `killStaleOnPort(port)` now runs **only in production**, right before spawning our own server child. In dev the server is owned by `concurrently`/`tsx watch`, so Electron just waits for it. Verified: the dev server (same PID) survives repeated Electron restarts, and the packaged-app port cleanup from #42 is unchanged.

---

## [PR #48] feat: weather location override, settings tabs, clock temperature
**Branch:** `fix/weather-location` → `master`
**Date:** 2026-06-29

### Context
The weather widget hardcoded the "Austin, TX" label and offered no way to change location, and there was no home for non-secret app preferences. This makes location real and overridable, splits Settings into App/Developer tabs, adds an optional clock temperature, and lets the widget scroll.

### Added
- **App settings store** — `apps/renderer/src/store/settingsStore.ts`: Zustand + persist (`dashboard-app-settings`) holding `weatherZip` and `showTempInClock`. First non-secret, renderer-only preference store (distinct from layout/theme stores and from credentials).
- **Settings tabs** — `SettingsModal.tsx` now has **App** and **Developer** tabs. App: weather ZIP override + "Show temperature next to clock" toggle (auto-persist, no Save button). Developer: the existing credentials UI (pre-configured rows in packaged builds, editable inputs in local dev) + Save button.
- **Clock temperature** — `Titlebar.tsx`: optional current temperature next to the centered clock, gated on the toggle; shares the ZIP-scoped weather query.
- **ZIP geocoding** — `packages/server/src/routes/weather.ts`: optional `?zip=` resolved via zippopotam.us (free, no key), cached per-ZIP; Open-Meteo infers the timezone for ZIP lookups.

### Changed
- **`WeatherData`** (`packages/shared`) — added `location: { name; region? }`, populated from ip-api (auto) or zippopotam (ZIP) and surfaced in the response; the per-location weather cache is now keyed by ZIP/`auto`.
- **`WeatherWidget.tsx`** — shows the real resolved city instead of the hardcoded "Austin, TX"; root is now `overflow-y-auto` (5-day list `shrink-0`) so the widget scrolls vertically when short.
- **`useWeather(enabled)`** — reads `weatherZip` (in the query key, so changing it refetches) and accepts an `enabled` gate so the titlebar only fetches when the temperature is shown.

### Fixed
- Weather location is no longer hardcoded — it follows IP geolocation by default and a ZIP override otherwise, with the real city/region shown.

---

## [PR #47] docs: audit CLAUDE.md + rewrite CHANGELOG & README
**Branch:** `chore/docs-audit` → `master`
**Date:** 2026-06-29

### Context
The project docs had drifted from the code and accumulated rot: CLAUDE.md's widget/secret descriptions were stale, the CHANGELOG had duplicated blocks and PR numbers that didn't match GitHub, and README was a two-line stub. This PR brings all three back in sync and codifies the changelog/PR conventions.

### Changed
- **`CLAUDE.md`** — corrected the Widgets & APIs table (added YouTube/Twitch/Calendar; fixed Stocks to IEX REST; fixed the Spotify-token storage description); added **Secrets & Credentials** and **Embedding & Platform Gotchas** sections; documented build-time key baking; added the **Changelog Format** spec and `chore`/`docs` branch naming.
- **`CHANGELOG.md`** — removed duplicated entry blocks and a stray duplicate `[PR #4]`; re-derived every section's number from the real merged-PR history (joined by branch) and added the `[PR #N]` prefix everywhere; consolidated multi-entry PRs (#20, #42, #43) into one section each; standardized every entry to the canonical structure.
- **`README.md`** — rewrote from a stub into a full guide: badge hero, table of contents, features, tech stack, monorepo layout, architecture + data-flow diagram, getting started, configuration table, scripts, macOS + Windows build instructions, conventions, gotchas, and an annotated project tree.

---

## [PR #46] fix: Spotify playback — auto-activate device + surface real errors
**Branch:** `fix/spotify-device-activation` → `master`
**Date:** 2026-06-28

### Context
The app is a remote control for an external Spotify device (no Web Playback SDK — stock Electron lacks Widevine, so it can't play DRM audio itself). After sign-in with no active device, `PUT /me/player/play` returned 404 and the UI showed nothing. A separate continuous 502 on `now-playing` (Windows) was actually an upstream Spotify error (401/403/429) hidden behind a generic 502.

### Fixed
- **404 on play-track / play-context with no active device** — `packages/server/src/routes/spotify.ts`: new `startPlayback()` retries once against the first *available* device (via `firstAvailableDeviceId()`) when Spotify reports no active device. Having Spotify merely open in the background is now enough. Only when zero devices exist does it return 404 with a clearer message.
- **now-playing 502 hid the real cause** — `fetchNowPlaying()` now throws a typed `SpotifyApiError` carrying the upstream status. The route passes 401/403/429 straight through so the client shows the actual cause instead of a blanket 502. (403 = the account isn't on the Spotify app's Development-Mode allowlist, which caps at 25 users.)
- **Stale token → endless 502 loop** — the cached token at `~/.dash/spotify_tokens.json` survives reinstalls; a refresh token is bound to the client_id that minted it, so once the client_id was baked in, old tokens failed every refresh. `getValidToken()` now clears the token on a failed refresh, so `/auth-status` flips to false and the widget shows "Connect" again. (Existing users: Disconnect → Connect once.)
- **502 spam on the login screen** — before connecting, `now-playing` threw "Not authenticated" → 502 every 3s. The route now returns a clean 401, and `useNowPlaying()` is gated on `auth-status` so it doesn't poll until authenticated.

### Changed
- `apps/renderer/src/lib/apiClient.ts` — `get`/`post` extract the server's `{ error }` message so the UI shows the real reason.
- `apps/renderer/src/widgets/spotify/SpotifyWidget.tsx` — `PlaylistPanel` surfaces a playback error inline and only navigates back on success.
- `apps/renderer/src/widgets/spotify/useSpotify.ts` — `useNowPlaying(enabled)` accepts a gate; the widget passes `status.data?.authenticated === true`.

---

## [PR #44] fix: Twitch video playback + close button
**Branch:** `fix/twitch-video-close-button` → `master`
**Date:** 2026-06-28

### Fixed
- **Twitch live stream shows blank player** — same root cause as the YouTube fix: in the packaged app the renderer loads from `file://`, so `window.location.hostname` is empty and the Twitch player's `parent` param didn't match the origin. Fix: added `GET /api/twitch/embed?channel=` to Fastify (same proxy pattern as YouTube), so the embed is served from `http://localhost:7432` where `parent=localhost` is accurate.
- **Twitch CSP frame-ancestors block** — the player document returns `Content-Security-Policy: frame-ancestors http://localhost:*`, which validates the *entire* ancestor chain; the top-level `file://` violated it even with the localhost proxy. `apps/main/src/index.ts` now strips the CSP header from `player.twitch.tv` responses via `webRequest.onHeadersReceived`, scoped to the player document only (the video CDN is untouched).

### Added
- **Close button** — the frameless window had no way to close. Added an X button to the right of Settings in the titlebar (with a divider); hover turns red; calls `window.electron.close()` (existing `app:close` IPC).

### Changed
- `packages/server/src/routes/twitch.ts` — added `/embed` route; channel validated against `/^[A-Za-z0-9_]{1,25}$/`.
- `apps/renderer/src/widgets/twitch/TwitchWidget.tsx` — iframe src → `http://localhost:7432/api/twitch/embed?channel=…`; removed `PLAYER_PARENT`.
- `apps/renderer/src/components/Titlebar.tsx` — close button after Settings.

---

## [PR #43] fix: Spotify login + bake all API keys at build time
**Branch:** `fix/spotify-client-id` → `master`
**Date:** 2026-06-28

### Context
Spotify login failed with "client_id: Not present", and a distributed build had no way for users to supply keys. This PR added the missing credential, fixed the redirect URI, then baked all API keys into the build so a shipped DMG/EXE works with no setup.

### Fixed
- **"client_id: Not present"** — `SPOTIFY_CLIENT_ID` was read from `process.env` but was never part of the credentials system. Added to `CREDENTIAL_KEYS`/`CREDENTIAL_DEFS` so it appears in Settings and is stored/injected like the other keys.
- **Empty redirect URI** — `redirectUri()` fell back to `''`; default is now `http://localhost:7432/api/spotify/callback`.

### Changed
- `packages/server/build.mjs` — new esbuild script (replaces the inline CLI) bakes all credential keys (`SPOTIFY_CLIENT_ID`, `YOUTUBE_API_KEY`, `ALPACA_API_KEY`, `ALPACA_API_SECRET`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`) from the root `.env` at package time via esbuild `--define` as `*_BUILTIN`. Values land in the compiled bundle only — never in source or git.
- `packages/server/package.json` — build script now runs `node build.mjs`.
- `packages/server/src/routes/{spotify,youtube,stocks,twitch}.ts` — each route checks runtime env (safeStorage/Settings) first, falls back to the baked `_BUILTIN` value.
- `packages/server/src/index.ts` — added `GET /api/credentials/builtin` returning baked key *names* only (never values).
- `apps/renderer/src/components/SettingsModal.tsx` — shows a "Pre-configured" lock indicator instead of an input for baked-in keys; `CredentialRow` renders an optional `hint` line.
- `packages/shared/src/types/credentials.ts` — added `SPOTIFY_CLIENT_ID` with a hint pointing to developer.spotify.com.

### Notes
Users who download the app get Spotify working with no setup; entering their own key in Settings overrides the baked-in value.

---

## [PR #42] fix: server port conflict on relaunch + YouTube embed proxy
**Branch:** `fix/server-port-conflict-youtube` → `master`
**Date:** 2026-06-28

### Context
Two issues on one branch: APIs were dead on every other launch (a stale server still bound to :7432), and YouTube playback errored under the packaged `file://` origin.

### Fixed
- **Every other launch unresponsive** — `apps/main/src/server/spawn.ts`: `killStaleOnPort()` now runs before spawning the server, clearing a crashed previous instance off :7432 (`lsof`/`kill` on mac/linux, `netstat`/`taskkill` on Windows) so the new server always binds.
- **YouTube errors 152–154** — the original `webRequest` interceptor injected `Referer` on `*.googlevideo.com` CDN requests, which the CDN rejected, breaking every video. Replaced header-spoofing with a **localhost embed proxy**: the widget loads `http://localhost:7432/api/youtube/embed?videoId=…` (Fastify serves a minimal HTML wrapper around the `youtube-nocookie` iframe), so YouTube sees a valid `http://localhost` origin instead of `file://`. The `onBeforeSendHeaders` interceptor was removed; only the Electron UA strip remains.

### Changed
- `packages/server/src/routes/youtube.ts` — added `GET /api/youtube/embed?videoId=` (videoId validated `/^[A-Za-z0-9_-]{6,16}$/`).
- `apps/renderer/src/widgets/youtube/YoutubeWidget.tsx` — iframe `src` → local embed proxy.
- `apps/main/src/index.ts` — removed the Referer interceptor; kept the Electron UA strip.

---

## [PR #41] fix: YouTube Error 153 (video player configuration error)
**Branch:** `fix/youtube-error-153` → `master`
**Date:** 2026-05-31

### Fixed
- **`apps/main/src/index.ts`** — strips `Electron/x.x.x` from the default session user-agent before any windows open. YouTube detects the Electron UA and returns Error 153 for most videos; removing it makes the renderer appear as plain Chrome and playback works.

---

## [PR #39] feat: edit saved custom themes
**Branch:** `feat/edit-custom-themes` → `master`
**Date:** 2026-05-31

### Added
- **`themeStore.ts`** — `updateCustomTheme(id)`: snapshots current `customColors` into the named saved entry, keeping the same `id`/`name`.
- **`Titlebar.tsx` `CustomEditor`** — accepts optional `editTarget?: SavedCustomTheme` + `onUpdate?`. In edit mode renders an `Edit "<name>"` header and a single "Save changes" button.
- **`Titlebar.tsx` `ThemeMenu`** — clicking a saved custom theme applies it and opens the editor in edit mode; color tweaks update `customColors` live; "Save changes" snapshots them back.

---

## [PR #38] feat: edit saved custom layouts
**Branch:** `feat/edit-custom-layouts` → `master`
**Date:** 2026-05-30

### Added
- **`layoutStore.ts`** — `updateCustomLayout(id)`: snapshots current `layout` + `visibleWidgets` into the named saved entry, keeping the same `id`/`name`.
- **`Titlebar.tsx` `CustomLayoutEditor`** — accepts optional `editTarget?: SavedCustomLayout` + `onUpdate?`. In edit mode renders an `Edit "<name>"` header and a single "Save changes" button.
- **`Titlebar.tsx` `LayoutsMenu`** — clicking a saved layout applies it immediately (so you can drag/resize) and opens the editor in edit mode; "Save changes" snapshots the current layout + visible widgets back.

---

## [PR #37] feat: Spotify disconnect button
**Branch:** `feat/spotify-logout` → `master`
**Date:** 2026-05-31

### Added
- **`packages/server/src/routes/spotify.ts`** — `POST /api/spotify/logout`: clears the in-memory token, deletes `~/.dash/spotify_tokens.json`, and clears the now-playing cache. Immediately unauthenticated without a restart.
- **`useSpotify.ts`** — `useSpotifyLogout` mutation: calls logout and flips `spotify-status` to `{ authenticated: false }` optimistically.
- **`SpotifyWidget.tsx`** — a small `LogOut` icon appears top-right on hover; clicking disconnects and returns the widget to the Connect screen.

---

## [PR #36] fix: presets restore visible widgets on apply
**Branch:** `fix/preset-visible-widgets` → `master`
**Date:** 2026-05-31

### Changed
- **`layouts.ts`** — `NamedLayout` gains optional `visibleWidgets?: WidgetId[]`. `Default` sets all 8 widgets; `Home` sets all except `twitch`. Other presets leave it unchanged.
- **`layoutStore.ts`** — `applyPreset` now sets `visibleWidgets` to `preset.visibleWidgets` when defined, then regenerates the layout from that set.

---

## [PR #35] feat: update Home preset to match actual nish layout
**Branch:** `feat/home-preset-v2` → `master`
**Date:** 2026-05-31

### Changed
- **`layouts.ts`** — Home preset updated: YouTube (h=12) spans the full right width at top; Spotify (w=6, h=10) and Weather (w=6, h=10) sit side-by-side below it. Weather is woven into the BSP tree. Twitch remains absent (falls to bottom-row overflow if toggled on).

---

## [PR #34] feat: add Home preset layout
**Branch:** `feat/home-preset` → `master`
**Date:** 2026-05-31

### Added
- **`layouts.ts`** — new `Home` built-in preset: Hardware + Sound stacked left (cols 0–5), Stocks + Calendar stacked middle (cols 6–11), YouTube + Spotify stacked right (cols 12–23). Twitch and Weather absent from the BSP tree; if toggled on they fall to a bottom-row overflow via the existing `generateLayout` fallback.

---

## [PR #33] feat: saveable custom layouts with per-layout pinned tiles
**Branch:** `feat/custom-layouts` → `master`
**Date:** 2026-05-31

### Added
- **Custom layouts** — arrange the dashboard (drag/resize, pin/unpin which tiles show) and save it under a name. Saved layouts appear under **Layouts → Custom**, mirroring **Themes → Custom**. Applying a saved layout restores both the tile geometry and that layout's pinned-tile set.
- **`apps/renderer/src/store/layoutStore.ts`** — new `SavedCustomLayout` (`{ id, name, layout, visibleWidgets }`) + `savedCustomLayouts`, `activeCustomLayoutId` state and `saveCustomLayout` / `deleteCustomLayout` / `applyCustomLayout` actions (deep-copied snapshots). `onRehydrateStorage` back-fills the new fields.
- **`apps/renderer/src/components/Titlebar.tsx`** — `LayoutsMenu` reworked into a three-panel flow (`list` → `custom-list` → `editor`) like `ThemeMenu`. New `CustomLayoutEditor` (in-menu pin/unpin + Save-as name) and `LayoutDeleteModal`. The editor renders no backdrop so the grid stays draggable while editing.

### Changed
- **`layoutStore.ts`** — `setLayout`, `applyPreset`, `resetToDefault`, `showWidget`, `hideWidget` now clear `activeCustomLayoutId` so the active-custom highlight only persists while unmodified.

### Notes
- `pinnedPresets` (titlebar-pinned layouts) is unchanged and applies to built-in presets only. "Pinned tiles" in the editor = visible widgets, a separate concept.

---

## [PR #32] fix: `pnpm package` works on non-admin Windows
**Branch:** `fix/windows-build-cache` → `master`
**Date:** 2026-05-31

### Fixed
- `electron-builder` downloads `winCodeSign-2.6.0.7z` and extracts it with `7za`. The archive contains macOS dylib symlinks; on Windows, creating symlinks needs admin/Developer Mode, so `7za` exits with code 2 and the whole run aborts — the Windows installer was unbuildable from a normal account.
- Added **`scripts/prepare-wincodesign.cjs`** — a no-op on macOS/Linux. On Windows it downloads the archive (if not cached) and extracts it with `-xr!darwin` so `7za` never touches the symlink entries, then places it at the cache path electron-builder expects.
- **`package.json`** — `package` runs the prep script before `electron-builder` and passes `CSC_IDENTITY_AUTO_DISCOVERY=false` (no Windows signing cert). Added `packageManager: "pnpm@11.3.0"` so Turbo can resolve the workspace.

### Output
- `release/Nishboard Setup 0.1.0.exe` (NSIS installer, unsigned). End users see SmartScreen → **More info → Run anyway**.

---

## [PR #31] feat: rename to Nishboard; remove YouTube named layout preset
**Branch:** `feat/nishboard-no-youtube` → `master`
**Date:** 2026-05-31

### Changed
- **`electron-builder.yml`** — `productName: Dashboard` → `Nishboard`; `appId` → `com.nish.nishboard`. The packaged app now appears as **Nishboard**.
- **`apps/renderer/src/lib/layouts.ts`** — the named **YouTube** preset removed from `PRESETS`/`PRESET_TREES`. The YouTube widget itself is unchanged — it still appears in all other presets and is togglable from the Widgets menu.

---

## [PR #30] fix: Windows master volume slider snaps to 0 + app mixer empty
**Branch:** `fix/sound-windows-v2` → `master`
**Date:** 2026-05-31

### Fixed
- **Master slider snapped to 0** — `winGetDeviceData()` parsed `Get-AudioDevice -PlaybackVolume` as a number, but the module returns a string with a trailing `%` (e.g. `"42%"`). `Number("42%")` → `NaN` → serialized `null` → coerced to `0`. Now strips `%`, trims, and throws on non-finite so the WASAPI fallback kicks in.
- **App mixer always empty** — three compounding bugs:
  1. `psRun` used `-EncodedCommand` which base64-encoded the WASAPI script past Windows' 8191-char command-line limit. Switched to a UTF-16 LE temp `.ps1` invoked via `-File` (`-ExecutionPolicy Bypass`).
  2. PowerShell's `-as`/cast operators don't trigger `QueryInterface` on dynamically Add-Typed COM interfaces. Moved all session walking into a single C# `[W]::GetSessions()` where C# casts emit QI at compile time; PowerShell only receives the final `string[]`.
  3. Every COM method needed `[PreserveSig]`; without it `IsSystemSoundsSession()` returned 0 for every session (all apps showed as "System Sounds"). With it, real apps resolve correctly.

---

## [PR #29] fix: electron-builder config for monorepo packaging
**Branch:** `fix/electron-builder-packaging` → `master`
**Date:** 2026-05-30

### Fixed
- **`electronVersion: "33.4.11"`** added to `electron-builder.yml` — builder couldn't detect Electron (it lives in `apps/main/node_modules`, not root).
- **`apps/main/package.json`** included in the bundled app root via `files` — builder requires `app/package.json` inside the app bundle; tsc doesn't emit it.
- **`package.json`** (root) — added `description`/`author` to silence warnings.
- Produces `release/Dashboard-0.1.0-arm64.dmg` on macOS arm64.

---

## [PR #28] feat: save and name custom themes
**Branch:** `feat/named-custom-themes` → `master`
**Date:** 2026-05-30

### Added
- **Named custom themes** — save any custom color set under a name (Zustand persist).
- **Custom themes submenu** — "Create new" first; saved themes below a divider, each with a color swatch + hover-reveal ✕ delete.
- **Delete confirmation modal** — fixed modal with Cancel / Delete.
- **Save-as section** in the color editor — name input + Save button.
- `SavedCustomTheme` (`{ id, name, colors }`) + `saveCustomTheme` / `deleteCustomTheme` / `applyCustomTheme` actions; `activeCustomId` highlights the active saved theme.

### Changed
- `setCustomColors` clears `activeCustomId` (colors become "unsaved" once edited).
- Opening Themes while a custom theme is active goes straight to the custom submenu.

---

## [PR #27] feat: Twitch widget — channel search + in-tile playback
**Branch:** `feat/twitch-widget` → `master`
**Date:** 2026-05-30

### Added
- **New `twitch` widget** mirroring YouTube: search channels, select one to play the live stream embedded in the tile, with a search overlay that keeps playback mounted in the background.
- **`packages/shared/src/types/twitch.ts`** — `TwitchChannel` + `TwitchSearchPage`.
- **`packages/server/src/routes/twitch.ts`** — `GET /api/twitch/search?q=` proxy. Auth uses a cached **client-credentials app access token** (no user OAuth); refreshes before expiry and on 401.
- **`apps/renderer/src/widgets/twitch/`** — `TwitchWidget.tsx` + `useTwitch.ts`. Registered in `lib/layouts.ts` and `DashboardGrid.tsx`.
- **`generateLayout()`** now appends any visible widget missing from a preset's BSP tree as a bottom full-width row, so `twitch` appears across all presets.
- **`.env.example`** — `TWITCH_CLIENT_ID`/`TWITCH_CLIENT_SECRET`/`TWITCH_REDIRECT_URI` (the `localhost` form — Twitch permits non-https only for the literal `localhost` host).
- **Settings UI** (`SettingsModal.tsx`) — grouped credential inputs (Alpaca, Twitch) with show/hide toggles; encrypted via `safeStorage` IPC; server restarts with new env on save.
- **App icon**, **packaging fixes** (`asar: false`; server spawn path; `restartServer()`), **credential IPC** (`credentials:get-all`/`save-all`).

### Notes / TODO
- **Playback `parent` param** — works in dev (renderer on `localhost`); a packaged `file://` build needs the localhost embed proxy (added later in #44).
- `TWITCH_REDIRECT_URI` is unused (search/playback are app-token only) — kept for future user OAuth.

---

## [PR #25] feat: custom theme, distinct swatches, Themes label
**Branch:** `feat/theming-updates` → `master`
**Date:** 2026-05-30

### Added
- **Custom theme** — four color pickers (Background, Cards, Borders, Text) with live preview; hex + `rgb()` input + native swatch. All 13 semantic tokens derived via linear mixing in `src/lib/colorUtils.ts`. Semantic data colors (stock green/red, hardware read/write) untouched.
- **`src/lib/colorUtils.ts`** — `parseHex`, `hexToArr`, `buildCustomVars`, `CUSTOM_VAR_KEYS`.
- **`CustomColors`** exported from `themeStore.ts` — persisted to localStorage.

### Changed
- **ThemeMenu** now shows a `Themes` label + active-color bubble; two-panel (list → custom editor).
- **Distinct swatches** for similar greys (Contrast → yellow, Dracula → purple, Nord → frost cyan); Nord/Dracula CSS vars pushed bluer/more-purple.
- **`App.tsx`** applies custom vars via `useLayoutEffect` on `documentElement` when `theme === 'custom'`.

---

## [PR #24] feat: theme menu expansion — 10 additional themes
**Branch:** `claude/theme-menu-expansion` → `master`
**Date:** 2026-05-30

### Added
- **10 new themes** in `src/themes.ts` + `src/index.css` (`[data-theme]` blocks), total 15: Forest, Sunset, Dracula, Nord, Solarized, Crimson, Mocha, Neon, Sandstorm, Arctic. Each defines all 13 semantic tokens, so widgets pick them up with no changes. `ThemeMenu` already renders from `THEMES`.

---

## [PR #23] feat: theming system — 5 themes, ThemeMenu
**Branch:** `feat/theming` → `master`
**Date:** 2026-05-27

### Added
- **`tailwind.config.ts`** — 13 semantic tokens backed by CSS custom properties (`th-bg`, `th-surface`, `th-elevated`, `th-overlay`, `th-line`, `th-hi`, `th-2`, `th-3`, `th-ghost`, `th-accent`, `th-bar`, `th-invert-bg`, `th-invert-text`), all supporting opacity modifiers via `rgb(var(--t-*) / <alpha-value>)`.
- **`src/themes.ts`** — `ThemeId` union + `THEMES` array (5 themes).
- **`src/store/themeStore.ts`** — Zustand persist; default `midnight`.
- **`src/index.css`** — `[data-theme]` blocks for all 5; resize-handle + grid-placeholder styles use tokens.
- **5 themes:** Midnight (default), Slate, Ocean, Contrast, Rose.

### Changed
- **`App.tsx`** applies `data-theme`; root is `bg-th-bg`.
- **`Titlebar.tsx`** — added `ThemeMenu`.
- **`WidgetShell.tsx`** + **all 8 widgets** — `zinc-*` → `th-*` tokens (semantic data colors intentionally untouched).

---

## [PR #22] feat: dynamic BSP layouts + general UI polish
**Branch:** `feature/general-fixes` → `master`
**Date:** 2026-05-26

### Added
- **`layouts.ts`** — Binary Space Partition (BSP) layout engine.
  - `SplitNode` discriminated union (`leaf | v-split | h-split`) with constructors `l / v / h`.
  - `PRESET_TREES` — each preset encoded as a BSP tree, verified column-by-column.
  - `pruneTree(node, visible)` — removes hidden leaves; surviving siblings expand to fill (gap-free at any count).
  - `renderTree(...)` — walks the pruned tree into integer-grid `Layout[]`.
  - `generateLayout(presetName, visibleIds)` — gap-free `Layout[]` for any subset, or `null`.

### Changed
- **`layoutStore.ts`** — `applyPreset` / `hideWidget` / `showWidget` / `resetToDefault` regenerate gap-free via `generateLayout` (with `autoFillLayout` fallback).

### Notes
- Static `PRESETS[]` retained as fallback + source of truth for ratios.
- Titlebar: Layouts/Widgets menus, pinned-preset quick buttons, centered clock (ET).
- Stocks: market-session status dot. Hardware: defaults to sparks view.

---

## [PR #20] feat: YouTube widget — search, player, all layouts
**Branch:** `feat/youtube-widget` → `master`
**Date:** 2026-05-26

### Added
- **`YoutubeWidget.tsx`** — search + embedded player. Search triggers on Enter/arrow (no per-keystroke search — preserves quota); results cached 5 min. Clicking a result plays it in a `youtube-nocookie.com/embed/` iframe (`autoplay=1`).
- **`packages/server/src/routes/youtube.ts`** — `GET /api/youtube/search?q=&pageToken=`; YouTube Data API v3; decodes title entities; returns 503 if `YOUTUBE_API_KEY` unset.
- **`packages/shared/src/types/youtube.ts`** — `YoutubeVideo`, `YoutubeSearchPage`. **`useYoutube.ts`** — `useYoutubeSearch(query)`.
- **`.env`** — `YOUTUBE_API_KEY=` placeholder.

### Changed
- **State-machine UX** (home / search / playing): scaling YouTube wordmark home; search view with back arrow + autofocus; playing view with iframe + 44px control bar (title, channel, search-without-stopping, close). Resume-on-back keeps the iframe mounted at `height:0` to preserve playback position.
- **All presets include YouTube** — every preset reworked to cover 24×22 gap-free; added `ALL_WIDGET_IDS` + `autoFillLayout()` so any widget missing from a stored/custom layout is appended to the bottom row. `applyPreset`/`resetToDefault`/`onRehydrateStorage` run `autoFillLayout`.

### API key required
YouTube Data API v3 key (Google Cloud Console). Free tier 10,000 units/day; search = 100 units (~100 searches/day).

---

## [PR #19] fix: weather + hardware scroll broken on Windows (callback ref)
**Branch:** `fix/scroll-callback-ref` → `master`
**Date:** 2026-05-26

### Fixed
- **Root cause** — both widgets used `useRef` + `useEffect(fn, [])`; the effect fired before the scrollable element existed (loading/error early returns render first), so `ref.current` was null and the effect never re-ran.
- **Fix** — replaced `useRef` with a `useState` callback ref (`ref={setEl}`) so React calls the setter on mount, triggering `useEffect([el])` with the real element.
- **`WeatherWidget`** — hourly wheel + drag now work; normalises `deltaMode === 1` (Windows line-mode scroll) by ×40.
- **`HardwareWidget`** — vertical drag-to-scroll wires up after data loads.

---

## [PR #18] feat: calendar widget
**Branch:** `feat/calendar-widget` → `master`
**Date:** 2026-05-26

### Added
- **`CalendarWidget.tsx`** — pure-JS date rendering, no API. Shows one or more months depending on space, using the callback-ref + retry-RAF pattern so it measures on first render.
  - Each month: name+year header, Su–Sa row, 6×7 date grid (always 6 rows). Today gets a filled circle. Minimum 155×195px per month; tiles additional months in a CSS grid at larger sizes; with 3+ months the current month anchors second.
- **`calendar`** added to `WidgetId`, `WIDGET_TITLES`, `WIDGET_COMPONENTS`; all presets reworked to include it.

---

## [PR #17] feat: titlebar with window drag + expanded layout presets
**Branch:** `feat/titlebar-and-layouts` → `master`
**Date:** 2026-05-25

### Added
- **`Titlebar.tsx`** — 32px bar above the grid. "nishboard" label left; whole bar carries `-webkit-app-region: drag`; right side hosts preset buttons with `no-drag`. Replaces the old floating `LayoutToolbar`.
- **Layout presets** — renamed "Stocks Focus" → "Markets"; added **Focus**, **Chill**, **Wide**.

### Changed
- **`App.tsx`** — `flex-col`; Titlebar above a `flex-1` grid.
- **`DashboardGrid.tsx`** — `useRowHeight` subtracts `TITLEBAR_H` (32px).
- **`LayoutToolbar.tsx`** — deleted.

---

## [PR #16] fix: Spotify widget resize broken on macOS on fresh `pnpm dev`
**Branch:** `fix/spotify-resize-mac` → `master`
**Date:** 2026-05-25

### Fixed
- **Root cause** — `SpotifyWidget`'s conditional early returns don't render the `ref` div, so `containerRef.current` is null when `useLayoutEffect([])` fires; with an empty dep array the ResizeObserver is never set up and the widget stays `sm` forever.
- **Fix** — `useState` callback ref + `useEffect([containerEl])`. Retained a retry-RAF loop because Chromium can return `0` from `getBoundingClientRect` for several frames while the flex row composites.

---

## [PR #15] fix: weather hourly strip — hide scrollbar, add wheel + drag-to-scroll
**Branch:** `fix/weather-scrollbar-windows` → `master`
**Date:** 2026-05-25

### Fixed
- **Scrollbar hidden cross-platform** (`index.css`) — added explicit `.scrollbar-none` rules (`::-webkit-scrollbar { display:none }`, `scrollbar-width: none`, `-ms-overflow-style: none`). The class name existed before with no backing CSS, so Windows always showed the native bar.
- **Wheel → horizontal scroll** + **click-and-drag pan** (`WeatherWidget.tsx`) on the hourly strip; cursor → `grabbing`; listeners on `window` so drag continues off-strip.

### Changed
- **`CLAUDE.md`** — Git Workflow updated to "Do NOT auto-merge — wait for Nish to explicitly say 'merge'".

---

## [PR #14] chore: document git workflow + memory protocol in CLAUDE.md
**Branch:** `chore/claude-md-workflow-rules` → `master`
**Date:** 2026-05-25

### Changed
- **`CLAUDE.md`** — added **Git Workflow** (branch-first, CHANGELOG-before-PR, branch naming) and **Memory Protocol** (preferences go into both committed CLAUDE.md and local machine memory).

---

## [PR #13] fix: Spotify — conditional text scroll + macOS sizing init
**Branch:** `fix/spotify-scroll-overflow` → `master`
**Date:** 2026-05-25

### Fixed
- **Conditional scroll** (`ScrollingText`) — text only animates when it actually overflows; a `ResizeObserver` re-measures on width change (1px tolerance to avoid spurious animation).
- **macOS sizing init** — `getBoundingClientRect().height` can return `0` inside `useLayoutEffect` before the flex row composites; a `requestAnimationFrame` re-seed reads the correct height after first paint.

---

## [PR #12] feat: Spotify scrolling-text marquee + ResizeObserver timing fix
**Branch:** `fix/spotify-bugfixes` → `master`
**Date:** 2026-05-26

### Added
- **Scrolling text** (`SpotifyWidget.tsx`) — track/artist/album scroll horizontally instead of truncating: 2s pause → 40px/s scroll → 2s pause → instant reset → repeat (Web Animations API). Short text stays static.

### Fixed
- **ResizeObserver timing** — `useLayoutEffect` instead of `useEffect`; seeds the initial `SizeVariant` from `getBoundingClientRect()` to avoid a stuck `sm` layout.
- **`xs` dead-zone** — compact layout switched to `justify-center gap-3`.

---

## [PR #11] feat: Spotify widget — 5-tier responsive layout
**Branch:** `feat/spotify-responsive-5tier` → `master`
**Date:** 2026-05-26

### Changed
- **5-tier `SizeVariant`** (`SpotifyWidget.tsx`) driven by a `ResizeObserver`: `xs` <200, `sm` 200–299, `md` 300–399, `lg` 400–479, `xl` ≥480px — album art and control icons scale per tier. `VolumeSlider` icon/width scale at `lg`/`xl`.

---

## [PR #10] fix: Spotify expanded layout flex pass-through
**Branch:** `fix/spotify-layout-flex` → `master`
**Date:** 2026-05-25

### Fixed
- **Expanded layout not filling height** (`SpotifyWidget.tsx`) — `h-full` could resolve to 0 in Chromium when the parent is `flex-1 min-h-0` without explicit height. Fixed by making the wrapper `flex-1 min-h-0 flex flex-col` and the expanded root `flex-1 flex flex-col` (inherit flex sizing, not percentage height).

---

## [PR #9] fix: Spotify widget bugfixes — liked songs, volume slider, responsive, icon polish
**Branch:** `fix/spotify-bugfixes` → `master`
**Date:** 2026-05-25

### Fixed
- **Liked Songs 400** — `/v1/me/tracks` caps at 50; server was sending 100. Now clamps that branch to `Math.min(50, …)`.
- **Volume slider jumping back** — `useSpotifyVolume.onSettled` immediately invalidated `now-playing`, refetching Spotify's stale volume over the optimistic update. Removed `onSettled`; 3s polling syncs.
- **Playlist icon color** — `text-zinc-600` → `text-zinc-500`.
- **Responsive expanded layout** — true `h-full flex flex-col` (title top, art in `flex-1` grow zone, controls bottom).

### Changed
- **Header removed** — green dot + "SPOTIFY" stripped (~32px); search/playlist icons moved inline.

---

## [PR #8] feat: Spotify search dialog with play / add-to-queue
**Branch:** `feat/spotify-search` → `master`
**Date:** 2026-05-25

### Added
- **Search dialog** (`SpotifySearchDialog.tsx`) — portal'd overlay, 250ms debounced, Esc/backdrop closes. Result rows with **▶ Play** / **+ Queue** + inline feedback.
- `GET /api/spotify/search?q&limit` — proxies Spotify search (`type=track,episode`); 30s cache, LRU at 100.
- `POST /api/spotify/queue { uri, deviceId? }`.
- `SpotifySearchResults` type; `useDebouncedValue`, `useSpotifySearch`, `useQueueTrack` hooks.

### Notes
- `market=from_token` omitted (scope not present). Queue requires an active playback context.

---

## [PR #7] feat: Spotify widget — now playing, playlists, track list, podcasts, OAuth
**Branch:** `feature/spotify-widget` → `master`
**Date:** 2026-05-25

### Added
- `packages/server/src/routes/spotify.ts` — full implementation:
  - **PKCE OAuth:** `GET /auth-url`, `GET /callback`. Tokens persisted to `~/.dash/spotify_tokens.json`; auto-refresh < 60s from expiry.
  - `GET /auth-status`, `GET /now-playing` (2.5s cache, podcast support via `additional_types=track,episode`).
  - `POST /play`, `/pause`, `/next`, `/previous`, `/seek`, `/volume`, `/shuffle`, `/repeat`.
  - `GET /playlists` (20/page, Liked Songs synthetic item), `GET /playlist-tracks` (100/page), `GET /devices` (5s cache).
  - `POST /play-context`, `POST /play-track`.
- `packages/shared/src/types/spotify.ts` — `TrackData`, `SpotifyPlaylist`, `SpotifyDevice`, page types.
- `useSpotify.ts` — infinite queries, devices, play-context/play-track, optimistic playback mutations.
- `SpotifyWidget.tsx` — Connect (PKCE via `shell.openExternal`), now-playing (art, smooth progress, controls, shuffle/repeat, volume, ±15s), playlist panel (infinite scroll, device chips, Liked Songs), podcast now-playing.
- `apps/main` — `spotify:open-auth` IPC + preload. `apiClient` fix: omit `Content-Type` when no body; skip `res.json()` on 204.

### Notes
- Redirect URI `http://127.0.0.1:7432/api/spotify/callback` must be registered in the Spotify dashboard. Token file: `~/.dash/spotify_tokens.json` (delete to force re-auth).

---

## [PR #6] feat: hardware widget — CPU/GPU/RAM/disk/network with bars + sparklines
**Branch:** `feature/hardware-widget` → `master`
**Date:** 2026-05-25

### Added
- `packages/server/src/routes/hardware.ts` — `systeminformation`, all subsystems in parallel: CPU (static brand/cores cached + live load/temp), GPU (highest-VRAM controller; nvidia-smi on Windows), RAM (`mem.active` + swap), disk I/O (`fsStats`) + per-mount usage (`fsSize`, virtual filtered), network (Mbps, loopback excluded), battery (when present), uptime. 900ms cache.
- `packages/shared/src/types/hardware.ts` — extended `CpuData`/`GpuData`/`HardwareData` + `DiskUsage`.
- `useHardware.ts` — 1s refetch + 60-entry rolling history buffers.
- `HardwareWidget.tsx` — **Bars** + **Sparks** (Recharts) modes; per-core mini bars; temp color-coding; Configure panel (toggle sections, persisted to `hardware-config`); placeholders rather than unmounting.

### Notes
- Windows GPU metrics need NVIDIA drivers (nvidia-smi). macOS Apple Silicon GPU usage unavailable; battery on MacBooks. Disk I/O is 0 on the first poll.

---

## [PR #5] feat: sound widget — volume, mute, device switching, Windows app mixer
**Branch:** `feature/sound-widget` → `master`
**Date:** 2026-05-25

### Added
- `packages/server/src/routes/sound.ts` — **macOS:** `osascript` (volume/mute) + `SwitchAudioSource` (devices). **Windows:** `AudioDeviceCmdlets` preferred, WASAPI inline-C# fallback (`IAudioEndpointVolume`). **App mixer (Windows):** `IAudioSessionManager2` enumeration (one row per PID); names via bulk `Get-Process`. `POST /api/sound/sessions/volume`. 5s cache, cleared on mutation.
- `packages/shared/src/types/sound.ts` — `AudioSession` + `sessions[]`.
- `useSound.ts` — 5s poll + optimistic mutations.
- `SoundWidget.tsx` — master slider + mute, output device list, App Mixer (Windows, hidden when empty). Sliders sync from parent only when pointer is up (no snap-back).
- `packages/server/src/cache/SimpleCache.ts` — added `clear()`.

### Notes
- macOS device switching needs `brew install switchaudio-osx`. Windows device switching needs `Install-Module AudioDeviceCmdlets` (volume/mute work without it via WASAPI).

---

## [PR #4] feat: stocks widget — Alpaca IEX REST snapshots, card grid, editable watchlist
**Branch:** `feature/stocks-widget` → `master`
**Date:** 2026-05-24

### Added
- `packages/server/src/routes/stocks.ts` — Alpaca IEX REST: `?symbols=` (max 50; defaults to 8 majors); snapshots + 5-min bars in parallel (bars non-critical); market-hours via `Intl.DateTimeFormat` (`America/New_York`); 5s cache.
- `apps/renderer/src/store/stocksStore.ts` — Zustand persist watchlist.
- `useStocks.ts` — 5s refetch, watchlist as query param.
- `StocksWidget.tsx` — 2-col card grid (triangle, ticker, % change, Recharts sparkline, price); pencil → watchlist edit modal; market status dot.

### Changed
- `packages/shared/src/types/stocks.ts` — added `sparkline: number[]`.

### Removed
- `services/alpacaWs.ts` + `services/stocksService.ts` — WebSocket approach dropped (REST-only).

### Notes
- Alpaca IEX = US equities only (no futures/crypto); the watchlist modal surfaces this.

---

## [PR #3] feat: weather widget — Open-Meteo, 15-min cache, full forecast UI
**Branch:** `feature/weather-widget` → `master`
**Date:** 2026-05-24

### Added
- `packages/server/src/cache/SimpleCache.ts` — generic in-memory TTL cache.
- `packages/server/src/routes/weather.ts` — Open-Meteo → `WeatherData`, 15-min cache. Austin TX hardcoded (lat 30.2672, lon -97.7431); current + 12 hourly + 5-day daily; °F, mph, `America/Chicago`.
- `useWeather.ts` — TanStack Query, 15-min interval.
- `weatherCodes.ts` + `WeatherIcon.tsx` — WMO code → label/icon.
- `WeatherWidget.tsx` — current temp + condition + icon, 4-stat row, feels-like, horizontal hourly strip, 5-day daily strip.

---

## [PR #2] feat: layout engine — resizable/draggable grid with presets
**Branch:** `feature/layout-engine` → `master`
**Date:** 2026-05-24

### Added
- `react-grid-layout` v1 replacing the static CSS grid. Each widget resizable from all 8 handles; drag-to-reorder via title grip; layout persisted to localStorage via Zustand `persist`.
- 4 presets (Default, Stocks Focus, Media, System), `WidgetShell`, `LayoutToolbar`, `DashboardGrid` (`WidthProvider`), `layoutStore`, `src/lib/layouts.ts`, `cn()` helper. Dark resize handles visible on hover.

### Changed
- **`App.tsx`** — inline grid → `<DashboardGrid />` + `<LayoutToolbar />`.
- **`index.css`** — react-grid-layout/react-resizable base styles + dark overrides. All presets mathematically gap-free; `compactType='vertical'`; dynamic `rowHeight` from window height.

### Fixed
- `react-resizable` added as a direct dep (pnpm strict hoisting blocked its CSS). Downgraded `react-grid-layout` v2 → v1 (stable `WidthProvider` API). Fixed a Default-preset bottom-right gap.

---

## [PR #1] feat: monorepo scaffold — Electron + Vite + Fastify + Turborepo
**Branch:** `feature/monorepo-scaffold` → `master`
**Date:** 2026-05-24

### Added
- Turborepo + pnpm workspaces with 4 packages: `apps/main` (Electron, CJS), `apps/renderer` (React 18 + Vite + Tailwind), `packages/server` (Fastify on :7432), `packages/shared` (types).
- `apps/main` — BrowserWindow (dev `loadURL :5173` vs prod `loadFile`), typed `contextBridge` preload, IPC handlers, server spawn with health-check polling, `tsc-watch` dev loop.
- `packages/server` — Fastify + CORS + dotenv; 5 route namespaces (501 stubs).
- `packages/shared` — Weather/Spotify/Stocks/Hardware/Sound + IPC/ElectronAPI types.
- `apps/renderer` — typed `apiClient`, `window.electron` typing, placeholder widgets, TanStack Query.
- Tooling — `CLAUDE.md`, `SPEC.md`, `.env.example`, `electron-builder.yml` (Win NSIS / mac DMG), `turbo.json`, `tsconfig.base.json`, `pnpm-workspace.yaml`.

### Architecture decisions
- All external API calls route through Fastify; shared types never redefined. In dev, Vite + tsc paths alias `@dash/shared` to TS source (no build step). Swapped Polygon.io → Alpaca IEX; Spotify redirect URI uses `127.0.0.1`.
