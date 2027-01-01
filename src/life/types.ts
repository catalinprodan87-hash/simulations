/* The shapes shared by the life model, the screens and the map. The model's own state stays inside src/life/engine. */
import type { FutureId, LifeNumber, Year } from '../data/schema';
import type { LevelOf, Start } from './factors';
import type { Answers, AskKey, MomentId, Topic } from './moments';
import type { ActionId, HomeSpot, LifeNumberId, PlaceId, ThingKind } from './numbers';

export type { ActionId, Answers, AskKey, HomeSpot, LifeNumberId, MomentId, PlaceId, ThingKind, Topic };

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
  /** The partner's age in 2026, 18 to 100. Left out when not answered: the model then uses the usual age for someone their age. */
  partnerAge?: number;
  /** Partner's net income a month; 0 without a partner. */
  partnerPay: number;
  /** Ages in 2026 of the children who live with them, 0 to 25, at most 5. */
  children: number[];
  /**
   * Their living parents and how old they are in 2026; 'unknown' = the usual age for someone their age. A missing parent is not living.
   * The whole field is left out when the reader prefers not to say: the model then never mentions them.
   */
  parents?: { mother?: number | 'unknown'; father?: number | 'unknown' };
  /** The neighbourhood they live in today, or the one most like it. */
  place: PlaceId;
  home: Tenure;
  savings: number;
  /** Rent, or the payment of today's home loan, a month. Left out when not answered or when neither applies: the model then uses a typical one. */
  homePay?: number;
  /** Has a long-lasting illness that limits daily life today. Left out when the reader prefers not to say: they start without one, and the published chance of dying stays theirs. */
  ill?: boolean;
  /** What they said beyond the first questions; each part may be missing. */
  start?: Start;
  /** What the reader does not want to meet in this life. It never happens then, and the results say so. */
  leaveOut?: Topic[];
  /** One to five, in the order picked. */
  matters: Matter[];
};

/** What part (%) of the money left after basic costs the reader plans to save. */
export const SAVE_PLANS = [0, 25, 50, 75] as const;
/** 'usual': no plan; people save what they save (cost.savedShare). */
export type SavePlan = (typeof SAVE_PLANS)[number] | 'usual';

/**
 * One life: a character, its luck, and what the reader plans to save. The same seed keeps the same luck in every future. A plan holds
 * from its year on until another one takes its place.
 */
export type Life = {
  character: Character;
  seed: string;
  plans?: Partial<Record<Year, SavePlan>>;
  /** What the reader answered when something asked for a decision, by the year in which it was asked. It works on the way out of that year, like a choice. */
  answers?: Partial<Record<Year, Answers>>;
  /** The luck of a drawn world, where it is not the one that comes with `seed`: the same person in another world. A written future ignores it. */
  world?: string;
};

/** The adults' own basic costs and the energy a month, by what they are for. */
export type Bills = Record<'food' | 'home' | 'services' | 'clothes' | 'health' | 'culture' | 'building' | 'heating' | 'electricity' | 'gas', number>;

/** Where the money of the twelve months before this year came from and went: income + fromSavings + fromFamily + borrowed + without = costs + oneOff + paidBack + interest + saved + extras. */
export type Flow = {
  income: number;
  /** Home, energy and all basic living costs. */
  costs: number;
  oneOff: number;
  /** Paid back of a debt, besides the home loan. */
  paidBack: number;
  saved: number;
  /** Spent on things beyond basic costs, which the model does not follow. */
  extras: number;
  fromSavings: number;
  borrowed: number;
  /** Given by family or friends in a year with a gap; left out when nothing was. On the side the money came from. */
  fromFamily?: number;
  /** What they went without: basic costs that nobody paid. */
  without: number;
  /** Interest on a debt that is as large as it can get: nobody lends it any more, so it is paid. Left out when none was; on the side the money went to. */
  interest?: number;
};

/** What was chosen in each year: one change, or several in the order in which they were chosen (see `chosenIn`). Time and money set the limit. */
export type Choices = Partial<Record<Year, ActionId | readonly ActionId[]>>;

