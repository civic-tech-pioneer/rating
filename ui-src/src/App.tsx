/** Rating scale management and matrix, owned by design/TECHNICAL.md section 6. */
import { createEffect, createMemo, createSignal, For, Show, on, onCleanup, onMount } from 'solid-js';
import { createStore, reconcile } from 'solid-js/store';
import { AuthorVoice, InsideView, LensSwitch, Subject, type Lens } from './kit';
import { changes, moves, percent, rowParts } from './board';
import { prefersReducedMotion } from './motion';
import { ownProgress, progressText } from './progress';
import { bindCassette, type CassetteTemplate } from './cassette';

type Result<T> = { ok: T } | { err: string };
type Watane = { call: (name: string, args: unknown) => Promise<Result<unknown>>; on: (handler: (event: { type: string; function?: string; args?: { scale?: string } }) => void) => void };
declare global { interface Window { watane: Watane } }
type Frame = { title: string; purpose: string; 'open-entries': boolean; preset: string | null; archived: boolean; muted: string[] };
type Dimension = { id: string; name: string; description: string; low: string; high: string; direction: 'value' | 'factor' | 'cost'; weight: number; dropped: boolean };
type Entry = { id: string; subject: string; title: string; body: string; link: string | null; origin: string };
type WorkRow = Work & { key: string };
type RoleConfig = { name: string; profile: string; dimension: string; judge: boolean };
type Scale = { id: string; space: string; creator: string; frame: Frame; dimensions: Dimension[]; entries: Entry[]; roles: RoleConfig[] };
type ScaleRow = { id: string; frame: Frame; entries: number; ratings: number; splits: number };
type PageScaleRow = { id: string; frame: Frame; entries: number; 'own-rated': number; ratings: number | null; splits: number | null };
type History = { id: string; author: string; voice: string; basis: string; state: string; value: number | null; source: string; seq: number | null };
type StatementAttribution = { id: string; 'stated-by': string; 'named-mod': string | null };
type AgentJudge = { mod: string; dimension: string };
type Member = { key: string; convener: boolean; 'this-home': boolean; state: 'shared' | 'silent' | 'missing' | 'excluded'; seq: number | null; seen: number | null; reason: string | null };
type LensResult = { population: 'people' | 'agents' | 'both' | 'people-first'; basis: 'opinions' | 'assessments' | 'both' };
type Decider = 'people' | 'agents' | 'both' | null;
type Cell = { subject: string; dimension: string; count: number; mean: number | null; spread: number; split: boolean; divergence: boolean; ratings: History[]; lens: LensResult; 'decided-by': Decider };
type Score = { subject: string; score: number | null; 'override-value': number | null; place: number | null; value: number | null; factor: number | null; cost: number | null; parts: { dimension: string; count: number; mean: number | null; spread: number; part: number | null; 'decided-by': Decider }[]; missing: string[]; splits: string[]; divergences: string[]; quadrant: string | null; lens: LensResult };
type Work = { subject: string; dimension: string; need: string; reason: string; priority: number; lens: LensResult; 'decided-by': Decider };
const call = async <T,>(name: string, args: unknown): Promise<T> => {
  const result = await window.watane.call(`api.${name}`, args);
  if ('err' in result) throw new Error(result.err);
  return result.ok as T;
};
const defaultFrame = (title: string): Frame => ({ title, purpose: '', 'open-entries': true, preset: 'eisenhower', archived: false, muted: [] });
const lensArg = (lens: Lens) => ({ population: lens.voices, basis: lens.basis === 'opinion' ? 'opinions' : lens.basis === 'assessment' ? 'assessments' : 'both' });
const number = (value: number | null) => value === null ? '—' : value.toFixed(2);
/** The attitudes page, in the space shown here; `drafts` opens its drafts view (#17). */
export const attitudesUrl = (space = '', view = '') => {
  const url = new URL(window.location.href);
  url.hostname = url.hostname.replace(/^[^.]+/, 'attitudes');
  url.pathname = '/'; url.search = space ? `?space=${encodeURIComponent(space)}` : ''; url.hash = view ? `#${view}` : '';
  return url.toString();
};
/** The demo's roles, the cassette suffix each answers in, as `run-demo` declares them (TECHNICAL 6, Demo). */
const demoRoles = [['demo-rater-one', 'rater-one'], ['demo-rater-two', 'rater-two'], ['demo-effort-judge', 'effort-judge']] as const;
type DemoAnswer = { idea: string; role: string; value: number[] };
type DemoRun = { scale: string; done: number; total: number };
type Cassette = { role: string; answer: number[] };
const FUEL = 'call exhausted its fuel';
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
/** A shared space's id starts with `shared:` (TECHNICAL 6, Shared spaces). */
const isShared = (space: string) => space.startsWith('shared:');
/** A refusal of a read in a space other than the open scale's: the space travels with it (review S422 F1.1). */
class SpaceRefusal extends Error { constructor(code: string, readonly space: string) { super(code); } }
/** The short form of a member's key; the full key goes in a title. */
export const shortKey = (key: string) => key.length > 8 ? `${key.slice(0, 8)}…` : key;
/** A member's state in words, never by colour alone (F-SHA-4). */
export const memberState = (member: Member, showDetail = true) => {
  if (!showDetail) return member.state === 'excluded' ? 'excluded' : '';
  if (member.state === 'shared') return `shared, batch ${member.seq ?? '?'}, received ${member.seen === null ? 'at an unknown time' : new Date(member.seen).toLocaleTimeString()}`;
  if (member.state === 'missing') return 'missing: not shared yet';
  return `${member.state}: ${member.reason ?? 'no reason given'}`;
};
/** A refusal as a sentence: what happened and what the person can do (TECHNICAL 6, Demo). */
export const readable = (code: string, space = '', identity = 'rating') => {
  const where = space ? ` “${space}”` : ' this space';
  const messages: Record<string, string> = {
    // A member who only joined: rating declared its kinds on the first read; nothing is granted until the person approves (S422).
    not_granted: isShared(space)
      ? `Rating may not read or write in${where} yet. On the attitudes page, find ${identity} for${where} and choose Approve all requested: rating may then read the scales, entries and ratings shared there and keep your own ratings, which leave this home only when you share. Then try again.`
      : `Rating may not use${where} yet. On the attitudes page, approve rating’s kinds for${where}, then try again.`,
    self_state_not_granted: `Rating was refused when stating as you in${where}. On the attitudes page, allow Rating to state as you, then rate again.`,
    invalid_mod: 'Use a mod identity such as local/triage. Each part must start with a letter or number and contain only letters, numbers, _, - or a period.',
    role_disabled: `The demo roles are not enabled in${where}. On the attitudes page, enable demo-rater-one, demo-rater-two and demo-effort-judge for${where}, then run the demo again.`,
    role_missing: `The demo roles are not declared yet. Run the demo once more; then enable them for${where} on the attitudes page.`,
    live_attitudes_present: `${space ? `Space “${space}”` : 'This space'} already holds live attitudes, so rating cannot replay the recorded demo there. Choose an empty demo space, or use the attitudes page: mark this space as a demo and replay the cassettes listed below.`,
    item_not_owned: 'A demo item was not made by rating, so its cassette cannot replay.',
    subject_missing: 'A demo item is missing in this space, so its cassette cannot replay.',
    invalid_demo_template: 'A recorded demo cassette has the wrong identity or kind. Reload the page and try again.',
    not_declared: 'Rating has not declared the kinds the demo needs. Reload the page and run the demo again.',
    caller_not_mod: 'Only rating itself can replay its cassettes.',
    value_too_large: 'A recorded answer is too large to replay.',
    demo_answers_missing: 'The recorded demo answers could not all be loaded. Reload the page and run the demo again.',
    demo_idea_unknown: 'A recorded answer names an idea the demo does not seed.',
    demo_role_unknown: 'A recorded answer names a role the demo does not declare.',
    demo_answer_twice: 'The recorded demo holds two answers for one idea and role.',
    demo_unfinished: `The demo in${where} stopped before it finished. Run the demo again; if it stops again, run it in a fresh app.`,
    demo_past_limit: 'This app now holds too much for one step of the demo, so running it again here will not continue it. Run the demo in a fresh app.',
    'call exhausted its fuel': 'That action ran out of room before it finished. Try it again.',
    'too many page calls': 'The page asked for too much at once. Wait a moment, then try again.',
    state_unavailable: 'This rating could not be read just now. Try again.',
    caller_unavailable: 'Rating could not reach its source just now. Try again.',
    self_identity_unavailable: 'Rating could not learn its installed name. Reload the page and try again.',
    self_identity_changed: 'Rating’s installed name changed. Reload the page and try again.',
    creator_only: 'Only the creator of this scale can change it, so nothing left this home.',
    refused: 'The share was refused, so nothing left this home. Your ratings are still here; try sharing again.',
    no_identity: 'Sharing needs your watane identity, so nothing left this home. Open this page in the watane app with your identity, then share again.',
    nothing_to_share: 'You have no ratings waiting, so nothing left this home. Rate an entry first.',
    shared_page_only: 'Only the rating page can share ratings, so nothing left this home. Use the Share my ratings button on this page.',
    not_in_shared_space: 'That is not available in a shared space, so nothing left this home.',
    not_shared: 'That space is not shared with you, so nothing left this home.',
    title_required: 'Give it a title first.',
    entry_missing: 'That entry is no longer on this scale.',
    dimension_missing: 'That dimension is no longer on this scale.',
    role_not_configured: 'Declare that role on this scale first.',
  };
  return messages[code] ?? (/^[a-z_]+$/.test(code) ? 'Rating could not do that. Reload the page and try again; if it is refused again, check this space on the attitudes page.' : code);
};
/** A refusal during the demo run. run-demo's own fuel stop is retried in place (`demo_past_limit` after
 *  two); any other fuel stop is an ordinary one, so nothing promises a continuation (#37, #39.1). */
export const demoReadable = (code: string, space = '') => readable(code, space);
const demoIdeas = ['Better bus stops', 'Open budget data', 'Repair street lights', 'Library hours', 'Safer school crossings', 'Community gardens', 'Accessible forms', 'Flood alerts', 'Bike parking', 'Permit tracker', 'Public Wi-Fi', 'Tree canopy'];

function RatingSlider(props: { onRate: (digit: number, keyed?: boolean) => void; onChoose: () => void; initial?: number }) {
  const [value, setValue] = createSignal(props.initial ?? 5);
  return <label>Rating slider<input type="range" min="1" max="9" step="1" value={value()}
    aria-label="Rating from 1 to 9" onInput={event => { props.onChoose(); setValue(Number(event.currentTarget.value)); }}
    onPointerUp={() => props.onRate(value())}
    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); props.onRate(value(), true); } }} /></label>;
}

