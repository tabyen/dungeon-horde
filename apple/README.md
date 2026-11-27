# Crawler — iOS and Mac shell

A native SwiftUI shell around the existing web game, per `docs/ios-mac-app-plan.md`.
One multiplatform target: iOS 17+ (iPhone and iPad) and native macOS 14+ (not
Catalyst). The game itself is the repo's JS/CSS/assets, bundled into the app and
served from a custom scheme, so it plays fully offline; only the score wall talks
to the Cloudflare Worker.

## How it fits together

- **`Bundle Web Game` build phase** runs `npm run store:web` at the repo root and
  copies `dist/` into the app's resources. The dist build pins
  `__CRAWLER_API = https://crawler.tabyen.workers.dev`, sets `__CRAWLER_STORE`,
  and `__CRAWLER_EDITION = "paid"`. npm must be on the PATH (Homebrew and
  /usr/local paths are appended in the script).
- **`DistSchemeHandler`** serves the bundled `dist/` at `crawler://app/…`, giving
  the page a stable origin (sane localStorage, no `file://` quirks).
- **`NativeBridge`** implements the messages `js/native.js` posts:
  haptics (iOS only), keep-awake while a run is live, the share sheet for room
  codes, external links to the default browser, and key-value save/load in
  `UserDefaults` (prefix `web.`). At document start it injects
  `__CRAWLER_NATIVE` (platform), `__CRAWLER_NATIVE_STATE` (a snapshot of the
  natively saved keys, so best runs survive a WKWebView storage purge), and
  `__CRAWLER_DPR_CAP = 3`.
- **Lifecycle**: `GameView` watches `scenePhase` and calls
  `__crawlerSetHidden(...)` in the page, which pauses the run and suspends audio
  (the page's own `visibilitychange` hook covers most cases; this makes it
  airtight). On the Mac, Edit-menu Pause (⌘.) and Mute (⇧⌘M) call into the page
  the same way.

## Building

Requires Xcode 16 or newer (the project uses filesystem-synchronized groups) and
Node/npm for the web build.

```sh
open apple/Crawler.xcodeproj
```

Pick a run destination (iPhone simulator, your device, or My Mac) and run. For a
device or an archive, set your development team under Signing & Capabilities —
signing is `Automatic` and the bundle id is `dev.tabyen.crawler` (change both to
match your account).

## Still to do before the App Store (plan phases 3–4)

- App icon: the appiconset is wired up but has no images yet — redraw the
  lantern mark from the favicon at 1024×1024 (iOS) and the mac sizes.
- Verify wall signing from the shell against the production Worker (the Worker
  now allows the `crawler://app` and `null` origins).
- Game Center boards/achievements and iCloud key-value sync (optional, 1.1).
- Store assets, privacy nutrition label (name, score/run stats, coarse IP for
  rate limiting; nothing linked to identity, no tracking → no ATT prompt),
  moderation flow write-up, TestFlight.

## QA checklist (from the plan)

- Oldest supported iPhone (SE-class) and an iPhone Pro at 120 Hz.
- iPad in both orientations.
- Mac: trackpad + keyboard, fullscreen, external display.
- Airplane mode: play works, wall fails calmly, signing resumes when online.
- Background/foreground: run pauses, audio never leaks after backgrounding.
- Kill and relaunch after a best run: best run survives (native store).
