/** Immutable events allow independent offline awards and reward edits to merge. */
export interface JarEvent {
  id: string;
  childId: string;
  at: string;
  kind: 'award' | 'redeem' | 'undo' | 'reward-set' | 'reward-retire';
  label: string;
  cost?: number;
  target?: string;
  rewardId?: string;
  icon?: string;
}

export interface JarReward {
  id: string;
  label: string;
  cost: number;
  icon: string;
}

export const JAR_REWARDS: readonly JarReward[] = [
  { id: 'book', label: 'A new book', cost: 5, icon: '📚' },
  { id: 'barbie', label: 'A new Barbie', cost: 10, icon: '🎀' },
  { id: 'riding', label: 'An extra riding lesson', cost: 20, icon: '🐴' },
];

export const REWARD_ICONS = ['🎁', '📚', '🎀', '🐴', '🧸', '🎨', '🎲', '🛝', '🍿', '🎟️', '🚗', '🌳'] as const;

export const AWARD_REASONS = [
  'Cleaning up toys',
  'Kind to her sister',
  'Using the potty',
  'Helping at mealtime',
  'Trying a new food',
  'Kindness',
  'Listening',
  'Helping',
  'Trying hard',
  'Sharing',
  'Getting dressed',
  'Brushing teeth',
] as const;

export const MAX_REWARD_COST = 9999;
export const MAX_REWARD_LABEL = 80;

export function validReward(label: string, cost: number, icon: string): boolean {
  return (
    label.trim().length > 0 &&
    label.trim().length <= MAX_REWARD_LABEL &&
    Number.isSafeInteger(cost) &&
    cost > 0 &&
    cost <= MAX_REWARD_COST &&
    (REWARD_ICONS as readonly string[]).includes(icon)
  );
}

export function validJarEvent(value: unknown): value is JarEvent {
  if (!value || typeof value !== 'object') return false;
  const e = value as Partial<JarEvent>;
  if (
    typeof e.id !== 'string' ||
    typeof e.childId !== 'string' ||
    typeof e.at !== 'string' ||
    !Number.isFinite(Date.parse(e.at)) ||
    typeof e.label !== 'string' ||
    e.label.length > 120
  )
    return false;
  if (e.kind === 'reward-set' || e.kind === 'reward-retire') {
    if (typeof e.rewardId !== 'string' || !/^[A-Za-z0-9_.:-]{1,120}$/.test(e.rewardId)) return false;
    return e.kind === 'reward-retire' || (typeof e.cost === 'number' && typeof e.icon === 'string' && validReward(e.label, e.cost, e.icon));
  }
  return (
    e.kind === 'award' || (e.kind === 'redeem' && Number.isSafeInteger(e.cost) && (e.cost ?? 0) > 0) || (e.kind === 'undo' && typeof e.target === 'string')
  );
}

export function jarState(events: readonly JarEvent[]) {
  const ordered = events.filter(validJarEvent).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  const rewards = new Map(JAR_REWARDS.map((r) => [r.id, { ...r }]));
  let balance = 0;
  let earned = 0;
  const awards = new Set<string>();
  const undone = new Set<string>();
  const skipped = new Set<string>();
  const seen = new Set<string>();
  const history: JarEvent[] = [];
  for (const event of ordered) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    if (event.kind === 'reward-set') {
      rewards.set(event.rewardId!, { id: event.rewardId!, label: event.label.trim(), cost: event.cost!, icon: event.icon! });
      continue;
    }
    if (event.kind === 'reward-retire') {
      rewards.delete(event.rewardId!);
      continue;
    }
    history.push(event);
    if (event.kind === 'award') {
      awards.add(event.id);
      balance++;
      earned++;
    } else if (event.kind === 'redeem' && Number.isSafeInteger(event.cost) && event.cost! > 0 && balance >= event.cost!) {
      balance -= event.cost!;
    } else if (event.kind === 'undo' && event.target && awards.has(event.target) && !undone.has(event.target) && balance > 0) {
      undone.add(event.target);
      balance--;
      earned--;
    } else {
      skipped.add(event.id);
    }
  }
  const latest = history.at(-1);
  return {
    balance,
    earned,
    ordered: history,
    skipped,
    rewards: [...rewards.values()].sort((a, b) => a.cost - b.cost || a.label.localeCompare(b.label) || a.id.localeCompare(b.id)),
    undoable: latest?.kind === 'award' && !undone.has(latest.id) ? latest : undefined,
  };
}
