/* Every moment of moments/, and what a year asks of the reader. */
import { CHILD } from './child';
import { COUPLE } from './couple';
import { YOU } from './you';
import type { AnswerId, Moment, MomentId } from './types';

export * from './types';
export const MOMENTS: readonly Moment[] = [...COUPLE, ...CHILD, ...YOU];
const byId = new Map(MOMENTS.map((m) => [m.id, m]));
export const momentOf = (id: MomentId): Moment => byId.get(id)!;

/** What one decision of a year is kept under: the moment, and for a child which one. */
export type AskKey = MomentId | `${MomentId}/child${number}`;
export const askKey = (id: MomentId, child?: number): AskKey => (child === undefined ? id : `${id}/child${child}`);
/** What the reader answered in a year; what is missing counts as not answered: the average of what people do. */
export type Answers = Partial<Record<AskKey, AnswerId>>;
