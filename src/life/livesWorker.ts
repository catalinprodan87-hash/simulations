/* Calculates the 100 lives outside the page, so that the map and the buttons never wait for them. One question at a time. */
import { answer, type Question } from './suggest';
import type { LifeContext, WorldId } from './types';

/** `context` comes with the first question about a future. */
export type ToWorker = { question: Question; context?: LifeContext };

/** 'ready' once it is downloaded and runs, then one answer to each question. */
export type FromWorker = 'ready' | ReturnType<typeof answer>;

const port = self as unknown as { onmessage: (e: MessageEvent<ToWorker>) => void; postMessage: (value: FromWorker) => void };
const contexts = new Map<WorldId, LifeContext>();

port.onmessage = ({ data: { question, context } }) => {
  if (context) contexts.set(question.future, context);
  port.postMessage(answer(question, contexts.get(question.future)!));
};
port.postMessage('ready');
