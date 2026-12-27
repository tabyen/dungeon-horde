# Build 31 · Keeper’s Ring

The Build 30 Wizard banished the Keeper twice in about three seconds. Try keeping the five-kill requirement and changing where those kills count. The hero must be inside the ring at the instant a foe dies to the player. It has a radius of four tiles and follows the Keeper. Projectiles, poison and decoys use the same rule. Leaving preserves progress. The gold exit always works.

The HUD reports inside or outside and the number of qualifying kills. The journal counts kills on each side until the Keeper is banished. Arcane now shows a six-second sigil. Rupture sends out a violet wave. The journal measures the extra HP actually removed by marked hits, Rupture activations and stun targets. Crystal reminders never reveal undiscovered locations.

## Automated checks

From the prototype worktree, run `npm test` and `node scripts/build-warrior.mjs`. The builder uses the local esbuild binary or the ESBUILD environment variable. For the browser checks, use Playwright with Chromium. If needed install the test tools locally with `npm install --no-save --package-lock=false playwright esbuild` and `npx playwright install chromium`. Alternatively point NODE_PATH at an existing installation and CHROMIUM_PATH at the headless executable.

Run `node scripts/check-combinations.cjs` after building. The script loads the generated ring31 page in memory with a paused game loop, using temporary browser storage and no live playtest accounts. It exercises each hero with each of nine masteries and each of three escapes on seed 413811. It selects level 5 and 11 cards, activates the class skill, checks a mastery effect, then stages the Heart choice and verifies the escape outcome in the journal. Repeat after changes to skills, gifts or escapes.

The checks use controlled enemies, positions and elapsed times. They do not play through exploration, simulate player decisions, measure win rates or test whether a build is fun. Update the injected test bindings if the bundle or loop changes.

## Human playtests

No one needs to complete a checklist. Pick one question per run. Keep seed 413811 for comparisons, then vary the map when a pattern emerges.

1. Wizard, Arcane, Rupture, Banishment. Replay the earlier route. Can you tell when a mark expires? Does staying near the Keeper make you change your movement?
2. Rogue, Storm, Tailwind, Banishment. Does leaving a decoy make staying in the circle interesting or trivial?
3. Warrior, Frost, Ice Shelter, Last Stand. Does charging out of shelter to stun a threat feel worth the risk of resetting the timer?

Stop once the decision is clear. A death, an abandoned run, or deciding to take the gold exit instead is useful feedback. Review journal events alongside the player's account before changing balance.