/** Numbered in the order in which they enter the life, from 1 (children of 2026 from the oldest to the youngest). A number is never given twice. */
export type PersonId = `partner${number}` | `child${number}` | 'mother' | 'father';

/** Names the reader gave, at most 24 characters each. They never change a number. */
export type Names = Partial<Record<PersonId, string>>;

/** Someone close to the reader, as they are this year. */
export type Person = {
  id: PersonId;
  role: 'partner' | 'child' | 'mother' | 'father';
  age: number;
  /** 'withYou': in the reader's home, wherever that is. 'abroad': outside Romania, but not in the reader's home. */
  lives: 'withYou' | 'otherParent' | 'own' | 'abroad';
  /** Left out for a parent below retirement age: nobody was asked, and nothing in the model follows from it. */
  does?: 'small' | 'kindergarten' | 'school' | 'student' | 'working' | 'out' | 'retired' | 'home';
  /** Net a month, only for a partner. */
  pay?: number;
  /** A partner with a long-lasting illness: since this life began, or in 2026 already when the reader said so. */
  ill?: true;
  /** A parent who needs daily help, and who gives it. */
  needsHelp?: 'you' | 'paid' | 'none';
  /** Only for a child: what the reader's household pays for them a month, maintenance too; below zero when they pay in more than they cost. */
  cost?: number;
  /** What a month of their daily help costs the reader's family, once that bill has been shown. */
  helpCost?: number;
  /** Entered the life after 2026. */
  since?: Year;
  /**
   * What the reader did not tell and the model filled in: the usual age, what a child of 19 or over does today, or that a parent already
   * needs daily help today (the last two drawn by luck).
   */
  assumed?: ('age' | 'does' | 'needsHelp')[];
  /** What this life knows of a partner or a child; each part is left out while nobody knows, and is shown in words only. */
  memory?: PersonMemory;
};

/** Of the partner: `closeness`, `outside`, `married`, `years` together, `care`. Of a child at school: the others. */
export type PersonMemory = {
  closeness?: LevelOf<'closeness'>;
  outside?: LevelOf<'outside'>;
  married?: LevelOf<'married'>;
  years?: number;
  school?: LevelOf<'school'>;
  near?: LevelOf<'near'>;
  company?: LevelOf<'company'>;
  skips?: LevelOf<'skips'>;
  bullied?: LevelOf<'bullied'>;
  drugs?: LevelOf<'drugs'>;
  track?: LevelOf<'track'>;
  /** They left school without finishing it. */
  leftSchool?: true;
  /** They have a baby of their own; `withYou`: it lives in the reader's home. */
  baby?: 'withYou' | 'elsewhere';
};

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
    /** Chance (%) of having work next year; null for a student or a retired person, and for someone out of work who looks for none while they help a parent. */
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
    /** Ages of the children who live with the reader, grown ones too. */
    children: number[];
    /** With a partner: the age that counts for having a child. The woman's; the average of the two for another gender. */
    motherAge?: number;
    /** The part of `partnerPay` that is a pension from abroad; left out when there is none. */
    partnerPensionThere?: number;
  };
  home: {
    tenure: Tenure;
    /** The neighbourhood they live in; while abroad, the one they left and would come back to. */
    place: PlaceId;
    spot: HomeSpot;
    /**
     * With tenure 'parents': none of their parents lives any more, and they go on living in the home that was theirs. They pay what running
     * it costs; it is not counted as theirs, because inheritance is not in the model.
     */
    wasParents?: true;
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
    /** What becomes of `left`: `back` a month pays back what they owe, and `share` % of the rest is saved. `known`: the share is this life's own; else the one in the middle. `usual`: the share they save without a plan, once it has shown itself. */
    saves: { share: number; known: boolean; back: number; usual?: number };
    /** The plan for saving that holds this year. */
    plan?: SavePlan;
    /** Left out when they live with parents: one amount covers it all there. */
    bills?: Bills;
    /* The parts of `income` besides pay, and the maintenance inside `living`; each is left out when there is none. */
    side?: number;
    maintenanceIn?: number;
    parentsHelp?: number;
    letting?: number;
    maintenanceOut?: number;
    /** What they pay for a parent's daily help; inside `living` too. */
    helpPaid?: number;
    /** What the children who live with them add to basic costs; below zero when grown ones who work pay in more than they cost. Inside `living` too. */
    childrenCost?: number;
    /** What they pay for children who study and have a home of their own in Romania; inside `living` too. */
    studyCost?: number;
  };
  /** Free hours a week. */
  free: number;
  /** The same, with a full-time week counted for someone out of work or too ill to work: those hours are no gain. Left out when equal to `free`. */
  freeAsIfWorking?: number;
  /** `mood`: left out while nobody knows. */
  health: { ill: boolean; mood?: LevelOf<'mood'> };
  /** 0 to 100, shown to the reader only as words. */
  levels: { family: number; friends: number; learning: number; safety: number };
  /** Everyone living who is part of this life: the partner, the children from the oldest to the youngest, the mother, the father. */
  people: Person[];
  /** They cannot pay for the usual wedding: if they marry, it is at the town hall. Left out in the 100 lives. */
  wedding?: 'townHall';
};

