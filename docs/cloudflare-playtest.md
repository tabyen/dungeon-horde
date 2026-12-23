# Crawler on Cloudflare

The site branch contains V1 and builds Crawler II from a pinned commit of
`prototype/rogue-floor`. Fetch the prototype branch in a full clone before
building. Run `npm ci` with Node 24+ and use `npm run dev` for local D1.
The home page is at /, V1 at /v1/, and the invitation form at /v2/.
Old /?room= links go to V1. The GitHub Pages copy and native shell stay on V1.

Only dist/public is served as static files. The Worker contains the V2 game
and checks each game request against a non-revoked invitation and a 30-day
session. The public repository still contains the game source. A reusable
invitation identifies its holder, not a verified person. Give each tester
their own code. Revoking an invitation stops future access and reporting,
but cannot erase a game already downloaded into a browser.

## Deployment

Run these from the site worktree. Review migrations first. Migration 0007
adds three tables and leaves leaderboard tables alone. The deploy script
builds both games and applies pending remote migrations before publishing.
Run npm scripts instead of invoking wrangler deploy on an old build.

```sh
npm test
npm run build:site
npx wrangler deploy --dry-run
npx wrangler d1 migrations list crawler-scores --remote
npm run deploy
```

When changing builds, review the integration in scripts/build-site.mjs,
the build numbers in site/index.html and worker/playtest.js, the data
validation and the consent copy. Test a local game before deploying.
Old clients can keep their original build loaded until refreshed.

## Private operator commands

Commands default to local data. Add --remote only for Cloudflare.
Use a private directory for generated files. Keep them out of shared drives
and source control. Never share the entire list with a tester.

```sh
mkdir -p playtest-private
npm run playtest -- invite 10 playtest-private/invites.csv --remote
npm run playtest -- list --remote
npm run playtest -- summary --remote
npm run playtest -- export playtest-private/crawler-playtests-01.json --remote
npm run playtest -- revoke T-000000000001 --remote
npm run playtest -- delete-reports T-000000000001 --remote
```

Use a new filename for every export or invitation batch. The invitation
CSV contains the only plaintext copies. D1 holds SHA-256 digests of random
96-bit codes. Revoke and reissue lost codes. Replace the example tester ID
with the actual ID. Deleting reports does not revoke access. Revoke first
to prevent queued reports from arriving after deletion.

Sharing defaults off. Opted-in runs sync on finish, abandon or page hide.
Uploads on closing a tab are best effort. Pending runs retry on reconnection
or reopening with the same tester and sharing enabled. Sign-out drops
pending uploads from that tab. Previously stored local journals are never
bulk imported. The local journal is separate for each tester. Reports are
self-reported gameplay data, not trusted scores. Review and remove stored
data when the playtest ends, including private copies of exports.
