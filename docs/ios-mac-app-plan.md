# Crawler on iOS and Mac — conversion plan

Goal: ship Crawler (dungeon-horde) as an iPhone/iPad app and a Mac app, keeping the
live web version and the shared score wall, with one game codebase.

> **Status (Nov 2026):** Phases 0–2 are implemented. The bridge/persistence seam is
> `js/native.js`; the Swift shell is `apple/Crawler.xcodeproj` (see
> `apple/README.md`); the Worker allows the app origin and records a `platform`
> on sessions (migration 0006). Haptics and keep-awake (Phase 3 items 1) are
> wired. Outstanding: app icon artwork, on-device QA, Game Center/iCloud, and all
> of Phase 4 (store assets, labels, TestFlight, submission).

## Recommendation

Wrap the existing web game in a **native Swift shell (SwiftUI + WKWebView)**, one
multiplatform Xcode project with an iOS target and a native macOS target. The game
JS/CSS/assets are bundled inside the app (built by the existing `npm run store:web`),
so the game plays fully offline; only the wall talks to the Cloudflare Worker.

Why this and not the alternatives:

- **Native rewrite (SpriteKit/Swift)** — the game is ~3,500 lines of tightly tuned
  vanilla JS. A rewrite forks the game into two codebases that will drift, and Canvas
  2D at ~110 enemies is well within WKWebView performance on any supported device.
  Only revisit if profiling in the shell shows real frame drops.
- **Capacitor** — viable, but it drags in a Node build system this project
  deliberately doesn't have. The only native features we need (haptics, idle timer,
  share sheet, Game Center) are a few small `WKScriptMessageHandler` bridges.
- **PWA / "Add to Home Screen"** — already works, but no App Store presence, no
  haptics/Game Center, and Apple's storage eviction can delete best runs.

Groundwork that already exists and gets reused:

- `scripts/store-web.mjs` builds a portal-free `dist/` and sets `__CRAWLER_API`,
  `__CRAWLER_STORE`, `__CRAWLER_EDITION`.
- Touch controls (drag stick), `viewport-fit=cover` safe areas, auto-pause on
  `visibilitychange`, Android-style back handling, dt clamped at 50 ms.
- Worker serves `/privacy` and `/support` pages; `/api/reports` gives the wall a
  user-content report path; `validate.js` has a name blocklist; sessions + server-side
  run progress stop forged scores.

## Phase 0 — game fixes and polish (benefits web too)

Do this before the shell so the shell wraps a game we're happy with.

1. **Collect the known issues.** The ticket says "updates, improvements and fixes" —
   enumerate them (playtest session + kanban notes) into concrete items. Candidates
   spotted in code review below; merge with Jonathan's own list.
2. **WebView input hygiene.** Ensure no double-tap zoom, long-press callout, text
   selection, or rubber-band scrolling can trigger during play (CSS `touch-action`,
   `-webkit-user-select`, `overscroll-behavior`; the rest is WKWebView config in
   Phase 1).
3. **Audio lifecycle.** `audio.js` resumes a suspended context on beep, but add an
   explicit resume on foreground/`visibilitychange` and suspend while paused or
   hidden so sound never leaks after backgrounding.
4. **Pixel density.** DPR is capped at 2 (`js/game.js:356`); try 3 on modern iPhones
   and keep 2 as the fallback if the frame budget suffers. Test at 120 Hz ProMotion —
   the dt-based loop should be fine, but confirm spawn/anim tuning at small dt.
5. **Offline wall UX.** When the API is unreachable (airplane mode), the wall and
   "Sign the wall" should fail with a calm message and never block play. Verify and
   tidy.
6. **Bridge seam.** Add one tiny module (e.g. `js/native.js`) that no-ops on the web
   and, when `window.webkit?.messageHandlers` exists, forwards: `haptic(kind)`,
   `keepAwake(on)`, `share(text)`, `openExternal(url)`, `save(key, value)` /
   `load(key)`. Call it from the existing hit/level-up/death code paths.
7. **Persistence seam.** Route `crawler-best`, `crawler-name`, `crawler-room`,
   `crawler-difficulty` through `native.js` (localStorage on web, native store in the
   app). WKWebView localStorage can be purged; best runs shouldn't die with it.

## Phase 1 — the Xcode shell

New directory `apple/` in this repo (Xcode project checked in; `dist/` copied in by a
build phase that runs `npm run store:web`).

1. **Project**: Multiplatform SwiftUI app, targets iOS 17+ and macOS 14+ (native
   macOS, not Catalyst — the Mac build then has a real menu bar, resizable window,
   and proper fullscreen; keyboard controls already exist in the game).
2. **Serving the game**: a `WKURLSchemeHandler` (e.g. `crawler://app/…`) serving the
   bundled `dist/`. This gives a stable origin (sane localStorage, no `file://`
   quirks). `__CRAWLER_API` stays pinned to `https://crawler.tabyen.workers.dev`.
