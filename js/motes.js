// Count prior hits on this projectile, independent of retargeting or ricochets.
export function moteDamage(base, extra, priorHits) {
  return base * (extra ? 0.6 : 1) * 0.7 ** priorHits;
}

export function grantCrown(p, allowPierce = true, halfChill = false) {
  p.projectiles++;
  if (p.stackFrost) return halfChill ? "+1 mote at 60% damage, half Chill" : "+1 mote at 60% damage";
  if (!allowPierce) return p.weapon === "axes8" ? "+40% base throw rate" : "+1 projectile";
  p.pierce++;
  if (p.weapon === "axes8") return "+40% base throw rate and +1 pierce";
  if (p.classId === "warrior") return "+1 attack per cycle";
  return "+1 projectile and +1 pierce";
}
