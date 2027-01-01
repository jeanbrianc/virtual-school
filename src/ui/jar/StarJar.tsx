import { useEffect, useRef, useState } from 'react';
import { useHousehold, useLiveQuery, useServices } from '../../app/services';
import { navigate } from '../../app/router';
import { JAR_REWARDS, jarState, validJarEvent, type JarEvent } from '../../domain/jar/ledger';
import { StarJarScene } from '../../engine/world/starJar';
import { ParentGate } from '../child/Overlays';
import { Icon } from '../shared/Icon';
import './jar.css';

const reasons = ['Kindness', 'Listening', 'Helping', 'Trying hard', 'Sharing'];

export function StarJar({ childId }: { childId: string }) {
  const { ctx, db, audio, persistent } = useServices();
  const household = useHousehold();
  const child = useLiveQuery(() => ctx.repos.children.get(childId).then((x) => x ?? null), [childId], ['children']);
  const table = db.table<JarEvent>('jarEvents');
  const events = useLiveQuery(() => table.where('childId', childId), [childId], ['jarEvents']);
  const state = jarState(events ?? []);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<StarJarScene | null>(null);
  const [fallback, setFallback] = useState(false);
  const [grownups, setGrownups] = useState(false);
  const [gate, setGate] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState<(typeof JAR_REWARDS)[number] | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element || !child) return;
    try {
      const stage = new StarJarScene(element);
      scene.current = stage;
      return () => {
        scene.current = null;
        stage.dispose();
      };
    } catch {
      setFallback(true);
    }
  }, [child?.id]);
  useEffect(() => {
    scene.current?.syncCount(state.balance);
  }, [state.balance, child?.id]);

  async function record(kind: JarEvent['kind'], label: string, cost?: number, target?: string) {
    if (!grownups || writing.current || !child || !events) return;
    writing.current = true;
    setBusy(true);
    setMessage('');
    audio.unlock();
    try {
      const current = (await table.where('childId', childId)).filter(validJarEvent);
      const before = jarState(current);
      if (kind === 'redeem' && before.balance < (cost ?? Infinity)) throw new Error('Not quite enough stars yet.');
      if (kind === 'undo' && before.undoable?.id !== target) throw new Error('Only the most recent award can be undone.');
      const at = new Date(
        Math.max(
          ctx.clock.now().getTime(),
          Date.parse(
            current
              .map((e) => e.at)
              .sort()
              .at(-1) ?? '',
          ) + 1 || 0,
        ),
      ).toISOString();
      const event: JarEvent = {
        id: ctx.ids('jar'),
        childId,
        at,
        kind,
        label,
        ...(cost === undefined ? {} : { cost }),
        ...(target ? { target } : {}),
      };
      await table.put(event);
      if (kind === 'award') {
        setReason('');
        setMessage('Wonderful job! A new star for you.');
        audio.play('whoosh');
        if (scene.current)
          scene.current.celebrate(before.balance + 1, () => {
            audio.play('bookThunk');
            audio.play('chime');
          });
        else audio.play('chime');
      } else if (kind === 'redeem') {
        setMessage(`You earned it! ${label} is yours.`);
        audio.play('unlock');
        setConfirm(null);
      } else setMessage('Accidental award corrected.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save. Please try again.');
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  if (child === null)
    return (
      <main className="jar-page">
        <h1>Learner not found</h1>
        <button onClick={() => navigate({ name: 'home' })}>Back to school</button>
      </main>
    );
  return (
    <main className="jar-page">
      <header className="jar-nav">
        <button className="jar-link" onClick={() => navigate({ name: 'home' })}>
          ← School home
        </button>
        <span className="jar-brand">
          <Icon name="star" /> The Star Jar
        </span>
        <button
          className="jar-link"
          onClick={() => {
            if (grownups) {
              setGrownups(false);
              setConfirm(null);
            } else setGate(true);
          }}
        >
          <Icon name={grownups ? 'lock' : 'settings'} /> {grownups ? 'Lock grown-ups' : 'Grown-ups'}
        </button>
      </header>
      <div className="jar-layout">
        <section className="jar-hero">
          <div className="jar-heading">
            <p className="jar-eyebrow">A little magic, earned every day</p>
            <h1>
              {child?.name ?? 'My'}
              {child ? '’s' : ''} Star Jar<span>.</span>
            </h1>
            <p>Every kind thing you do makes your jar a little brighter.</p>
          </div>
          <div className="jar-stage">
            <div className="jar-orbit" />
            <div className="jar-canvas" ref={host} />
            {fallback && (
              <div className="jar-fallback" aria-hidden="true">
                <span>✦</span>
                <div>{'★'.repeat(Math.min(state.balance, 36))}</div>
              </div>
            )}
            <div className="jar-balance">
              <strong>{events ? state.balance : '–'}</strong>
              <span>{state.balance === 1 ? 'golden star' : 'golden stars'}</span>
            </div>
            {!fallback && (
              <button className="jar-reset" onClick={() => scene.current?.resetCamera()} aria-label="Reset jar camera">
                ↻
              </button>
            )}
          </div>
          <p className="jar-orbit-help">{fallback ? 'Your stars are saved even without 3D.' : 'Drag to look around · Pinch or scroll to zoom'}</p>
          {grownups ? (
            <div className="jar-award">
              <div className="jar-reasons" aria-label="Optional reason">
                {reasons.map((r) => (
                  <button key={r} aria-pressed={reason === r} onClick={() => setReason(reason === r ? '' : r)}>
                    {r}
                  </button>
                ))}
              </div>
              <button className="jar-add" disabled={busy || !events} onClick={() => void record('award', reason || 'A lovely moment')}>
                <Icon name="star" /> Add a golden star
              </button>
              {state.undoable && (
                <button className="jar-undo" disabled={busy} onClick={() => void record('undo', 'Accidental award', undefined, state.undoable!.id)}>
                  Undo last award
                </button>
              )}
            </div>
          ) : (
            <button className="jar-add" onClick={() => setGate(true)}>
              <Icon name="star" /> Add a golden star
            </button>
          )}
          <p className="jar-message" role="status" aria-live="polite">
            {message}
          </p>
          {!persistent && <p role="alert">Stars cannot be saved permanently in this browser.</p>}
        </section>
        <aside className="jar-shop">
          <div className="jar-shop-head">
            <span className="jar-eyebrow">Good things to look forward to</span>
            <h2>The reward shop</h2>
            <p>Save your stars for something special.</p>
          </div>
          {JAR_REWARDS.map((reward) => {
            const ready = state.balance >= reward.cost;
            return (
              <article className="jar-reward" key={reward.id}>
                <div className={`jar-reward-art jar-art-${reward.id}`} aria-hidden="true">
                  {reward.icon}
                </div>
                <div className="jar-reward-info">
                  <div className="jar-reward-top">
                    <h3>{reward.label}</h3>
                    <span>✦ {reward.cost}</span>
                  </div>
                  <div
                    className="jar-progress"
                    role="progressbar"
                    aria-label={reward.label}
                    aria-valuemin={0}
                    aria-valuemax={reward.cost}
                    aria-valuenow={Math.min(state.balance, reward.cost)}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, (state.balance / reward.cost) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="jar-reward-bottom">
                    <span>{ready ? 'You can get this!' : `${reward.cost - state.balance} stars to go`}</span>
                    {ready && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (grownups) setConfirm(reward);
                          else setGate(true);
                        }}
                      >
                        Redeem
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          <div className="jar-total">
            <span>Stars earned all time</span>
            <strong>✦ {state.earned}</strong>
          </div>
          {grownups && (
            <div className="jar-history">
              <button className="jar-link" onClick={() => setShowHistory(!showHistory)}>
                {showHistory ? 'Hide' : 'View'} star history
              </button>
              {showHistory && (
                <ul>
                  {[...state.ordered].reverse().map((e) => (
                    <li key={e.id}>
                      <div>
                        <strong>{e.label}</strong>
                        <small>{new Date(e.at).toLocaleString()}</small>
                      </div>
                      <span>{state.skipped.has(e.id) ? 'Not applied' : e.kind === 'award' ? '+1' : e.kind === 'undo' ? '−1' : `−${e.cost}`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {state.skipped.size > 0 && (
            <p className="jar-sync-note">Some overlapping changes could not be applied after syncing. Grown-ups can review the history.</p>
          )}
        </aside>
      </div>
      {gate && household && (
        <ParentGate
          prompt="Enter the family PIN to award and redeem stars."
          pin={household.settings.parentPin}
          showHint={household.settings.demoTools}
          onPass={() => {
            setGate(false);
            setGrownups(true);
          }}
          onClose={() => setGate(false)}
        />
      )}
      {confirm && (
        <div className="jar-confirm-backdrop">
          <div className="jar-confirm" role="dialog" aria-modal="true" aria-label="Confirm reward">
            <div className="jar-confirm-art">{confirm.icon}</div>
            <h2>{confirm.label}</h2>
            <p>Spend {confirm.cost} stars on this special reward?</p>
            <button className="jar-add" disabled={busy} onClick={() => void record('redeem', confirm.label, confirm.cost)}>
              Yes, redeem {confirm.cost} stars
            </button>
            <button className="jar-link" disabled={busy} onClick={() => setConfirm(null)}>
              Keep saving
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
