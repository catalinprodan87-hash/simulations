import { sourceTitle } from '../data/query';
import type { SimulationData } from '../data/schema';

/** Screen-reader note for a link that opens in a new tab. */
export const NewTabNote = () => (
  <>
    {' '}
    <span className="visually-hidden">(opens in a new tab)</span>
  </>
);

/** A source's title as a link to the source (new tab); plain text if the source is unknown. */
export function SourceLink({ data, id }: { data: SimulationData; id: string }) {
  const src = data.sources.find((s) => s.id === id);
  if (!src) return <span>{sourceTitle(data, id) ?? id}</span>;
  return (
    <a className="source-link" href={src.url} target="_blank" rel="noopener noreferrer">
      {src.title}
      <NewTabNote />
    </a>
  );
}
