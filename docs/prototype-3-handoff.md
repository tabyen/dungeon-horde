# Crawler II — Where to resume

19 December 2026 · Paused after the Rogue gift playtest. Prototype 3 is a proposal. Jonathan asked to save the idea before deciding whether to build it.

**Resume with this question.** Would a larger, more varied floor give Jonathan enough reasons to use Shadow Step that he would choose Shadow Knives or Assassin over Sharper? Discuss the scope of that experiment before changing the game.

## Current playable version

Work in `~/code/dungeon-horde-rogue` on `prototype/rogue-floor`. The prototype changes are uncommitted in this worktree. Preserve them. The original planning notes are in [v2-design-discussion.md](v2-design-discussion.md).

[Play prototype 2 with the gift changes](http://127.0.0.1:8766/keeper.html?gifts=1). If the local server has stopped, run `cd ~/code/dungeon-horde-rogue/dist && python3 -m http.server 8766 --bind 127.0.0.1`. The standalone builds in dist are ignored by Git. keeper.html is the latest build and rogue.html is the first prototype. Serve the worktree root on a different port to test edits to index.html and js directly.

The current Rogue floor is fixed at 38 × 28. Three of five guarded crystals unlock the Heart. Each crystal triggers a separate 30-second wave and refreshes Shadow Step. Stealing the Heart ends XP collection, refreshes Shadow Step and wakes the invincible Keeper. Return to the gold entrance. Prototype 2 was much more fun for Jonathan than the first, where he farmed XP on the return trip and never felt close to dying.

The latest twelve-gift pool replaces Greedy, Slow Close and Brighter Lantern with Shadow Knives, Vanishing Act and Smoke Bomb. All three stack to rank three. Assassin is still an idea.

## What Jonathan learned from playing

- V1 rewarded sustained damage above everything else. His benchmark was at least three weapons with two levels of Through, so each projectile could damage a third enemy.
- He prioritizes Another until he has three, then usually picks Sharper. He also likes Faster Hands, Through, Reach and Ricochet, and takes Quiet Boots once or twice. Another stays attractive longer for the Wizard because the motes seek targets independently.
- A bigger dungeon with more opportunities for Shadow Step might make him invest in Shadow Knives or Assassin. Test this before weakening Sharper. Exploration on the small floor felt a little dull.

## Prototype 3 candidate — One larger floor

Keep the Rogue and the Keeper escape. Try procedural generation near v1's 56 × 40 size or slightly larger, with eight discoverable crystals and five needed for the Heart. Vary residents and guardians, add optional treasure rooms, and consider Assassin as a thirteenth gift. Its tentative effect is triple damage on the first three volleys after Shadow Step ends. No numbers are settled.

| Room idea | Encounter |
| --- | --- |
| Vault | A heavily armored guardian protects the crystal. |
| Barracks | A crowd of ordinary monsters surrounds it. |
| Gauntlet | Monsters guard both ends of a narrow corridor. |
| Sanctuary | An unguarded crystal restores health. |
| Crypt | An ambush begins when channeling starts. |
| Throne Room | A powerful enemy guards a crystal and a rare gift. |

Watch whether players scout a room and decide to return later, use Shadow Step for different purposes, choose ability gifts over raw damage, and still feel threatened on the way home. Decide how much play one floor can sustain before introducing multiple floors.
