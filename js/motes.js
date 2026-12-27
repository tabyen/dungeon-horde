// One-based position in the volley, regardless of how many targets are in range.
const percentages = [100, 60, 60, 40, 30];
export function motePercent(number, diminishing) {
  if (!diminishing) return number === 1 ? 100 : 60;
  return percentages[number - 1] ?? 20;
}

// Count prior hits on this projectile, independent of retargeting or ricochets.
export function moteDamage(base, number, priorHits, diminishing) {
  return base * (motePercent(number, diminishing) / 100) * 0.7 ** priorHits;
}

export function chillPerMote(p, number) {
  return number <= 2 ? 1 : p.bonusChill;
}

// The Crown has its own slot regardless of pickup order.
export function canAddProjectile(p) {
  return !p.cappedMotes || p.projectiles < (p.crownMote ? 5 : 4);
}

export function grantCrown(p, allowPierce = true, halfChill = false) {
  if (p.cappedMotes) {
    if (p.crownMote) return "Crown already claimed";
    p.crownMote = true;
  }
  p.projectiles++;
  if (p.stackFrost) {
    const percent = motePercent(p.projectiles, p.diminishingMotes);
    return `+1 mote at ${percent}% damage` + (p.bonusChill === 0 ? ", no Chill" : halfChill ? ", half Chill" : "");
  }
  if (!allowPierce) return p.weapon === "axes8" ? "+40% base throw rate" : "+1 projectile";
  p.pierce++;
  if (p.weapon === "axes8") return "+40% base throw rate and +1 pierce";
  if (p.classId === "warrior") return "+1 attack per cycle";
  return "+1 projectile and +1 pierce";
}
