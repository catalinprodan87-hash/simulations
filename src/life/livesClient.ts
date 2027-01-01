/*
 * The 100 lives behind suggestions and the end page. Everything is asked for through this client: it works through the questions
 * one small piece at a time, in a worker, or in the page itself (with a pause after each piece) where a worker is not available.
 */
import type { LifeData, SimulationData, Year } from '../data/schema';
import { optionsIn } from './actions';
import { beforeYear, chosenIn, planned } from './choices';
import type { FromWorker, ToWorker } from './livesWorker';
import type { ActionId } from './numbers';
import { answer, best, type Question } from './suggest';
import type { AndIf, Character, Choices, EachWay, Hundred, IfResult, Life, LifeContext, Suggestion, Tally, WorldId } from './types';
import { lifeContext } from './world';

export type TriedAction = { tally: Tally; byMatter: Suggestion['byMatter']; change: number; wealth: number };

/**
 * Results are remembered. When `suggest` moves on to another year (or another life or other earlier choices), questions about the
 * one that was left are dropped: their promises never settle. So are questions about changes once other ones are chosen for the year.
 * What `choices` has for the year itself is chosen already, and a change is tried beside it; choices of later years play no part.
 */
export interface LivesClient {
  /** The best actions for what matters to this person in this year, at most three; empty when none clearly helps more lives than it hurts. */
  suggest(future: WorldId, life: Life, choices: Choices, year: Year): Promise<Suggestion[]>;
  /** One action over 100 lives, also for another future. */
  tryIn(future: WorldId, life: Life, choices: Choices, year: Year, action: ActionId): Promise<TriedAction>;
  /** All the changes chosen for the year together, over 100 lives, compared with changing nothing in it. */
  trySet(future: WorldId, life: Life, choices: Choices, year: Year): Promise<TriedAction>;
  /** What a large decision changes for everyone close to the reader: the same 100 lives with it and without it. */
  eachWay(future: WorldId, life: Life, choices: Choices, year: Year, action: ActionId): Promise<EachWay>;
  /** What follows if this happens, over 100 lives going on from `now`. A question about another moment does not drop it; `suggest` does. */
  andIf(future: WorldId, life: Life, choices: Choices, now: Year, q: AndIf): Promise<IfResult>;
  hundred(future: WorldId, character: Character): Promise<Hundred>;
  /** Ends the worker and drops what was asked. Asking again starts a new one. */
  dispose(): void;
}

type Answer = TriedAction | Hundred | IfResult | EachWay;
type Job = {
  key: string;
  /** The life, earlier choices and year it is about; none for the 100 lives, which are never dropped. */
  moment?: string;
  /** For a question about changes: what is chosen for that year. */
  beside?: string;
  question: Question;
  waiting: { resolve: (a: Answer) => void; reject: (e: unknown) => void }[];
};

/**
 * A worker that says nothing for this long after a question is given up. One action takes well under a second, also on a slow
 * phone; a worker that has answered before is slow rather than broken, and gets more time.
 */
const FIRST_ANSWER_MS = 3_000;
const NEXT_ANSWER_MS = 15_000;
/** The reader waits this long for the worker to download. After that the page answers until the worker is there. */
const DOWNLOAD_MS = 3_000;
/** A whole life in a drawn world and three futures needs under 1,000. */
const MOST_REMEMBERED = 3000;

const never = <T>() => new Promise<T>(() => {});

