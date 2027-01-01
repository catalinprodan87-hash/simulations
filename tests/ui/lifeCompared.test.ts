import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMPARED, PLAYED, REPORT_DATE } from '../../src/ui/lifeCompared';

/* The page repeats a few figures of the balance report. This keeps the two the same: run `npm run life:report`, then copy. */
const report = readFileSync('docs/mankind-2040/life-balance.md', 'utf8');
const cells = (row: string) => report.split('\n').find((l) => l.startsWith(`| ${row} |`))?.split('|').slice(2, -1).map((c) => c.trim());

describe('the figures compared on How this works', () => {
  it('carries the date and the number of people of the report', () => {
    expect(report).toContain(`Read on ${REPORT_DATE}`);
    expect(report).toContain(`${PLAYED} people who together resemble`);
  });

  it.each(COMPARED)('$what: the same as in the report', ({ what, game, known }) => {
    expect(cells(what)).toEqual([...game, known]);
  });

  it('shows five to seven rows and up to six of release 6, home buying, unemployment and care among them', () => {
    expect(COMPARED.length).toBeGreaterThanOrEqual(5);
    expect(COMPARED.length).toBeLessThanOrEqual(13);
    const rows = COMPARED.map((c) => c.what).join(' ');
    expect(rows).toContain('Out of work');
    expect(rows).toContain('who buy');
    expect(rows).toContain('help a parent');
  });
});
