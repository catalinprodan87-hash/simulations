/*
 * The figures of the balance report that the page "How this works" shows (src/ui/lifeCompared.ts) are copied there by hand, because
 * the words beside them have to be read again when a figure changes. This finds the ones to copy.
 */
import { COMPARED } from '../src/ui/lifeCompared';

/** The cells of a row of the report after its name: the figures in their order, and what is known. Nothing if there is no such row. */
export const cellsOf = (report: string, what: string): string[] | undefined =>
  report.split('\n').find((l) => l.startsWith(`| ${what} |`))?.split('|').slice(2, -1).map((c) => c.trim());

export type Copy = { what: string; /** As the page has it. */ was: string[]; /** As the report has it; nothing where the row is gone. */ now: string[] | undefined; verdict: string };
/** The rows of the page that are no longer those of the report. */
export const toCopy = (report: string, rows = COMPARED): Copy[] =>
  rows.flatMap(({ what, game, known, verdict }) => {
    const [was, now] = [[...game, known], cellsOf(report, what)];
    return now && now.join('|') === was.join('|') ? [] : [{ what, was, now, verdict }];
  });

/** What the report prints at its end. */
export const listOf = (copies: readonly Copy[]): string =>
  copies.length === 0
    ? 'src/ui/lifeCompared.ts shows the figures of this report: nothing to copy.'
    : [
        `To copy to src/ui/lifeCompared.ts, ${copies.length} of ${COMPARED.length} rows; read each verdict again, and set REPORT_DATE with the date of the findings:`,
        ...copies.map(({ what, now, verdict }) =>
          now
            ? `  ${what}\n    game: [${now.slice(0, -1).map((v) => `'${v}'`).join(', ')}],\n    known: ${JSON.stringify(now.at(-1))},\n    (verdict now: ${verdict})`
            : `  ${what}\n    no such row in the report any more`),
      ].join('\n');
