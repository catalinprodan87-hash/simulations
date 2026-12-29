/* The shapes shared by the life model, the screens and the map. The model's own state stays inside src/life/engine. */
import type { FutureId, LifeNumber, Year } from '../data/schema';
import type { ActionId, HomeSpot, LifeNumberId, PlaceId, ThingKind } from './numbers';

export type { ActionId, HomeSpot, LifeNumberId, PlaceId, ThingKind };

export const GENDERS = ['woman', 'man', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

/** Kinds of paid work. */
export const WORK_KINDS = ['office', 'tech', 'trades', 'transport', 'care', 'education', 'services', 'public'] as const;
export type WorkKind = (typeof WORK_KINDS)[number];
/** What someone answers. 'looking' = out of work today. `lastWork` names the kind of work for someone looking or studying. */
export const WORKS = [...WORK_KINDS, 'looking', 'student', 'retired'] as const;
export type Work = (typeof WORKS)[number];

export const TENURES = ['rent', 'loan', 'own', 'parents'] as const;
export type Tenure = (typeof TENURES)[number];

export const MATTERS = ['money', 'work', 'time', 'home', 'health', 'family', 'friends', 'learning', 'safety'] as const;
export type Matter = (typeof MATTERS)[number];
export const MAX_MATTERS = 5;

export type Character = {
  gender: Gender;
  /** Exact age in 2026, 18 to 90. */
  age: number;
  work: Work;
  /** With work 'looking': the kind of work they had or want. With 'student': what they study for. Drawn by luck when left out. */
  lastWork?: WorkKind;
  /** Own net income a month in euros: pay, or a pension or student income. The middle of the range picked. */
  pay: number;
  partner: boolean;
  /** Partner's net income a month; 0 without a partner. */
  partnerPay: number;
  /** Ages in 2026 of the children who live with them, 0 to 25, at most 5. */
  children: number[];
  /** Living parents. Left out when the reader prefers not to say: the model then never mentions them. */
  parentsAlive?: 0 | 1 | 2;
  /** The neighbourhood they live in today, or the one most like it. */
  place: PlaceId;
  home: Tenure;
  savings: number;
  /** Rent, or the payment of today's home loan, a month. Left out when not answered or when neither applies: the model then uses a typical one. */
  homePay?: number;
  /** Has a long-lasting illness that limits daily life today. Left out when the reader prefers not to say: they start without one, and the published chance of dying stays theirs. */
  ill?: boolean;
  /** One to five, in the order picked. */
  matters: Matter[];
};

/** One life: a character and its luck. The same seed keeps the same luck in every future. */
export type Life = { character: Character; seed: string };

/** At most one action a year, keyed by year. */
export type Choices = Partial<Record<Year, ActionId>>;

/** What the numbers of one year look like from outside the model: plain data for screens, map and tests. */
export type LifeView = {
  year: Year;
  age: number;
  /** Only the 100 lives can end; always true for the player. */
  alive: boolean;
  abroad: boolean;
  work: {
    status: 'working' | 'out' | 'student' | 'retired';
    kind: WorkKind | null;
    /** Net a month now, from work, benefit or pension (without the side business). */
    pay: number;
    /** Chance (%) of losing the job in the coming year; null when not working. */
    lossRisk: number | null;
    /** Chance (%) of having work next year; null for a student or a retired person. */
    chance?: number | null;
    /** The part of `pay` that is a pension from the countries where they worked abroad; left out when there is none. */
    pensionThere?: number;
    fourDay: boolean;
    remote: boolean;
    side: boolean;
  };
  household: {
    partner: boolean;
    partnerPay: number;
    children: number[];
    /** The part of `partnerPay` that is a pension from abroad; left out when there is none. */
    partnerPensionThere?: number;
  };
  home: {
    tenure: Tenure;
    /** The neighbourhood they live in; while abroad, the one they left and would come back to. */
    place: PlaceId;
    spot: HomeSpot;
    /** They rent a flat they chose because it is cheaper than the one before. */
    cheaper?: true;
    /** What the flat they own would sell for now, before costs; left out for everyone else. */
    worth?: number;
    /** What is still owed on it; left out when nothing is. */
    owed?: number;
    /** Share of the home that is theirs, 0 to 100. */
    owned: number;
    /** Rent or loan payment plus running costs a month, without energy. */
    cost: number;
    /** Housing (cost plus energy) as a share of the household's income, 0 to 100 and over. */
    share: number;
  };
  /** Euros a month. left = income - home - energy - living. */
  money: {
    income: number; home: number; energy: number; living: number; left: number; savings: number;
    /** One-off costs paid on the way into this year (fees, a course, a move). */
    oneOff?: number;
    /* The parts of `income` besides pay, and the maintenance inside `living`; each is left out when there is none. */
    side?: number;
    maintenanceIn?: number;
    parentsHelp?: number;
    letting?: number;
    maintenanceOut?: number;
  };
  /** Free hours a week. */
  free: number;
  /** The same, with a full-time week counted for someone out of work or too ill to work: those hours are no gain. Left out when equal to `free`. */
  freeAsIfWorking?: number;
  health: { ill: boolean };
  /** 0 to 100, shown to the reader only as words. */
  levels: { family: number; friends: number; learning: number; safety: number };
};

/** Where a sentence or a result comes from, for "where does this come from?". */
export type Ref = { number: LifeNumberId } | { indicator: string; level: 'romania' | 'bucharest' };

export const EVENT_KINDS = [
  'jobLost', 'jobFound', 'stillOut', 'partnerJobLost', 'partnerJobFound', 'partnerRetired', 'pensionFrozen', 'firstJob', 'retired', 'ill', 'stoppedWork', 'separated', 'metPartner', 'childBorn',
  'parentDied', 'partnerDied', 'childGrown', 'loanPaid', 'rentJump', 'sideClosed', 'debt', 'action', 'income', 'quiet',
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export type LifeEvent = {
  kind: EventKind;
  /** One plain sentence to the reader ("You lose your job."). */
  text: string;
  /** Play pauses here. */
  turning: boolean;
  refs: Ref[];
};

/** One lived year: how it starts, and what happened on the way into it. */
export type YearRecord = {
  view: LifeView;
  /** Never empty from 2027 on: a year without news has one 'quiet' event; 'income' stands only beside other news. Empty in 2026. */
  events: LifeEvent[];
  /** What became of the action chosen the year before. */
  action?: { id: ActionId; result: 'worked' | 'failed' | 'notPossible' };
};

/** The city's numbers the model uses, 2026 to 2040 (15 values each), read from one future's indicators. */
export type CityWorld = {
  future: FutureId;
  unemployment: number[];
  tasksAutomated: number[];
  gdpPerPerson: number[];
  rent: number[];
  energyIndex: number[];
  conflictIndex: number[];
  commuteMinutes: number[];
  pm25: number[];
  loneliness: number[];
  birthsPerWoman: number[];
};

export type LifeNumbers = Record<LifeNumberId, LifeNumber>;

/** Everything the model needs for one future. */
export type LifeContext = { numbers: LifeNumbers; dropped: ReadonlySet<ActionId>; world: CityWorld };

/** Results of an action over 100 lives; helped + little + hurt = 100. */
export type Tally = { helped: number; little: number; hurt: number };

export type Suggestion = {
  id: ActionId;
  tally: Tally;
  /** The same count for each thing that matters to this person. */
  byMatter: Partial<Record<Matter, Tally>>;
  /** The average change in units of the smallest one that counts; decides between equal results. */
  change?: number;
  /** Average change in what they own in 2040, savings and home after loans, in euros. */
  wealth?: number;
};

/** 100 lives with this person's data, from 2026, making ordinary decisions as often as people do. */
export type Hundred = {
  /** How many of the 100 died before the end of 2040. */
  died: number;
  /** Per matter: the score (see meters.ts) in 2040 of every life still going, sorted from low to high; nulls (not applicable) left out. */
  scores: Record<Matter, number[]>;
  /** Of the lives still going in 2040. */
  counts: {
    lostJobOnce: number;
    ownHome: number;
    abroad: number;
    ill: number;
    withPartner: number;
    separatedOnce: number;
    childBorn: number;
    working: number;
  };
};

/** A city object on the map in a given year. */
export type CityThing = {
  id: string;
  kind: ThingKind;
  label: string;
  /** The news item it stands for. */
  headline: { title: string; blurb: string; year: Year };
  isNew: boolean;
};

/** Everything the map draws for one year. */
export type MapInput = {
  future: FutureId;
  /** The future's colour, see ui/tone.ts. */
  tone: 1 | 2 | 3;
  year: Year;
  view: LifeView;
  /** The same life without any changes, when it differs in home: drawn as a dashed outline. */
  without?: LifeView;
  things: CityThing[];
  mood: {
    /** 0 to 1, from fine dust. */
    haze: number;
    /** 0 to 1: how many windows are lit, from the energy price. */
    lit: number;
    /** A heat news item this year. */
    heat: boolean;
    /** A blackout news item this year. */
    blackout: boolean;
  };
};
