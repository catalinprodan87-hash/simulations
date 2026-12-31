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

/** The tone's share in `--tone-lit: color-mix(in srgb, var(--tone) NN%, ...)`, as a fraction. */
function litShare(body: string): number {
  const m = /--tone-lit:\s*color-mix\(in srgb,\s*var\(--tone\)\s+(\d+)%/.exec(body);
  expect(m, '--tone-lit declaration').not.toBeNull();
  return Number(m![1]) / 100;
}

const darkAt = css.indexOf('prefers-color-scheme: dark');
const lightFill = (n: number) => prop(block(`[data-tone='${n}']`), 'tone-fill');
const modes = {
  light: {
    root: block(':root'),
    tone: (n: number) => block(`[data-tone='${n}']`),
    plain: block('[data-tone] {'),
  },
  dark: {
    root: block(':root', darkAt),
    tone: (n: number) => block(`[data-tone='${n}']`, darkAt),
    plain: block('[data-tone] {', darkAt),
  },
} as const;

describe('root fallbacks outside a toned page', () => {
  it('white on --tone-fill reaches 4.5:1', () => {
    const fill = prop(modes.light.root, 'tone-fill');
    expect(fill).toBeDefined();
    expect(contrast('#ffffff', fill!)).toBeGreaterThanOrEqual(4.5);
  });

  it("the year box is --ink with --paper text, which stands out from the surface around it in both modes", () => {
    const tcss = readFileSync('src/ui/Timeline.css', 'utf8');
    const box = /\n\.scrub__year \{([^}]*)\}/.exec(tcss)![1];
    expect(box).toMatch(/color: var\(--paper\);/);
    expect(box).toMatch(/background: var\(--ink\);/);
    for (const { root } of Object.values(modes)) {
      expect(contrast(prop(root, 'paper')!, prop(root, 'ink')!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(prop(root, 'ink')!, prop(root, 'surface')!)).toBeGreaterThanOrEqual(3);
    }
  });
});

for (const [mode, m] of Object.entries(modes)) {
  describe(`${mode} tokens`, () => {
    const get = (name: string) => {
      const v = prop(m.root, name);
      expect(v, `--${name}`).toBeDefined();
      return v as string;
    };

    it('text colours reach 4.5:1 on paper and surface', () => {
      for (const n of ['ink', 'mute', 'danger']) {
        expect(contrast(get(n), get('paper')), n).toBeGreaterThanOrEqual(4.5);
        expect(contrast(get(n), get('surface')), n).toBeGreaterThanOrEqual(4.5);
      }
    });

    for (const n of [0, 1, 2, 3]) {
      it(`tone ${n} passes`, () => {
        const body = m.tone(n);
        const tone = prop(body, 'tone');
        // The fill is the same in both modes, so the dark block may leave it out.
        const fill = prop(body, 'tone-fill') ?? lightFill(n);
        const year = prop(body, 'tone-year');
        expect(tone, '--tone').toBeDefined();
        expect(fill, '--tone-fill').toBeDefined();
        expect(year, '--tone-year').toBeDefined();
        expect(contrast(tone!, get('paper'))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(tone!, get('surface'))).toBeGreaterThanOrEqual(4.5);
        expect(contrast('#ffffff', fill!)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(year!, get('paper'))).toBeGreaterThanOrEqual(3);
        // The lit underlay is color-mix(tone, surface); ink must stay readable on it.
        const lit = mix(tone!, get('surface'), litShare(m.plain));
        expect(contrast(get('ink'), lit)).toBeGreaterThanOrEqual(4.5);
      });
    }
  });
}

describe('Reality check badge colours', () => {
  const rcss = readFileSync('src/ui/Reality.css', 'utf8');
  const colour = (cls: string, from = 0) => {
    const at = rcss.indexOf(`.reality__badge--${cls} {`, from);
    return /color:\s*(#[0-9a-fA-F]{6})/.exec(rcss.slice(at, rcss.indexOf('}', at)))?.[1];
  };
  const darkFrom = rcss.indexOf('prefers-color-scheme: dark');
  for (const cls of ['close', 'off']) {
    it(`${cls} reaches 4.5:1 on --surface in light and dark`, () => {
      const light = colour(cls);
      const dark = colour(cls, darkFrom);
      expect(light, 'light colour').toBeDefined();
      expect(dark, 'dark colour').toBeDefined();
      expect(contrast(light!, prop(modes.light.root, 'surface')!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark!, prop(modes.dark.root, 'surface')!)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
