import { placeSourceRefs, shortPublisher, sourceTitle, splitSourceRefs } from '../data/query';
import type { SimulationData } from '../data/schema';

/** Screen-reader note for a link that opens in a new tab; its space sits inside the hidden span, so no visible gap forms. */
export const NewTabNote = () => <span className="visually-hidden"> (opens in a new tab)</span>;

/**
 * A source's title as a link to the source (new tab); plain text if the source is unknown.
 * `short` is for running text: "(Publisher, year)" (first publisher only) with the full title in the tooltip and the
 * accessible name. `bare` leaves out the parentheses when the text around already has them.
 */
export function SourceLink({ data, id, short = false, bare = false, label }: { data: SimulationData; id: string; short?: boolean; bare?: boolean; label?: string }) {
  const src = data.sources.find((s) => s.id === id);
  if (!src) return <span>{sourceTitle(data, id) ?? id}</span>;
  if (short) {
    const link = (
      <a
        className="source-link source-link--inline"
        href={src.url}
        target="_blank"
        rel="noopener noreferrer"
        title={src.title}
        aria-label={label ? `${label}: ${src.title}, ${src.publisher} (opens in a new tab)` : `${src.title}, ${src.publisher}, ${src.year} (opens in a new tab)`}
      >
        {label ?? `${shortPublisher(src.publisher)}, ${src.year}`}
      </a>
    );
    return bare ? link : <>({link})</>;
  }
  return (
    <a className="source-link" href={src.url} target="_blank" rel="noopener noreferrer">
      {src.title}
      <NewTabNote />
    </a>
  );
}

/** Short text for a source: the first publisher and the year. */
export const shortLabel = (s: { publisher: string; year: number }) => `${shortPublisher(s.publisher)}, ${s.year}`;

/** Text with each "[id]" or "(source id)" of a known source shown as a short source link; unknown ids stay as typed. */
export function NoteWithSources({ data, text }: { data: SimulationData; text: string }) {
  const known = new Set(data.sources.map((s) => s.id));
  const labelOf = (id: string) => shortLabel(data.sources.find((s) => s.id === id)!);
  return (
    <>
      {placeSourceRefs(splitSourceRefs(text, known), labelOf).map((part, i) =>
        'text' in part ? (
          part.text
        ) : (
          <span key={i}>
            {!part.bare && '('}
            {part.run.map((r, k) => (
              <span key={r.id}>
                {k > 0 && '; '}
                <SourceLink data={data} id={r.id} short bare label={r.label} />
              </span>
            ))}
            {!part.bare && ')'}
          </span>
        ),
      )}
    </>
  );
}
