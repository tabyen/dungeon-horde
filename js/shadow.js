const shadowGifts = [
  { id: "shadowKnives", name: "Shadow Knives", values: [0.5, 0.75, 1],
    describe: v => `Your decoy throws your upgraded knives at ${v * 100}% damage.` },
  { id: "vanish", name: "Vanishing Act", values: [4, 5, 6],
    describe: v => `Your decoy and sprint now last ${v} seconds.` },
  { id: "smoke", name: "Smoke Bomb", values: [2, 3, 4],
    describe: v => `When your decoy fades, stun nearby foes for ${v}s. The Keeper staggers for ${v / 4}s.` },
];

export function shadowValue(id, rank) {
  return shadowGifts.find(gift => gift.id === id).values[rank - 1];
}

export function shadowChoices(player) {
  return shadowGifts.flatMap(({ id, name, values, describe }) => {
    const rank = player[id];
    if (rank >= values.length) return [];
    return [{ id, name, desc: describe(values[rank]), rank: rank + 1 }];
  });
}

export function smokeStun(target, origin, now, seconds, keeper = false) {
  if (Math.hypot(target.x - origin.x, target.y - origin.y) > 128) return;
  const until = now + (keeper ? seconds / 4 : seconds);
  target.stunnedUntil = Math.max(target.stunnedUntil || 0, until);
}
