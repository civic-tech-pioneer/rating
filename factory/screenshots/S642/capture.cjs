/* Captures reviewable S642 page states with a fixed C2 fixture at both requested widths. */
const { chromium } = require('playwright');
const path = require('node:path');

const frame = { title: 'Backlog', purpose: 'Choose work for next month', 'open-entries': true, preset: null, archived: false, muted: [] };
const dimension = { id: 'impact', name: 'Impact', description: 'Value to residents', low: 'small', high: 'large', direction: 'value', weight: 1000, dropped: false };
const entries = [
  { id: 'e1', subject: 'crossing', title: 'Safer school crossings', body: '', link: null, origin: 'page' },
  { id: 'e2', subject: 'bus', title: 'Better bus stops', body: '', link: null, origin: 'page' },
];
const members = [
  { key: 'aaaaaaaa11112222', convener: true, 'this-home': true, state: 'shared', seq: 2, seen: Date.UTC(2026, 0, 1, 12), reason: null },
  { key: 'bbbbbbbb33334444', convener: false, 'this-home': false, state: 'missing', seq: null, seen: null, reason: null },
];

async function capture(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.addInitScript(({ frame, dimension, entries, members }) => {
    let currentFrame = frame;
    window.setRemoteFrame = patch => { currentFrame = { ...currentFrame, ...patch }; };
    window.watane = {
      on: () => undefined,
      call: async (name, args) => {
        if (name === 'api.page-scales') return { ok: [{ id: 'scale', frame: currentFrame, entries: 2, 'own-rated': 1, ratings: args.opened.includes('scale') ? 3 : null, splits: args.opened.includes('scale') ? 0 : null }] };
        if (name === 'api.run-demo') return { err: 'demo_answers_missing' };
        if (name === 'api.get') return { ok: { id: 'scale', space: 'shared:team', creator: 'aaaaaaaa11112222', frame: currentFrame, dimensions: [dimension], entries, roles: [] } };
        if (name === 'api.members') return { ok: members };
        if (name === 'api.worklist') return { ok: args.taker === 'self' ? [{ subject: 'bus', dimension: 'impact', need: 'rate', reason: 'Unrated', priority: 1, lens: args.lens, 'decided-by': null }] : [] };
        if (name === 'api.cells') return { ok: entries.map(entry => ({ subject: entry.subject, dimension: 'impact', count: 2, mean: 7, spread: 2, split: false, divergence: false, lens: args.lens, 'decided-by': 'people', ratings: [{ id: `own-${entry.id}`, author: 'aaaaaaaa11112222', voice: 'self', basis: 'opinion', state: 'stated', value: 7000, source: 'rating page', seq: 2 }, { id: `other-${entry.id}`, author: 'bbbbbbbb33334444', voice: 'self', basis: 'opinion', state: 'stated', value: 9000, source: 'rating page', seq: 3 }] })) };
        if (name === 'api.scores') return { ok: entries.map((entry, index) => ({ subject: entry.subject, score: 7, 'override-value': null, place: index + 1, value: 7, factor: 1, cost: 1, parts: [], missing: [], splits: [], divergences: [], quadrant: null, lens: args.lens })) };
        if (name === 'api.inspect') return { ok: [{ id: 'own-e2', author: 'aaaaaaaa11112222', voice: 'self', basis: 'opinion', state: 'stated', value: 7000, source: 'rating page', seq: 2 }, { id: 'other-e2', author: 'bbbbbbbb33334444', voice: 'self', basis: 'opinion', state: 'stated', value: 9000, source: 'rating page', seq: 3 }] };
        if (name === 'api.attributions' || name === 'api.agent-judges') return { ok: [] };
        if (name === 'api.set-frame') { currentFrame = args.frame; return { ok: null }; }
        return { err: 'unexpected call' };
      },
    };
  }, { frame, dimension, entries, members });
  await page.goto('http://127.0.0.1:3000/?space=shared%3Ateam');
  const output = name => path.join(__dirname, `${width}-${name}.png`);
  const list = page.locator('section.panel').filter({ has: page.getByRole('heading', { name: 'Your scales' }) });
  await list.getByRole('button', { name: /Backlog/ }).waitFor();
  await list.screenshot({ path: output('list') });
  await list.getByRole('button', { name: /Backlog/ }).click();
  await page.getByRole('heading', { name: 'Backlog' }).waitFor();
  await page.locator('.members-panel').screenshot({ path: output('members-hidden') });
  await page.locator('.work-panel').screenshot({ path: output('worklist') });
  await page.locator('section.panel').filter({ has: page.getByRole('heading', { name: 'Frame and roles' }) }).screenshot({ path: output('frame') });
  await page.locator('.cell button').first().click();
  await page.locator('.inspection').screenshot({ path: output('inspection') });
  await page.getByRole('button', { name: 'Show scores' }).click();
  await page.locator('.members-panel').screenshot({ path: output('members-shown') });
  const editor = page.locator('[data-editor="frame"]');
  await editor.getByRole('textbox', { name: 'Scale title' }).fill('My backlog');
  await page.evaluate(() => window.setRemoteFrame({ title: 'Changed in other tab' }));
  await editor.getByRole('button', { name: 'Save frame' }).click();
  await editor.getByRole('alert').waitFor();
  const field = await editor.getByRole('textbox', { name: 'Scale title' }).boundingBox();
  const hint = await editor.locator('.save-hint').first().boundingBox();
  if (!field || !hint || field.y < 0 || field.y + field.height > 900 || hint.y < 0 || hint.y + hint.height > 900)
    throw new Error(`Not saved field and hint are not both visible at ${width}px`);
  await page.screenshot({ path: output('save-conflict-viewport') });
  await editor.screenshot({ path: output('save-conflict') });
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  try { for (const width of [375, 1280]) await capture(browser, width); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