3. **WKWebView config**: inline media playback, no link preview, no back/forward
   gestures, `isInspectable` in debug, transparent background behind the canvas,
   ignore safe-area auto-insets (the page handles them).
4. **Bridge (Swift side)**: implement the `native.js` messages —
   - haptics via `UIImpactFeedbackGenerator`/CoreHaptics (no-op on Mac),
   - `UIApplication.isIdleTimerDisabled` while a run is live,
   - `UIActivityViewController`/`NSSharingServicePicker` for room codes,
   - external links (portal, privacy, support) open in the default browser,
   - key-value save/load in `UserDefaults`.
5. **Lifecycle**: on `scenePhase != .active`, call into the page to pause (the
   `visibilitychange` hook mostly covers this; the bridge makes it airtight) and
   suspend audio.
6. **Mac specifics**: sensible default window (e.g. 1280×800, min 900×600),
   `Cmd+F` fullscreen, standard menu with Pause/Mute items that call `handleBack()`
   / mute via the bridge.
7. **App identity**: icon (the lantern mark from the favicon, redrawn properly),
   launch screen matching `#0c0908`, display name "Crawler" (check App Store name
   availability — may need "Crawler: There Is a Room at the Bottom").

## Phase 2 — backend adjustments

Small; the Worker already does almost everything.

1. **CORS**: `allowOrigin()` in `worker/index.js` allowlists web origins. The app's
   custom scheme sends `Origin: crawler://app` (or none) — add it to the allowlist
   and test signing from the shell.
2. **Telemetry split**: include a `platform` field (or distinct User-Agent) on
   `/api/sessions` so store-review traffic and app players are distinguishable from
   web. Optional but cheap now, annoying later.
3. **Rate limits**: confirm IP-based throttling behaves for NAT'd mobile traffic.

## Phase 3 — native platform features

Ordered by value; 1–2 are enough for launch.

1. **Haptics** on hits taken, level-up, death, descend (wired in Phase 0/1).
2. **Game controller support**: verify the web Gamepad API works inside WKWebView
   (it should on modern iOS); otherwise bridge `GCController`. Mac gets this free
   with keyboard.
3. **Game Center**: mirror the three difficulty boards as GC leaderboards and add
   achievements (first descent, floor 5, no-light win…). The wall stays the
   cross-platform board; GC is additive. Can ship in 1.1.
4. **iCloud** (`NSUbiquitousKeyValueStore`) for best runs and saved name across the
   user's devices. Can ship in 1.1.

## Phase 4 — App Store readiness

1. **Business model**: decide paid-up-front (matches `__CRAWLER_EDITION = "paid"`
   cosmetics, zero StoreKit work) vs free with a one-time unlock IAP (wider funnel,
   needs StoreKit + restore purchases). Recommendation: **paid up front** for v1;
   revisit after launch data.
2. **Review-risk mitigation (Guideline 4.2 "minimum functionality")**: thin web
   wrappers get rejected; ours is defensible because the game is bundled and fully
   offline, with native haptics/share/Game Center. Say so in review notes.
3. **User-generated content (the wall)**: Apple requires filtering, reporting, and
   timely moderation. Already have: name validation + blocklist, `/api/reports`.
   Add: a documented moderation flow (who reads reports, how a name gets removed —
   likely a small admin script against D1), and mention the room-code model (players
   mostly see their own room).
4. **Privacy**: nutrition label = name, score/run stats, coarse IP (rate limiting),
   none linked to identity, no tracking → no ATT prompt. `/privacy` and `/support`
   URLs already exist for App Store Connect.
5. **Age rating**: fantasy violence, mild — expect 9+/12+ via the questionnaire.
6. **QA matrix**: oldest supported iPhone (SE-class), iPhone Pro (120 Hz), iPad
   (both orientations — decide whether iPad is supported at launch or iPhone-only),
   MacBook (trackpad + keyboard), external display.
7. **Distribution**: iOS + Mac App Store via one submission. Also notarize a direct
   `.dmg` later if wanted — cheap once the Mac target exists.
8. **TestFlight** beta (iOS + Mac) before submission.

## Suggested milestones

| Milestone | Contents | Rough effort |
|---|---|---|
| M1 | Phase 0 fixes + bridge/persistence seams, shipped to web | 2–4 sessions |
| M2 | iOS shell playable on device, offline, saves safe | 2–3 sessions |
| M3 | Mac target, lifecycle polish, haptics, CORS/worker tweaks | 1–2 sessions |
| M4 | Store assets, privacy labels, moderation flow, TestFlight | 1–2 sessions |
| M5 | Submission + review fixes | elastic |

## Open questions for Jonathan

1. Paid up front, or free + unlock IAP? (Plan assumes paid.)
2. iPhone-only at launch, or iPhone + iPad + Mac in v1? (Plan assumes all three —
   the game already handles both input styles.)
3. App Store name: is "Crawler" worth fighting for, or go straight to the subtitle
   form?
4. Is there an Apple Developer Program membership active for this account already?
5. What's on the private fixes/improvements list? Those slot into Phase 0.
