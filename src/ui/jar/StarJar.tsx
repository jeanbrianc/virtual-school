import { useEffect, useRef, useState } from 'react';
import { useHousehold, useLiveQuery, useServices } from '../../app/services';
import { navigate } from '../../app/router';
import {
  AWARD_REASONS,
  MAX_REWARD_COST,
  MAX_REWARD_LABEL,
  REWARD_ICONS,
  jarState,
  validJarEvent,
  validReward,
  type JarEvent,
  type JarReward,
} from '../../domain/jar/ledger';
import { StarJarScene } from '../../engine/world/starJar';
import { ParentGate } from '../child/Overlays';
import { Icon } from '../shared/Icon';
import './jar.css';

type RewardDraft = { id: string | null; label: string; cost: string; icon: string };
const emptyDraft = (): RewardDraft => ({ id: null, label: '', cost: '5', icon: '🎁' });

export function StarJar({ childId }: { childId: string }) {
  const { ctx, db, audio, persistent } = useServices();
  const household = useHousehold();
  const child = useLiveQuery(() => ctx.repos.children.get(childId).then((x) => x ?? null), [childId], ['children']);
  const table = db.table<JarEvent>('jarEvents');
  const events = useLiveQuery(() => table.where('childId', childId), [childId], ['jarEvents']);
  const state = jarState(events ?? []);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLElement>(null);
  const scene = useRef<StarJarScene | null>(null);
  const [fallback, setFallback] = useState(false);
  const [grownups, setGrownups] = useState(false);
  const [gate, setGate] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState<JarReward | null>(null);
  const [manage, setManage] = useState(false);
  const [draft, setDraft] = useState<RewardDraft>(emptyDraft);
  const [removePending, setRemovePending] = useState(false);
  const [shopMessage, setShopMessage] = useState('');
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

  async function record(change: Omit<JarEvent, 'id' | 'childId' | 'at'>): Promise<boolean> {
    if (!grownups || writing.current || !child || !events) return false;
    const { kind, label, cost, target, rewardId } = change;
    const configuration = kind === 'reward-set' || kind === 'reward-retire';
    writing.current = true;
    setBusy(true);
    setMessage('');
    setShopMessage('');
    audio.unlock();
    try {
      const current = (await table.where('childId', childId)).filter(validJarEvent);
      const before = jarState(current);
      if (kind === 'redeem') {
        const currentReward = before.rewards.find((r) => r.id === rewardId);
        if (!currentReward || currentReward.label !== label || currentReward.cost !== cost) {
          setConfirm(null);
          throw new Error('That reward just changed. Please choose it again.');
        }
        if (before.balance < currentReward.cost) throw new Error('Not quite enough stars yet.');
      }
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
        ...change,
      };
      if (!validJarEvent(event)) throw new Error('Check the prize name, star cost, and icon.');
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
      } else if (kind === 'undo') setMessage('Accidental award corrected.');
      else setShopMessage(kind === 'reward-set' ? 'Prize saved!' : 'Prize removed from the shop.');
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Could not save. Please try again.';
      if (configuration) setShopMessage(detail);
      else setMessage(detail);
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  async function saveReward() {
    const cost = Number(draft.cost);
    const label = draft.label.trim();
    if (!validReward(label, cost, draft.icon)) {
      setShopMessage(`Enter a prize name and a whole-number cost from 1 to ${MAX_REWARD_COST}.`);
      return;
    }
    const saved = await record({ kind: 'reward-set', rewardId: draft.id ?? ctx.ids('prize'), label, cost, icon: draft.icon });
    if (saved) {
      setDraft(emptyDraft());
      setRemovePending(false);
    }
  }

  function editReward(reward: JarReward) {
    setDraft({ id: reward.id, label: reward.label, cost: String(reward.cost), icon: reward.icon });
    setRemovePending(false);
    setShopMessage('');
    editor.current?.scrollIntoView({ block: 'start' });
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
              setManage(false);
              setDraft(emptyDraft());
              setRemovePending(false);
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
                {AWARD_REASONS.map((r) => (
                  <button key={r} aria-pressed={reason === r} onClick={() => setReason(reason === r ? '' : r)}>
                    {r}
                  </button>
                ))}
              </div>
              <button className="jar-add" disabled={busy || !events} onClick={() => void record({ kind: 'award', label: reason || 'A lovely moment' })}>
                <Icon name="star" /> Add a golden star
              </button>
              {state.undoable && (
                <button
                  className="jar-undo"
                  disabled={busy}
                  onClick={() => void record({ kind: 'undo', label: 'Accidental award', target: state.undoable!.id })}
                >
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
            {grownups && (
              <button
                className="jar-manage"
                type="button"
                aria-expanded={manage}
                onClick={() => {
                  setManage(!manage);
                  setDraft(emptyDraft());
                  setRemovePending(false);
                  setShopMessage('');
                }}
              >
                <Icon name="settings" /> {manage ? 'Done managing prizes' : 'Manage prizes'}
              </button>
            )}
          </div>
          {grownups && manage && (
            <section ref={editor} className="jar-editor" aria-label="Manage prizes">
              <h3>{draft.id ? 'Edit prize' : 'Add a prize'}</h3>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveReward();
                }}
              >
                <label htmlFor="jar-prize-name">Prize name</label>
                <input
                  id="jar-prize-name"
                  value={draft.label}
                  onChange={(event) => setDraft({ ...draft, label: event.target.value })}
                  placeholder="e.g. A trip to the library"
                  maxLength={MAX_REWARD_LABEL}
                  required
                  disabled={busy}
                />
                <label htmlFor="jar-prize-cost">Stars needed</label>
                <input
                  id="jar-prize-cost"
                  type="number"
                  min={1}
                  max={MAX_REWARD_COST}
                  step={1}
                  inputMode="numeric"
                  value={draft.cost}
                  onChange={(event) => setDraft({ ...draft, cost: event.target.value })}
                  required
                  disabled={busy}
                />
                <fieldset className="jar-icon-picker">
                  <legend>Choose an icon</legend>
                  {REWARD_ICONS.map((icon) => (
                    <button
                      type="button"
                      key={icon}
                      aria-label={`Prize icon ${icon}`}
                      aria-pressed={draft.icon === icon}
                      disabled={busy}
                      onClick={() => setDraft({ ...draft, icon })}
                    >
                      {icon}
                    </button>
                  ))}
                </fieldset>
                <div className="jar-editor-actions">
                  <button type="submit" className="jar-save" disabled={busy || !events}>
                    {draft.id ? 'Save changes' : 'Add prize'}
                  </button>
                  {draft.id && (
                    <button
                      type="button"
                      className="jar-link"
                      disabled={busy}
                      onClick={() => {
                        setDraft(emptyDraft());
                        setRemovePending(false);
                      }}
                    >
                      Cancel edit
                    </button>
                  )}
                </div>
                {draft.id && (
                  <div className="jar-remove">
                    {removePending ? (
                      <>
                        <p>Remove this prize from the shop? Previously spent stars and history stay unchanged.</p>
                        <button
                          type="button"
                          className="jar-remove-button"
                          disabled={busy}
                          onClick={async () => {
                            if (await record({ kind: 'reward-retire', rewardId: draft.id!, label: draft.label })) {
                              setDraft(emptyDraft());
                              setRemovePending(false);
                            }
                          }}
                        >
                          Confirm removal
                        </button>
                        <button type="button" className="jar-link" disabled={busy} onClick={() => setRemovePending(false)}>
                          Keep prize
                        </button>
                      </>
                    ) : (
                      <button type="button" className="jar-link" disabled={busy} onClick={() => setRemovePending(true)}>
                        Remove from shop
                      </button>
                    )}
                  </div>
                )}
              </form>
              <p className="jar-editor-status" role="status">
                {shopMessage}
              </p>
            </section>
          )}
          {state.rewards.length === 0 && <p className="jar-empty">No prizes in the shop yet. Grown-ups can add something special.</p>}
          {state.rewards.map((reward) => {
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
                          if (grownups) {
                            setMessage('');
                            setConfirm(reward);
                          } else setGate(true);
                        }}
                      >
                        Redeem
                      </button>
                    )}
                  </div>
                  {grownups && manage && (
                    <button className="jar-edit" type="button" disabled={busy} aria-label={`Edit ${reward.label}`} onClick={() => editReward(reward)}>
                      <Icon name="pencil" /> Edit prize
                    </button>
                  )}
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
          prompt="Enter the family PIN to award stars and manage prizes."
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
            {message && <p role="status">{message}</p>}
            <button
              className="jar-add"
              disabled={busy}
              onClick={() => void record({ kind: 'redeem', label: confirm.label, cost: confirm.cost, rewardId: confirm.id })}
            >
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
