# Crawler II — What happens after you reach the bottom?

17 December 2026 · Dungeon Horde · Design discussion against v1 at `38eba62`

**Recommendation for a first playtest** — Steal the Heart and race back to the entrance. Give the player a minute to find out whether a familiar corridor feels different when the horde is coming from behind. Both reviewers chose this experiment. No prototype has been tested and no direction is final.

For the later crystal proposal and Jonathan's feedback on getting swarmed, see [the follow-up discussion](#follow-up-discussion--keys-crystals-and-the-cost-of-exploring) and [Lantern balance test](#lantern-balance-test).

## The exercise

Jonathan asked how a second version could feel different from v1. A Codex subagent and Claude Code independently reviewed the game. The moderator then relayed each pitch to the other side for critique. A fresh Codex reviewer picked up the response after a session restart. This was a code and design review. The [gift pool proposal](upgrade-pool-proposal.md) supplied the account of what players enjoy about v1.

We wanted to keep the pressure of the crowd, the rhythm of advancing and retreating, the pause to choose a gift, and the ability to play with one thumb. Each reviewer found a different promise in the writing.

## Two independent pitches

### Codex — Steal the Heart

> There is a room at the bottom.

The [README](../README.md) gives the player a destination. In [the game](../js/game.js#L1013), stairs heal the player, increase the floor counter and generate a new dungeon. Deeper floors bring stronger enemies and more frequent spawns. [The wall](../worker/index.js#L87) ranks the longest survival time first. A healthy player chasing a high score has a good reason to delay descending.

Give the dungeon a bottom. On the way down, decide whether to risk a side room to light a brazier. Steal the Heart at the bottom and fight back through the same rooms. The brazier now casts a brief sanctuary across a dangerous doorway. Its light reaches the main route so the player only pays for the detour once.

**The wager** — The player who barely survived that doorway will remember it on the next descent. The danger is that retracing rooms feels tedious or lighting every brazier becomes routine.

### Claude — The Dark Hears

> It follows sound. I've learned to hold my breath.

That [floor note](../js/game.js#L156) suggests a way to outwit the horde. In v1, darkness limits what the player can see, while [enemy navigation](../js/game.js#L953) points toward the player's current tile. Claude argued that a richer gift pool could improve v1 while leaving this more distinctive possibility unexplored.

Let footsteps and weapon fire draw enemies toward the last sound they heard. A player could lead a pack away, go quiet and watch it stream past. Automatic attacks would carry a cost even when they hit their targets.

**The wager** — In a two-minute run, would standing still ever feel like a clever move? Claude suggested starting by directing the enemy flow field toward the last noise. The discussion exposed two problems with that first implementation.

## The exchange

The moderator relayed the ideas between reviewers. The passages below are verbatim excerpts from their responses, with the intervening questions and context summarized. The reviewers did not speak directly to one another.

**Codex, opening question**

> Do I detour now to buy a safer escape later?

**Claude, on the appeal of sound**

> Since v1's signature is "your weapon works without you" (README line 5), this inverts it into the hook: your own weapons are the lure you can't switch off.

**Moderator** — If weapons keep firing and the last footstep marks the spot where you stopped, how could hiding work? Given the alternative of preparing a route and racing home, which idea deserves the first test?

**Claude, reconsidering stillness**

> Fixes: fire only while moving, or make stillness suppress fire after a short delay (hold breath = hold trigger).

**Claude, on the risk in the heist**

> Risks: the prep phase may feel like chores, and "reward survival time" in v1 doesn't test the actual fantasy (the escape run).

**Claude, on what to build first**

> prototype the Steal the Heart escape run only — hardcode a lit path, steal the light, race back. If that 60 seconds isn't thrilling, braziers won't save it.

**Moderator** — The Codex reviewer was asked to check the sound idea against enemy movement and choose between the two experiments.

**Codex, checking the implementation**

> Your last footstep marks where you stopped, automatic fire can reveal you, and `steerEnemy` in `js/game.js` falls back to chasing you directly when enemies reach the sound.

**Codex, bringing the ideas together**

> For a second test, replace the brazier with a bell. Arm it on the way down. When you steal the Heart, it rings across the dungeon, pulling enemies away from the escape corridor. Players can see the horde turn and exploit the opening without learning another control.

## What to try, in order

The reviewers agreed on the heist but differed on how much to put in the first build. Codex wanted an optional brazier immediately. Claude wanted to isolate the chase. Start with Claude's simpler version, then use it as the comparison for Codex's experiment.

| Test | Change | What to watch |
| --- | --- | --- |
| 1. The escape | One fixed floor, a lit path, the Heart and a pursuing wave. Aim for a minute on the return trip. | Does the player have to make an exciting escape decision, or just walk back? |
| 2. The brazier | Add one optional side room that protects a choke point on the way home. | On attempt two, does the player deliberately change the inbound route because of the previous escape? |
| 3. The bell | Swap the brazier for a bell. Make the horde's turn visible from the escape route. | Can players recognize the diversion and use the opening without a new button or a tutorial? |
| 4. A longer run | Only if the chase works, try three connected floors, then test gifts that change positioning. | Do players remember routes and choose different paths with different builds? |

For a fair comparison, use a [fixed map seed](../js/map.js#L31) and script the pursuit separately. A map seed alone does not fix enemy spawns. Keep the experiment offline. The existing [run validator](../js/validate.js) expects floor progress to move forward, and the survival leaderboard rewards longer runs.

The moderator suggested keeping endless survival available as **Classic**. How to score escapes and whether to keep both modes remain open. The first decision is smaller. **Is the trip home worth playing twice?**

## Follow-up discussion — Keys, crystals and the cost of exploring

After the two-agent review, Jonathan asked whether each staircase should require keys or crystals. Each pickup could reduce incoming damage or increase the player's damage. That gives a player under pressure a reason to push toward the next room. Crystals make the connection between opening a door and gaining power easy to show.

**Jonathan's balance concern, in his words**

> the hordes can become unmanageable on lantern with any character other than the rogue, even the rogue can get unlucky and get swarmed.

This changes what we need to learn before adding a gate. Today a player in trouble can head for the stairs, heal and clear the current crowd. With a locked staircase, that same player might arrive one crystal short. **Can every class still fight its way to the third crystal on Lantern?** Treat this as a separate test from the original escape prototype.

### Five crystals, three to descend

The first proposal put five crystals on each floor. Three open the way down. The last two offer a choice between leaving healthy and risking another room. These numbers illustrate the idea and have not been balanced.

| Crystal collected on this floor | First proposed reward |
| --- | --- |
| First | Deal 10% more damage |
| Second | Take 10% less damage |
| Third | Unlock the stairs |
| Fourth | Attack 15% faster |
| Fifth | Recover 25% of maximum health and receive a rare gift |

We discussed three ways to handle power between floors.

- **Temporary.** Bonuses reset on descent. Each floor starts with a vulnerable stretch, which could be punishing if the horde keeps scaling across floors.
- **Permanent.** Bonuses last the whole run. Thorough exploration pays off, but players who struggle early may fall further behind.
- **Spendable.** Carried crystals grant power. Descending costs three, leaving zero, one or two after collecting three, four or five on the first floor. Spend them when the player takes the stairs so the third pickup doesn't weaken them before they reach safety.

The spendable version was the moderator's favorite. It raises a question for later floors. Can saved crystals pay toward the next door, or do they only grant combat bonuses? Test the simple floor-local version first so carryover doesn't hide a class that struggles from a fresh start. The reward table and spendable model are alternatives until we decide how spending affects each reward.

### Encounters and the return trip

Start with ordinary pickups. Later, try an elite guarding a crystal, a cursed pickup that summons a wave, a seal that takes ten seconds to break, a hidden crystal marked by a faint glow, or an unstable crystal that fades. Keep timed and high-risk encounters optional during early tests. A missed crystal must never make the exit impossible to open.

Once the Heart is stolen, every staircase stays open. Leftover crystals could help the player survive while the dungeon collapses. The descent asks how far to explore. The ascent asks how quickly the player can get home. We also discussed making carried crystals attract enemies. Defer that experiment until collecting a crystal reliably helps a struggling player on Lantern.

## Lantern balance test

The report above is player feedback. The following v1 mechanics suggest why a detour could make the problem worse.

- [Base movement speed](../js/game.js#L82) is 168 for Rogue, 138 for Wizard and 122 for Warrior. At base speed, the same unobstructed trip takes Warrior about 38% longer than Rogue. Check whether a slower character can still get through a doorway before the crowd closes it.
- [Spawn pressure](../js/game.js#L1027) rises with elapsed run time and floor depth. On Lantern's first floor the base spawn budget grows from 0.45 enemies per second at the start to 2.55 after two minutes, before extra enemies and cap limits. The [enemy cap](../js/game.js#L753) also grows from 70 to 77 over those two minutes. These are budget and capacity figures, not measured crowd sizes.
- [Descending](../js/game.js#L1013) currently restores up to 35% of maximum HP on Lantern and [clears the old enemies](../js/game.js#L565). Delaying that relief can matter as much as the extra fighting.

### Compare the same routes with all three classes

1. **Establish a v1 baseline.** Play Lantern with open stairs. Repeat the same layouts, including a narrow exit and a long detour. Control spawn timing, locations and gift offers as well as the map seed. Then repeat with ordinary randomness to catch unlucky swarms.
2. **Isolate the gate.** Keep the same encounters and require three of five plain crystals. Measure how often each class reaches the stairs but dies looking for another crystal.
3. **Add the first two combat bonuses.** Compare time to the third pickup, HP at the stairs, successful descents and deaths before the first pickup. Record where players get boxed in and whether they could see a way out. Review the worst runs for each class alongside typical results.
4. **Tune the cause.** If players die before the first pickup, test a closer first crystal or a slower early spawn ramp. If they get trapped at the locked stairs, try a visible clue toward a reachable crystal. If long searches overwhelm every class, test a ceiling on Lantern's spawn rate while the gate is locked. Change one thing per trial.

**A promising result** would be that all three classes can descend with three crystals and ordinary gifts, while players sometimes choose to leave the last two behind. If collecting all five feels necessary to survive the next floor, the optional rewards have become a second gate. Revisit that before adding extra hordes, timers or carryover.

## Follow-up discussion — The dungeon awakens

18 December 2026 · Jonathan liked this direction enough to explore it further. The rules below are still open for playtesting.

**On the way down, you choose when to wake the horde. Once you steal the Heart, it never goes quiet again.**

In v1, the longer you spend exploring, the faster enemies arrive. That makes a long search especially costly for the Warrior on Lantern. What if the biggest increases in pressure came from picking up crystals? Players could use the quieter stretches to scout the dungeon and decide where to make a stand. Each crystal would make the player stronger and provoke a more dangerous response.

### The second crystal

You enter the first floor as a Warrior. A few enemies wander the halls. In the middle of a room, a blue crystal floats just above the stone.

You touch it. The crystal shatters, your sword takes on a faint blue glow, and somewhere down the hall something roars.

Enemies pour in. You fall back to a doorway and hold them there. You gain a level, choose a gift and cut down the last straggler. For a moment you can hear your own footsteps again.

The next crystal sits in a room with three entrances. You stop short. A little way back, you passed a narrow corridor.

This time you know exactly where you're going to fight before you touch the crystal.

**Watch for that pause in a playtest.** Does the player scout a retreat route before taking the second crystal? The same room might send a Warrior looking for a doorway, a Wizard looking for a way to bunch enemies together, and a Rogue looking for open space with a route back around the pack.

### How long does an awakening last?

| Approach | What happens after a pickup | What the player can do |
| --- | --- | --- |
| Finite wave | A fixed group arrives. The dungeon quiets down once the last enemy dies. | Hold ground and clear the wave to earn a breather. |
| Timed awakening | Enemies keep arriving for 30 seconds. When spawning stops, survivors remain. | Fight, flee, regroup or risk reaching the next crystal with enemies still in pursuit. |

The timed version is the current suggestion for a first trial. Thirty seconds is a starting guess. On Lantern, watch whether all three classes can actually earn a quiet stretch. If surviving enemies pile up after every pickup, the Warrior may still spend the whole floor trying to escape the first horde.

### Three to descend, five to find

Keep the earlier three-of-five proposal for now. The third crystal unlocks the stairs. Descend for the heal, or face a harder awakening for another advantage at the bottom?

Revisit the earlier preference for spending crystals. One alternative is to keep **every crystal's power for the rest of the run**, even after descending. That gives the fourth and fifth crystals a purpose long after the current fight. Check whether a player who takes only three per floor can still steal the Heart and get home. Otherwise, the extra two have effectively become mandatory.

Once the player takes the Heart, the stairs stay open and the breaks between hordes disappear. The corridors the player scouted on the descent become the escape route.

### Where we left off

**What happens if you grab a second crystal while the first awakening is still underway?** Can you take the power immediately and outrun both hordes? Does the second pickup extend the danger or bring both waves down on you at once? This is the next decision to explore.

## Follow-up discussion — Guarded crystals and class abilities

18 December 2026 · Jonathan wants players to discover crystals through exploration and make a conscious choice to collect them. A dormant floor should contain both randomly placed monsters and crystal guardians. We agreed to explore **one player-activated ability per class** alongside automatic weapons. The effects, timings and recharge rules below are playtest proposals.

### Every crystal wakes its own horde

Jonathan suggested that two quick pickups should unleash two full hordes. Players can learn to space them out, then deliberately take both when they find a good choke point or have a strong build.

Under the proposed 30-second rule, a crystal taken at 0 seconds spawns enemies until 30 seconds. A second taken at 10 seconds spawns its own full wave until 40 seconds. Both spawn for 20 seconds together. Surviving enemies stay. If later waves are stronger, the danger can more than double.

Try layering a faster drumbeat over the first when the second wave begins. Players should be able to tell when the overlap ends, too. One open question is whether to let players take unlocked stairs during an awakening. That could make the third pickup a desperate sprint for the exit.

### Finding a crystal and choosing to take it

- **Residents** start scattered through rooms and corridors. Some wander and others hold their ground. Once killed, they stay dead, so clearing a retreat route pays off.
- **Guardians** stay near their crystal until engaged. Try making them tougher than ordinary residents. A player who can draw them away should be able to take the crystal while they're alive.
- **Discovery** starts with a faint hum or blue light around a corner. Keep unexplored crystals off the map. Mark a crystal once seen so the player can leave and come back.
- **Channeling** begins when the player stops inside the glow. A ring fills over 1.5 seconds. Moving away cancels it. Try allowing damage without interruption and keeping automatic attacks active unless an ability suppresses them. Running over a crystal during a retreat should be safe.

### How does the Rogue get back to the crystal?

Jonathan pointed out that the Rogue keeps throwing knives while leading a guardian away. Even if the Rogue could sheathe the knives, the guardian could follow the Rogue straight back and catch up during channeling. The Rogue needs a way to send the guardian somewhere else long enough to finish the theft.

Keep automatic targeting and give each class one way to create space on demand. Try Space on desktop and a single thumb-reachable button on mobile. Check whether players can trigger it while moving.

| Ability | First version to try | A useful play |
| --- | --- | --- |
| Rogue · **Shadow Step** | Leave a decoy at the activation point. For 3 seconds nearby enemies pursue it, the Rogue moves 40% faster and knives fall silent. Channeling preserves the effect. | Lure the guardian down a hall, leave the decoy and double back. With a 1.5-second channel, the Rogue has 1.5 seconds to get back if the theft is to finish before the decoy fades. |
| Warrior · **Shield Bash** | Knock nearby enemies back in all directions and stun them for 2 seconds. Take 50% less damage for 3 seconds. Keep attacking. | Stand beside the crystal, clear the surrounding space and channel while the guardians recover. On the way home, force open a blocked doorway. |
| Wizard · **Frost Nova** | Freeze nearby enemies for 3 seconds and slow enemies farther out for 5 seconds. Frozen targets take extra spell damage. Keep casting. | Freeze a pack at the entrance, then decide whether to spend the opening killing it or claiming the crystal. |

Watch for players using abilities to set up an attack, recover when surrounded on Lantern, and plan a route. If everyone saves the ability for emergencies, look at what makes an earlier use feel too costly.

### When should the ability come back?

Start with a shared 15-second cooldown as a comparison. A quiet room makes it easy to wait before every encounter. Try a 20-second cooldown with each kill removing one extra second. Purely combat-based recharge through kills, damage or experience could leave a Rogue who avoids fights short of options.

**Should collecting a crystal immediately restore the ability?** Try this separately. The Rogue could spend Shadow Step to steal the crystal, then use it again to escape the new horde. Watch whether that makes a well-timed theft satisfying or makes chaining all five crystals too easy. Decide what happens to a still-active decoy if the Rogue casts again.

### Possible gifts for later playtests

Offer these alongside ordinary gifts once the base abilities work. A player choosing one gives up a chance to improve weapons or survivability.

| Rogue | Warrior | Wizard |
| --- | --- | --- |
| **Twin Shadows** creates two decoys. | **Earthquake** adds damage to the bash. | **Deep Freeze** extends the freeze. |
| **Smoke Bomb** blinds enemies near the decoy. | **Iron Will** grants brief invulnerability. | **Shatter** makes frozen enemies explode on death. |
| **Assassin** makes the first attack after concealment a critical hit. | **Vampiric Slam** restores health per enemy struck. | **Permafrost** leaves slowing ground behind. |
| **Vanishing Act** extends the decoy's life. | **Unstoppable** lets the Warrior pass through enemies after bashing. | **Chain Frost** spreads frost to nearby enemies. |

### First playtest — Steal one guarded crystal

Use the same room and guardian for all three classes, without ability gifts. Start with the Rogue. Can a player see the guardian turn toward the decoy, judge the distance back and finish channeling? Repeat with the Warrior and Wizard. Watch whether players choose different positions before activating their ability. Then add a second nearby crystal to test overlapping hordes and the proposed recharge on pickup.

## Revisit after Build 29 playtesting — Who aims?

V1 let players focus on movement and make occasional gift choices. V2 adds deliberate encounters, activated abilities, paths, masteries and escape decisions. We should decide how much of the challenge should come from aiming attacks and how much should come from choosing where and when to fight. Keep automatic firing for the Build 29 tests.

Compare the current controls with a hold-fire option, optional directional targeting, and manual aiming and firing. The first experiment worth trying is optional directional targeting. Keep the existing attack cadence and automatic targeting whenever the player gives no aiming input. Try mouse direction on desktop and a second stick on touch. Check whether one-handed play still feels viable.

- Rogue can direct a knife fan at a doorway or a priority threat.
- Wizard can favor a direction while motes retain homing.
- Warrior can line up outbound and returning axe hits.

Use the same seed and build for comparisons. Record moments when automatic targeting frustrated a plan, when it solved an encounter unaided, and whether aiming competed with movement or ability timing. No control change has been decided.

## Build 31 decision — Broaden the V2 playtest

**Recruit several independent playtesters before drawing broad conclusions about balance.** One experienced player knows the map, has favorite gifts and has learned tactics through repeated experiments. We also need to see what new players discover on their own, what they overlook and which strategies they invent.

Three heroes × three paths × three masteries per path × three escapes gives 81 combinations before gift rolls and dungeon layouts. Nobody needs to play them all.

### Divide the work

- Run the [automated checks](prototype-31-playtest.md#automated-checks) for mechanical regressions across all 81 combinations. These are staged scenarios. Passing them says little about difficulty or enjoyment over a whole run.
- Keep the designer’s runs open-ended. Use an occasional replay on seed 413811 to investigate a specific question or compare a change.
- Invite a mix of newcomers and experienced players. Let each choose a hero and play the first run without coaching. Ask what they expected to happen before explaining a mechanic.
- For a second run, offer one focused question per willing tester. Spread the questions across players based on gaps in the journals. Examples include whether a Rogue understands which decoy kills count toward Banishment, whether a Warrior finds Last Stand engaging, and whether a Wizard can tell when Rupture fires.

### First external round

1. Select a candidate build and verify the invite-only Cloudflare game and opt-in reporting use that same version. At Build 31 the public playtest still served Build 20. Ten individual codes were prepared privately. Keep codes out of Git and wait for an explicit invitation decision.
2. Ask each tester what felt satisfying, boring, confusing or unfair, and which decision changed the run. Deaths, abandoned runs and switching escape plans are useful outcomes.
3. Pair feedback with consenting players’ journals. Record the build, seed, hero, path, mastery and escape where reached. Review recurring patterns across players separately from repeated runs by one person. Treat sparse results as leads for follow-up tests.
4. Pick the next experiment from the strongest recurring issue. Revisit automated full-run simulations if balance coverage remains a bottleneck.
