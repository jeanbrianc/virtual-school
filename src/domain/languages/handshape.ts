import type { ASLLetter } from './starter';

export type Point3 = { x: number; y: number; z: number };
type Finger = 'extended' | 'folded' | 'uncertain';
const distance = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const subtract = (a: Point3, b: Point3): Point3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
function cosine(a: Point3, b: Point3): number {
  const denominator = Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
  return denominator > 1e-10 ? (a.x * b.x + a.y * b.y + a.z * b.z) / denominator : NaN;
}
function finger(base: Point3, middle: Point3, distal: Point3, tip: Point3): Finger {
  const pose = cosine(subtract(middle, base), subtract(tip, middle));
  const length = distance(base, middle) + distance(middle, distal) + distance(distal, tip);
  if (!Number.isFinite(pose) || length <= 1e-6) return 'uncertain';
  const reach = distance(base, tip) / length;
  if (pose > 0.72 && reach > 0.83) return 'extended';
  if (pose < 0.45 && reach < 0.78) return 'folded';
  return 'uncertain';
}

/** Handshape estimate only, not the sign, palm direction or correctness.
 * Distances/angles are reflection-, scale- and rotation-invariant. */
export function guessHandshape(points: readonly Point3[]): ASLLetter | null {
  if (points.length !== 21 || points.some((p) => ![p.x, p.y, p.z].every(Number.isFinite))) return null;
  const at = (i: number) => points[i]!;
  const [index, mid, ring, little] = [5, 9, 13, 17].map((b) => finger(at(b), at(b + 1), at(b + 2), at(b + 3)));
  const palm = distance(at(0), at(9));
  if (palm <= 1e-6) return null;
  const thumbAway = distance(at(4), at(5)) / palm;
  const thumbAngle = cosine(subtract(at(4), at(2)), subtract(at(6), at(5)));
  if (index === 'extended' && mid === 'folded' && ring === 'folded' && little === 'folded' && thumbAway > 0.55 && Math.abs(thumbAngle) < 0.55) return 'L';
  if (index === 'folded' && mid === 'folded' && ring === 'folded' && little === 'extended' && thumbAway < 0.52) return 'I';
  return null;
}

/** Consecutive matches must last long enough to survive a fleeting pose. */
export function heldMatch(start: number | null, now: number, same: boolean): { since: number | null; held: boolean } {
  const since = same ? (start ?? now) : null;
  return { since, held: since !== null && now - since >= 550 };
}
