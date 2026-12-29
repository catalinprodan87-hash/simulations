import type { FutureId, SimulationData, Year } from '../../data/schema';
import type { LivesClient } from '../../life/livesClient';
import type { ActionId } from '../../life/numbers';
import type { Choices, Life, LifeContext, LifeView, Ref } from '../../life/types';

export type SuggestionsProps = {
  sim: SimulationData;
  client: LivesClient;
  /** For each future, the same numbers with that future's city. */
  contexts: Record<FutureId, LifeContext>;
  life: Life;
  future: FutureId;
  /** Choices of the years before this one. */
  choices: Choices;
  year: Year;
  view: LifeView;
  /** The reader's choice for this year so far. */
  chosen?: ActionId;
  /** Own words kept for the story this year. */
  note?: string;
  /** null = change nothing. */
  onChoose: (action: ActionId | null) => void;
  /** Own words that cannot be calculated: kept for the story, the numbers stay as they are. */
  onNote: (text: string | null) => void;
  /** Opens "Where does this come from?" for these. */
  onWhere: (title: string, refs: Ref[]) => void;
};

/** The choice of a year: up to three suggestions, change nothing, own words, all other changes. */
export function Suggestions(props: SuggestionsProps) {
  return <section aria-label={`Changes in ${props.year}`} />;
}
