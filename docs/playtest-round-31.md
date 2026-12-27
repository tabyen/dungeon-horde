# Crawler II · First external playtest

Use the existing private codes, one per person. Start with a small mix of newcomers and experienced players and keep the rest available for follow-up. Send only the intended recipient's code. Wait for the owner's decision on recipients before sending anything.

## Invitation draft

> Would you try a dungeon run in Crawler II? Open https://crawler.tabyen.workers.dev/v2/ and enter your individual code, [insert one code]. Please keep it private.
>
> Pick any hero and play your way. One attempt is enough. It helps to hear about a death or a moment when you wanted to stop, too.
>
> Sharing is optional and starts off. If you enable it, the game sends new playtest journals, including interrupted runs. Once a run syncs you can leave a short note on the results screen or after abandoning a run. Leave out personal details and your code. You can also keep sharing off and tell me what happened directly.
>
> What stood out as fun, boring, confusing or unfair? Which decision changed the run, and what did you expect to happen?

## Review and follow-up

Run `npm run playtest -- coverage 31 --remote` and export privately using the [operator guide](cloudflare-playtest.md). Associate feedback with the exact run by invitation ID, build and start time. Note the seed, hero, path, mastery, escape, outcome and what the tester expected. Look for similar reactions from different people before estimating how widespread a problem is. Include abandoned runs and note where choices were never reached. Do not infer preferences from an unselected gift alone.

If someone wants a second run, ask one question that addresses a gap. Use https://crawler.tabyen.workers.dev/v2/?seed=413811 for comparisons. Leave the first run uncoached.

- Rogue with Banishment. When the decoy attacks, can you tell why a kill counts?
- Warrior with Frost and Last Stand. When is it worth leaving your defensive position to charge?
- Wizard with Arcane and Rupture. Can you tell when the mark expires or the stun fires?

Use the prototype's automated checks for mechanical coverage. Choose the next balance experiment from player accounts and their journals. Keep feedback and the code-to-recipient mapping out of Git.
