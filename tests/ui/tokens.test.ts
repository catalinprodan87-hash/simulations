import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, mix } from './contrast';

const css = readFileSync('src/styles.css', 'utf8');

/** Body of the first block whose selector contains `selector`, starting the search at `from`. */
function block(selector: string, from = 0): string {
  const at = css.indexOf(selector, from);
  if (at < 0) return '';
  const open = css.indexOf('{', at);
  return css.slice(open + 1, css.indexOf('}', open));
}

function prop(body: string, name: string): string | undefined {
  return new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(body)?.[1];
}

const darkAt = css.indexOf('prefers-color-scheme: dark');
const modes = {
  light: {
    root: block(':root'),
    tone: (n: number) => block(`[data-tone='${n}']`),
    lit: 22,
  },
  dark: {
    root: block(':root', darkAt),
    tone: (n: number) => block(`[data-tone='${n}']`, darkAt),
    lit: 28,
  },
} as const;

for (const [mode, m] of Object.entries(modes)) {
  describe(`${mode} tokens`, () => {
    const get = (name: string) => {
      const v = prop(m.root, name);
      expect(v, `--${name}`).toBeDefined();
      return v as string;
    };
    const paper = () => get('paper');
    const surface = () => get('surface');

    it('text colours reach 4.5:1 on paper and surface', () => {
      for (const n of ['ink', 'mute', 'danger']) {
        expect(contrast(get(n), paper()), n).toBeGreaterThanOrEqual(4.5);
        expect(contrast(get(n), surface()), n).toBeGreaterThanOrEqual(4.5);
      }
    });

    for (const n of [1, 2, 3]) {
      it(`tone ${n} passes`, () => {
        const body = m.tone(n);
        const tone = prop(body, 'tone');
        const fill = prop(m.tone(n).length ? lightOrOwn(body, n) : body, 'tone-fill');
        const year = prop(body, 'tone-year');
        expect(tone, '--tone').toBeDefined();
        expect(year, '--tone-year').toBeDefined();
        expect(contrast(tone!, paper())).toBeGreaterThanOrEqual(4.5);
        expect(contrast(tone!, surface())).toBeGreaterThanOrEqual(4.5);
        expect(contrast('#ffffff', fill!)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(year!, paper())).toBeGreaterThanOrEqual(3);
        // The lit underlay is color-mix(tone, surface); ink must stay readable on it.
        expect(contrast(get('ink'), mix(tone!, surface(), m.lit / 100))).toBeGreaterThanOrEqual(4.5);
      });
    }
  });
}

// The fill is the same in both modes, so the dark block may leave it out and inherit the light one.
function lightOrOwn(body: string, n: number): string {
  return prop(body, 'tone-fill') ? body : modes.light.tone(n);
}
