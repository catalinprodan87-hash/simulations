import { CHANCES } from '../../src/life/factors';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, vi } from 'vitest';
import { loadLife, type LifeBundle } from '../../src/data/load';
import type { LifeNumber } from '../../src/data/schema';
import { CHILD_GROWN, STUDY_PAID_UNTIL } from '../../src/life/engine/state';
import type { Levels } from '../../src/life/odds';
import { factorOf } from '../../src/life/odds';
import type { LifeNumberId } from '../../src/life/numbers';
import type { LifeNumbers } from '../../src/life/types';
import { CLEAR_GAP } from '../../src/life/suggest';
import { About } from '../../src/ui/About';
import { COMPARED, PLAYED, REPORT_DATE } from '../../src/ui/lifeCompared';
import { makeData } from './makeData';

vi.mock('../../src/data/load', async (original) => ({
  ...(await original<typeof import('../../src/data/load')>()),
  loadLife: vi.fn(),
}));
const load = vi.mocked(loadLife);

/** The numbers the app really uses: the sentences that name one must name this one. */
const real = (JSON.parse(readFileSync('public/simulations/mankind-2040/life.json', 'utf8')) as { numbers: LifeNumber[] }).numbers;

const numbers: LifeNumber[] = [
  { id: 'pay.office', low: 700, mid: 1100, high: 1900, confidence: 'estimate', source: 's-life', note: 'n' },
  { id: 'jobLoss.base', low: 2, mid: 3.5, high: 5, confidence: 'speculative', assumption: 'a-life-loss', note: 'n' },
  { id: 'pay.womenGap', low: 2, mid: 4, high: 6, confidence: 'projection', source: 's-life', note: 'n' },
  { id: 'friends.start', low: 40, mid: 50, high: 60, confidence: 'speculative', assumption: 'a-life-loss', note: 'n' },
  { id: 'act.course.cost', low: 200, mid: 400, high: 800, confidence: 'estimate', source: 's-life', note: 'n' },
];
const bundle = { life: { numbers, droppedActions: [] } } as unknown as LifeBundle;

/** The simulation's data, with the life's own source and assumption added to its lists. */
function data() {
  const d = makeData();
  d.sources.push({ id: 's-life', title: 'Household budget survey', publisher: 'INS', year: 2025, url: 'https://example.org/ins' });
  d.assumptions.push({ id: 'a-life-loss', theme: 'life', futures: ['ai-boom', 'fractured', 'managed'], text: 'Job losses stay at the old rate', reasoning: 'No newer figure' });
  return d;
}

const setup = (address = '/') => {
  render(
    <MemoryRouter initialEntries={[address]}>
      <About id="mini" data={data()} />
    </MemoryRouter>,
  );
  return userEvent.setup();
};
const section = () => screen.getByRole('heading', { level: 2, name: 'How a life is calculated' }).closest('section')!;
const open = () => within(section()).getByRole('button', { name: 'Show the numbers behind a life' });

const group = (name: string) => within(section()).getByRole('heading', { level: 3, name }).parentElement!;
const fold = (name: string) => group(name).querySelector('details')!;
/** The real numbers of the app, behind the load. */
const realNumbers = () => load.mockResolvedValue({ life: { numbers: real, droppedActions: [] } } as unknown as LifeBundle);
const byId = (id: string) => real.find((x) => x.id === id)!;

beforeEach(() => {
  load.mockReset();
  load.mockResolvedValue(bundle);
});