/** Where a sentence or a result comes from, for "where does this come from?". */
export type Ref = { number: LifeNumberId } | { indicator: string; level: 'romania' | 'bucharest' };

export const EVENT_KINDS = [
  'jobLost', 'jobFound', 'stillOut', 'partnerJobLost', 'partnerJobFound', 'partnerStillOut', 'partnerRetired', 'pensionFrozen', 'firstJob', 'retired', 'ill', 'stoppedWork', 'separated', 'metPartner', 'childBorn',
  'parentDied', 'parentsHome', 'partnerDied', 'childGrown', 'partnerIll', 'schoolStage', 'childStudies', 'childWorks', 'childLeaves', 'childAbroad', 'parentNeedsHelp', 'loanPaid', 'rentJump', 'sideClosed', 'debt', 'balance', 'moment', 'action', 'income', 'quiet',
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export type LifeEvent = {
  kind: EventKind;
  /** Which one, for kind 'moment'. */
  moment?: MomentId;
  /** One plain sentence to the reader ("You lose your job."). */
  text: string;
  /** Play pauses here. */
  turning: boolean;
  refs: Ref[];
  /** Whom the sentence is about, besides the reader. */
  who?: PersonId[];
  /**
   * For something luck decided: how likely it was, and what made it so. For work that was found or not found (`stillOut` too) it is the
   * chance of finding it within a year. For something that happened to two
   * at once: the chance of each when they are the same, else that it happens to both, as `who` says.
   */
  why?: Why;
};

/** One step from the usual chance to this person's: `times` it goes up (over 1) or down. */
export type WhyStep = { what: string; times: number; refs: Ref[]; /** 'you': an answer; 'life': what happened in this life; 'world': the year; 'choice': something they chose. */ from: 'you' | 'life' | 'world' | 'choice' };
/** Shares of 100 people a year: usual x every step = chance (unless the chance is held at 98 of 100, the most the model gives). `who`: whose usual rate it is, "people of 30 to 44". */
export type Why = { usual: number; who: string; refs: Ref[]; steps: WhyStep[]; chance: number };

/** A decision that this year asks for: the answers are those of the moment (moments/), less the ones in `not`. */
export type Ask = { key: AskKey; moment: MomentId; /** The child or the partner it is about. */ who?: PersonId; /** Answers that are not possible now, with the reason. */ not?: Partial<Record<string, string>> };
/** What became of a change that was chosen. */
export type Done = { id: ActionId; result: 'worked' | 'failed' | 'notPossible' };

/** One lived year: how it starts, and what happened on the way into it. */
export type YearRecord = {
  view: LifeView;
  /** Never empty from 2027 on: a year without news has one 'quiet' event; 'income' stands only beside other news. In 2026 only a parent who already needs help is told. */
  events: LifeEvent[];
  /** The money of the twelve months that led into this year; none in 2026. */
  flow?: Flow;
  /** What became of the change chosen the year before; with several, of the first one. */
  action?: Done;
  /** With several changes: what became of the others, in their order. */
  also?: Done[];
  /** What this year asks the reader to decide; left out when nothing does. */
  asks?: Ask[];
};

/** One of the written futures, or a world drawn for each life between them. */
export type WorldId = FutureId | 'drawn';

/** The city's numbers the model uses, 2026 to 2040 (15 values each), read from one future's indicators. */
export type CityWorld = {
  future: WorldId;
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
  /** Only in a drawn world: what its recessions do to rents (already in `rent`) and to the prices of homes, 0.9 for 10% less. */
  recessions?: { rents: number[]; homes: number[] };
};

export type LifeNumbers = Record<LifeNumberId, LifeNumber>;

/** Everything the model needs for one future. */
export type LifeContext = {
  numbers: LifeNumbers;
  dropped: ReadonlySet<ActionId>;
  /** The world of a written future. Where it is drawn, the average of the three by their likelihood: each life has its own (worlds.ts). */
  world: CityWorld;
  /** Only where the world is drawn: what it is drawn between. `likely` adds up to 1. */
  drawn?: { futures: Record<FutureId, CityWorld>; likely: Record<FutureId, number> };
};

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
  /** Whose news and objects these are. */
  future: FutureId;
  /** The future's colour, or 0 in a drawn world: see ui/tone.ts. */
  tone: 0 | 1 | 2 | 3;
  year: Year;
  view: LifeView;
  /** The same life without any changes, when it differs in home: drawn as a dashed outline. */
  without?: LifeView;
  /** The names the reader gave to the people close to them. */
  names?: Names;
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

/** What "And if?" can make happen, in the order in which it is offered: chance events in both directions. */
export const IF_EVENTS = ['loseJob', 'partnerLosesJob', 'ill', 'partnerIll', 'parentNeedsHelp', 'separate', 'meetPartner', 'partnerDies'] as const;
export type IfEvent = (typeof IF_EVENTS)[number];
/** It happens on the way into `year`. */
export type AndIf = { event: IfEvent; year: Year };

export type IfResult = {
  /**
   * Of 100 lives going on from now, those in which it could happen in that year, would not have happened by itself, and that went on into
   * it. Only these are counted below, so each of them is a life with it beside the same life without it.
   */
  lives: number;
  /** Why the others are not counted, the most frequent first: what stood in the way, or that it happens that year anyway. Adds up to 100 with `lives`. */
  left: { reason: string; count: number }[];
  /** For each matter, the middle life with it and without it, each year from the year asked to 2040, of the lives that still go on in both; null where it means nothing. */
  middle: Partial<Record<Matter, { year: Year; with: number | null; without: number | null }[]>>;
  /** Over what matters to this person, with it compared with without it, on average over the years from the year asked. Adds up to `lives`, not to 100. */
  tally: Tally;
  byMatter: Partial<Record<Matter, Tally>>;
  /** Average difference in what they own in 2040, in euros, over the lives that reach 2040 in both. */
  wealth: number;
  /**
   * The same, counted: of the `lives` that reach 2040 in both, in how many they own at least €1,000 more or less with it. `parted`: in
   * how many the couple separates and their home is sold only without it, a large difference in few lives.
   */
  owned: { lives: number; more: number; less: number; parted: number };
  /**
   * What followed in the lives with it: `count` of `lives`, a number of lives and never a percentage; for how things stand in 2040, `of`
   * the lives that reach it in both. `without`: in how many of the same lives it holds without the event, where that can be asked.
   */
  after: { text: string; count: number; of?: number; without?: number; refs: Ref[] }[];
};

/** One thing that happened, or how somebody stands in 2040, counted over the same 100 lives with the decision and without it. */
export type EachRow = { who: PersonId | 'you'; text: string; with: number; without: number; /** Of how many lives each, where not of all: a child has to be there in both. */ of: number; refs: Ref[] };
/** "100 lives each way": what a large decision changes for everyone close to the reader. It says what happened and never which way is right. */
export type EachWay = {
  action: ActionId;
  /** Lives that reach 2040 in both. */
  lives: number;
  /** The middle life in 2040: money left a month, and what they own. */
  middle: { left: [withIt: number, without: number]; owned: [withIt: number, without: number] };
  rows: EachRow[];
};