export function createLivesClient(sim: SimulationData, life: LifeData): LivesClient {
  const contexts = new Map<WorldId, LifeContext>();
  const ctx = (f: WorldId) => {
    let c = contexts.get(f);
    if (!c) contexts.set(f, (c = lifeContext(sim, life, f)));
    return c;
  };

  const known = new Map<string, Answer>();
  let queue: Job[] = [];
  let running: Job | undefined;
  let latest = '';
  let worker: Worker | undefined;
  let ready = false;
  /** The download takes longer than the reader should wait. */
  let late = false;
  let answered = false;
  let told = new Set<WorldId>();
  let inPage = typeof Worker === 'undefined';
  let timer: ReturnType<typeof setTimeout> | undefined;

  function endWorker() {
    worker?.terminate();
    worker = undefined;
    ready = late = answered = false;
    told = new Set();
    clearTimeout(timer);
  }

  /** The worker did not start, broke or fell silent: from now on the page does the work, beginning with the open question. */
  function giveUp(from: Worker | undefined) {
    if (from !== worker) return;
    endWorker();
    inPage = true;
    if (running) start(running);
  }

  function done(job: Job, value: Answer) {
    known.set(job.key, value);
    if (known.size > MOST_REMEMBERED) known.delete(known.keys().next().value!);
    job.waiting.forEach((w) => w.resolve(value));
    running = undefined;
    next();
  }

  function openWorker() {
    const w = (worker = new Worker(new URL('./livesWorker.ts', import.meta.url), { type: 'module' }));
    w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (w !== worker) return;
      if (data === 'ready') {
        ready = true;
        // When it is late, the page is already answering the open question.
        if (running && !late) {
          clearTimeout(timer);
          start(running);
        }
        return;
      }
      if (!running) return;
      clearTimeout(timer);
      answered = true;
      done(running, data);
    };
    w.onmessageerror = () => giveUp(w);
    w.onerror = (e) => {
      e.preventDefault();
      giveUp(w);
    };
  }

  function start(job: Job) {
    if (inPage) return answerInPage(job);
    try {
      if (!worker) openWorker();
      if (ready) return askWorker(worker!, job.question);
    } catch {
      endWorker();
      inPage = true;
      return answerInPage(job);
    }
    if (late) return answerInPage(job);
    timer = setTimeout(() => {
      late = true;
      answerInPage(job);
    }, DOWNLOAD_MS);
  }

  function askWorker(w: Worker, question: Question) {
    const context = told.has(question.future) ? undefined : ctx(question.future);
    w.postMessage({ question, context } satisfies ToWorker);
    told.add(question.future);
    timer = setTimeout(() => giveUp(w), answered ? NEXT_ANSWER_MS : FIRST_ANSWER_MS);
  }

  function answerInPage(job: Job) {
    const { question } = job;
    timer = setTimeout(() => {
      let value: Answer;
      try {
        value = answer(question, ctx(question.future));
      } catch (e) {
        job.waiting.forEach((w) => w.reject(e));
        running = undefined;
        return next();
      }
      done(job, value);
    });
  }

  function next() {
    if (running) return;
    running = queue.shift();
    if (running) start(running);
  }

  /** `first`: the reader is waiting for exactly this one. */
  function ask(question: Question, key: string, moment?: string, first = false, beside?: string): Promise<Answer> {
    const value = known.get(key);
    if (value) return Promise.resolve(value);
    return new Promise((resolve, reject) => {
      let job = running?.key === key ? running : queue.find((j) => j.key === key);
      if (!job) queue.push((job = { key, moment, beside, question, waiting: [] }));
      if (first && job !== running) queue = [job, ...queue.filter((j) => j !== job)];
      job.waiting.push({ resolve, reject });
      next();
    });
  }

  /** What a question about a year depends on: only the choices of the years before it, and the plans for saving up to it. */
  function about(whole: Life, choices: Choices, year: Year) {
    const earlier = beforeYear(choices, year);
    const l = planned(whole, year);
    return { l, earlier, moment: JSON.stringify([l, earlier, year]) };
  }

  /** The same for a question about changes, which also depends on what is chosen for the year itself. */
  function aboutChanges(whole: Life, choices: Choices, year: Year) {
    const { l, earlier, moment } = about(whole, choices, year);
    const chosen = chosenIn(choices, year);
    return { l, moment, beside: chosen.join(' '), upTo: chosen.length > 0 ? { ...earlier, [year]: chosen } : earlier };
  }

  const askOf = (kind: 'try' | 'eachWay', future: WorldId, life: Life, choices: Choices, year: Year, action: ActionId, first: boolean) => {
    const { l, moment, beside, upTo } = aboutChanges(life, choices, year);
    return ask({ kind, future, life: l, choices: upTo, year, action }, `${future} ${kind} ${action} (${beside}) ${moment}`, moment, first, beside);
  };

  return {
    suggest: async (future, l, choices, year) => {
      const possible = optionsIn(l, ctx(future), choices, year).filter((o) => o.possible && !o.chosen);
      const { moment, beside } = aboutChanges(l, choices, year);
      const mine = (latest = `${future} (${beside}) ${moment}`);
      queue = queue.filter((j) => j.moment === undefined || (j.moment === moment && (j.beside === undefined || j.beside === beside)));
      const tried = await Promise.all(possible.map(async ({ id }) => ({ id, ...((await askOf('try', future, l, choices, year, id, false)) as TriedAction) })));
      return mine === latest ? best(tried) : never();
    },
    tryIn: async (future, l, choices, year, action) => {
      ctx(future);
      return askOf('try', future, l, choices, year, action, true) as Promise<TriedAction>;
    },
    trySet: async (future, life, choices, year) => {
      ctx(future);
      const { l, moment, beside, upTo } = aboutChanges(life, choices, year);
      return ask({ kind: 'set', future, life: l, choices: upTo, year }, `${future} set (${beside}) ${moment}`, moment, true, beside) as Promise<TriedAction>;
    },
    eachWay: async (future, life, choices, year, action) => {
      ctx(future);
      return askOf('eachWay', future, life, choices, year, action, true) as Promise<EachWay>;
    },
    andIf: async (future, life, choices, now, q) => {
      ctx(future);
      const { l, earlier, moment } = about(life, choices, now);
      return ask({ kind: 'andIf', future, life: l, choices: earlier, now, q }, `${future} if ${q.event} ${q.year} ${moment}`, moment, true) as Promise<IfResult>;
    },
    hundred: async (future, character) => {
      ctx(future);
      return ask({ kind: 'hundred', future, character }, `${future} hundred ${JSON.stringify(character)}`) as Promise<Hundred>;
    },
    dispose: () => {
      endWorker();
      queue = [];
      running = undefined;
      latest = '';
    },
  };
}