export default function App() {
  const initialAddress = new URLSearchParams(window.location.search);
  const [space, setSpace] = createSignal(initialAddress.get('space') || 'default');
  const [ownIdentity, setOwnIdentity] = createSignal('');
  const [identityIssue, setIdentityIssue] = createSignal('');
  let identityReady: Promise<string>;
  const ownVoice = () => ownIdentity() ? `agent:${ownIdentity()}` : '';
  const externalVoice = (mod: string) => `${ownVoice()}/for:${mod}`;
  const externalPrefix = () => `${ownVoice()}/for:`;
  const [linkError, setLinkError] = createSignal(false);
  const [checkingLink, setCheckingLink] = createSignal(initialAddress.has('scale') || initialAddress.has('entry') || initialAddress.has('dimension'));
  const [retryLink, setRetryLink] = createSignal(false);
  const [linked, setLinked] = createSignal<{ subject: string; dimension: string | null } | null>(null);
  let lastAddress = window.location.href;
  const writeAddress = (id?: string, subject?: string, dimension?: string) => {
    setRetryLink(false);
    const url = new URL(window.location.href);
    for (const key of ['space', 'scale', 'entry', 'dimension']) url.searchParams.delete(key);
    url.searchParams.set('space', id && scale()?.id === id ? scale()!.space : space());
    if (id) url.searchParams.set('scale', id);
    if (subject) url.searchParams.set('entry', subject);
    if (dimension) url.searchParams.set('dimension', dimension);
    if (url.toString() !== window.location.href) {
      const sameScale = new URL(window.location.href).searchParams.get('scale') === (id ?? null);
      window.history[sameScale ? 'replaceState' : 'pushState'](null, '', url);
      lastAddress = window.location.href;
    }
  };
  const [scales, setScales] = createStore<PageScaleRow[]>([]);
  const [openedScales, setOpenedScales] = createSignal<string[]>([]);
  const [hiddenScales, setHiddenScales] = createSignal<string[]>([]);
  const [showArchived, setShowArchived] = createSignal(false);
  const [scale, setScale] = createSignal<Scale | null>(null);
  type Draft = { base: unknown; value: unknown; remote: unknown; revision: number };
  const [drafts, setDrafts] = createSignal<Record<string, Draft>>({});
  const [saveIssue, setSaveIssue] = createSignal<{ scope: string; key: string; text: string } | null>(null);
  let latestView: Scale | null = null;
  const droppedDuringEdit = new Set<string>();
  let draftRevision = 0;
  const sameValue = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);
  const draftField = (key: string, base: unknown, value: unknown) => {
    setDrafts(previous => {
      const next = { ...previous };
      const old = next[key];
      const remote = old?.remote ?? base;
      if (sameValue(value, remote)) delete next[key];
      else next[key] = { base: old?.base ?? base, value, remote, revision: ++draftRevision };
      return next;
    });
  };
  const mergeDrafts = (view: Scale) => {
    const next = { ...drafts() };
    const frame = { ...view.frame } as Record<string, unknown>;
    const dimensions = view.dimensions.map(dim => ({ ...dim } as Record<string, unknown>));
    for (const [key, draft] of Object.entries(next)) {
      const dimensionKey = key.startsWith('dim:');
      const suffix = key.lastIndexOf(':');
      const id = dimensionKey ? key.slice(4, suffix) : '';
      const name = key.slice(suffix + 1);
      const target = dimensionKey ? dimensions.find(dim => dim.id === id) : frame;
      if (!target || !name) { delete next[key]; continue; }
      const remote = target[name];
      if (sameValue(remote, draft.value)) { delete next[key]; continue; }
      next[key] = { ...draft, remote };
      target[name] = draft.value;
    }
    setDrafts(next);
    return { ...view, frame: frame as Frame, dimensions: dimensions as Dimension[] };
  };
  const conflictId = (key: string) => `edit-conflict-${encodeURIComponent(key)}`;
  const hasEditConflict = (key: string) => {
    const draft = drafts()[key];
    return !!draft && !sameValue(draft.base, draft.remote);
  };
  const editHint = (key: string) => {
    if (!hasEditConflict(key)) return null;
    const remote = drafts()[key].remote;
    const shown = key.endsWith(':weight') && typeof remote === 'number' ? String(remote / 1000)
      : key.endsWith(':direction') ? ({ value: 'Value', factor: 'Factor', cost: 'Cost' } as Record<string, string>)[String(remote)] ?? String(remote)
      : key.endsWith(':open-entries') ? remote ? 'Anyone may add entries' : 'Only the creator may add entries'
      : Array.isArray(remote) ? remote.join(', ') : String(remote);
    return <small id={conflictId(key)} class="edit-conflict" role="status">Changed elsewhere to {shown}. Saving replaces it.</small>;
  };
  const saveHint = (key: string) => <Show when={saveIssue()?.key === key && !saveIssue()?.scope.startsWith('mute:')}><small class="edit-conflict save-hint">{saveIssue()?.text}</small></Show>;
  const clearSavedDrafts = (prefix: string, revisions: Record<string, number>, saved: Record<string, unknown>) => {
    setDrafts(previous => Object.fromEntries(Object.entries(previous).flatMap(([key, draft]) => {
      if (!key.startsWith(prefix) || revisions[key] === undefined) return [[key, draft]];
      if (revisions[key] === draft.revision) return [];
      // Text typed while our own save waited starts from that saved value, not an outside edit.
      return [[key, { ...draft, base: saved[key], remote: saved[key] }]];
    })));
    if (latestView) { const merged = mergeDrafts(latestView); setScale(merged); setDimensionRows(reconcile(merged.dimensions, { key: 'id' })); }
  };
  const fieldLabel = (key: string) => {
    const name = key.slice(key.lastIndexOf(':') + 1);
    return ({ title: 'Scale title', purpose: 'Purpose', 'open-entries': 'Anyone may add entries', muted: 'Muted agent voices', name: 'Name', description: 'Description', low: '1 means', high: '9 means', weight: 'Weight', direction: 'Direction', dropped: 'Dimension' } as Record<string, string>)[name] ?? name;
  };
  const stoppedSave = (scope: string, key: string) => {
    const field = fieldLabel(key);
    const control = scope.startsWith('mute:') ? `${latestView?.frame.muted.includes(externalVoice(scope.slice(5))) ? 'Unmute' : 'Mute'} agent` : 'Save again';
    const text = key.endsWith(':dropped')
      ? 'Not saved: Dimension was dropped elsewhere. Press Save again to change its text while it stays dropped, or Restore it.'
      : `Not saved: ${field} changed elsewhere. Press ${control} to replace it.`;
    setSaveIssue({ scope, key, text });
    queueMicrotask(() => {
      if (scope.startsWith('mute:')) { Array.from(document.querySelectorAll<HTMLElement>('[data-mute-mod]')).find(el => el.dataset.muteMod === scope.slice(5))?.focus(); return; }
      const editor = Array.from(document.querySelectorAll<HTMLElement>('[data-editor]')).find(el => el.dataset.editor === scope);
      const labels = Array.from(editor?.querySelectorAll('label') ?? []);
      const target = labels.find(label => label.textContent?.startsWith(field))?.querySelector<HTMLElement>('input,select');
      target?.focus();
      // The visible copy stays with the field when the button's alert is below the fold.
      target?.parentElement?.scrollIntoView?.({ block: 'center' });
    });
  };
  const [entryRows, setEntryRows] = createStore<Entry[]>([]);
  const [dimensionRows, setDimensionRows] = createStore<Dimension[]>([]);
  const [cells, setCells] = createSignal<Cell[]>([]);
  const [scores, setScores] = createSignal<Score[]>([]);
  const [work, setWork] = createSignal<Work[]>([]);
  const [ownWork, setOwnWork] = createSignal<Work[]>([]);
  const [workRows, setWorkRows] = createStore<WorkRow[]>([]);
  const [ownWorkRows, setOwnWorkRows] = createStore<WorkRow[]>([]);
  /** The scale whose own worklist was read: progress counts only from that read (F-RAT-3). */
  const [ownRead, setOwnRead] = createSignal('');
  const [lens, setLens] = createSignal<Lens>({ voices: 'both', basis: 'both' });
  const [title, setTitle] = createSignal('What next');
  const [entryTitle, setEntryTitle] = createSignal('');
  const [entryBody, setEntryBody] = createSignal('');
  const [entryLink, setEntryLink] = createSignal('');
  const [existingId, setExistingId] = createSignal('');
  const [existingKind, setExistingKind] = createSignal('');
  const [dimensionName, setDimensionName] = createSignal('');
  const [dimensionDescription, setDimensionDescription] = createSignal('');
  const [dimensionLow, setDimensionLow] = createSignal('low');
  const [dimensionHigh, setDimensionHigh] = createSignal('high');
  const [dimensionWeight, setDimensionWeight] = createSignal(1000);
  const [dimensionDirection, setDimensionDirection] = createSignal<Dimension['direction']>('cost');
  const [roleName, setRoleName] = createSignal('rater-one');
  const [roleProfile, setRoleProfile] = createSignal('');
  const [roleDimension, setRoleDimension] = createSignal('');
  const [judge, setJudge] = createSignal(false);
  const [overrideText, setOverrideText] = createSignal<Record<string,string>>({});
  const [inspection, setInspection] = createSignal<{ subject: string; title: string; dimension: string; records: History[] } | null>(null);
  const [inspectionDigit, setInspectionDigit] = createSignal(5);
  const [inspectionNote, setInspectionNote] = createSignal('');
  const [inspectionSaving, setInspectionSaving] = createSignal(0);
  const [attributions, setAttributions] = createSignal<Map<string, StatementAttribution>>(new Map());
  const [agentJudges, setAgentJudges] = createSignal<AgentJudge[]>([]);
  const [agentJudgesKnown, setAgentJudgesKnown] = createSignal(false);
  const [judgeMod, setJudgeMod] = createSignal('');
  const [judgeDimension, setJudgeDimension] = createSignal('');
  const [showScores, setShowScores] = createSignal(false);
  const [scoresChosen, setScoresChosen] = createSignal(false);
  const [scoresHiddenByChoice, setScoresHiddenByChoice] = createSignal(false);
  let visibilityWriteVersion = 0;
  const hideScoresForProgress = () => { if (!scoresChosen()) { visibilityWriteVersion++; setShowScores(false); } };
  /** The members of the open space, read only in a shared space (TECHNICAL 6, Shared spaces). */
  const [members, setMembers] = createSignal<Member[]>([]);
  const [shareNote, setShareNote] = createSignal('');
  const sharedNow = () => isShared(scale()?.space ?? space());
  /** This home's key: who is "own" in a shared space; empty until the members are read. */
  const ownKey = () => members().find(member => member['this-home'])?.key ?? '';
  /** What counts as the person's own rating while scores are hidden (F-RAT-3, F-SHA-5). */
  const isOwn = (row: History) => sharedNow() ? ownKey() !== '' && row.author === ownKey() : row.voice === 'self';
  /** Where each moved entry came from in the latest change (TECHNICAL 6). */
  const [moved, setMoved] = createSignal<Map<string, number>>(new Map());
  /** Numbers that just changed, marked briefly (attitudes F-SHW-2, F-SHW-4). */
  const [changed, setChanged] = createSignal<Set<string>>(new Set());
  const [inside, setInside] = createSignal<string | null>(null);
  // At 640 px or less the rating panel moves under the header and cards fold their details (F-PAG-5).
  const phoneQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 640px)') : null;
  const [phone, setPhone] = createSignal(phoneQuery?.matches ?? false);
  const rowEls = new Map<string, HTMLElement>();
  let inspectionEl: HTMLElement | undefined;
  let inspectionSlider: HTMLInputElement | undefined;
  let changedTimer: ReturnType<typeof setTimeout> | undefined;
  const visibleInspectionRecords = createMemo(() => (inspection()?.records ?? []).filter(row =>
    showScores() || isOwn(row) ||
    (!sharedNow() && row.voice === ownVoice() && row.state === 'draft' && row.source === 'rating page')));
  const ownInspectedRating = createMemo(() => visibleInspectionRecords().find(row => isOwn(row) && row.value !== null && (row.state === 'stated' || row.state === 'pending')));
  const attributionLabel = (row: History) => {
    const mod = attributions().get(row.id)?.['named-mod'];
    return mod ? row.voice === 'self' ? `You, through ${mod}` : `${mod}, agent` : null;
  };
  const campLabel = (row: History) => attributionLabel(row) ?? `${row.author} (${row.voice})`;
  const uncountedExternalAssessment = (row: History, dimension: string) => {
    const mod = row.voice.startsWith(externalPrefix()) ? row.voice.slice(externalPrefix().length) : null;
    return !!mod && row.state === 'stated' && row.basis === 'assessment' && agentJudgesKnown()
      && (scale()?.frame.muted.includes(row.voice) || !agentJudges().some(judge => judge.mod === mod && judge.dimension === dimension));
  };
  const knownAgentMods = createMemo(() => [...new Set(cells().flatMap(cell => cell.ratings)
    .filter(row => row.voice.startsWith('agent:'))
    .map(row => attributions().get(row.id)?.['named-mod'])
    .filter((mod): mod is string => !!mod))]);
  const opinionOnlyMods = createMemo(() => showScores() ? [...new Set([...knownAgentMods(), ...(scale()?.frame.muted ?? [])
    .filter(voice => voice.startsWith(externalPrefix())).map(voice => voice.slice(externalPrefix().length))])]
    .filter(mod => !agentJudges().some(judge => judge.mod === mod)) : []);
  let navigationVersion = 0;
  const fetchAttributions = async (id: string, rows: History[], version?: number) => {
    const ids = [...new Set(rows.map(row => row.id))];
    let found: StatementAttribution[] = [];
    if (ids.length) try { found = await call<StatementAttribution[]>('attributions', { scale: id, ids }); }
    catch { /* Labels are optional: keep the ratings, scores and worklist. */ }
    if (version !== undefined && version !== navigationVersion) return;
    setAttributions(previous => {
      const next = new Map(previous);
      ids.forEach(ratingId => next.delete(ratingId));
      found.forEach(row => next.set(row.id, row));
      return next;
    });
  };
  const refreshJudgeAnnotations = async (id: string, version?: number) => {
    try { const rows = await call<AgentJudge[]>('agent-judges', { scale: id }); if (version === undefined || version === navigationVersion) { setAgentJudges(rows); setAgentJudgesKnown(true); } }
    catch { if (version === undefined || version === navigationVersion) setAgentJudgesKnown(false); }
  };
  const [active, setActive] = createSignal<Work | null>(null);
  let autoPick = true;
  const restoreMovedFocus = (focused: HTMLElement | null) => {
    queueMicrotask(() => { if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true }); });
  };
  const [assessment, setAssessment] = createSignal(false);
  const [demoSpace, setDemoSpace] = createSignal('rating-demo');
  const [demoNote, setDemoNote] = createSignal('');
  const [demoItems, setDemoItems] = createSignal<{ role: string; item: string; cassette: string }[]>([]);
  const [cassetteWaitingForName, setCassetteWaitingForName] = createSignal(false);
  const [markedDemo, setMarkedDemo] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [demoInFlight, setDemoInFlight] = createSignal(false);
  const [pendingSaves, setPendingSaves] = createSignal(0);
  const [settlingRatings, setSettlingRatings] = createSignal(false);
  const [rateApprovalNeeded, setRateApprovalNeeded] = createSignal<string | null>(null);
  const [rateChoice, setRateChoice] = createSignal<{ key: string; digit: number } | null>(null);
  const [panelNote, setPanelNote] = createSignal('');
  const [errorText, setErrorText] = createSignal('');
  const [errorReason, setErrorReason] = createSignal<{ code: string; where: string } | null>(null);
  const pendingNameGuardText = 'Rating is still learning its installed name. Wait for the name, then try again.';
  const namedText = (code: string, where: string) => code === 'not_granted' && isShared(where) && !ownIdentity() && !identityIssue()
    ? 'Rating is still learning its installed name. On the attitudes page, find rating for this shared space and choose Approve all requested; the installed name will appear shortly.'
    : readable(code, where, ownIdentity() || 'rating');
  const error = () => {
    const reason = errorReason();
    const message = reason ? namedText(reason.code, reason.where) : errorText();
    return message === identityIssue() ? '' : message;
  };
  const setError = (text: string) => { setErrorReason(null); setErrorText(text); };
  type RatingRefusal = { scale: string; subject: string; dimension: string; title: string; text: string; space: string; code: string; kind: 'rate' | 'retract'; keys?: string[] };
  const [ratingRefusals, setRatingRefusals] = createSignal<RatingRefusal[]>([]);
  const clearRatingRefusal = (scale: string, subject: string, dimension: string) =>
    setRatingRefusals(rows => rows.filter(row => row.scale !== scale || row.subject !== subject || row.dimension !== dimension));
  const inInspection = (row: RatingRefusal) => !row.keys?.length && scale()?.id === row.scale &&
    inspection()?.subject === row.subject && inspection()?.dimension === row.dimension;
  /** The space a shown failure concerns; its attitudes link opens there (review S422 F1.1). */
  const [errorSpace, setErrorSpace] = createSignal('');
  const fail = (text: string, where = scale()?.space ?? space()) => { setErrorSpace(where); setError(text); };
  const failReason = (reason: unknown, where: string) => {
    setErrorSpace(where);
    setErrorReason({ code: reason instanceof Error ? reason.message : String(reason), where });
  };
  createEffect(on(pendingSaves, (count, previous) => {
    if (count === 0 && previous !== undefined && previous > 0 && error() === 'Wait for your rating to finish saving, then go Back.') setError('');
  }));
  const selectedScore = (subject: string) => scores().find(row => row.subject === subject);
  const selectedCell = (subject: string, dimension: string) => cells().find(row => row.subject === subject && row.dimension === dimension);
  const visibleCell = (subject: string, dimension: string) => {
    const row = selectedCell(subject, dimension);
    if (!row || showScores()) return row;
    const ratings = row.ratings.filter(isOwn);
    const values = ratings.filter(rating => rating.value !== null && rating.state !== 'pending').map(rating => rating.value! / 1000);
    return { ...row, ratings, count: values.length, mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null, split: false, divergence: false };
  };
  /** A list row's counts: in a shared space they are other members' ratings, hidden until scores show inside the scale (F-RAT-3, F-SHA-5). */
  const listNumbersHidden = (row: PageScaleRow) => hiddenScales().includes(row.id) || row.ratings === null || row.splits === null;
  const listCounts = (row: PageScaleRow) => row.entries === 0 ? '0 entries' : listNumbersHidden(row)
    ? progressText({ rated: row['own-rated'], total: row.entries })
    : `${plural(row.ratings!, 'rating')} · ${plural(row.splits!, 'split')}`;
  const listEntryCount = (row: PageScaleRow) => row.entries === 0 || listNumbersHidden(row) ? '' : ` · ${plural(row.entries, 'entry', 'entries')}`;
  /** How many of the person's ratings on the open scale wait to be shared. */
  const pendingOwn = () => cells().reduce((sum, row) => sum + row.ratings.filter(rating => rating.state === 'pending' && isOwn(rating)).length, 0);
  const progress = createMemo(() => ownProgress(scale()?.entries ?? [], ownWork()));
  const progressLine = () => settlingRatings() && progress().total > 0 && progress().rated === progress().total
    ? 'Saving your ratings…' : ownRead() !== '' && ownRead() === scale()?.id ? progressText(progress()) : 'Counting your ratings…';
  const numbers = (cellRows: Cell[], scoreRows: Score[]) => new Map<string, number | null>([
    ...cellRows.map(row => [`cell:${row.subject}:${row.dimension}`, row.mean] as const),
    ...scoreRows.map(row => [`score:${row.subject}`, row['override-value'] ?? row.score] as const)]);
  /** Rows glide from where they stood to their new place (FLIP; TECHNICAL 6). */
  const glide = (tops: Map<string, number>) => {
    for (const [subject, el] of rowEls) {
      const top = tops.get(subject);
      if (top === undefined || !el.isConnected || typeof el.animate !== 'function') continue;
      const dy = top - el.getBoundingClientRect().top;
      if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
    }
  };
  const dimsOf = () => (scale()?.dimensions ?? []) as Dimension[];
  /** The inside view of one entry's aggregates: cells, then the sides, then the score (attitudes F-SHW-6). */
  const insideNodes = (subject: string) => {
    const row = selectedScore(subject);
    const parts = rowParts(row, dimsOf());
    const sides = (['value', 'factor', 'cost'] as const).filter(side => parts.some(part => part.direction === side));
    return [
      ...parts.map(part => ({ id: `cell:${part.id}`, label: `rating.cells@1 · ${part.name}: ${plural(part.count, 'rating')}, mean ${number(part.mean)}, spread ${number(part.spread)}`, reads: [plural(part.count, 'rating.score attitude')] })),
      ...sides.map(side => ({ id: side, label: `${side} ${number(row?.[side] ?? null)}`, reads: parts.filter(part => part.direction === side).map(part => part.name) })),
      { id: 'score', label: `rating.scores@1 · score ${number(row?.score ?? null)}${row?.place ? ` · #${row.place}` : ''}`, reads: sides },
    ];
  };
  const label = (subject: string) => scale()?.entries.find(entry => entry.subject === subject)?.title ?? subject;
  const ratingTitle = (subject: string, dimension: string) => `${scale()?.entries.find(entry => entry.subject === subject)?.title
    ?? entryRows.find(entry => entry.subject === subject)?.title ?? 'Entry'} · ${scale()?.dimensions.find(dim => dim.id === dimension)?.name ?? dimension}`;
  const quadrantPoint = (row: Score) => {
    const dimensions = scale()?.dimensions ?? [];
    const mean = (name: string) => row.parts.find(part => dimensions.find(dim => dim.id === part.dimension)?.name.toLowerCase() === name)?.mean ?? 5;
    return { x: 25 + ((mean('urgency') - 1) / 8) * 350, y: 215 - ((mean('importance') - 1) / 8) * 190 };
  };
  const cellKey = (item: Work) => `${item.subject}:${item.dimension}`;
  const locallyRated = new Set<string>();
  let ratedScale = '';
  const orderedEntries = () => showScores() ? [...entryRows].sort((a, b) => {
    const left = selectedScore(a.subject)?.place ?? Number.MAX_SAFE_INTEGER;
    const right = selectedScore(b.subject)?.place ?? Number.MAX_SAFE_INTEGER;
    return left - right;
  }) : entryRows;
  const visibleDimensions = () => dimensionRows.filter(dim => !dim.dropped);
  const workRow = (item: Work): WorkRow => ({ ...item, key: `${item.subject}:${item.dimension}` });
  const message = (reason: unknown, where = '') => readable(reason instanceof Error ? reason.message : String(reason), where, ownIdentity());
  const saveMessage = (reason: unknown, where = '') => reason instanceof Error && reason.message === 'state_unavailable'
    ? 'This rating could not be saved just now. Try again.' : message(reason, where);
  /** Show a failure, in the space it concerns: a refused list read carries its own (review S422 F1.1). */
  const failWith = (reason: unknown) => { const target = reason instanceof SpaceRefusal ? reason.space : scale()?.space ?? space(); failReason(reason, target); };
  const run = async (action: () => Promise<void>) => { setBusy(true); try { await action(); setError(''); } catch (reason) { failWith(reason); } finally { setBusy(false); } };
  /** The members of a shared space; a local space has none and makes no call (F-SHA-4). */
  const loadMembers = async (target: string) => isShared(target)
    ? call<Member[]>('members', { space: target }).catch(() => []) : [];
  /** Share every staged rating in one batch (F-SHA-2). */
  const shareMine = async () => {
    setShareNote('');
    await run(async () => {
      const target = scale()?.space ?? space();
      const result = await call<{ seq: number; ratings: number }>('share', { space: target });
      setShareNote(`Shared batch ${result.seq}: ${plural(result.ratings, 'rating')}.`);
      await refresh();
    });
  };
  /** One read runs at a time; event bursts share one waiting read. Navigation alone invalidates an old view. */
  let requestedScale: string | undefined;
  let listLoadedFor: string | null = null;
  type Read = { id: string | undefined; marks: boolean; version: number; waiters: { resolve: () => void; reject: (reason: unknown) => void }[] };
  let reading = false;
  let waiting: Read | undefined;
  const clearSelection = () => { requestedScale = undefined; navigationVersion++; setDrafts({}); setSaveIssue(null); droppedDuringEdit.clear(); latestView = null; };
  const refresh = (id?: string, marks = true): Promise<void> => {
    if (id !== undefined && id !== requestedScale) { requestedScale = id; navigationVersion++; setScale(null); setActive(null); setDrafts({}); setSaveIssue(null); latestView = null; }
    return new Promise<void>((resolve, reject) => {
      const waiter = { resolve, reject };
      if (waiting) { waiting.id = requestedScale; waiting.marks = waiting.marks && marks; waiting.version = navigationVersion; waiting.waiters.push(waiter); }
      else waiting = { id: requestedScale, marks, version: navigationVersion, waiters: [waiter] };
      if (!reading) void drainReads();
    });
  };
  const drainReads = async () => {
    reading = true;
    while (waiting) {
      const next = waiting; waiting = undefined;
      try { await readOnce(next.id, next.marks, next.version); next.waiters.forEach(waiter => waiter.resolve()); }
      catch (reason) { next.waiters.forEach(waiter => waiter.reject(reason)); }
    }
    reading = false;
  };
  const readOnce = async (id: string | undefined, marks: boolean, version: number) => {
    const current = () => version === navigationVersion;
    const writeAtStart = visibilityWriteVersion;
    const sameScale = ratedScale === (id ?? '');
    if (!sameScale) { setRatingRefusals([]); setPanelNote(''); setRateChoice(null); setRateApprovalNeeded(null); setDrafts({}); droppedDuringEdit.clear(); latestView = null; locallyRated.clear(); originalWorkOrder.clear(); ratedScale = id ?? ''; autoPick = true; setActive(null); setEntryRows([]); setDimensionRows([]); setOwnWork([]); setOwnWorkRows([]); setOwnRead(''); setInspection(null); setAttributions(new Map()); setAgentJudges([]); setAgentJudgesKnown(false); setJudgeMod(''); setJudgeDimension(''); setScoresChosen(id !== undefined && openedScales().includes(id)); setScoresHiddenByChoice(id !== undefined && hiddenScales().includes(id)); setShowScores(id !== undefined && openedScales().includes(id) && !hiddenScales().includes(id)); setMoved(new Map()); setChanged(new Set<string>()); setInside(null); setCells([]); setScores([]); }
    const listKey = `${space()}\0${showArchived()}`;
    if (!id || listLoadedFor !== listKey) {
      // A deep link loads the list once so the person can choose another scale while its get waits.
      // An already open scale never re-reads the list for a change event.
      const listed = await call<PageScaleRow[]>('page-scales', { space: space(), archived: showArchived(), opened: openedScales() })
        .catch((reason: unknown) => { if (reason instanceof Error && reason.message === 'not_declared') return []; throw new SpaceRefusal(reason instanceof Error ? reason.message : String(reason), space()); });
      if (!current()) return;
      const marked = listed.length ? await call<DemoRun>('run-demo', { space: space(), answers: [] })
        .then(result => result.scale).catch(() => null) : null;
      if (!current()) return;
      setMarkedDemo(marked);
      setScales(reconcile(listed, { key: 'id' }));
      listLoadedFor = listKey;
    }
    if (!id) {
      const nextMembers = await loadMembers(space()); if (current()) setMembers(nextMembers);
      return;
    }
    const view = await call<Scale>('get', { scale: id });
    if (!current()) return;
    if (checkingLink() && view.space !== space()) throw new Error('bad_link');
    const nextMembers = await loadMembers(view.space);
    if (!current()) return;
    if (!sameScale) setMembers(nextMembers);
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    for (const dim of view.dimensions) {
      if (dim.dropped && latestView?.dimensions.some(previous => previous.id === dim.id && !previous.dropped) &&
          Object.keys(drafts()).some(key => key.startsWith(`dim:${dim.id}:`))) droppedDuringEdit.add(dim.id);
    }
    latestView = view;
    const editedView = mergeDrafts(view);
    setScale(editedView);
    setEntryRows(reconcile(view.entries, { key: 'subject' }));
    setDimensionRows(reconcile(editedView.dimensions, { key: 'id' }));
    restoreMovedFocus(focused);
    const query = { scale: id, lens: lensArg(lens()) };
    const [nextCells, nextScores, nextWork, nextOwn] = await Promise.all([
      call<Cell[]>('cells', query), call<Score[]>('scores', query), call<Work[]>('worklist', { ...query, taker: null }), call<Work[]>('worklist', { ...query, taker: 'self' }),
    ]);
    if (!current()) return;
    await fetchAttributions(id, nextCells.flatMap(cell => cell.ratings), version);
    if (!current()) return;
    const focusedAfterRead = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const remaining = nextOwn.filter(item => !locallyRated.has(cellKey(item)));
    const wasShown = showScores();
    const revealScores = scoresChosen() || (writeAtStart === visibilityWriteVersion && pendingSaves() === 0 && !scoresHiddenByChoice() && view.entries.length > 0 && nextOwn.length === 0);
    setShowScores(revealScores);
    setMembers(nextMembers);
    const beforePlaces = new Map(scores().map(row => [row.subject, row.place] as const));
    const beforeNumbers = numbers(cells(), scores());
    const tops = new Map([...rowEls].filter(([, el]) => el.isConnected).map(([subject, el]) => [subject, el.getBoundingClientRect().top] as const));
    setCells(nextCells); setScores(nextScores); setWork(nextWork); setOwnWork(remaining);
    setWorkRows(reconcile(nextWork.map(workRow), { key: 'key' }));
    setOwnWorkRows(reconcile(remaining.map(workRow), { key: 'key' }));
    restoreMovedFocus(focusedAfterRead);
    setOwnRead(id);
    // Motion and marks only once scores show (F-RAT-3), and only for a change on this scale; a lens switch is neither.
    if (!marks) {
      // A lens switch is a new view, not a change: it drops the last change's marks and nothing glides (F1.1).
      if (changedTimer) clearTimeout(changedTimer);
      setMoved(new Map()); setChanged(new Set<string>());
    } else if (sameScale && wasShown && showScores()) {
      const from = moves(beforePlaces, nextScores);
      const now = changes(beforeNumbers, numbers(nextCells, nextScores));
      // A marker says where a row came from in the latest change; a change without moves clears it.
      if (from.size || now.size) setMoved(from);
      if (!prefersReducedMotion()) {
        glide(tops);
        if (now.size) { setChanged(now); if (changedTimer) clearTimeout(changedTimer); changedTimer = setTimeout(() => setChanged(new Set<string>()), 900); }
      }
    }
    // An open inspection follows the change too: a confirm on the attitudes page turns a draft stated (#7 P2.10).
    const open = inspection();
    if (sameScale && open) {
      const records = await call<History[]>('inspect', { scale: id, subject: open.subject, dimension: open.dimension });
      if (!current()) return;
      await fetchAttributions(id, records, version);
      await refreshJudgeAnnotations(id, version);
      if (!current()) return;
      if (inspection() === open) setInspection({ ...open, records });
    }
    const picked = active();
    if (picked && (!view.entries.some(entry => entry.subject === picked.subject) ||
      !view.dimensions.some(dim => dim.id === picked.dimension && !dim.dropped))) {
      autoPick = false;
      setActive(null);
    } else if (!picked && autoPick && remaining.length) setActive(remaining[0]);
  };
  /** Show scores fades the rows in one after another (#45), a fade only so no row's box moves; nothing moves while hidden (F-RAT-3) or under reduced motion. */
  createEffect(on(showScores, (shown, was) => {
    if (!shown || was !== false || prefersReducedMotion()) return;
    queueMicrotask(() => orderedEntries().map(entry => rowEls.get(entry.subject)).filter(el => el?.isConnected && typeof el.animate === 'function')
      .forEach((el, index) => el!.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 280, delay: index * 30, easing: 'ease-out', fill: 'backwards' })));
  }));
  const makeScale = async () => {
    const navigation = beginNavigation();
    setCheckingLink(false);
    return run(async () => {
    const id = await call<string>('open-scale', { space: space(), frame: defaultFrame(title()), dimensions: [] });
    setShowScores(false); await refresh(id); writeAddress(id);
    focusAfterLoad(navigation);
    });
  };
  const createEntry = async () => run(async () => {
    const current = scale(); if (!current) return;
    await call('create', { scale: current.id, title: entryTitle(), body: entryBody(), link: entryLink() || null });
    hideScoresForProgress(); autoPick = true;
    setEntryTitle(''); setEntryBody(''); setEntryLink(''); await refresh();
  });
  const addExisting = async () => run(async () => {
    const current = scale(); if (!current) return;
    await call('add', { scale: current.id, subjects: [existingId()] }); hideScoresForProgress(); autoPick = true; setExistingId(''); await refresh();
  });
  const allowKind = async () => run(async () => {
    const current = scale(); if (!current) return;
    await call('allow-kind', { scale: current.id, kind: existingKind() });
    await refresh();
  });
  type RatingOutcome = { ok: true; note: string } | { ok: false };
  type RatingJob = { scale: string; subject: string; dimension: string; space: string; title: string;
    inspected?: { version: number; counted: boolean };
    settle?: (outcome: RatingOutcome) => void } & (
    | { kind: 'rate'; digit: number; basis: string; staged: boolean; panel?: Work }
    | { kind: 'retract' }
  );
  const rateQueue: RatingJob[] = [];
  const originalWorkOrder = new Map<string, number>();
  let draining = false;
  const enqueueRating = (job: RatingJob) => {
    rateQueue.push(job);
    setPendingSaves(count => count + 1);
    if (draining) return;
    draining = true;
    setSettlingRatings(true);
    void (async () => {
      do {
        while (rateQueue.length) {
          const next = rateQueue.shift()!;
          let outcome: RatingOutcome = { ok: true, note: next.kind === 'retract' ? 'Taken back.'
            : next.staged ? 'Saved on this home. Share to count.' : 'Counts now.' };
          try {
            if (next.kind === 'retract') {
              await call('retract', { scale: next.scale, subject: next.subject, dimension: next.dimension });
              hideScoresForProgress(); autoPick = true;
              locallyRated.delete(`${next.subject}:${next.dimension}`);
              if (next.inspected?.version === inspectionChoiceVersion && scale()?.id === next.scale &&
                  inspection()?.subject === next.subject && inspection()?.dimension === next.dimension) {
                setInspectionDigit(5);
                setInspectionNote('Taken back.');
                queueMicrotask(() => inspectionSlider?.focus());
              }
            } else {
              const args = { scale: next.scale, subject: next.subject, dimension: next.dimension,
                value: { milli: next.digit * 1000 }, basis: next.basis, source: 'rating page' };
              if (next.staged) await call('rate', { ...args, draft: true });
              else await call('rate-as', { ...args, voice: 'self' });
              if (next.panel && scale()?.id === next.scale) setPanelNote(next.staged ? 'Saved on this home. Share to count.' : 'Counts now.');
              if (next.inspected && next.inspected.version === inspectionChoiceVersion && scale()?.id === next.scale) {
                if (active()?.subject === next.subject && active()?.dimension === next.dimension) {
                  autoPick = true;
                  setActive(null);
                }
                if (inspection()?.subject === next.subject && inspection()?.dimension === next.dimension) {
                  setInspectionDigit(next.digit);
                  setInspectionNote(next.staged ? 'Saved on this home. Share to count.' : 'Counts now.');
                }
              }
            }
          } catch (reason) {
            const code = reason instanceof Error ? reason.message : String(reason);
            const refusal = code === 'not_granted' ? '' : next.kind === 'retract'
              ? message(reason, next.space).replace('then rate again.', 'then take it back again.') : saveMessage(reason, next.space);
            outcome = { ok: false };
            // A newer action on this cell has already dismissed this attempt's refusal.
            if (!rateQueue.some(job => job.scale === next.scale && job.subject === next.subject && job.dimension === next.dimension)) {
              setRatingRefusals(rows => [...rows.filter(row => row.scale !== next.scale ||
                row.subject !== next.subject || row.dimension !== next.dimension),
                { scale: next.scale, subject: next.subject, dimension: next.dimension,
                  title: next.title, text: refusal, space: next.space,
                  code, kind: next.kind }]);
              queueMicrotask(() => {
                if (!pageRatingRefusals().some(row => row.scale === next.scale &&
                    (row.keys?.includes(`${next.subject}:${next.dimension}`) || (row.subject === next.subject && row.dimension === next.dimension)))) return;
                const notice = document.querySelector<HTMLElement>('.rating-refusals');
                const focused = document.activeElement;
                if (!notice || !(focused instanceof HTMLElement) || focused === document.body || !focused.isConnected) return;
                const cover = notice.getBoundingClientRect();
                const control = focused.getBoundingClientRect();
                const hidden = Math.max(0, Math.min(control.bottom, cover.bottom) - Math.max(control.top, cover.top));
                if (hidden > control.height / 2) focused.scrollIntoView({ block: 'nearest' });
              });
            }
            if (next.kind === 'rate' && next.panel) {
              const panel = next.panel;
              if (!next.staged && reason instanceof Error && reason.message === 'self_state_not_granted') {
                setRateApprovalNeeded(cellKey(panel)); setRateChoice({ key: cellKey(panel), digit: next.digit });
              }
              locallyRated.delete(cellKey(panel));
              const restored = [...ownWork().filter(row => cellKey(row) !== cellKey(panel)), panel]
                .sort((left, right) => (originalWorkOrder.get(cellKey(left)) ?? Infinity) - (originalWorkOrder.get(cellKey(right)) ?? Infinity));
              setOwnWork(restored); setOwnWorkRows(reconcile(restored.map(workRow), { key: 'key' }));
              setActive(panel);
            }
          } finally {
            next.settle?.(outcome);
            if (next.inspected?.counted) setInspectionSaving(count => count - 1);
            setPendingSaves(count => count - 1);
          }
        }
        // Change events may arrive during writes; reconcile once after the queue drains.
        try { await refresh(); } catch (reason) { failWith(reason); }
      } while (rateQueue.length);
      draining = false;
      setSettlingRatings(false);
      if (autoPick) setActive(current => current ?? ownWork()[0] ?? null);
    })();
  };
  const rateVisible = (digit: number, sliderKeyed = false) => {
    const item = active();
    const current = scale();
    if (!item || !current) return;
    chooseOnPage();
    const focusSlider = sliderKeyed;
    autoPick = true;
    setRateApprovalNeeded(null);
    setRateChoice(null);
    setPanelNote('');
    for (const row of ownWork()) if (!originalWorkOrder.has(cellKey(row))) originalWorkOrder.set(cellKey(row), originalWorkOrder.size);
    const key = cellKey(item);
    locallyRated.add(key);
    const remaining = ownWork().filter(row => !locallyRated.has(cellKey(row)));
    setOwnWork(remaining);
    setOwnWorkRows(reconcile(remaining.map(workRow), { key: 'key' }));
    setActive(remaining[0] ?? null);
    queueMicrotask(() => {
      if (focusSlider && active()) ratePanelEl?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true });
      else {
        const target = active() ? ratePanelEl : scaleHeadingEl;
        target?.focus({ preventScroll: true });
        if (!active()) target?.scrollIntoView?.({ block: 'center' });
      }
    });
    setShareNote('');
    clearRatingRefusal(current.id, item.subject, item.dimension);
    enqueueRating({ kind: 'rate', scale: current.id, subject: item.subject, dimension: item.dimension,
      space: current.space, title: ratingTitle(item.subject, item.dimension), digit,
      basis: assessment() ? 'assessment' : 'opinion', staged: sharedNow(), panel: item });
  };
  const inspect = async (subject: string, dimension: string, chosenDigit?: number,
    choiceVersion?: number, settled?: Promise<RatingOutcome>) => run(async () => {
    const current = scale(); if (!current) return;
    const selectedVersion = choiceVersion ?? chooseOnPage(subject, dimension);
    const version = navigationVersion;
    const stillCurrent = () => version === navigationVersion && selectedVersion === inspectionChoiceVersion;
    let records = await call<History[]>('inspect', { scale: current.id, subject, dimension });
    if (!stillCurrent()) return;
    const outcome = await settled;
    if (!stillCurrent()) return;
    if (outcome?.ok && chosenDigit !== undefined &&
        records.find(row => isOwn(row) && row.value !== null)?.value !== chosenDigit * 1000) {
      records = await call<History[]>('inspect', { scale: current.id, subject, dimension });
      if (!stillCurrent()) return;
    }
    await fetchAttributions(current.id, records.filter(row => showScores() || isOwn(row)), version);
    await refreshJudgeAnnotations(current.id, version);
    if (!stillCurrent()) return;
    setInspection({ subject, title: label(subject), dimension, records });
    setInspectionDigit(outcome && !outcome.ok && chosenDigit !== undefined ? chosenDigit
      : (records.find(row => isOwn(row) && row.value !== null)?.value ?? 5000) / 1000);
    setInspectionNote(outcome?.ok ? outcome.note : '');
    writeAddress(current.id, subject, dimension);
    queueMicrotask(() => { inspectionEl?.scrollIntoView?.({ block: 'start' }); inspectionSlider?.focus(); });
  });
  const closeInspection = () => {
    const open = inspection();
    chooseOnPage();
    setInspection(null); setInspectionNote('');
    if (open) {
      writeAddress(scale()?.id);
      queueMicrotask(() => { const cell = Array.from(rowEls.get(open.subject)?.querySelectorAll<HTMLButtonElement>('button[data-dimension]') ?? []).find(button => button.dataset.dimension === open.dimension); cell?.focus(); cell?.scrollIntoView?.({ block: 'center' }); });
    }
  };
  let inspectionChoiceVersion = 0;
  /** A page choice supersedes the address's linked target, even while that target is loading. */
  let pageChoiceVersion = 0;
  const chooseOnPage = (subject?: string, dimension?: string) => {
    pageChoiceVersion++;
    const choiceVersion = ++inspectionChoiceVersion;
    const oldLink = linked();
    if (oldLink && (oldLink.subject !== subject || oldLink.dimension !== (dimension ?? null))) {
      setInspection(null);
      setInspectionNote('');
    }
    setLinked(null);
    const shown = inspection();
    const keepCell = shown?.subject === subject && shown?.dimension === dimension;
    if (scale()) writeAddress(scale()!.id, keepCell ? subject : undefined, keepCell ? dimension : undefined);
    return choiceVersion;
  };
  const queueInspected = (subject: string, dimension: string, digit: number, basis: string) => {
    const current = scale(); if (!current) return null;
    const choiceVersion = chooseOnPage(subject, dimension);
    clearRatingRefusal(current.id, subject, dimension);
    const counted = inspection()?.subject === subject && inspection()?.dimension === dimension;
    if (counted) {
      setInspectionDigit(digit);
      setInspectionNote('');
      setInspectionSaving(count => count + 1);
    }
    setError('');
    let settle!: (outcome: RatingOutcome) => void;
    const settled = new Promise<RatingOutcome>(resolve => { settle = resolve; });
    enqueueRating({ kind: 'rate', scale: current.id, subject, dimension,
      space: current.space, title: ratingTitle(subject, dimension), digit, basis, staged: sharedNow(),
      inspected: { version: choiceVersion, counted }, settle });
    return { choiceVersion, settled };
  };
  const rateInspected = (digit: number) => {
    const open = inspection(); if (!open) return;
    queueInspected(open.subject, open.dimension, digit, ownInspectedRating()?.basis ?? 'opinion');
  };
  const retractInspected = () => {
    const current = scale(); const open = inspection(); if (!current || !open || sharedNow()) return;
    const choiceVersion = chooseOnPage(open.subject, open.dimension);
    clearRatingRefusal(current.id, open.subject, open.dimension);
    setInspectionNote(''); setError('');
    setInspectionSaving(count => count + 1);
    enqueueRating({ kind: 'retract', scale: current.id, subject: open.subject, dimension: open.dimension,
      space: current.space, title: ratingTitle(open.subject, open.dimension), inspected: { version: choiceVersion, counted: true } });
  };
  const demo = async () => {
    const navigation = beginNavigation();
    const target = demoSpace().trim() || 'rating-demo';
    setBusy(true); setDemoItems([]); setDemoNote(''); setError('');
    try {
      const found = await call<ScaleRow[]>('scales', { space: target, archived: false }).catch(() => []);
      const marked = found.length ? await call<DemoRun>('run-demo', { space: target, answers: [] }).then(run => run.scale).catch(() => null) : null;
      const known = found.find(row => row.id === marked);
      // Finished only with every recorded rating in: a half-replayed handoff still needs its list.
      const existing = known && known.ratings >= demoIdeas.length * demoRoles.length ? known : null;
      if (existing) { setSpace(target); await refresh(existing.id); writeAddress(existing.id); setDemoNote(`The demo already ran in “${target}”.`); focusAfterLoad(navigation); return; }
      const answers = await loadDemoAnswers();
      try {
        // Each call does a few steps of the run (TECHNICAL 6, Demo); call until it is done.
        // A fuel stop keeps its place and is tried once more; a second stop in a row is the app's limit (TECHNICAL 6, Demo).
        const runDemo = async () => {
          try { return await call<DemoRun>('run-demo', { space: target, answers }); } catch (reason) {
            if (!(reason instanceof Error) || reason.message !== FUEL) throw reason;
            return call<DemoRun>('run-demo', { space: target, answers }).catch((again: unknown) => {
              throw again instanceof Error && again.message === FUEL ? new Error('demo_past_limit') : again;
            });
          }
        };
        let step = await runDemo();
        for (let calls = 1; step.done < step.total && calls < 64; calls++) {
          setDemoNote(`Running the demo in “${target}”: step ${step.done} of ${step.total}.`);
          step = await runDemo();
        }
        if (step.done < step.total) throw new Error('demo_unfinished');
        const id = step.scale;
        setSpace(target); await refresh(id); writeAddress(id); focusAfterLoad(navigation);
        setDemoNote(`Demo ready in “${target}”: ${plural(answers.length, 'recorded role rating')}.`);
      } catch (reason) {
        const code = reason instanceof Error ? reason.message : String(reason);
        setDemoNote('');
        failReason(code, target);
        // The handoff is not the demo run: its refusals, a fuel stop too, read as ordinary ones (#37).
        if (code === 'live_attitudes_present' && found.length && !known) {
          fail(`Space “${target}” already holds live attitudes. Choose an empty demo space; the scales in “${target}” have not changed.`, target);
        } else if (code === 'live_attitudes_present') {
          await prepareHandoff(target, navigation, known?.id).catch((failed: unknown) => { setDemoNote(''); failReason(failed, target); });
        }
      }
    } catch (reason) { setDemoNote(''); failReason(reason, target); } finally { setBusy(false); }
  };
  const downloadCassette = async (event: MouseEvent, name: string) => {
    event.preventDefault();
    setCassetteWaitingForName(!ownIdentity());
    try {
      const response = await fetch(`./cassettes/${name}`);
      if (!response.ok) throw new Error('demo_answers_missing');
      const template = await response.json() as CassetteTemplate;
      const bound = bindCassette(template, await identityReady);
      const url = URL.createObjectURL(new Blob([JSON.stringify(bound, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = name; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (reason) { failReason(reason, space()); }
    finally { setCassetteWaitingForName(false); }
  };
  const loadDemoAnswers = async () => {
    const answers: DemoAnswer[] = [];
    for (const [index, idea] of demoIdeas.entries()) for (const [, suffix] of demoRoles) {
      const response = await fetch(`./cassettes/idea-${index + 1}-${suffix}.json`);
      if (!response.ok) throw new Error('demo_answers_missing');
      const cassette = await response.json() as Cassette;
      answers.push({ idea, role: cassette.role, value: cassette.answer });
    }
    return answers;
  };
  /** The owner's path in a space with live attitudes: prepare the items, list the cassettes. */
  const prepareHandoff = async (target: string, navigation: NavigationFocus, known?: string) => {
    setSpace(target);
    const found = await call<ScaleRow[]>('scales', { space: target, archived: false }).catch(() => []);
    const id = found.find(row => row.id === known)?.id
      ?? await call<string>('open-scale', { space: target, frame: { ...defaultFrame('Rate twelve ideas'), preset: 'rating-demo-handoff' }, dimensions: [] });
    let view = await call<Scale>('get', { scale: id });
    let effort = view.dimensions.find(dim => dim.name === 'effort')?.id;
    if (!effort) effort = await call<string>('set-dim', { scale: id, dimension: { id: '', name: 'effort', description: 'Work needed', low: 'tiny', high: 'huge', direction: 'cost', weight: 1000, dropped: false } });
    view = await call<Scale>('get', { scale: id });
    for (const idea of demoIdeas.filter(idea => !view.entries.some(entry => entry.title === idea)))
      await call('create', { scale: id, title: idea, body: '', link: null });
    const importance = view.dimensions.find(dim => dim.name === 'importance')?.id;
    const urgency = view.dimensions.find(dim => dim.name === 'urgency')?.id;
    if (!importance || !urgency) throw new Error('Eisenhower dimensions are missing.');
    await call('configure-role', { scale: id, name: 'demo-rater-one', profile: 'rating-demo-rater-a', dimension: importance, judge: false });
    await call('configure-role', { scale: id, name: 'demo-rater-two', profile: 'rating-demo-rater-b', dimension: urgency, judge: false });
    await call('configure-role', { scale: id, name: 'demo-effort-judge', profile: 'rating-demo-effort', dimension: effort, judge: true });
    view = await call<Scale>('get', { scale: id });
    const prepared = [];
    for (const entry of view.entries) {
      const index = demoIdeas.indexOf(entry.title);
      if (index < 0) continue;
      for (const [role, dimension, suffix] of [
        [demoRoles[0][0], importance, demoRoles[0][1]],
        [demoRoles[1][0], urgency, demoRoles[1][1]],
        [demoRoles[2][0], effort, demoRoles[2][1]],
      ]) {
        setDemoNote(`Preparing role items: ${prepared.length} of ${demoIdeas.length * demoRoles.length}.`);
        const item = await call<string>('prepare-role-item', { scale: id, name: role, subject: entry.subject, dimension });
        prepared.push({ role, item, cassette: `idea-${index + 1}-${suffix}.json` });
      }
    }
    setDemoItems(prepared);
    setDemoNote(`Prepared ${plural(prepared.length, 'role item')} in “${target}”.`);
    await refresh(id); writeAddress(id); focusAfterLoad(navigation);
  };
  const addDimension = async () => run(async () => {
    const current = scale(); if (!current) return;
    if (dimensionWeight() <= 0) return;
    await call('set-dim', { scale: current.id, dimension: { id: '', name: dimensionName(), description: dimensionDescription(), low: dimensionLow(), high: dimensionHigh(), direction: dimensionDirection(), weight: dimensionWeight(), dropped: false } });
    hideScoresForProgress();
    setDimensionName(''); await refresh();
  });
  const updateFrame = (patch: Partial<Frame>) => {
    const current = scale(); if (!current) return;
    for (const [field, value] of Object.entries(patch)) draftField(`frame:${field}`, (latestView?.frame as unknown as Record<string, unknown> | undefined)?.[field] ?? (current.frame as unknown as Record<string, unknown>)[field], value);
    setScale({ ...current, frame: { ...current.frame, ...patch } });
  };
  /** All editor writes use one newest-read, write, confirm path; C1 has no compare-and-set (TECHNICAL 6). */
  const saveRecord = async (scope: string, dimensionId: string | null, patch: (stored: Record<string, unknown>) => Record<string, unknown>, includeDrafts = true) => {
    const current = scale(); if (!current) return;
    const prefix = dimensionId === null ? 'frame:' : `dim:${dimensionId}:`;
    const pending = includeDrafts ? Object.entries(drafts()).filter(([key]) => key.startsWith(prefix)) : [];
    const revisions = Object.fromEntries(pending.map(([key, draft]) => [key, draft.revision]));
    const newest = await call<Scale>('get', { scale: current.id });
    if (scale()?.id !== current.id) return;
    const record = dimensionId === null ? newest.frame : newest.dimensions.find(item => item.id === dimensionId);
    if (!record) throw new Error('dimension_missing');
    const fresh = { ...record } as Record<string, unknown>;
    if (dimensionId !== null && fresh.dropped && latestView?.dimensions.some(dim => dim.id === dimensionId && !dim.dropped) && pending.length) {
      latestView = newest;
      const edited = mergeDrafts(newest); setScale(edited); setDimensionRows(reconcile(edited.dimensions, { key: 'id' }));
      stoppedSave(scope, `dim:${dimensionId}:dropped`);
      return;
    }
    const conflict = pending.find(([key, draft]) => {
      const remote = fresh[key.slice(prefix.length)];
      return !sameValue(draft.base, remote) && !sameValue(draft.remote, remote) && !sameValue(draft.value, remote);
    });
    if (conflict) {
      latestView = newest;
      const edited = mergeDrafts(newest); setScale(edited); setDimensionRows(reconcile(edited.dimensions, { key: 'id' }));
      stoppedSave(scope, conflict[0]);
      return;
    }
    const desired = { ...patch(fresh) };
    for (const [key, draft] of pending) desired[key.slice(prefix.length)] = draft.value;
    const changedKeys = Object.keys(desired).filter(key => !sameValue(fresh[key], desired[key]));
    if (dimensionId === null) await call('set-frame', { scale: current.id, frame: desired as Frame });
    else await call('set-dim', { scale: current.id, dimension: desired as Dimension });
    const confirmed = await call<Scale>('get', { scale: current.id });
    if (scale()?.id !== current.id) return;
    const stored = dimensionId === null ? confirmed.frame : confirmed.dimensions.find(item => item.id === dimensionId);
    const lost = changedKeys.find(key => !sameValue((stored as unknown as Record<string, unknown> | undefined)?.[key], desired[key]));
    if (lost) {
      latestView = confirmed;
      // A lost write remains a draft even when an event read observed the competing value.
      if (includeDrafts) setDrafts(previous => ({ ...previous, [`${prefix}${lost}`]: previous[`${prefix}${lost}`] ?? { base: fresh[lost], remote: (stored as unknown as Record<string, unknown>)[lost], value: desired[lost], revision: ++draftRevision } }));
      const edited = mergeDrafts(confirmed); setScale(edited); setDimensionRows(reconcile(edited.dimensions, { key: 'id' }));
      stoppedSave(scope, `${prefix}${lost}`);
      return;
    }
    const saved = Object.fromEntries(pending.map(([key, draft]) => [key, draft.value]));
    latestView = confirmed;
    setSaveIssue(null);
    await refresh();
    clearSavedDrafts(prefix, revisions, saved);
  };
  const saveFrame = async () => run(async () => {
    await saveRecord('frame', null, stored => stored);
  });
  const updateDimension = (id: string, patch: Partial<Dimension>) => {
    const current = scale(); if (!current) return;
    for (const [field, value] of Object.entries(patch)) {
      const base = (latestView?.dimensions.find(dim => dim.id === id) ?? current.dimensions.find(dim => dim.id === id)) as unknown as Record<string, unknown> | undefined;
      draftField(`dim:${id}:${field}`, base?.[field], value);
    }
    const next = current.dimensions.map(dim => dim.id === id ? { ...dim, ...patch } : dim);
    setScale({ ...current, dimensions: next }); setDimensionRows(reconcile(next, { key: 'id' }));
  };
  const saveDimension = async (dimension: Dimension) => run(async () => {
    const current = scale(); if (!current) return;
    if (dimension.weight <= 0) return;
    const prior = current.dimensions.find(item => item.id === dimension.id);
    if (dimension.dropped && droppedDuringEdit.delete(dimension.id)) {
      stoppedSave(`dim:${dimension.id}`, `dim:${dimension.id}:dropped`);
      return;
    }
    const restoring = prior?.dropped && !dimension.dropped;
    if (restoring) hideScoresForProgress();
    await saveRecord(`dim:${dimension.id}`, dimension.id, stored => prior?.dropped === dimension.dropped ? stored : ({ ...stored, dropped: dimension.dropped }));
    if (restoring) droppedDuringEdit.delete(dimension.id);
  });
  const removeEntry = async (subject: string) => run(async () => {
    const current = scale(); if (!current) return;
    await call('remove', { scale: current.id, subjects: [subject] }); await refresh();
    if (document.activeElement === document.body) scaleHeadingEl?.focus({ preventScroll: true });
  });
  const setOverride = async (subject: string) => run(async () => {
    const current = scale(); if (!current) return;
    const raw = overrideText()[subject] ?? '';
    const value = raw.trim() ? Math.round(Number(raw) * 1000) : null;
    if (value !== null && (!Number.isFinite(value) || value < 1 || value > 9000)) throw new Error('Override must be between 0.001 and 9.');
    await call('override', { scale: current.id, subject, milli: value }); await refresh();
  });
  const configureRole = async () => run(async () => {
    const current = scale(); if (!current) return;
    await call('configure-role', { scale: current.id, name: roleName(), profile: roleProfile(), dimension: roleDimension(), judge: judge() });
    await refresh();
  });
  const loadAgentJudges = async () => run(async () => {
    const current = scale(); if (!current) return;
    setAgentJudges(await call<AgentJudge[]>('agent-judges', { scale: current.id }));
    setAgentJudgesKnown(true);
    if (!judgeMod() && showScores()) setJudgeMod(knownAgentMods()[0] ?? '');
    if (!judgeDimension()) setJudgeDimension(current.dimensions.find(dim => !dim.dropped)?.id ?? '');
  });
  const guardInstalledName = () => {
    if (ownIdentity()) return true;
    if (!identityIssue()) fail(pendingNameGuardText);
    return false;
  };
  const configureAgentJudge = async (mod: string, dimension: string, on: boolean) => {
    if (!guardInstalledName()) return;
    await run(async () => {
      const current = scale(); if (!current) return;
      await call('configure-agent-judge', { scale: current.id, mod, dimension, on });
      setAgentJudges(await call<AgentJudge[]>('agent-judges', { scale: current.id }));
      setAgentJudgesKnown(true);
      await refresh();
    });
  };
  const toggleAgentJudgeMute = async (mod: string) => {
    if (!guardInstalledName()) return;
    await run(async () => {
      const current = scale(); if (!current) return;
      const voice = externalVoice(mod);
      await saveRecord(`mute:${mod}`, null, stored => {
        const muted = stored.muted as string[];
        return { ...stored, muted: muted.includes(voice) ? muted.filter(item => item !== voice) : [...muted, voice] };
      }, false);
    });
  };
  const storedMute = (view: Scale, voice: string) => {
    return (latestView?.frame.muted ?? view.frame.muted).includes(voice);
  };
  const roleTurnMessage = (reason: unknown) => {
    const code = reason instanceof Error ? reason.message : String(reason);
    if (code === 'refused') return 'Role turn refused. Check creator access, the role, entry and dimension, and approval on the attitudes page.';
    if (code === 'unavailable') return 'Role turn unavailable. The agent service is unavailable; try again later.';
    if (code === 'failed') return 'Role turn failed. It could not finish; try again.';
    if (code === 'claim-held') return 'Role turn claim held. Another turn is rating this entry; try again after it finishes.';
    if (code === 'session-limit') return 'Role turn session limit reached. Try again after another agent session finishes.';
    return `Role turn failed: ${readable(code)}`;
  };
  const turnRole = async (item: Work) => run(async () => {
    const current = scale(); if (!current) return;
    try {
      await call('role-turn', { scale: current.id, name: roleName(), subject: item.subject, dimension: item.dimension });
    } catch (reason) { throw new Error(roleTurnMessage(reason)); }
    await refresh();
  });
  const allRoleJobs = () => {
    const current = scale();
    return current ? current.entries.flatMap(entry => current.roles.map(role => ({ scale: current.id,
      name: role.name, subject: entry.subject, dimension: role.dimension }))) : [];
  };
  const runRoleJobs = async () => {
    const jobs = allRoleJobs();
    let cursor = 0;
    const failures: string[] = [];
    await Promise.all(Array.from({ length: Math.min(8, jobs.length) }, async () => {
      while (cursor < jobs.length) {
        const args = jobs[cursor++];
        try { await call('role-turn', args); } catch (reason) { failures.push(roleTurnMessage(reason)); }
      }
    }));
    return failures;
  };
  const runAllRoles = async () => run(async () => {
    const failures = await runRoleJobs();
    await refresh();
    if (failures.length) throw new Error(`${failures.length} role ${failures.length === 1 ? 'turn' : 'turns'} did not finish: ${Array.from(new Set(failures)).join(' ')}`);
  });
  const openInitialAddress = async (fromHistory = false, started?: NavigationFocus) => {
    const navigation = started ?? beginNavigation(fromHistory);
    const initialChoice = pageChoiceVersion;
    const linkWins = () => pageChoiceVersion === initialChoice;
    const address = new URLSearchParams(window.location.search);
    const id = address.get('scale');
    const subject = address.get('entry');
    const dimension = address.get('dimension');
    setCheckingLink(!!id || !!subject || !!dimension);
    setSpace(address.get('space') || 'default');
    if (!id && !subject && !dimension) {
      if (fromHistory) { clearSelection(); setScale(null); setActive(null); setInspection(null); setLinked(null); }
      await run(() => refresh());
      if (fromHistory) queueMicrotask(() => focusAfterLoad(navigation, 'list'));
      return;
    }
    setRetryLink(false);
    let linkVersion = navigationVersion;
    try {
      if (!id || (dimension && !subject)) throw new Error('bad_link');
      const read = refresh(id);
      linkVersion = navigationVersion;
      await read;
      if (navigationVersion !== linkVersion || requestedScale !== id) return;
      const view = scale();
      if (!view || view.space !== space() || (subject && !view.entries.some(entry => entry.subject === subject)) ||
          (dimension && !view.dimensions.some(dim => dim.id === dimension && !dim.dropped))) throw new Error('bad_link');
      if (linkWins()) {
        if (!subject) {
          setInspection(null); setLinked(null);
          queueMicrotask(() => { if (linkWins() && navigationVersion === linkVersion) focusAfterLoad(navigation); });
        } else {
          setLinked({ subject, dimension });
          if (dimension) {
            const version = navigationVersion;
            const records = await call<History[]>('inspect', { scale: id, subject, dimension });
            if (version !== navigationVersion) return;
            if (linkWins()) {
              await fetchAttributions(id, records.filter(row => showScores() || isOwn(row)), version);
              if (version !== navigationVersion) return;
              if (linkWins()) {
                await refreshJudgeAnnotations(id, version);
                if (version !== navigationVersion) return;
                if (linkWins()) {
                  setInspection({ subject, title: label(subject), dimension, records });
                  setInspectionDigit((records.find(row => isOwn(row) && row.value !== null)?.value ?? 5000) / 1000);
                }
              }
            }
          } else if (linkWins()) setInspection(null);
          if (linkWins()) queueMicrotask(() => {
            if (!linkWins() || navigationVersion !== linkVersion) return;
            const row = rowEls.get(subject);
            const target = dimension ? Array.from(row?.querySelectorAll<HTMLElement>('[data-dimension]') ?? []).find(el => el.dataset.dimension === dimension) : row;
            target?.focus(); target?.scrollIntoView?.({ block: 'center' });
          });
        }
      }
      setCheckingLink(false);
      setLinkError(false); setError('');
    } catch (reason) {
      if (navigationVersion !== linkVersion || (requestedScale !== undefined && requestedScale !== id)) return;
      const code = reason instanceof Error ? reason.message : String(reason);
      const temporary = code === 'state_unavailable' || code === 'caller_unavailable';
      clearSelection();
      setCheckingLink(false);
      setScale(null); setInspection(null); setLinked(null);
      if (temporary) { setRetryLink(true); setLinkError(false); failReason(reason, space()); }
      else { setRetryLink(false); setLinkError(true); setError(''); writeAddress(); }
      void refresh().catch(() => { /* Keep the link's original refusal visible. */ });
    }
  };
  onMount(() => {
    const onFocusMove = () => { focusEpoch++; };
    document.addEventListener('focusin', onFocusMove);
    const started = beginNavigation();
    void openInitialAddress(false, started);
    identityReady = call<string>('own-identity', {});
    void identityReady.then(identity => {
      if (errorText() === pendingNameGuardText) setError('');
      setOwnIdentity(identity);
      setIdentityIssue('');
    }).catch(reason => {
      if (errorText() === pendingNameGuardText) setError('');
      setIdentityIssue(readable(reason instanceof Error ? reason.message : String(reason)));
    });
    let disposed = false;
    const onBack = () => {
      if (pendingSaves() > 0) {
        window.history.pushState(null, '', lastAddress);
        fail('Wait for your rating to finish saving, then go Back.');
        return;
      }
      lastAddress = window.location.href;
      void openInitialAddress(true);
    };
    window.addEventListener('popstate', onBack);
    window.watane.on(event => { if (!disposed && event.type === 'event' && event.function === 'scores-changed' && (!event.args?.scale || !requestedScale || event.args.scale === requestedScale)) {
      void refresh().catch(failWith);
    } });
    const warnUnsaved = (event: BeforeUnloadEvent) => { if (pendingSaves() > 0) { event.preventDefault(); event.returnValue = ''; } };
    const keyRate = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && inspection() && (document.activeElement === document.body || document.activeElement?.closest('.inspection') || document.activeElement?.closest('.cell'))) { event.preventDefault(); closeInspection(); return; }
      if (!/^[1-9]$/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
      if (target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT' ||
          (target?.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes((target as HTMLInputElement).type))) return;
      const digit = Number(event.key);
      const cell = target.closest<HTMLButtonElement>('.cell button[data-dimension]');
      const subject = cell?.closest<HTMLTableRowElement>('tr[data-subject]')?.dataset.subject;
      if (cell && subject) {
        event.preventDefault();
        const dimension = cell.dataset.dimension!;
        const basis = selectedCell(subject, dimension)?.ratings.find(row => isOwn(row) && row.value !== null)?.basis ?? 'opinion';
        const queued = queueInspected(subject, dimension, digit, basis);
        if (queued) void inspect(subject, dimension, digit, queued.choiceVersion, queued.settled);
        return;
      }
      const focusedWork = target.closest<HTMLButtonElement>('.work-panel button[data-subject]');
      const item = focusedWork && [...ownWork(), ...work()].find(row => row.subject === focusedWork.dataset.subject && row.dimension === focusedWork.dataset.dimension);
      if (item) {
        event.preventDefault(); setActive(item); rateVisible(digit); return;
      }
      if (inspection() && target.closest('.inspection')) {
        event.preventDefault(); void rateInspected(digit); return;
      }
      if (!target.closest('.rate-panel')) return;
      if (!active() || !scale()) return;
      event.preventDefault();
      rateVisible(digit, (target as HTMLInputElement).type === 'range');
    };
    window.addEventListener('beforeunload', warnUnsaved);
    window.addEventListener('keydown', keyRate);
    const onPhone = (event: MediaQueryListEvent) => setPhone(event.matches);
    phoneQuery?.addEventListener('change', onPhone);
    onCleanup(() => { phoneQuery?.removeEventListener('change', onPhone); document.removeEventListener('focusin', onFocusMove); disposed = true; window.removeEventListener('popstate', onBack); window.removeEventListener('beforeunload', warnUnsaved); window.removeEventListener('keydown', keyRate); });
  });
  let ratePanelEl: HTMLElement | undefined;
  let scaleHeadingEl: HTMLHeadingElement | undefined;
  let listHeadingEl: HTMLHeadingElement | undefined;
  let focusEpoch = 0;
  type NavigationFocus = { epoch: number; preserveField: boolean };
  const beginNavigation = (fromHistory = false): NavigationFocus => {
    const at = document.activeElement;
    return { epoch: focusEpoch, preserveField: fromHistory && !!at && (at.matches('input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable=true]')) };
  };
  const focusAfterLoad = (navigation: NavigationFocus, destination: 'scale' | 'list' = 'scale') => {
    if (focusEpoch !== navigation.epoch || navigation.preserveField) return;
    const target = destination === 'list' ? listHeadingEl : active() ? ratePanelEl : scaleHeadingEl;
    target?.focus({ preventScroll: true });
    target?.parentElement?.scrollIntoView?.({ block: 'nearest' });
  };
  const showList = () => {
    const navigation = beginNavigation();
    clearSelection(); setRatingRefusals([]); setCheckingLink(false); setLinkError(false); setLinked(null); setScale(null); setActive(null); setInspection(null); writeAddress();
    void run(async () => { await refresh(); queueMicrotask(() => focusAfterLoad(navigation, 'list')); });
  };
  const isGrantRefusal = (row: RatingRefusal) => row.code === 'self_state_not_granted' || row.code === 'not_granted';
  const groupedRatingRefusals = (rows: RatingRefusal[]) => rows.flatMap((row, index) => {
    if (!isGrantRefusal(row)) return [row];
    const same = rows.filter(other => other.scale === row.scale && other.space === row.space && other.code === row.code && other.kind === row.kind);
    if (rows.indexOf(same[0]) !== index) return [];
    return [{ ...row, title: [...new Set(same.map(other => other.title))].join(', '),
      keys: same.length > 1 ? same.map(other => `${other.subject}:${other.dimension}`) : undefined }];
  });
  const shownRatingRefusals = () => groupedRatingRefusals(ratingRefusals());
  const dismissRatingRefusal = (row: RatingRefusal, button: HTMLButtonElement) => {
    const container = button.closest<HTMLElement>('.rating-refusals, .inspection, .rate-panel');
    const buttons = Array.from(container?.querySelectorAll<HTMLButtonElement>('[aria-label^="Dismiss rating error for"]') ?? []);
    const nextIndex = buttons.indexOf(button);
    const origin = inInspection(row) ? inspectionSlider : isPanelApproval(row) ? ratePanelEl
      : Array.from(rowEls.get(row.subject)?.querySelectorAll<HTMLButtonElement>('button[data-dimension]') ?? [])
        .find(cell => cell.dataset.dimension === row.dimension);
    if (row.keys?.length)
      setRatingRefusals(rows => rows.filter(other => other.scale !== row.scale || other.space !== row.space || other.code !== row.code || other.kind !== row.kind));
    else clearRatingRefusal(row.scale, row.subject, row.dimension);
    if (row.code === 'self_state_not_granted' && scale()?.id === row.scale && active() &&
        (row.keys?.includes(cellKey(active()!)) || (active()!.subject === row.subject && active()!.dimension === row.dimension)) &&
        rateChoice()?.key === cellKey(active()!)) {
      setRateApprovalNeeded(null); setRateChoice(null);
    }
    queueMicrotask(() => {
      const remaining = Array.from(container?.querySelectorAll<HTMLButtonElement>('[aria-label^="Dismiss rating error for"]') ?? []);
      const target = remaining[nextIndex] ?? remaining[nextIndex - 1] ?? (origin?.isConnected ? origin : scaleHeadingEl);
      if (!target) return;
      target.focus({ preventScroll: true });
      const rect = target.getBoundingClientRect();
      const box = container?.contains(target) ? container.getBoundingClientRect() : null;
      const notice = document.querySelector<HTMLElement>('.rating-refusals');
      const count = notice?.contains(target) ? notice.querySelector('.rating-refusal-count')?.getBoundingClientRect() : null;
      const top = Math.max(0, box?.top ?? 0, count?.bottom ?? 0,
        notice && !notice.contains(target) ? notice.getBoundingClientRect().bottom : 0);
      const bottom = Math.min(window.innerHeight, box?.bottom ?? window.innerHeight);
      if (rect.top < top || rect.bottom > bottom) target.scrollIntoView?.({ block: 'nearest' });
    });
  };
  const isPanelApproval = (row: RatingRefusal) => !row.keys?.length && row.code === 'self_state_not_granted' &&
    scale()?.id === row.scale && active()?.subject === row.subject && active()?.dimension === row.dimension && !inInspection(row);
  const pageRatingRefusals = () => groupedRatingRefusals(ratingRefusals().filter(row => scale()?.id === row.scale &&
    !inInspection(row) && !isPanelApproval(row)));
  const refusalText = (row: RatingRefusal) => row.code === 'not_granted' ? namedText(row.code, row.space) : row.text;
  const RefusalMessage = (props: { row: RatingRefusal; panel?: boolean }) =>
    <p role={props.panel ? 'status' : 'alert'} class={props.panel ? 'approval-note' : 'error rating-refusal'}>
      {props.row.title}: {refusalText(props.row)}
      <Show when={/attitudes page/.test(refusalText(props.row))}> <a href={attitudesUrl(props.row.space)} target="_blank" rel="noopener">Open approval on Attitudes</a></Show>
      {' '}<button class="secondary" aria-label={`Dismiss rating error for ${props.row.title}`}
        onClick={event => dismissRatingRefusal(props.row, event.currentTarget)}>Dismiss</button>
    </p>;
  /** The active rating: beside the worklist, or first under the header on a phone (F-PAG-5). */
  const RatePanel = () => <Show when={scale()}>{current => <Show when={active()}>{item => <div role="status" class="panel rate-panel" tabIndex={0} onClick={event => { if (event.target instanceof HTMLElement && !event.target.closest("button,input,a,select,textarea,label")) ratePanelEl?.focus({ preventScroll: true }); }} ref={el => { ratePanelEl = el; }}><strong>Rate {label(item().subject)}</strong><p>{current().dimensions.find(dim => dim.id === item().dimension)?.name} · Select this panel to press 1–9</p><p>1: {current().dimensions.find(dim => dim.id === item().dimension)?.low} · 9: {current().dimensions.find(dim => dim.id === item().dimension)?.high}</p><Show when={active()} keyed><RatingSlider onRate={rateVisible} onChoose={() => chooseOnPage()} initial={rateChoice()?.key === cellKey(item()) ? rateChoice()?.digit : undefined} /></Show><label><input type="checkbox" checked={assessment()} onChange={event => setAssessment(event.currentTarget.checked)} /> Assessment</label><div class="actions"><For each={[1,2,3,4,5,6,7,8,9]}>{digit => <button aria-pressed={rateApprovalNeeded() === cellKey(item()) && rateChoice()?.key === cellKey(item()) && rateChoice()?.digit === digit} onClick={() => rateVisible(digit)}>{digit}</button>}</For></div><Show when={sharedNow()}><ShareBox /></Show><Show when={rateApprovalNeeded() === cellKey(item()) && rateChoice()?.key === cellKey(item())}><p class="chosen-rating">Chosen rating: {rateChoice()?.digit}</p></Show><For each={ratingRefusals().filter(row => isPanelApproval(row))}>{row => <RefusalMessage row={row} panel />}</For><Show when={current().roles.some(role => role.name === roleName() && role.dimension === item().dimension)}><div class="actions"><button class="secondary" onClick={() => void turnRole(item())} disabled={busy() || pendingSaves() > 0}>Run {roleName()} role turn</button></div></Show></div>}</Show>}</Show>;
  /** The shared space's rating note and share button (F-SHA-2). */
  const ShareBox = () => <div class="share-box"><p>Your ratings stay on this home until you share them.</p><p>{plural(pendingOwn(), 'rating')} waiting to be shared.</p><button onClick={() => void shareMine()} disabled={busy() || pendingSaves() > 0}>Share my ratings</button><Show when={shareNote()}><p role="status">{shareNote()}</p></Show></div>;
  /** Pick a worklist item; on a phone the panel above takes focus, which brings it into view. */
  const pick = (item: Work) => { chooseOnPage(); autoPick = false; setActive(item); queueMicrotask(() => { ratePanelEl?.focus({ preventScroll: false }); ratePanelEl?.scrollIntoView?.({ block: 'nearest' }); }); };
  /** The inside view, in a row under the entry that opened it; it takes focus and gives it back on close (outcome 3). */
  const InsidePanel = (props: { subject: string }) => {
    let el: HTMLElement | undefined;
    onMount(() => el?.focus());
    const close = () => { setInside(null); rowEls.get(props.subject)?.querySelector<HTMLButtonElement>('.parts > button')?.focus(); };
    return <section ref={el} tabIndex={-1} class="panel inside-panel" aria-label={`Inside view of ${label(props.subject)}`}><h3>How {label(props.subject)} gets its score</h3><button class="secondary" onClick={close}>Close</button><InsideView nodes={insideNodes(props.subject)} /></section>;
  };
  return <main>
    <Show when={linkError()}><p role="alert">That rating link cannot be opened here.</p></Show>
    <header><p class="eyebrow">Rating / collective decisions</p><h1>Rate what matters.</h1><p>Keep scores and disagreements together, across people and agents.</p></header>
    <Show when={phone()}><RatePanel /></Show>
    <div class="controls"><label>Space<input value={space()} onInput={event => setSpace(event.currentTarget.value)} /></label><button onClick={() => showList()} disabled={pendingSaves() > 0}>Show scales</button><button class="secondary" onClick={() => { setShowArchived(!showArchived()); void run(() => refresh()); }} disabled={pendingSaves() > 0}>{showArchived() ? 'Active scales' : 'Archived scales'}</button><label>Demo space<input value={demoSpace()} onInput={event => setDemoSpace(event.currentTarget.value)} /></label><button class="secondary" onClick={() => { if (busy() || pendingSaves() > 0) return; setDemoInFlight(true); void demo().finally(() => setDemoInFlight(false)); }} disabled={(busy() && !demoInFlight()) || pendingSaves() > 0} aria-disabled={busy() || pendingSaves() > 0}>Rate twelve ideas · demo</button></div>
    <Show when={demoNote()}><p role="status">{demoNote()}</p></Show>
    <Show when={identityIssue()}><p role="alert" class="error identity-error">{identityIssue()}</p></Show>
    <Show when={error()}><p role="alert" class="error">{error()}<Show when={/attitudes page/.test(error())}> <a href={attitudesUrl(errorSpace())} target="_blank" rel="noopener">Open the attitudes page</a></Show></p></Show>
    <Show when={panelNote()}><p role="status" class="panel-rating-note">{panelNote()}</p></Show><Show when={pageRatingRefusals().length}><div class="rating-refusals"><Show when={pageRatingRefusals().length > 1}><p class="rating-refusal-count">{pageRatingRefusals().length} ratings not saved</p></Show><For each={pageRatingRefusals()}>{row => <RefusalMessage row={row} />}</For></div></Show>
    <Show when={retryLink()}><button class="secondary retry-link" onClick={() => void openInitialAddress()}>Try again</button></Show>
    <Show when={demoItems().length}><section class="panel"><h2>Recorded demo handoff</h2><p>On the attitudes page, choose space <strong>{space()}</strong>, mark it as a demo, and replay these cassettes for the matching item IDs. Return here to see the scores live.</p><Show when={cassetteWaitingForName()}><p role="status">Waiting for rating’s installed name to prepare the download…</p></Show><For each={demoItems()}>{row => <p>{row.role}: <code>{row.item}</code> · <a href={`./cassettes/${row.cassette}`} download="" onClick={event => void downloadCassette(event, row.cassette)}>Download cassette</a></p>}</For></section></Show>
    <Show when={sharedNow()}><section class="panel members-panel" aria-label="Members"><h2>Members</h2><ul><For each={members()}>{member => <li><code title={member.key}>{shortKey(member.key)}</code>{member['this-home'] ? ' · you' : ''}{member.convener ? ' · convener' : ''}{memberState(member, !!scale() && showScores()) ? ` · ${memberState(member, !!scale() && showScores())}` : ''}</li>}</For></ul><Show when={!scale() || !showScores()}><p>What members shared shows inside a scale once its scores show.</p></Show></section></Show>
    <Show when={pendingSaves() > 0}><p aria-live="polite">Saving {plural(pendingSaves(), 'rating')}…</p></Show>
    <Show when={!scale()}><section class="panel"><h2 tabIndex={-1} ref={el => { listHeadingEl = el; }}>{showArchived() ? 'Archived scales' : 'Your scales'}</h2><For each={scales}>{row => <p><button class="secondary" data-demo={row.id === markedDemo() ? 'true' : undefined} onClick={() => { const navigation = beginNavigation(); setCheckingLink(false); setLinkError(false); setLinked(null); writeAddress(row.id); void run(async () => { await refresh(row.id); focusAfterLoad(navigation); }); }}>{row.frame.title}{row.id === markedDemo() ? ' · Demo' : ''}{listEntryCount(row)} · {listCounts(row)}</button><Show when={showArchived()}><button onClick={() => void run(async () => { await call('archive', { scale: row.id, on: false }); await refresh(); })}>Restore</button></Show></p>}</For><div class="form-row"><label>New scale title<input value={title()} onFocus={event => event.currentTarget.select()} onInput={event => setTitle(event.currentTarget.value)} /></label><button onClick={() => void makeScale()} disabled={busy() || pendingSaves() > 0}>Open Eisenhower scale</button></div></section></Show>
    <Show when={scale()}>{current => <>
      <div class="actions"><button class="secondary" onClick={() => showList()} disabled={pendingSaves() > 0}>All scales</button><button class="secondary" onClick={() => { const next = !showScores(); const id = current().id; setScoresChosen(next); setScoresHiddenByChoice(!next); setShowScores(next); setOpenedScales(previous => next ? previous.includes(id) ? previous : [...previous, id] : previous.filter(item => item !== id)); setHiddenScales(previous => next ? previous.filter(item => item !== id) : previous.includes(id) ? previous : [...previous, id]); }}>{showScores() ? 'Hide scores' : 'Show scores'}</button><button class="secondary" onClick={() => void run(async () => { await call('archive', { scale: current().id, on: true }); clearSelection(); setScale(null); await refresh(); })} disabled={pendingSaves() > 0}>Archive</button></div>
      <h2 class="scale-heading" tabIndex={-1} ref={el => { scaleHeadingEl = el; }}>{current().frame.title}</h2><p>{current().frame.purpose}</p>
      <Show when={sharedNow() && !active()}><section class="panel"><ShareBox /></section></Show>
      <Show when={!showScores()}><p class="progress-count" aria-live="polite"><strong>{progressLine()}</strong>{progressLine().endsWith('…') ? '' : '.'} Other ratings stay hidden until you rate every entry or show scores.</p></Show>
      <LensSwitch {...lens()} onChange={next => { setLens(next); void run(() => refresh(undefined, false)); }} />
      <section class="panel"><h3>Entries</h3><Show when={sharedNow() ? ownKey() !== '' && current().creator === ownKey() : current().frame['open-entries'] || current().creator === 'page'} fallback={<p>Only the creator of this scale adds entries.</p>}><div class="form-row"><label>Title<input value={entryTitle()} onInput={event => setEntryTitle(event.currentTarget.value)} onKeyDown={event => { if (event.key === 'Enter' && !busy() && pendingSaves() === 0 && entryTitle().trim()) { event.preventDefault(); void createEntry(); } }} /></label><label>Link<input value={entryLink()} onInput={event => setEntryLink(event.currentTarget.value)} /></label><button onClick={() => void createEntry()} disabled={busy() || pendingSaves() > 0 || !entryTitle().trim()}>Create entry</button></div><label>Body<textarea value={entryBody()} onInput={event => setEntryBody(event.currentTarget.value)} /></label><div class="form-row"><label>Existing subject kind<input value={existingKind()} onInput={event => setExistingKind(event.currentTarget.value)} /></label><button class="secondary" onClick={() => void allowKind()} disabled={busy() || pendingSaves() > 0 || !existingKind().trim()}>Request read access</button><label>Existing subject ID<input value={existingId()} onInput={event => setExistingId(event.currentTarget.value)} /></label><button onClick={() => void addExisting()} disabled={busy() || pendingSaves() > 0 || !existingId().trim()}>Add subject</button></div><p>Approve the requested kind on the <a href={attitudesUrl(scale()?.space ?? space())} target="_blank" rel="noopener">attitudes page</a> before adding another mod's subject.</p></Show></section>
      <Show when={showScores() && current().frame.preset === 'eisenhower'}><section class="panel"><h3>Eisenhower quadrants</h3><svg aria-label="Eisenhower quadrant plot" viewBox="0 0 400 240" class="quadrants"><path d="M200 0V240M0 120H400" stroke="currentColor" /><text x="45" y="30">schedule</text><text x="245" y="30">do</text><text x="45" y="150">drop</text><text x="245" y="150">delegate</text><text x="395" y="236" text-anchor="end" class="axis">urgency →</text><text x="4" y="12" class="axis">↑ importance</text><For each={scores().filter(row => row.quadrant)}>{row => <g class="quadrant-point" transform={`translate(${quadrantPoint(row).x},${quadrantPoint(row).y})`}><circle cx="0" cy="0" r="5" /><title>{label(row.subject)}</title></g>}</For></svg></section></Show>
      <div class="grid"><section class="panel table-scroll"><h3>Matrix and scores</h3><table><thead><tr><th>Entry</th><For each={visibleDimensions()}>{dim => <th>{dim.name}<br /><small>{dim.low} → {dim.high}</small></th>}</For><th>Score</th></tr></thead><tbody><For each={orderedEntries()}>{entry => <><tr data-subject={entry.subject} tabIndex={-1} classList={{ "linked-entry": linked()?.subject === entry.subject && !linked()?.dimension }} ref={el => rowEls.set(entry.subject, el)}><td data-label="Entry"><Subject id={entry.subject} title={entry.title} /><Show when={entry.link}>{link => <> · <a href={link()} target="_blank" rel="noopener noreferrer">link</a></>}</Show><br /><small>{entry.origin}</small><br /><button class="secondary" onClick={() => void removeEntry(entry.subject)}>Remove</button></td><For each={visibleDimensions()}>{dim => { const cell = () => visibleCell(entry.subject, dim.id); return <td data-label={dim.name}><div class="cell"><button class="secondary" data-dimension={dim.id} classList={{ changed: changed().has(`cell:${entry.subject}:${dim.id}`), "linked-cell": linked()?.subject === entry.subject && linked()?.dimension === dim.id }} onClick={() => void inspect(entry.subject, dim.id)}>{number(cell()?.mean ?? null) + ' · ' + plural(cell()?.count ?? 0, 'rating')}</button><Show when={showScores() && lens().voices === 'people-first' && cell()?.['decided-by']}><small>{cell()?.['decided-by'] === 'people' ? 'People decided' : 'Agents decided'}</small></Show><div class="dots" aria-label="Authored ratings"><For each={cell()?.ratings.filter(rating => rating.value !== null) ?? []}>{rating => <span class={`dot ${rating.voice === 'self' ? 'person' : 'agent'} ${rating.basis}${rating.state === 'pending' ? ' pending' : ''}`} data-voice={rating.voice} data-state={rating.state} title={`${attributionLabel(rating) ?? `${rating.author} · ${rating.voice}`} · ${rating.basis}${rating.state === 'pending' ? ' · pending, on this home only' : ''}: ${rating.value! / 1000}`} style={{ left: `${((rating.value! / 1000 - 1) / 8) * 100}%` }} />}</For></div><Show when={cell()?.split}><span class="split">Split</span></Show><Show when={cell()?.divergence}><span class="divergence">People ↔ agents</span></Show></div></td>; }}</For><td data-label="Score"><Show when={showScores()} fallback={<small class="hidden-score" title="Hidden until you rate every entry or show scores">hidden</small>}><span class="score" classList={{ changed: changed().has(`score:${entry.subject}`) }}>{selectedScore(entry.subject)?.place ? `#${selectedScore(entry.subject)?.place} · ` : ''}{number(selectedScore(entry.subject)?.['override-value'] != null ? selectedScore(entry.subject)!['override-value']! / 1000 : selectedScore(entry.subject)?.score ?? null)}</span><Show when={moved().get(entry.subject)}>{from => <small class="moved"> {from() > (selectedScore(entry.subject)?.place ?? 0) ? '↑' : '↓'} from #{from()}</small>}</Show><Show when={selectedScore(entry.subject)?.['override-value'] != null}><small> override · computed {number(selectedScore(entry.subject)?.score ?? null)}</small></Show><div class="parts"><Show when={rowParts(selectedScore(entry.subject), dimsOf()).some(part => part.share !== null)}><div class="share-bar" role="img" aria-label={`Share of the score: ${rowParts(selectedScore(entry.subject), dimsOf()).filter(part => part.share !== null).map(part => `${part.name} ${percent(part.share!)}`).join(', ')}`}><For each={rowParts(selectedScore(entry.subject), dimsOf()).filter(part => part.share !== null)}>{(part, index) => <span class={`share share-${index() % 3}`} style={{ width: percent(part.share!) }} title={`${part.name} ${percent(part.share!)}`} />}</For></div></Show><Show when={phone()}><ul class="part-list share-list"><For each={rowParts(selectedScore(entry.subject), dimsOf()).filter(part => part.share !== null)}>{part => <li><strong>{part.name}</strong> {percent(part.share!)} of score</li>}</For></ul></Show><details class="part-details" open={!phone()}><summary>Parts and formula</summary><small>Value {number(selectedScore(entry.subject)?.value ?? null)} × factor {number(selectedScore(entry.subject)?.factor ?? null)} ÷ cost {number(selectedScore(entry.subject)?.cost ?? null)}</small><br /><small>{selectedScore(entry.subject)?.quadrant}</small><Show when={selectedScore(entry.subject)?.missing.length}><small> · missing: {selectedScore(entry.subject)?.missing.join(', ')}</small></Show><ul class="part-list"><For each={rowParts(selectedScore(entry.subject), dimsOf())}>{(part) => <li><strong>{part.name}</strong> <small>{part.direction}</small> · {plural(part.count, 'rating')} · mean {number(part.mean)} · spread {number(part.spread)}<Show when={part.share !== null}> · <strong>{percent(part.share!)} of score</strong></Show></li>}</For></ul></details><button class="secondary" onClick={() => setInside(inside() === entry.subject ? null : entry.subject)} aria-expanded={inside() === entry.subject}>Inside view</button></div><details class="override" open={!phone()}><summary>Creator override</summary><label>Creator override<input type="number" min="0.001" max="9" step="0.001" value={overrideText()[entry.subject] ?? ''} onInput={event => setOverrideText({ ...overrideText(), [entry.subject]: event.currentTarget.value })} /></label><button class="secondary" onClick={() => void setOverride(entry.subject)}>Set / clear override</button></details></Show></td></tr><Show when={showScores() && inside() === entry.subject}><tr class="inside-row"><td colSpan={current().dimensions.filter(dim => !dim.dropped).length + 2}><InsidePanel subject={entry.subject} /></td></tr></Show></>}</For></tbody></table></section>
      <section class="panel work-panel"><aside aria-label="Worklist"><h2>Your next ratings</h2><For each={ownWorkRows}>{item => <p><button class="secondary" data-subject={item.subject} data-dimension={item.dimension} onClick={() => pick(item)}>{label(item.subject)} · {current().dimensions.find(dim => dim.id === item.dimension)?.name}</button></p>}</For><Show when={showScores()}><h3>Splits and second looks</h3><For each={workRows.filter(item => item.need !== 'rate')}>{item => <p><button class="secondary" data-subject={item.subject} data-dimension={item.dimension} onClick={() => pick(item)}>{label(item.subject)} · {current().dimensions.find(dim => dim.id === item.dimension)?.name}</button> {item.need} · {item.reason}</p>}</For></Show></aside><Show when={!phone()}><RatePanel /></Show></section></div>
      <section class="panel"><h3>Frame and roles</h3>
        <div class="form-row" data-editor="frame"><label>Scale title<input value={current().frame.title} onInput={event => updateFrame({ title: event.currentTarget.value })}  aria-describedby={hasEditConflict("frame:title") ? conflictId("frame:title") : undefined} /></label>{saveHint("frame:title")}{editHint("frame:title")}<label>Purpose<input value={current().frame.purpose} onInput={event => updateFrame({ purpose: event.currentTarget.value })}  aria-describedby={hasEditConflict("frame:purpose") ? conflictId("frame:purpose") : undefined} /></label>{saveHint("frame:purpose")}{editHint("frame:purpose")}<label><input type="checkbox" checked={current().frame['open-entries']} onChange={event => updateFrame({ 'open-entries': event.currentTarget.checked })} aria-describedby={hasEditConflict("frame:open-entries") ? conflictId("frame:open-entries") : undefined} /> Anyone may add entries</label>{saveHint("frame:open-entries")}{editHint("frame:open-entries")}<label>Muted agent voices, comma separated<input value={current().frame.muted.join(', ')} onInput={event => updateFrame({ muted: event.currentTarget.value.split(',').map(text => text.trim()).filter(Boolean) })}  aria-describedby={hasEditConflict("frame:muted") ? conflictId("frame:muted") : undefined} /></label>{saveHint("frame:muted")}{editHint("frame:muted")}<button onClick={() => void saveFrame()}>Save frame</button><Show when={saveIssue()?.scope === 'frame'}><small role="alert" class="edit-conflict">{saveIssue()!.text}</small></Show></div>
        <h4>Dimensions</h4><For each={dimensionRows}>{dim => <div class="form-row" data-editor={`dim:${dim.id}`}> <label>Name<input value={dim.name} onInput={event => updateDimension(dim.id, { name: event.currentTarget.value })}  aria-describedby={hasEditConflict(`dim:${dim.id}:name`) ? conflictId(`dim:${dim.id}:name`) : undefined} /></label>{saveHint(`dim:${dim.id}:name`)}{editHint(`dim:${dim.id}:name`)}<label>Description<input value={dim.description} onInput={event => updateDimension(dim.id, { description: event.currentTarget.value })}  aria-describedby={hasEditConflict(`dim:${dim.id}:description`) ? conflictId(`dim:${dim.id}:description`) : undefined} /></label>{saveHint(`dim:${dim.id}:description`)}{editHint(`dim:${dim.id}:description`)}<label>1 means<input value={dim.low} onInput={event => updateDimension(dim.id, { low: event.currentTarget.value })}  aria-describedby={hasEditConflict(`dim:${dim.id}:low`) ? conflictId(`dim:${dim.id}:low`) : undefined} /></label>{saveHint(`dim:${dim.id}:low`)}{editHint(`dim:${dim.id}:low`)}<label>9 means<input value={dim.high} onInput={event => updateDimension(dim.id, { high: event.currentTarget.value })}  aria-describedby={hasEditConflict(`dim:${dim.id}:high`) ? conflictId(`dim:${dim.id}:high`) : undefined} /></label>{saveHint(`dim:${dim.id}:high`)}{editHint(`dim:${dim.id}:high`)}<label>Weight<input type="number" min="0.001" step="0.1" value={dim.weight <= 0 ? "" : dim.weight / 1000} onInput={event => updateDimension(dim.id, { weight: Math.round(Number(event.currentTarget.value) * 1000) })}  aria-describedby={[hasEditConflict(`dim:${dim.id}:weight`) ? conflictId(`dim:${dim.id}:weight`) : null, dim.weight <= 0 ? `weight-error-${encodeURIComponent(dim.id)}` : null].filter(Boolean).join(" ") || undefined} /></label>{saveHint(`dim:${dim.id}:weight`)}{editHint(`dim:${dim.id}:weight`)}<Show when={dim.weight <= 0}><small id={`weight-error-${encodeURIComponent(dim.id)}`} class="edit-conflict" role="alert">Weight must be greater than 0. Enter a value before saving.</small></Show><label>Direction<select value={dim.direction} onChange={event => updateDimension(dim.id, { direction: event.currentTarget.value as Dimension['direction'] })} aria-describedby={hasEditConflict(`dim:${dim.id}:direction`) ? conflictId(`dim:${dim.id}:direction`) : undefined}><option value="value">Value</option><option value="factor">Factor</option><option value="cost">Cost</option></select></label>{saveHint(`dim:${dim.id}:direction`)}{editHint(`dim:${dim.id}:direction`)}<button class="secondary" onClick={() => void saveDimension(current().dimensions.find(item => item.id === dim.id) ?? dim)}>Save dimension</button><Show when={saveIssue()?.scope === `dim:${dim.id}`}><small role="alert" class="edit-conflict">{saveIssue()!.text}</small></Show><button class="secondary" onClick={() => void saveDimension({ ...dim, dropped: !dim.dropped })}>{dim.dropped ? 'Restore' : 'Drop'}</button></div>}</For>
        <h4>Add dimension</h4><div class="form-row"><label>Dimension<input value={dimensionName()} onInput={event => setDimensionName(event.currentTarget.value)} /></label><label>Description<input value={dimensionDescription()} onInput={event => setDimensionDescription(event.currentTarget.value)} /></label><label>1 means<input value={dimensionLow()} onInput={event => setDimensionLow(event.currentTarget.value)} /></label><label>9 means<input value={dimensionHigh()} onInput={event => setDimensionHigh(event.currentTarget.value)} /></label><label>Weight<input type="number" min="0.001" step="0.1" value={dimensionWeight() <= 0 ? "" : dimensionWeight() / 1000} onInput={event => setDimensionWeight(Math.round(Number(event.currentTarget.value) * 1000))} aria-describedby={dimensionWeight() <= 0 ? "new-weight-error" : undefined} /></label><Show when={dimensionWeight() <= 0}><small id="new-weight-error" class="edit-conflict" role="alert">Weight must be greater than 0. Enter a value before saving.</small></Show><label>Direction<select value={dimensionDirection()} onChange={event => setDimensionDirection(event.currentTarget.value as Dimension['direction'])}><option value="value">Value</option><option value="factor">Factor</option><option value="cost">Cost</option></select></label><button onClick={() => void addDimension()}>Add dimension</button></div><div class="form-row"><label>Role name<input value={roleName()} onInput={event => setRoleName(event.currentTarget.value)} /></label><label>Approved profile<input value={roleProfile()} onInput={event => setRoleProfile(event.currentTarget.value)} /></label><label>Dimension<select value={roleDimension()} onChange={event => setRoleDimension(event.currentTarget.value)}><option value="">Choose</option><For each={current().dimensions}>{dim => <option value={dim.id}>{dim.name}</option>}</For></select></label><label><input type="checkbox" checked={judge()} onChange={event => setJudge(event.currentTarget.checked)} /> Judge / assessment</label><button onClick={() => void configureRole()}>Declare role</button></div><p>Enable declared roles for this space on the <a href={attitudesUrl(scale()?.space ?? space())} target="_blank" rel="noopener">attitudes page</a>.</p><For each={current().roles}>{role => <p>{role.name} · {role.profile} · {role.judge ? 'assessment' : 'opinion'} · {current().dimensions.find(dim => dim.id === role.dimension)?.name}</p>}</For><Show when={current().creator === 'page' && !sharedNow()}><details class="agent-judges" onToggle={event => { if (event.currentTarget.open) void loadAgentJudges(); }}><summary>Agent judges from other mods</summary><p>Give a mod’s agent a dimension for assessments. Its opinions need no judge grant.</p><div class="form-row"><label>Agent mod<input aria-label="Agent mod" list="rated-agent-mods" value={judgeMod()} onInput={event => setJudgeMod(event.currentTarget.value)} /></label><datalist id="rated-agent-mods"><For each={showScores() ? knownAgentMods() : []}>{mod => <option value={mod} />}</For></datalist><label>Judge dimension<select aria-label="Judge dimension" value={judgeDimension()} onChange={event => setJudgeDimension(event.currentTarget.value)}><For each={visibleDimensions()}>{dim => <option value={dim.id}>{dim.name}</option>}</For></select></label><button class="allow-agent-judge" disabled={!judgeMod() || !judgeDimension()} onClick={() => void configureAgentJudge(judgeMod(), judgeDimension(), true)}>Allow judge</button></div><For each={opinionOnlyMods()}>{mod => <div class="agent-judge-row"><span>{mod} · opinions</span><button class="secondary mute-opinion-mod" data-mute-mod={mod} onClick={() => void toggleAgentJudgeMute(mod)}>{storedMute(current(), externalVoice(mod)) ? "Unmute" : "Mute"} agent</button><Show when={saveIssue()?.scope === `mute:${mod}`}><small role="alert" class="edit-conflict">{saveIssue()!.text}</small></Show></div>}</For><For each={agentJudges()}>{item => <div class="agent-judge-row"><span>{item.mod} · {current().dimensions.find(dim => dim.id === item.dimension)?.name}</span><button class="secondary mute-agent-judge" data-mute-mod={item.mod} onClick={() => void toggleAgentJudgeMute(item.mod)}>{storedMute(current(), externalVoice(item.mod)) ? 'Unmute' : 'Mute'} agent</button><Show when={saveIssue()?.scope === `mute:${item.mod}`}><small role="alert" class="edit-conflict">{saveIssue()!.text}</small></Show><button class="secondary remove-agent-judge" onClick={() => void configureAgentJudge(item.mod, item.dimension, false)}>Remove judge</button></div>}</For></details></Show><div class="actions"><button onClick={() => void runAllRoles()} disabled={busy() || pendingSaves() > 0 || current().roles.length === 0}>Run all role ratings</button></div></section>
      <Show when={inspection()}>{detail => <section class="panel inspection" tabIndex={-1} onClick={event => { if (event.target instanceof HTMLElement && !event.target.closest('button,a,input,select,textarea')) inspectionEl?.focus(); }} ref={el => { inspectionEl = el; }}><h3>Ratings behind {detail().title} · {current().dimensions.find(dim => dim.id === detail().dimension)?.name}</h3><button class="secondary" onClick={closeInspection}>Close</button><div class="inspect-rate"><p>Your rating: {ownInspectedRating()?.value === null || !ownInspectedRating() ? "none" : ownInspectedRating()!.value! / 1000}</p><label>Change your rating<input ref={el => { inspectionSlider = el; }} type="range" min="1" max="9" step="1" value={inspectionDigit()} onInput={event => { chooseOnPage(detail().subject, detail().dimension); setInspectionDigit(Number(event.currentTarget.value)); setInspectionNote(''); if (scale()) clearRatingRefusal(scale()!.id, detail().subject, detail().dimension); }} onPointerUp={() => void rateInspected(inspectionDigit())} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void rateInspected(inspectionDigit()); } }} /></label><span class="chosen-rating">{inspectionNote() === 'Taken back.' ? 'Choose a rating' : inspectionDigit()}</span><Show when={inspectionDigit() !== (ownInspectedRating()?.value ?? 5000) / 1000 && !inspectionSaving()}><small class="unsaved">not saved</small></Show><div class="actions"><For each={[1,2,3,4,5,6,7,8,9]}>{digit => <button data-digit={digit} aria-pressed={ownInspectedRating()?.value === digit * 1000} onClick={() => void rateInspected(digit)}>{digit}</button>}</For></div><Show when={inspectionSaving() > 0}><p role="status" class="saving">Saving…</p></Show><For each={ratingRefusals().filter(row => inInspection(row))}>{row => <RefusalMessage row={row} />}</For><Show when={inspectionNote()}><p role="status">{inspectionNote()}</p></Show><Show when={!sharedNow() && ownInspectedRating()}><button class="secondary retract-own" onClick={() => void retractInspected()}>Retract</button></Show><Show when={sharedNow()}><a class="secondary retract-link" href={attitudesUrl(scale()?.space ?? space())} target="_blank" rel="noopener">Retract on Attitudes</a></Show></div><Show when={showScores() && selectedCell(detail().subject, detail().dimension)?.split}><div class="camps"><p>Lower camp: {detail().records.filter(row => row.value !== null && row.value / 1000 < (selectedCell(detail().subject, detail().dimension)?.mean ?? 5)).map(campLabel).join(', ')}</p><p>Upper camp: {detail().records.filter(row => row.value !== null && row.value / 1000 >= (selectedCell(detail().subject, detail().dimension)?.mean ?? 5)).map(campLabel).join(', ')}</p></div></Show><For each={visibleInspectionRecords()}>{row => <article class="inspect-row"><div class="inspect-author">{row.voice === ownVoice() && row.state === 'draft' && row.source === 'rating page' ? <>Your draft, pending confirmation<br /></> : null}{row.state === 'pending' ? <>Your rating, pending: on this home until you share it<br /></> : null}<Show when={attributionLabel(row)} fallback={<AuthorVoice author={row.author} voice={row.voice} />}>{label => label()}</Show></div><span class="inspect-facts">{row.basis} · {row.state} · {row.value === null ? 'declined' : row.value / 1000}<Show when={uncountedExternalAssessment(row, detail().dimension)}> · not counted (judge removed or muted)</Show></span><Show when={sharedNow() && showScores() && row.state !== 'pending' && row.seq !== null}><small class="inspect-batch"> · batch {row.seq}</small></Show><small class="inspect-source">{row.source}</small></article>}</For><Show when={!visibleInspectionRecords().length}><p>{showScores() ? 'No current ratings or pending drafts.' : 'No ratings of yours here yet. Other ratings are hidden until you rate every entry or show scores.'}</p></Show><p>Superseded and retracted ratings are not shown here yet.<Show when={sharedNow() || detail().records.some(row => row.state === 'draft' && row.author === 'self')}> <a href={attitudesUrl(scale()?.space ?? space(), 'drafts')} target="_blank" rel="noopener">{sharedNow() ? 'Confirm drafts and retract ratings on Attitudes' : 'Confirm drafts on Attitudes'}</a>.</Show></p></section>}</Show>
    </>}</Show>
  </main>;
}