describe('How a life is calculated', () => {
  it('says in plain words what is chosen, what is chance and how the lives are counted, as the model does it now', () => {
    setup();
    const text = section().textContent!;
    for (const said of [
      'You make the decisions: moving out of your parents’ home, changing job, buying or selling a home, moving to another neighbourhood, having a child, helping a parent, moving abroad and the other changes.',
      'Chance does the rest: losing a job and finding one, a long-lasting illness, meeting a partner, separating, what grown children do, a parent who comes to need help, and deaths around you.',
      'Rents, home prices, energy prices, the job market and travel times come from the city numbers of the world your life is in.',
      'The same choices can end differently.',
      'When studies end you look for your first job.',
      'The chance of finding work is different for a first job, in the first year after losing a job, and after a year without one.',
      'At the legal retirement age work ends. The first pension is a share of your last pay.',
      'in some years it is not raised',
      'Pay follows the city, changes with your age and moves up or down with your own luck each year. It grows most under 30 and hardly at all from 45.',
      'If you are single, you may meet someone and move in together. A new partner has the usual age for a partner of someone your age, and no children.',
      'When a couple separates, what they gained while living together is halved: savings, debts and what a shared home is worth after the loan. What each had before stays theirs.',
      'If you live with your parents, you pay one amount a month for your share of everything.',
      'You can move out to a rented flat when what comes in would cover it, and your savings with a year of what is left after rent cover the move. When you meet a partner, the two of you move into a rented flat if you pass the same test together; if not, your partner comes to live in your parents’ home.',
      'If you told us about your parents, live in their home, and none of them lives any more, you stay there and pay for it like an owner without a loan',
      'A partner who loses a job, or leaves one because you two move abroad or back, looks for another in the same way as you.',
      'If you move abroad, your household goes with you. Some adults have a job there from the start; the others look for one.',
      'Life abroad uses one average for western Europe.',
      'You choose one of six neighbourhoods, one in each sector: Aviației, Obor, Titan, Berceni, Rahova or Drumul Taberei. If you live elsewhere, you choose the one most like yours.',
      'What differs between them is the usual rent, the price of a flat and the average trip to work. The rent or loan payment you give replaces the usual one.',
      'The air is the city’s in all six, because a whole year of measurements was not found for each. Reputation, schools, noise and safety are not scored.',
      'Over the years all six follow the city’s change in rent, price and travel time: no source was found for differences between them.',
      'Whoever buys a home puts their savings into it and borrows only what is missing, as far as a bank lends it.',
      'Aviației’s rent and price are those of the usual flat advertised there, mostly a newer one.',
      'The trips to work are calculated from the public timetable and an assumed speed for cars, not taken from a survey. Where the jobs are is the main uncertainty.',
      'You can move to another of the six, unless you live abroad or with your parents.',
      'A tenant pays for the move, and the rent goes up or down in proportion to the usual rents of the two neighbourhoods. The move is not possible when your savings and a year of what the new rent leaves you do not cover it, or when a higher rent would leave you short.',
      'An owner sells the flat, pays off what is owed on it and buys one of the same size there. The costs of selling and of buying are paid out of the same money. What the sale leaves and your savings go into the new flat, and a loan covers only what is missing, as far as a bank lends it. When that is not enough, the move is not possible.',
      'These lives never move to another neighbourhood on their own: people do move within Bucharest, but where to is not published.',
      'Years worked abroad do not count as worked in Romania. Each country pays for the years worked there.',
      'The pension from Romania is the usual share of what your work pays here, and each year worked abroad takes off one year’s worth of the working years behind the average Romanian pension. Each year worked in western Europe adds a pension that is a set share of the pay there. A partner’s is worked out the same way.',
      'The pension from abroad is counted before tax and at today’s rules, and from Romania’s retirement age, although some countries pay later. The shares are in the numbers below.',
      'The figures on long-lasting illness are those of Romania’s cities, because Bucharest is not published alone. Under 45 they rest on few answers.',
      'In the 100 lives an illness raises the chance of dying, by the factors in the numbers below, under Deaths. The deaths at each age stay as published, so people without an illness die less often than the average. The factors come from studies in other countries; no Romanian study was found.',
      'If you study and live with your parents, they pay what you are short of each month, but not what you pay for a parent’s daily help.',
      'If you say you have a long-lasting illness, you start with it. If you would rather not say, you start without one, and an illness, also one that starts later, neither raises nor lowers your chance of dying.',
      '“Another gender” uses the average of women and men, because the statistics have no better number.',
      'You do not die in the life you play.',
      'They are you with other luck ahead: what has already shown itself in your life, such as what your small business brings in, is the same in all 100.',
      'These lives also make ordinary decisions, as often as people do, and can die. The app says how many did.',
      'Of the people without a home of their own who could pay for one, about half buy it in a year. Whoever has chosen to sell and rent stays a tenant, unless they choose to buy again.',
      'How often a couple in them has a child follows the woman’s age and the children the couple already has.',
      'with the change and without it, with the same luck',
      `A change is suggested only when it helps at least ${CLEAR_GAP} more of the 100 lives than it hurts. At most one of the up to three suggestions is a move to another neighbourhood, and between equal results the change that is larger on average comes first.`,
      'Next to a result the app says how much more or less you own in 2040 with the change: savings and what the home would sell for, less what is owed on it, on average over the lives that reach 2040. The costs of selling that home are not taken off.',
      'Of what is left each month, what you owe is paid back first. Then a part is saved and the rest counts as spent on other things.',
      'Paying off a loan turns money into a home, while only a part of the money left is saved. So with a dearer home on a larger loan you can own more by 2040 and still have less money every month.',
      'It is a possible life, not advice.',
      'Nothing you enter is sent anywhere, unless you pick a voice that works online to read your life aloud.',
    ])
      expect(text).toContain(said);
    expect(text).not.toContain('is your age and has no children');
    expect(text).not.toContain('Everyone starts without');
    expect(text).not.toContain('You start in Titan');
  });

  it('says what is followed for the people close to you, what is luck, what you decide and what is filled in', () => {
    setup();
    const n = (id: LifeNumberId) => real.find((x) => x.id === id)!;
    const mid = (id: LifeNumberId) => n(id).mid;

    expect(group('Your partner')).toHaveTextContent('Their gender and habits are not asked, so these rates are the average of women and men.');
    expect(group('Your partner')).toHaveTextContent('Whether your partner has a long-lasting illness today is asked, and you may skip it: they then start without one, and an illness, also a later one, does not change their chance of dying.');

    const children = group('Your children');
    expect(children).toHaveTextContent('From 19, chance decides whether they study and for how long, whether they have work, and when they move into a home of their own, go abroad or come back. You are not asked to decide any of it.');
    // About two thirds and one and a quarter of an adult's costs.
    expect(Math.abs(mid('grown.studyCost') / 100 - 2 / 3)).toBeLessThan(0.03);
    expect(mid('grown.studyCostAway')).toBe(125);
    expect(children).toHaveTextContent('about two thirds of an adult’s basic costs at home, and about one and a quarter after moving into a home of their own here');
    expect(n('grown.homeCost').low).toBeLessThan(0);
    expect(children).toHaveTextContent('With some, the household still pays a little more; with others it has more money than without them.');

    const parted = group('After a separation');
    expect(parted).toHaveTextContent(`In about ${mid('separation.childrenStayWoman')} of 100 separations the children live mostly with their mother.`);
    expect(parted).toHaveTextContent(`Maintenance is paid after about ${mid('separation.pays')} of 100 separations`);
    expect(parted).toHaveTextContent(`for children under ${CHILD_GROWN} and for those who study, until they turn ${STUDY_PAID_UNTIL} at the latest`);

    const saves = n('cost.savedShare');
    expect(section()).toHaveTextContent(`That part differs from life to life: ${saves.mid}% in the middle, nothing for one in ten and ${saves.high}% or more for one in ten.`);
    expect(saves.low).toBe(0);

    const care = group('Your parents, and care');
    expect(care).toHaveTextContent(`they then die about ${Math.round(mid('help.dies'))} times as often as others of their age`);
    expect(care).toHaveTextContent('If you choose neither, the app says so once and changes no number, because no figure was found for what follows.');
    expect(care).toHaveTextContent(`half of the people with a job give less than ${mid('act.care.hoursJob')} hours a week, and half of those without one less than ${mid('act.care.hoursNoJob')}.`);
    expect(care).toHaveTextContent('The hours are counted once, also when you help both parents.');
    expect(care).toHaveTextContent(`About ${mid('act.care.stopsWork')} of 100 people with a job stop working when the care starts, and look for work again only when it ends.`);
    expect(n('act.payCare.cost').low).toBe(0);
    expect(care).toHaveTextContent(`Paying costs about €${mid('act.payCare.cost')} a month in the middle for one parent in 2026`);
    expect(care).toHaveTextContent(`One in ten families pays nothing, and one in ten €${n('act.payCare.cost').high.toLocaleString('en-US')} or more.`);
    expect(care).toHaveTextContent('Care means more than its hours and its money, to your parent and to you, and that is not something the app can count.');
    expect(n('help.given').confidence).toBe('speculative');
    expect(care).toHaveTextContent(`about ${mid('help.given')} of 100 people whose parent comes to need help give it themselves; this share is an assumption.`);
    expect(care).toHaveTextContent('In the 100 ways your own life can go on from a year, a parent who is without help that year stays without it, unless you change that.');
    expect(care).toHaveTextContent(`In the 100 lives from 2026 that show where you stand in 2040, the share of ${mid('help.given')} counts for a parent who needs help in 2026 too.`);
    expect(care).toHaveTextContent('if your savings and a year of what is left each month do not cover a year of it, it does not begin and nothing is paid.');
    expect(section()).toHaveTextContent('On a year’s page the app takes 100 lives that go on from that year; on the page of 2040 it takes 100 lives that start as you were in 2026, without the changes you made since.');
    expect(section()).toHaveTextContent('The names and words you typed are left out even then.');

    const filled = group('What the app fills in about your people');
    expect(filled).toHaveTextContent(`the man about ${mid('partner.olderMan')} years older. With “another gender” it is the same age as yours.`);
    expect(filled).toHaveTextContent(`your mother is taken to be ${mid('parents.motherOlder')} years older than you and your father ${mid('parents.fatherOlder')}. If you would rather not say whether your parents are living, the app leaves them out.`);
    expect(filled).toHaveTextContent('Two things are not asked and are drawn by luck: whether a parent already needs help every day in 2026, and whether a child of 19 or over who lives with you studies or works.');
    expect(filled).toHaveTextContent('They change no number, and are gone when you close the page, unless you save this life on your device.');
  });

  it('says how the month is split, what a child costs by age, what a plan for saving does and what a new job gives', () => {
    setup();
    const n = (id: LifeNumberId) => real.find((x) => x.id === id)!;

    const money = group('Where the money goes');
    expect(money).toHaveTextContent('No published figure was found for hot water and cooking gas, so that part is our own estimate.');
    expect(n('bill.gas').confidence).toBe('speculative');
    expect(money).toHaveTextContent('leaves out what savings earn and what a debt costs in interest, the money that moves when a home is bought or sold, and what a separation takes.');

    const children = group('Your children');
    expect(children).toHaveTextContent('The share grows with age: it is smallest from 0 to 5, larger from 6 to 14 and largest from 15 to 18.');
    expect(n('cost.child0to5').mid).toBeLessThan(n('cost.child6to14').mid);
    expect(n('cost.child6to14').mid).toBeLessThan(n('cost.child15to18').mid);
    expect(children).toHaveTextContent('That share leaves out a bigger home, lost pay and a car.');
    expect(children).not.toHaveTextContent('A child under 19 adds a share of an adult’s basic costs, after the state child allowance, and takes hours');

    const plan = group('A plan for saving');
    for (const said of [
      'none, a quarter, half or three quarters',
      'The plan is your decision',
      'People keep only part of a plan',
      'A larger plan is never taken to make anyone save less',
      'These numbers are speculative. The studies behind them measured whether people reached a goal',
      'goes on things beyond the basic costs, which the game does not follow.',
    ])
      expect(plan).toHaveTextContent(said);
    expect(n('plan.kept').confidence).toBe('speculative');

    expect(group('Work, pay and pensions')).toHaveTextContent('many who move earn less than before');
    // “Many”: more than one in four move to less pay, as the low end of the number says.
    expect(n('act.raise.pay').low).toBeLessThan(0);
    expect(n('act.raise.pay').mid).toBeGreaterThan(0);
    expect(group('The 100 lives')).toHaveTextContent('keep the plan for saving that you have that year.');
  });

  it('says how your odds are made, what a skipped answer counts as, how a world is drawn, where the answers stay and what is weak', () => {
    setup();
    const mid = (id: LifeNumberId) => real.find((x) => x.id === id)!.mid;
    for (const [name, said] of [
      ['Your odds', 'starts from a published rate for people of your age, and of your gender where it is published'],
      ['Your odds', 'Nothing counts twice'],
      ['Your odds', 'Over everybody of an age and gender it still comes back to the published rate'],
      ['Your odds', 'Going together is not causing'],
      ['If you skip a question', 'the average of people like you, worked out from your other answers'],
      ['If you skip a question', 'Skipped debts: you start without any'],
      ['If you skip a question', 'Skipped help with money: nobody gives you any.'],
      ['A world for each life', 'starts as a mix of the three written futures'],
      ['A world for each life', 'can still have less unemployment than the written future it is near'],
      ['A world for each life', 'each of the 100 also goes on in a world of its own'],
      ['Family help and debts', 'they give what your savings do not cover'],
      ['Where your answers stay', 'Your answers are kept only if you save the life'],
      ['Where this is weak', 'is probably too small for women'],
      ['Where this is weak', 'one study from Switzerland'],
      ['Where this is weak', 'Debts and separation'],
      ['Where this is weak', 'nobody measures it for Romania'],
      ['Where this is weak', 'differ less in unemployment than Bucharest’s own past'],
      ['Where this is weak', 'come in a later release'],
    ])
      expect(group(name)).toHaveTextContent(said);
    expect(group('A world for each life')).toHaveTextContent(`A recession begins in about ${Math.round(mid('world.recessionRate'))} of 100 years, an energy crisis in about ${mid('world.energyRate')}.`);
    for (const jargon of [/relative risk/i, /log.odds/i, /martingale/i]) expect(document.body).not.toHaveTextContent(jargon);
  });

  it('shows an example of your odds worked out from the real numbers, each with its source', async () => {
    load.mockResolvedValue({ life: { numbers: real, droppedActions: [] } } as unknown as LifeBundle);
    const user = setup();
    const group = within(section()).getByRole('heading', { level: 3, name: 'Your odds' }).parentElement!;
    await user.click(within(group).getByRole('button', { name: 'Show an example with real numbers' }));
    const all = Object.fromEntries(real.map((n) => [n.id, n])) as LifeNumbers;
    const usual = all['illness.45to59'].mid;
    const in1000 = (known: Levels) => Math.round(usual * 10 * factorOf(all, 'ill', { age: 50, ...known }));
    await within(group).findByText(`Of 1,000 people of 45 to 59, ${Math.round(usual * 10)} fall ill for long in a year.`, { exact: false });
    expect(group).toHaveTextContent(`with at most ten classes: ${in1000({ education: 'low' })} in 1,000`);
    expect(group).toHaveTextContent(`who also smokes every day: ${in1000({ education: 'low', smoking: 'daily' })} in 1,000`);
    expect(group).toHaveTextContent(`with a university degree who never smoked: ${in1000({ education: 'high', smoking: 'never' })} in 1,000`);
    expect(within(group).getAllByRole('listitem')).toHaveLength(3);
  });

  it('says what “And if?” forces, which lives it counts, and that your own luck ahead is not shown', () => {
    setup();
    const andIf = within(section()).getByRole('heading', { level: 3, name: 'And if?' }).parentElement!;
    for (const said of [
      'makes it happen on the way into the year you picked, and compares each life with the same life without it.',
      'Only that one draw is changed. All other luck stays the same',
      'Only the lives in which it can happen are counted, without those in which it happens that year anyway.',
      'During a life it never shows what is coming in yours. On the 2040 page it can also show your own life with it. It never changes your life.',
    ])
      expect(andIf).toHaveTextContent(said);
  });

  it('says what a life leaves out, grouped, with the longer list behind a disclosure', async () => {
    const user = setup();
    const left = screen.getByRole('heading', { level: 2, name: 'What a life leaves out' }).closest('section')!;
    expect(within(left).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Left out on purpose', 'Money', 'Work', 'Home', 'Family and health', 'The city and the future',
      'What is not asked', 'Chances that are the same for everyone, though in life they differ',
    ]);
    expect(left).toHaveTextContent('Your ethnicity, religion and politics are not asked, and no chance differs by them.');
    expect(left).toHaveTextContent('Roma people in Romania meet higher risks and worse treatment than others. The game cannot show this.');
    expect(left).not.toHaveTextContent('Education, contacts');
    expect(left).not.toHaveTextContent('Your education, contacts');
    expect(left).not.toHaveTextContent('Mental health is not counted apart');
    // Each line stands folded under its own heading, and shows once its part is opened.
    expect(within(left).getByText('Where you work: the trip is the average from your neighbourhood.')).not.toBeVisible();
    for (const summary of left.querySelectorAll('.about__more > summary')) await user.click(summary);
    for (const line of [
      'Other neighbourhoods: there are six, and a home anywhere else is counted as in the one you choose.',
      'Where you work: the trip is the average from your neighbourhood.',
      'All long-lasting illnesses count alike, mild or severe.',
      'Moving abroad follows age only, not children, a home or a parent who needs help.',
      'Finding a partner follows age only, not gender or children at home.',
      'Separating is as likely with children as without, and after an illness.',
      'Starting a small business once you are retired: no figures were found. One that already runs goes on.',
      'What living on your own means to you, beyond money.',
      'How often the 100 lives move out of their parents’ home or buy a home does not follow age.',
      'Private work of every kind has the same basic chance of losing the job, apart from how much of it machines may do. Your schooling, contract and years in the job then move it.',
    ])
      expect(within(left).getByText(line)).toBeVisible();
    for (const line of [
      'A child’s death. It is rare, and it does not happen here.',
      'What happens to a parent whom nobody helps, and what brothers, sisters or your other parent do.',
      'What care costs you beyond free time and, for a few, the job: shorter hours, lower pay and your health.',
      'Money from the state for a relative who gives the care, such as the pay of a personal assistant.',
      'Money for a child who studies abroad.',
      'Your parents’ own money and home, and your partner’s money beyond pay and a pension.',
      'Mothers and fathers of the same age need help equally often, and daughters and sons give it equally often.',
    ])
      expect(within(left).getByText(line)).toBeVisible();
    // True before version 3 and not now.
    expect(left).not.toHaveTextContent('Children stop costing money');
    expect(left).not.toHaveTextContent('A partner’s own age');
    expect(left).not.toHaveTextContent('Care for ageing parents');
    // Both were true before version 2 and are not now.
    expect(left).not.toHaveTextContent('A long-lasting illness does not change the chance of dying');
    expect(left).not.toHaveTextContent('as if those years had been worked in Bucharest');
    expect(left).not.toHaveTextContent('every home is a flat in one example area');
    expect(within(left).getByText('Tax on a pension from abroad, and most workplace pensions there.')).toBeInTheDocument();
    expect(within(left).getByText('Help from family to buy a home, inheritance, and gifts other than help in a bad year.')).toBeVisible();
    const more = within(left).getByText('Costs and rents abroad stay as they are in 2026.');
    expect(more).not.toBeVisible();
    await user.click(within(left).getByText('More that is left out'));
    expect(more).toBeVisible();
  });

  it('compares the played people with published figures, also where they do not fit', async () => {
    const user = setup();
    await user.click(screen.getByText('The figures side by side'));
    const compared = screen.getByRole('heading', { level: 2, name: 'Compared with real figures' }).closest('section')!;
    expect(compared).toHaveTextContent(`${PLAYED} people who together resemble the adults of Bucharest and Ilfov`);
    expect(compared).toHaveTextContent(`Counted on ${REPORT_DATE}`);
    const rows = within(compared).getAllByRole('listitem');
    expect(rows).toHaveLength(COMPARED.length);
    COMPARED.forEach((c, i) => {
      expect(rows[i]).toHaveTextContent(c.what);
      expect(rows[i]).toHaveTextContent(`In the game: Nobody knows ${c.game[0]}, Boom ${c.game[1]}, Fractured ${c.game[2]}, Managed ${c.game[3]}`);
      expect(rows[i]).toHaveTextContent(`Known: ${c.known}`);
      expect(rows[i]).toHaveTextContent(c.verdict);
    });
  });

  it('shows one plain line for each topic and folds the rest', () => {
    setup();
    const folds = document.querySelectorAll<HTMLDetailsElement>('.about__more');
    expect(folds.length).toBeGreaterThan(30);
    for (const d of folds) expect(d.open, d.id).toBe(false);
    for (const heading of document.querySelectorAll('.about__group h3')) expect(heading.nextElementSibling!.textContent!.length, heading.textContent!).toBeLessThan(100);
    expect(fold('Your partner').querySelector('summary')).toHaveTextContent('More: Your partner');
  });

  it('opens the part that a link leads into, and puts the focus on it', async () => {
    const user = setup('/?part=partner');
    expect(fold('Your partner').open).toBe(true);
    expect(fold('Your children').open).toBe(false);
    expect(fold('Your partner').querySelector('summary')).toHaveFocus();
    await user.click(within(section()).getByRole('link', { name: 'weak' }));
    expect(fold('Where this is weak').open).toBe(true);
    expect(fold('Where this is weak').querySelector('summary')).toHaveFocus();
    await user.click(within(section()).getByRole('link', { name: 'left out on purpose' }));
    expect(screen.getByText(/^Suicide and harming yourself are never told/)).toBeVisible();
  });

  it('says how moments, memory, answers, left out topics, several changes and the 100 lives each way work', () => {
    setup();
    for (const [name, said] of [
      ['Moments and memory', 'Each of these changes at most once a year, by one step.'],
      ['Moments and memory', 'The share of people in each state stays the one in the numbers below'],
      ['Moments and memory', 'What you did not tell, and no moment has shown, is not known.'],
      ['Your answers', 'A year asks at most two things'],
      ['Your answers', 'none is marked as the right one'],
      ['Topics you can leave out', 'the results say what was left out'],
      ['Several changes in a year', 'with the money and the free hours that the earlier ones leave'],
      ['100 lives each way', 'Neither way is called better.'],
      ['Where this is weak', 'American studies'],
      ['Where this is weak', 'run by others, not by this app'],
      ['Where this is weak', 'home prices fell by about half after 2008, far more than here'],
      ['Your children', 'A teenager can have a baby.'],
    ])
      expect(group(name)).toHaveTextContent(said);
    expect(screen.getByText(/0800 500 333/)).toBeInTheDocument();
    expect(document.body).toHaveTextContent('grandchildren, except a baby that your teenage child has.');
    expect(document.body).not.toHaveTextContent('nothing about how they do there');
    expect(document.body).not.toHaveTextContent('big repairs or a wedding');
  });

  it('reads the numbers of the new parts from the app’s own, once they are opened', async () => {
    realNumbers();
    const user = setup();
    for (const name of ['A world for each life', 'Your answers', 'Where this is weak', 'Your children']) await user.click(fold(name).querySelector('summary')!);
    await within(section()).findByText(
      `home prices are about ${byId('world.recessionHomes').mid}% lower and rents about ${byId('world.recessionRents').mid}% lower at their lowest, about ${byId('world.recessionHomeYears').mid} years after it begins`,
      { exact: false },
    );
    const effects = real.filter((n) => /^odds\.[^.]+\.(care|for[A-Z])/.test(n.id));
    expect(effects.length).toBeGreaterThan(15);
    const small = effects.filter((n) => Math.abs(n.mid - 1) < 0.1001).length;
    expect(small / effects.length).toBeGreaterThan(0.5);
    expect(group('Your answers')).toHaveTextContent(`The numbers hold ${effects.length} effects of answers on a chance. ${small} of them change it by a tenth or less`);
    expect(group('Your answers')).toHaveTextContent(`The largest makes it ${Math.max(...effects.map((n) => n.mid))} times as likely.`);
    const said = /Of the (\d+) numbers about couples and about answers, (\d+) are speculative\./.exec(group('Where this is weak').textContent!)!;
    // "Most" of them, as the line beside it says.
    expect(Number(said[2]) / Number(said[1])).toBeGreaterThan(0.5);
    expect(byId('moment.teenParent').mid).toBe(0.42);
    expect(group('Your children')).toHaveTextContent('In a year this happens to about 1 in 250 young people of 15 to 19.');
  });

  it('loads the numbers only when the reader asks for them', async () => {
    const user = setup();
    expect(load).not.toHaveBeenCalled();
    expect(open()).toHaveAttribute('aria-expanded', 'false');
    await user.click(open());
    expect(load).toHaveBeenCalledWith('mini');
    expect(open()).toHaveAttribute('aria-expanded', 'true');
  });

  it('lists each number with value, range, label and where it comes from, grouped under readable headings', async () => {
    const user = setup();
    await user.click(open());
    const pay = (await within(section()).findByText('Pay (2)')).closest('details')!;
    expect([...section().querySelectorAll('.lifenum__group > summary')].map((s) => s.textContent)).toEqual([
      'Pay (2)',
      'Losing a job (1)',
      'Closeness to friends (1)',
      'What your own choices cost and change (1)',
    ]);
    await user.click(within(pay).getByText('Pay (2)'));
    const [office, gap] = within(pay).getAllByRole('listitem');
    expect(office).toHaveTextContent('Net full-time pay in Bucharest, office and administration');
    expect(office).toHaveTextContent('1,100 € a month');
    expect(office).toHaveTextContent('Range 700 to 1,900 € a month (how people differ)');
    expect(within(office).getByText('Estimate')).toBeInTheDocument();
    expect(within(office).getByRole('link', { name: /Household budget survey/ })).toHaveAttribute('href', 'https://example.org/ins');
    expect(gap).toHaveTextContent('Range 2 to 6% (how unsure the average is)');

    const friends = within(section()).getByText('Closeness to friends (1)').closest('details')!;
    expect(friends).toHaveTextContent('50 points out of 100');
    const loss = within(section()).getByText('Losing a job (1)').closest('details')!;
    expect(loss).toHaveTextContent('3.5% a year');
    expect(loss).toHaveTextContent('Assumption: Job losses stay at the old rate');
    expect(within(loss).getByText(/No newer figure/)).toBeInTheDocument();
  });

  it('puts the numbers of the neighbourhoods under readable headings', async () => {
    const number = (id: string): LifeNumber => ({ id: id as LifeNumber['id'], low: 1, mid: 2, high: 3, confidence: 'estimate', source: 's-life', note: 'n' });
    load.mockResolvedValue({ life: { numbers: ['pay.office', 'price.obor', 'commute.obor', 'rent.obor'].map(number), droppedActions: [] } } as unknown as LifeBundle);
    const user = setup();
    await user.click(open());
    await within(section()).findByText('Pay (1)');
    expect([...section().querySelectorAll('.lifenum__group > summary')].map((s) => s.textContent)).toEqual([
      'Pay (1)',
      'Rent (1)',
      'Price of a flat (1)',
      'Trip to work (1)',
    ]);
  });

  it('has every number of life.json, under a heading in words and in the order of the list', async () => {
    load.mockResolvedValue({ life: { numbers: real, droppedActions: [] } } as unknown as LifeBundle);
    const user = setup();
    await user.click(open());
    await within(section()).findByText(/^Pay \(\d+\)$/);
    const parts = [...new Set(real.map((n) => n.id.split('.')[0]))];
    const headings = [...section().querySelectorAll('.lifenum__group > summary')].map((s) => s.textContent!);
    expect(headings).toHaveLength(parts.length);
    // A group without a heading of its own shows the bare id and stands before all others.
    for (const h of headings) expect(h).toMatch(/^[A-Z]/);
    expect(headings[0]).toMatch(/^Pay /);
    for (const [part, heading] of [['partner', "A partner's age"], ['grown', 'Grown children'], ['help', 'Parents who need daily help']])
      expect(headings).toContain(`${heading} (${real.filter((n) => n.id.startsWith(`${part}.`)).length})`);
    expect(section().querySelectorAll('.lifenum__row')).toHaveLength(real.length);
  });

  it('splits the long lists of shares and odds under headings of their own', async () => {
    load.mockResolvedValue({ life: { numbers: real, droppedActions: [] } } as unknown as LifeBundle);
    const user = setup();
    await user.click(open());
    const odds = (await within(section()).findByText(/^How much likelier things are in each group \(\d+\)$/)).closest('details')!;
    expect([...odds.querySelectorAll('h4')].map((h) => h.textContent).slice(0, 6)).toEqual(['Losing the job', 'Finding work', 'A new long-lasting illness', 'Dying', 'Separating', 'Going on to study']);
    expect(odds.querySelectorAll('h4').length).toBe(Object.keys(CHANCES).length);
    const shares = within(section()).getByText(/^How many people are in each group \(\d+\)$/).closest('details')!;
    expect([...shares.querySelectorAll('h4')].map((h) => h.textContent).slice(0, 3)).toEqual(['Education', 'Contract', 'Smoking']);
    expect(shares.querySelectorAll('h4').length).toBeGreaterThan(10);
  });

  it('says plainly when the numbers cannot be loaded, and tries again when asked again', async () => {
    load.mockRejectedValueOnce(new Error('life.json missing for simulation "mini"'));
    const user = setup();
    await user.click(open());
    expect(await within(section()).findByRole('alert')).toHaveTextContent('The numbers are not available right now.');
    expect(section()).not.toHaveTextContent('life.json');
    await user.click(open());
    expect(within(section()).queryByRole('alert')).toBeNull();
    await user.click(open());
    expect(await within(section()).findByText('Pay (2)')).toBeInTheDocument();
  });

  it('keeps the sources and assumptions of the whole page working with the new ones in them', () => {
    setup();
    expect(screen.getByRole('list', { name: 'Also consulted', hidden: true })).toHaveTextContent('Household budget survey');
    expect(screen.getByText(/or by the numbers behind a calculated life/)).toBeInTheDocument();
    expect(screen.getByText('Job losses stay at the old rate')).toBeInTheDocument();
  });
});
