/** Immutable events allow independent offline awards to merge without lost increments. */
export interface JarEvent {
  id: string;
  childId: string;
  at: string;
  kind: 'award' | 'redeem' | 'undo';
  label: string;
  cost?: number;
  target?: string;
}

export const JAR_REWARDS = [
  { id: 'book', label: 'A new book', cost: 5, icon: '📚' },
  { id: 'barbie', label: 'A new Barbie', cost: 10, icon: '🎀' },
  { id: 'riding', label: 'An extra riding lesson', cost: 20, icon: '🐴' },
] as const;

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
  return (
    e.kind === 'award' || (e.kind === 'redeem' && Number.isSafeInteger(e.cost) && (e.cost ?? 0) > 0) || (e.kind === 'undo' && typeof e.target === 'string')
  );
}

export function jarState(events: readonly JarEvent[]) {
  const ordered = events.filter(validJarEvent).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  let balance = 0;
  let earned = 0;
  const awards = new Set<string>();
  const undone = new Set<string>();
  const skipped = new Set<string>();
  const seen = new Set<string>();
  for (const event of ordered) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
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
  const latest = ordered.at(-1);
  return {
    balance,
    earned,
    ordered,
    skipped,
    undoable: latest?.kind === 'award' && !undone.has(latest.id) ? latest : undefined,
  };
}
