/// <reference types="vite/client" />
/** The page's look: kit tokens only, AA contrast in light and dark, no motion when reduced (design/TECHNICAL.md section 6; FUNCTIONAL 2.6). */
import { expect, test } from 'vitest';
import tokens from './kit/tokens.css?raw';
import page from './styles.css?raw';

type Theme = Record<string, string>;
const read = (block: string): Theme => Object.fromEntries([...block.matchAll(/--kit-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2]]));
const themes = () => {
  const darkAt = tokens.indexOf('@media (prefers-color-scheme: dark)');
  const light = read(/:root\s*\{([^}]*)\}/.exec(tokens.slice(0, darkAt))?.[1] ?? '');
  return { light, dark: { ...light, ...read(/:root\s*\{([^}]*)\}/.exec(tokens.slice(darkAt))?.[1] ?? '') } };
};
const channel = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
const linear = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (hex: string) => 0.2126 * linear(channel(hex, 0)) + 0.7152 * linear(channel(hex, 1)) + 0.0722 * linear(channel(hex, 2));
const ratio = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const css = page.replace(/\/\*[\s\S]*?\*\//g, '');

test('ac2_page_css_takes_every_colour_from_kit_tokens', () => {
  expect(css.match(/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch|lab)\(/g) ?? []).toEqual([]);
  const named = /(?:color|background|fill|stroke|border(?:-\w+)?|outline)\s*:[^;}]*\b(white|black|red|blue|green|orange|gray|grey)\b/g;
  expect(css.match(named) ?? []).toEqual([]);
  const defined = new Set(Object.keys(themes().light).concat([...tokens.matchAll(/--kit-([\w-]+):/g)].map(m => m[1])));
  const used = [...css.matchAll(/var\(--([\w-]+)/g)].map(m => m[1]);
  expect(used.filter(name => !name.startsWith('kit-') || !defined.has(name.slice(4)))).toEqual([]);
});

test('ac3_every_pair_the_page_draws_passes_aa_in_light_and_dark', () => {
  // [foreground, background, minimum]: text 4.5:1, marks and edges 3:1.
  const pairs: [string, string, number][] = [
    ['ink', 'paper', 4.5], ['ink', 'surface', 4.5], ['muted', 'paper', 4.5], ['muted', 'surface', 4.5],
    ['accent', 'paper', 4.5], ['accent', 'surface', 4.5], ['danger', 'paper', 4.5], ['danger', 'surface', 4.5],
    ['surface', 'ink', 4.5], ['split-ink', 'split-paper', 4.5], ['ink', 'surface-2', 4.5], ['muted', 'surface-2', 4.5],
    ['accent', 'surface', 3], ['agent', 'surface', 3], ['agent', 'agent-paper', 3], ['control-border', 'surface', 3],
    ['accent', 'surface-2', 3], ['agent', 'surface-2', 3],
  ];
  const failures = Object.entries(themes()).flatMap(([name, t]) => pairs
    .filter(([fg, bg, min]) => ratio(t[fg], t[bg]) < min).map(([fg, bg, min]) => `${name}: ${fg} on ${bg} ${ratio(t[fg], t[bg]).toFixed(2)} < ${min}`));
  expect(failures).toEqual([]);
  expect(themes().dark.paper).not.toBe(themes().light.paper);
});

test('ac4_reduced_motion_stops_every_transition_and_animation', () => {
  const block = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\}\s*)\}/.exec(css)?.[1] ?? '';
  expect(block).toMatch(/\*[^{]*\{[^}]*transition:\s*none !important/);
  expect(block).toMatch(/animation:\s*none !important/);
});
