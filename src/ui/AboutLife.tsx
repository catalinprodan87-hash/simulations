/*
 * The three parts of How this works about the life game: how a life is calculated, what it leaves out, and how it compares.
 * Each topic is one plain line with the rest folded, so that the page can be read on a phone. `?part=<name>` opens one.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadLife } from '../data/load';
import type { LifeData, SimulationData } from '../data/schema';
import { HELP } from '../life/help';
import { PLACE_IDS, PLACE_NAMES, type LifeNumberId } from '../life/numbers';
import { chanceOf, type Levels } from '../life/odds';
import type { LifeNumbers as Numbers } from '../life/types';
import { LifeNumberRow } from './LifeNumberRow';
import { LifeNumbers } from './LifeNumbers';
import { shareWords, timesOf } from './life/whyWords';
import { COMPARED, PLAYED, REPORT_DATE } from './lifeCompared';

const NEIGHBOURHOODS = PLACE_IDS.map((p) => PLACE_NAMES[p]);
const SIX = `${NEIGHBOURHOODS.slice(0, -1).join(', ')} or ${NEIGHBOURHOODS.at(-1)}`;

type Figure = (id: string) => number;
type Figures = (all: LifeData['numbers'], n: Figure) => string[];

/** What the numbers say about the effect of answers: how many change a chance by a tenth or less, and the largest. */
const ofAnswers: Figures = (all) => {
  const effects = all.filter((x) => /^odds\.[^.]+\.(care|for[A-Z])/.test(x.id)).map((x) => x.mid);
  if (effects.length === 0) return [];
  const small = effects.filter((t) => Math.abs(t - 1) <= 0.1 + 1e-9).length;
  const none = effects.filter((t) => t === 1).length;
  const largest = effects.reduce((a, b) => (Math.abs(Math.log(b)) > Math.abs(Math.log(a)) ? b : a));
  return [`The numbers hold ${effects.length} effects of answers on a chance. ${small} of them change it by a tenth or less either way, and ${none} of those not at all. The largest makes it ${timesOf(largest)} times as likely.`];
};
const ofRecessions: Figures = (_, n) => [
  `A recession also moves rents and home prices. Compared with the same years without one, home prices are about ${n('world.recessionHomes')}% lower and rents about ${n('world.recessionRents')}% lower at their lowest, about ${n('world.recessionHomeYears')} years after it begins. Then the fall fades. These are averages of recessions in Europe.`,
];
const ofTeenParents: Figures = (_, n) => [`In a year this happens to about ${shareWords(n('moment.teenParent'))[0]} young people of 15 to 19.`];
/** About the two of a couple and about answers. */
const OF_COUPLES_AND_ANSWERS = /^(share\.(closeness|outside|care|for[A-Z])|ends\.(tense|break|outside)|odds\.(argue|mend|wantBreak|partnerMeets)\.|odds\.[^.]+\.for[A-Z]|odds\.separate\.(closeness|outside)|moment\.(someoneInterested|wed)|answer\.)/;
const ofWeakest: Figures = (all) => {
  const of = all.filter((x) => OF_COUPLES_AND_ANSWERS.test(x.id));
  const guessed = of.filter((x) => x.confidence === 'speculative').length;
  return of.length > 0 ? [`Of the ${of.length} numbers about couples and about answers, ${guessed} are speculative.`] : [];
};

type Topic = {
  title: string;
  /** What `?part=` opens it by. */
  part: string;
  /** One plain line that stands open. */
  short: string;
  lines: string[];
  /** Sentences whose numbers are read from life.json, when the topic is opened. */
  figures?: Figures;
};

const METHOD: Topic[] = [
  {
    title: 'Choices and chance',
    part: 'choices',
    short: 'You decide some things, and luck decides the rest.',
    lines: [
      'You make the decisions: moving out of your parents’ home, changing job, buying or selling a home, moving to another neighbourhood, having a child, helping a parent, moving abroad and the other changes.',
      'Chance does the rest: losing a job and finding one, a long-lasting illness, meeting a partner, separating, what grown children do, a parent who comes to need help, and deaths around you. How often follows published figures and stated assumptions. The same choices can end differently.',
      'Rents, home prices, energy prices, the job market and travel times come from the city numbers of the world your life is in.',
    ],
  },
  {
    title: 'Your odds',
    part: 'odds',
    short: 'Each chance starts from a usual rate and moves with what is known about you.',
    lines: [
      'Each chance starts from a published rate for people of your age, and of your gender where it is published, most often in Romania.',
      'What is known about you then moves it: your schooling, your health, your habits and more, each only for the chances a study links it to. After that come what this year brings, what has happened to you and what you chose.',
      'Nothing counts twice. Each number says what one answer adds when the others are already counted: people who smoke often had less schooling, and each of the two gets only its own part.',
      'Over everybody of an age and gender it still comes back to the published rate: where some are above it, others are below.',
      'Going together is not causing. Studies find that people with these answers meet a thing more or less often, not that changing the answer would change your chance by as much. What you begin during a life, such as exercise, counts only by what studies call its effect.',
    ],
  },
  {
    title: 'Moments and memory',
    part: 'moments',
    short: 'Things happen between you and the people close to you, and the life remembers them.',
    lines: [
      'It remembers how you two get on, whether one of you sees someone else, and whether you feel low. Of a child it remembers marks at school, skipping school, friends, bullying, drugs and how easily you two talk.',
      'Each of these changes at most once a year, by one step. Marks go from well to so-so to badly, never two steps at once.',
      'A step is more or less likely with the things a study links it to, such as money trouble for arguing. “Why?” names them.',
      'The share of people in each state stays the one in the numbers below: how often something begins is worked out from that share and from how fast it ends.',
      'What you did not tell, and no moment has shown, is not known. The game then goes by the chance that it is so among people like you, and does not claim to know. In the 100 lives it is drawn at once.',
    ],
  },
  {
    title: 'Your answers',
    part: 'answers',
    short: 'Some moments ask what you do. Most answers change the chances only a little.',
    figures: ofAnswers,
    lines: [
      'A year asks at most two things, by a fixed order of ours of how much hangs on them; a wedding always has its place. The rest comes as plain news and counts as not answered. Questions about how you two get on share one set of answers, so only one of them is asked.',
      'No answer is held back because it is unwise, and none is marked as the right one. Some answers cost free hours or money.',
      'Not answering counts as what people usually do. “Let it be” is an answer of its own. If someone else shows interest in you, not answering counts as keeping your distance.',
      'Married couples separate less often, and part of that is who marries. In the game this part counts from the year in which the two of you speak of getting married, whatever you answer. What marrying itself is taken to do counts once you marry, with an answer or without one.',
      'If you choose to marry before you two have spoken of it, only what marrying itself does counts until the year in which you would have.',
      'An effect of 1 means that none was found, not that there is none.',
    ],
  },
  {
    title: 'Topics you can leave out',
    part: 'leaving-out',
    short: 'Asked once, at the start.',
    lines: [
      'You can leave out another person beside a couple, feeling low for a long time, a child who is bullied, a child who uses drugs and a child who becomes a parent before 20.',
      'What you leave out never happens in the game, and the results say what was left out.',
    ],
  },
  {
    title: 'Several changes in a year',
    part: 'changes',
    short: 'You can choose more than one.',
    lines: [
      'They are done in the order you chose them, and each is judged with the money and the free hours that the earlier ones leave.',
      'Some cannot go together, such as two new jobs or two homes. The app then says which earlier change stands in the way.',
    ],
  },
  {
    title: '100 lives each way',
    part: 'each-way',
    short: 'A count of what happened, not advice.',
    lines: [
      'Before a large change, such as separating, a child, marrying or a move, you can see 100 lives with it and the same 100 without it.',
      'For each person it counts what became of them, in the lives that reach 2040 both ways. Neither way is called better.',
    ],
  },
  {
    title: 'If you skip a question',
    part: 'skipped',
    short: 'The game then uses an average, or leaves the thing out.',
    lines: [
      'The game then uses the average of people like you, worked out from your other answers.',
      'Some things differ. Skipped debts: you start without any, and your chances still use the average. Skipped help with money: nobody gives you any.',
      'A skipped illness, yours or your partner’s: the life starts without one. Skipped parents: the game leaves them out.',
    ],
  },
  {
    title: 'A world for each life',
    part: 'world',
    short: 'Unless you pick a written future, each life gets a world of its own.',
    figures: ofRecessions,
    lines: [
      'Unless you pick a written future, the world is drawn for your life. It starts as a mix of the three written futures, by how likely each one is. One of them, never told, is where this world is heading. Each year the mix moves, mostly by chance and a little towards it.',
      // world.recessionRate and world.energyRate; a test holds them to the numbers.
      'A recession or an energy crisis can begin in any year, as often as in Europe’s past. A recession begins in about 10 of 100 years, an energy crisis in about 8.',
      'By 2040 most drawn worlds have come close to one of the written futures, but not all: the worlds are set to lie about as far apart as past forecasts were wrong.',
      'What crises do on average is taken off, so that over many worlds the average stays that of the three futures. So a world with a recession can still have less unemployment than the written future it is near.',
      'Where the world is drawn, each of the 100 also goes on in a world of its own, which is yours up to the year they start from.',
    ],
  },
  {
    title: 'Family help and debts',
    part: 'help',
    short: 'Help you told us about, and debts you already have.',
    lines: [
      'If you say family or friends could help with money in a bad year, they give what your savings do not cover, up to an amount a year. It differs from life to life and shows only once you need that much.',
      'Debts besides a home loan that you told us are yours from the start, and are paid back before anything is saved.',
    ],
  },
  {
    title: 'Work, pay and pensions',
    part: 'work',
    short: 'Finding work, pay by age, a better-paid job and the pension.',
    lines: [
      'When studies end you look for your first job. The chance of finding work is different for a first job, in the first year after losing a job, and after a year without one.',
      'Pay follows the city, changes with your age and moves up or down with your own luck each year. It grows most under 30 and hardly at all from 45.',
      'If you look for a better-paid job, only some who look find one within a year. In the middle the new job pays a little more than the old one would have, and many who move earn less than before. Hours can change, and in the first year with a new employer the job is lost more often. The shares are in the numbers below.',
      'At the legal retirement age work ends. The first pension is a share of your last pay. After that it follows part of the growth in pay, and in some years it is not raised.',
    ],
  },
  {
    title: 'Pensions after work abroad',
    part: 'pensions-abroad',
    short: 'Each country pays for the years worked there.',
    lines: [
      'Years worked abroad do not count as worked in Romania. Each country pays for the years worked there.',
      'The pension from Romania is the usual share of what your work pays here, and each year worked abroad takes off one year’s worth of the working years behind the average Romanian pension. Each year worked in western Europe adds a pension that is a set share of the pay there. A partner’s is worked out the same way.',
      'The pension from abroad is counted before tax and at today’s rules, and from Romania’s retirement age, although some countries pay later. The shares are in the numbers below.',
    ],
  },
  {
    title: 'Where the money goes',
    part: 'money',
    short: 'Basic costs are split into food, energy and the rest.',
    lines: [
      'The basic costs of the adults are split into food, things for the home and hygiene, services such as public transport, phone and internet, clothes, health, culture and holidays, and the charges of the building. The split is that of a basket of what a decent life costs one adult.',
      'The energy bill is split into heating, electricity, and hot water with cooking gas, as for a two-room flat on district heating. No published figure was found for hot water and cooking gas, so that part is our own estimate.',
      'Everyone has the same split. Abroad the shares of Bucharest are used. If you live with your parents, one amount covers everything and is not split. The shares are in the numbers below.',
      'The yearly table of where the money went leaves out what savings earn and what a debt costs in interest, the money that moves when a home is bought or sold, and what a separation takes. So your savings can change by more or less than the table shows.',
    ],
  },
  {
    title: 'A plan for saving',
    part: 'saving',
    short: 'You can plan to save part of what is left. People keep only some of a plan.',
    lines: [
      'You can plan to save none, a quarter, half or three quarters of what is left each month after basic costs and after paying back a debt. The plan is your decision and holds until you change it. Without one you save what you usually save.',
      'People keep only part of a plan, and how much differs from life to life. A larger plan is never taken to make anyone save less: whoever usually saves more than they would keep of the plan goes on saving that. A plan to save no more than usual is kept.',
      'These numbers are speculative. The studies behind them measured whether people reached a goal, not what share of a plan they saved, and none followed people in Romania.',
      'Money that is not saved goes on things beyond the basic costs, which the game does not follow.',
    ],
  },
  {
    title: 'Where you live',
    part: 'home',
    short: 'Six neighbourhoods, which differ in rent, price and the trip to work.',
    lines: [
      `You choose one of six neighbourhoods, one in each sector: ${SIX}. If you live elsewhere, you choose the one most like yours.`,
      'What differs between them is the usual rent, the price of a flat and the average trip to work. The rent or loan payment you give replaces the usual one.',
      'The air is the city’s in all six, because a whole year of measurements was not found for each. Reputation, schools, noise and safety are not scored.',
      'Over the years all six follow the city’s change in rent, price and travel time: no source was found for differences between them.',
      'Whoever buys a home puts their savings into it and borrows only what is missing, as far as a bank lends it.',
      'Aviației’s rent and price are those of the usual flat advertised there, mostly a newer one.',
      'The trips to work are calculated from the public timetable and an assumed speed for cars, not taken from a survey. Where the jobs are is the main uncertainty.',
    ],
  },
  {
    title: 'Moving to another neighbourhood',
    part: 'moving',
    short: 'Tenants and owners can move, if the money covers it.',
    lines: [
      'You can move to another of the six, unless you live abroad or with your parents.',
      'A tenant pays for the move, and the rent goes up or down in proportion to the usual rents of the two neighbourhoods. The move is not possible when your savings and a year of what the new rent leaves you do not cover it, or when a higher rent would leave you short.',
      'An owner sells the flat, pays off what is owed on it and buys one of the same size there. The costs of selling and of buying are paid out of the same money. What the sale leaves and your savings go into the new flat, and a loan covers only what is missing, as far as a bank lends it. When that is not enough, the move is not possible.',
    ],
  },
  {
    title: 'Who you live with',
    part: 'household',
    short: 'A partner, a separation, your parents’ home or a move abroad.',
    lines: [
      'If you are single, you may meet someone and move in together. A new partner has the usual age for a partner of someone your age, and no children.',
      'When a couple separates, what they gained while living together is halved: savings, debts and what a shared home is worth after the loan. What each had before stays theirs.',
      'If you live with your parents, you pay one amount a month for your share of everything. If you study and live with your parents, they pay what you are short of each month, but not what you pay for a parent’s daily help. You can move out to a rented flat when what comes in would cover it, and your savings with a year of what is left after rent cover the move. When you meet a partner, the two of you move into a rented flat if you pass the same test together; if not, your partner comes to live in your parents’ home.',
      'If you told us about your parents, live in their home, and none of them lives any more, you stay there and pay for it like an owner without a loan: basic costs, energy and running costs. It is not counted as your own, because inheritance is left out.',
      'If you move abroad, your household goes with you. Some adults have a job there from the start; the others look for one. Life abroad uses one average for western Europe.',
    ],
  },
  {
    title: 'Your partner',
    part: 'partner',
    short: 'Your partner’s work, pay and health are followed too.',
    lines: [
      'The app follows your partner’s age, work, pay, pension and health. Losing a job, finding one, a long-lasting illness and death come by chance, and how often follows their age.',
      'A partner who loses a job, or leaves one because you two move abroad or back, looks for another in the same way as you. One who has no income of their own in 2026 does not look for work.',
      'Their gender and habits are not asked, so these rates are the average of women and men. Their schooling and contract move them, where you gave them.',
      'Whether your partner has a long-lasting illness today is asked, and you may skip it: they then start without one, and an illness, also a later one, does not change their chance of dying. If you answer, the answer raises or lowers that chance. An illness can lower their pay or end their work.',
    ],
  },
  {
    title: 'Your children',
    part: 'children',
    short: 'What they cost, and what they do when grown.',
    figures: ofTeenParents,
    lines: [
      'A child under 19 adds a share of an adult’s basic costs, after the state child allowance. The share grows with age: it is smallest from 0 to 5, larger from 6 to 14 and largest from 15 to 18. School costs count in full; private lessons, clubs, clothes, culture and holidays count half.',
      'That share leaves out a bigger home, lost pay and a car. A larger flat for a family shows in the usual rent and in the price of a flat bought then, and a birth during the life changes the parents’ pay. A car is not counted anywhere.',
      'A child takes hours of care until 18. The app says when a child reaches the age of kindergarten, school and high school. How they do there comes as moments (see Moments and memory).',
      'A teenager can have a baby. It lives with you if you choose to help, with its costs and care, until the young parent leaves; otherwise the young parents and the other family look after it. The other parent’s side is not followed.',
      'From 19, chance decides whether they study and for how long, whether they have work, and when they move into a home of their own, go abroad or come back. You are not asked to decide any of it.',
      'A child who studies costs you about two thirds of an adult’s basic costs at home, and about one and a quarter after moving into a home of their own here. That is what is left after scholarships and their own pay.',
      'A child who works and lives with you pays a part of the costs. With some, the household still pays a little more; with others it has more money than without them. A child at home who neither studies nor works costs as much as a second adult. One with a home of their own who does not study costs nothing.',
    ],
  },
  {
    title: 'After a separation',
    part: 'separation',
    short: 'Who the children live with, and maintenance.',
    lines: [
      'In about 80 of 100 separations the children live mostly with their mother. A student who has already moved out is counted with one of the parents in the same way.',
      'Maintenance is paid after about 20 of 100 separations, because most single parents in Romania say they get none. It is a share of the pay of the parent who lives apart, for children under 19 and for those who study, until they turn 26 at the latest.',
    ],
  },
  {
    title: 'Your parents, and care',
    part: 'care',
    short: 'Parents grow older and may come to need daily help.',
    lines: [
      'Your parents get older with you, and their chance of dying follows their age. They may come to need help every day with eating, getting up, dressing, using the toilet or washing. Once that begins it stays, and they then die about 3 times as often as others of their age.',
      'What you do then is only for you to decide: help them yourself every week, or pay for daily help. If you choose neither, the app says so once and changes no number, because no figure was found for what follows.',
      'Helping takes free time: half of the people with a job give less than 9 hours a week, and half of those without one less than 19. Which place you have among them is luck, and shows once you begin. The hours are counted once, also when you help both parents. About 3 of 100 people with a job stop working when the care starts, and look for work again only when it ends.',
      'Paying costs about €450 a month in the middle for one parent in 2026, after the parent’s own pension and money from the state. One in ten families pays nothing, and one in ten €1,000 or more. All of it is counted as your bill, and it follows pay in the city. What it costs you shows once it begins; if your savings and a year of what is left each month do not cover a year of it, it does not begin and nothing is paid.',
      'Either one goes on for as long as that parent lives, and you can change from one to the other in any year. Moving abroad ends the help you give yourself. Paid help ends when your savings and a year of what is left each month no longer cover another year of it.',
      'Care means more than its hours and its money, to your parent and to you, and that is not something the app can count. In the numbers it changes neither how long your parent lives, nor your health, nor how close you are.',
      'In the 100 lives, about 40 of 100 people whose parent comes to need help give it themselves; this share is an assumption. None of them pays for it, because no figure says how often people do. In the 100 ways your own life can go on from a year, a parent who is without help that year stays without it, unless you change that. In the 100 lives from 2026 that show where you stand in 2040, the share of 40 counts for a parent who needs help in 2026 too.',
    ],
  },
  {
    title: 'What the app fills in about your people',
    part: 'filled-in',
    short: 'Used where you do not know or do not say.',
    lines: [
      'If you don’t know your partner’s age, the usual difference is used: the man about 3 years older. With “another gender” it is the same age as yours.',
      'If you don’t know the age of a parent, your mother is taken to be 26 years older than you and your father 29. If you would rather not say whether your parents are living, the app leaves them out.',
      'Two things are not asked and are drawn by luck: whether a parent already needs help every day in 2026, and whether a child of 19 or over who lives with you studies or works.',
      'The questions never ask for a name. You can add names under “Your people”. They change no number, and are gone when you close the page, unless you save this life on your device.',
    ],
  },
  {
    title: 'And if?',
    part: 'and-if',
    short: 'Make one thing happen in 100 lives and see what changes.',
    lines: [
      'You pick one thing that chance can bring, and a year. On a year’s page the app takes 100 lives that go on from that year; on the page of 2040 it takes 100 lives that start as you were in 2026, without the changes you made since. It makes it happen on the way into the year you picked, and compares each life with the same life without it.',
      'Only that one draw is changed. All other luck stays the same, so what differs afterwards follows from it.',
      // The same figure as FEW_LIVES on that page.
      'Only the lives in which it can happen are counted, without those in which it happens that year anyway. The app says how many they are and why the others are left out. With fewer than 20 it does not say how many are better or worse. What holds in 2040 is counted over the lives that reach that year.',
      'During a life it never shows what is coming in yours. On the 2040 page it can also show your own life with it. It never changes your life.',
    ],
  },
  {
    title: 'Health and you',
    part: 'health',
    short: 'How an illness is counted.',
    lines: [
      'If you say you have a long-lasting illness, you start with it. If you would rather not say, you start without one, and an illness, also one that starts later, neither raises nor lowers your chance of dying.',
      'The figures on long-lasting illness are those of Romania’s cities, because Bucharest is not published alone. Under 45 they rest on few answers.',
      'In the 100 lives an illness raises the chance of dying, by the factors in the numbers below, under Deaths. The deaths at each age stay as published, so people without an illness die less often than the average. The factors come from studies in other countries; no Romanian study was found.',
      '“Another gender” uses the average of women and men, because the statistics have no better number.',
      'You do not die in the life you play.',
    ],
  },
  {
    title: 'The 100 lives',
    part: 'lives',
    short: 'Your life played 100 times with other luck. It is not advice.',
    lines: [
      'To show where you stand, the app plays 100 lives with your answers. To test a change, it takes your life as it is that year and plays 100 ways it can go on, with the change and without it, with the same luck.',
      'They are you with other luck ahead: what has already shown itself in your life, such as what your small business brings in, is the same in all 100.',
      'These lives also make ordinary decisions, as often as people do, and can die. The app says how many did.',
      'The 100 lives that go on from a year keep the plan for saving that you have that year. Those that start from 2026 to show where you stand in 2040 have no plan of yours, as they have none of your changes.',
      'Of the people without a home of their own who could pay for one, about half buy it in a year. Whoever has chosen to sell and rent stays a tenant, unless they choose to buy again.',
      'How often a couple in them has a child follows the woman’s age and the children the couple already has.',
      'These lives never move to another neighbourhood on their own: people do move within Bucharest, but where to is not published.',
      // The same figure as CLEAR_GAP in the suggestions; a test holds the two together.
      'A change is suggested only when it helps at least 5 more of the 100 lives than it hurts. At most one of the up to three suggestions is a move to another neighbourhood, and between equal results the change that is larger on average comes first. You can still choose any other.',
      'Next to a result the app says how much more or less you own in 2040 with the change: savings and what the home would sell for, less what is owed on it, on average over the lives that reach 2040. The costs of selling that home are not taken off.',
      'Of what is left each month, what you owe is paid back first. Then a part is saved and the rest counts as spent on other things. That part differs from life to life: 6% in the middle, nothing for one in ten and 22% or more for one in ten.',
      'Paying off a loan turns money into a home, while only a part of the money left is saved. So with a dearer home on a larger loan you can own more by 2040 and still have less money every month.',
      'It is a possible life, not advice.',
    ],
  },
  {
    title: 'Where your answers stay',
    part: 'privacy',
    short: 'On your own device.',
    lines: [
      'Your life is worked out on your own device. Your answers are kept only if you save the life, and then in this browser, with your health and family if you gave them. Anyone using this browser can open it.',
      'Nothing you enter is sent anywhere, unless you pick a voice that works online to read your life aloud. The names and words you typed are left out even then.',
    ],
  },
  {
    title: 'Where this is weak',
    part: 'weakest',
    short: 'Several numbers rest on little evidence.',
    figures: ofWeakest,
    lines: [
      'The gap in length of life by schooling is probably too small for women, and for men with high school. Romania’s own figures on it are weak.',
      'How school goes, and what it does to going on to study, rests partly on one study from Switzerland: no Romanian figure by marks was found. The share of children who go on to study is our own estimate for Bucharest.',
      'Debts and separation: how much debts raise the chance of parting rests on a few studies from other countries, and how much of it is cause is not known. An illness does not move it at all, though a study from Finland finds it does.',
      'What family and friends give in a bad year is our own estimate: nobody measures it for Romania.',
      'Drawn worlds differ less in unemployment than Bucharest’s own past did.',
      'In a drawn world every recession has the same size, and rents and home prices fall after it as they did on average in Europe. In Romania home prices fell by about half after 2008, far more than here.',
      'Some shares are far from real ones: in the game more of those out of work have a job a year later, and fewer owe money than are behind with bills in Romania.',
      'Most numbers about couples and about what answers change are speculative: few studies follow people before and after, and hardly any are Romanian.',
      'How often someone meets someone else rests mostly on American studies. No yearly figure was found for Romania.',
      'The help lines named in the game are run by others, not by this app. Their numbers and hours can change.',
      'An epidemic, an earthquake and war closer to home are not in the game. They come in a later release.',
    ],
  },
];

/** The main things, one line each. From the list in the balance report. */
const LEFT_OUT: Topic[] = [
  {
    title: 'Left out on purpose',
    part: 'on-purpose',
    short: 'Some things are never played.',
    lines: [
      'Suicide and harming yourself are never told, and no method or detail of drugs.',
      `Violence is not played. If someone at home is hurt or threatened: ${HELP.violence.name}, ${HELP.violence.number}. ${HELP.violence.what} ${HELP.violence.hours}.`,
      'What your partner does with someone else is found out at once: how often it stays hidden is not known well enough to play.',
      'Of a child, nobody’s gender is assumed, and nothing about sex is told beyond that a teenager is going to be a parent.',
    ],
  },
  {
    title: 'Money',
    part: 'left-money',
    short: 'Gifts, inheritance, large costs and some state help.',
    lines: [
      'Help from family to buy a home, inheritance, and gifts other than help in a bad year.',
      'Large costs such as a car or big repairs.',
      'State help other than unemployment benefit, pensions and the child allowance.',
      'What happens after unpaid bills: nobody loses their home or energy supply.',
    ],
  },
  {
    title: 'Work',
    part: 'left-work',
    short: 'Part-time work, second jobs, going back to study and more.',
    lines: [
      'Giving up looking for work, so somewhat more people find a job than in real life.',
      'Part-time work, second jobs, work past retirement age and going back to study.',
      'Starting a small business once you are retired: no figures were found. One that already runs goes on.',
    ],
  },
  {
    title: 'Home',
    part: 'left-home',
    short: 'Other neighbourhoods, where you work, space and light.',
    lines: [
      'Other neighbourhoods: there are six, and a home anywhere else is counted as in the one you choose.',
      'Where you work: the trip is the average from your neighbourhood.',
      'The space, light and street you lose in a smaller or cheaper flat.',
      'What living on your own means to you, beyond money.',
    ],
  },
  {
    title: 'Family and health',
    part: 'left-family',
    short: 'A child’s death, most of what relatives do, getting better.',
    lines: [
      'A child’s death. It is rare, and it does not happen here.',
      'What happens to a parent whom nobody helps, and what brothers, sisters or your other parent do.',
      'What care costs you beyond free time and, for a few, the job: shorter hours, lower pay and your health.',
      'Money from the state for a relative who gives the care, such as the pay of a personal assistant.',
      'Money for a child who studies abroad.',
      'Your partner’s parents, children a new partner may have, and grandchildren, except a baby that your teenage child has.',
      'Your parents’ own money and home, and your partner’s money beyond pay and a pension.',
      'Getting better: a long-lasting illness stays. Its treatment costs nothing here.',
      'What a child means to you, beyond money, hours and a small change in closeness.',
    ],
  },
  {
    title: 'The city and the future',
    part: 'left-city',
    short: 'City news does not reach your own life.',
    lines: [
      'City news, such as a flood or a strike, does not strike your own life. Only yearly figures do.',
    ],
  },
  {
    title: 'What is not asked',
    part: 'not-asked',
    short: 'Ethnicity, religion, politics, contacts and character.',
    lines: [
      'Your ethnicity, religion and politics are not asked, and no chance differs by them. In life they can matter much.',
      'For example, Roma people in Romania meet higher risks and worse treatment than others. The game cannot show this.',
      'Your contacts and character are not asked either, and discrimination of any kind is not counted.',
    ],
  },
  {
    title: 'Chances that are the same for everyone, though in life they differ',
    part: 'same-for-all',
    short: 'Illness, moving abroad, meeting a partner and more.',
    lines: [
      'All long-lasting illnesses count alike, mild or severe.',
      'Moving abroad follows age only, not children, a home or a parent who needs help.',
      'Finding a partner follows age only, not gender or children at home.',
      'Separating is as likely with children as without, and after an illness.',
      'What the parents earn does not move whether children study, work or leave home.',
      'Mothers and fathers of the same age need help equally often, and daughters and sons give it equally often.',
      'How often the 100 lives move out of their parents’ home or buy a home does not follow age.',
      'Private work of every kind has the same basic chance of losing the job, apart from how much of it machines may do. Your schooling, contract and years in the job then move it.',
    ],
  },
];

const MORE_LEFT_OUT = [
  'Changes in taxes, pension rules or benefits decided after 2026.',
  'Money left over is spent or saved, never kept for one large purchase.',
  'People with less money spend a larger part of it on food; everyone has the same split.',
  'A second child costing a little less than the first: each child costs the same share for their age.',
  'Money from selling a home shows in savings, not in the money left each month.',
  'A child who studies costs the same whatever you earn, also when you are short of money.',
  'Studies begin at 19 or not at all.',
  'Money you give a grown child who has a home of their own and does not study, also when they have no work: no figure says who pays for them.',
  'Maintenance you get today counts as part of your income, so it does not end when the child grows up. Children who live with their other parent today, and maintenance you pay for them, are not asked about.',
  'A pension from a partner or a parent who died.',
  'Care ends a job as often when it takes one hour a week as when it takes thirty.',
  'Of mental health only feeling low is followed. It moves the chance of a long-lasting illness and of a couple arguing.',
  'Costs and rents abroad stay as they are in 2026.',
  'Tax on a pension from abroad, and most workplace pensions there.',
  'The three futures change little about life abroad, apart from losing and finding work.',
];

const Lines = ({ lines }: { lines: string[] }) => (
  <>
    {lines.map((line) => (
      <p key={line}>{line}</p>
    ))}
  </>
);

/** The sentences of a topic that name numbers; the numbers are fetched only for a topic that is open. */
function FromNumbers({ id, figures }: { id: string; figures: Figures }) {
  const [life, setLife] = useState<LifeData>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loadLife(id).then(
      (bundle) => live && setLife(bundle.life),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [id]);
  if (failed) return <p role="alert">The numbers are not available right now.</p>;
  if (!life) return <p className="explore__status">Loading the numbers…</p>;
  const n: Figure = (number) => life.numbers.find((x) => x.id === number)?.mid ?? NaN;
  const lines = figures(life.numbers, n).filter((line) => !line.includes('NaN'));
  return <Lines lines={lines} />;
}

/** A fold that `?part=<name>` opens, scrolls to and focuses, so that a link can lead into it. */
function Fold({ part, title, name, children }: { part: string; title: ReactNode; /** For a screen reader, behind the title. */ name?: string; children: (open: boolean) => ReactNode }) {
  const [params] = useSearchParams();
  const wanted = params.get('part') === part;
  const [open, setOpen] = useState(wanted);
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!wanted) return;
    setOpen(true);
    summary.current?.scrollIntoView?.();
    summary.current?.focus({ preventScroll: true });
  }, [wanted]);
  return (
    <details className="about__more" id={`about-part-${part}`} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary ref={summary}>
        {title}
        {name && <span className="visually-hidden">: {name}</span>}
      </summary>
      {children(open)}
    </details>
  );
}

function Topics({ id, topics, extra }: { id: string; topics: Topic[]; extra?: (title: string) => ReactNode }) {
  return topics.map(({ title, part, short, lines, figures }) => (
    <div key={part} className="about__group">
      <h3>{title}</h3>
      <p>{short}</p>
      <Fold part={part} title="More" name={title}>
        {(open) => (
          <>
            <Lines lines={lines} />
            {figures && open && <FromNumbers id={id} figures={figures} />}
            {extra?.(title)}
          </>
        )}
      </Fold>
    </div>
  ));
}

/** The person of the example: an age and two answers. No gender, so the published rate is the number itself. */
const AGE = 50;
const EXAMPLE_IDS: LifeNumberId[] = ['illness.45to59', 'odds.ill.education.low', 'odds.ill.smoking.daily'];

/** "Your odds" with real numbers, worked out as a life works them out. The numbers are fetched only when the reader asks. */
function OddsExample({ id, data }: { id: string; data: SimulationData }) {
  const [life, setLife] = useState<LifeData>();
  const [failed, setFailed] = useState(false);
  const show = () => {
    setFailed(false);
    loadLife(id).then(
      (bundle) => setLife(bundle.life),
      () => setFailed(true),
    );
  };
  if (!life)
    return (
      <>
        <button type="button" className="lifenum__btn" onClick={show}>
          Show an example with real numbers
        </button>
        {failed && <p role="alert">The numbers are not available right now.</p>}
      </>
    );
  const numbers = Object.fromEntries(life.numbers.map((n) => [n.id, n])) as Numbers;
  const used = EXAMPLE_IDS.map((x) => life.numbers.find((n) => n.id === x));
  if (used.some((n) => !n)) return <p role="alert">The numbers are not available right now.</p>;
  const usual = numbers['illness.45to59'].mid / 100;
  const in1000 = (known: Levels) => Math.round(1000 * chanceOf(numbers, 'ill', { age: AGE, ...known }, usual));
  return (
    <>
      <p>
        Of 1,000 people of 45 to 59, {Math.round(1000 * usual)} fall ill for long in a year. For someone of {AGE} with at most ten classes:{' '}
        {in1000({ education: 'low' })} in 1,000. For one who also smokes every day: {in1000({ education: 'low', smoking: 'daily' })} in 1,000. For
        someone with a university degree who never smoked: {in1000({ education: 'high', smoking: 'never' })} in 1,000.
      </p>
      <p>
        Gender and the other answers are left out here, so they count as the average. How many people are in each group also goes into the
        result. The published rate and two of the numbers used:
      </p>
      <ul className="lifenum__list" role="list">
        {used.map((n) => (
          <LifeNumberRow key={n!.id} data={data} n={n!} />
        ))}
      </ul>
    </>
  );
}

export function AboutLife({ id, data }: { id: string; data: SimulationData }) {
  const names = data.manifest.futures;
  const nameOf = (future: string) => names.find((f) => f.id === future)?.shortTitle ?? future;
  return (
    <>
      <section className="about__section" aria-labelledby="about-life">
        <h2 id="about-life">How a life is calculated</h2>
        <p>
          In <Link to={`/sim/${id}/you`}>Live your 2040</Link>, your life is worked out one year at a time, from researched
          numbers, the city numbers of the world your life is in, and luck.
        </p>
        <p>
          Read first what is <Link to="?part=weakest">weak</Link> and what is <Link to="?part=on-purpose">left out on purpose</Link>.
        </p>
        <Topics id={id} topics={METHOD} extra={(title) => title === 'Your odds' && <OddsExample id={id} data={data} />} />
        <LifeNumbers id={id} data={data} />
      </section>

      <section className="about__section" aria-labelledby="about-left">
        <h2 id="about-left">What a life leaves out</h2>
        <p>Each of these is real. No usable number was found, the app does not ask, or the model is kept simple.</p>
        <Topics id={id} topics={LEFT_OUT} />
        <details className="about__box">
          <summary>More that is left out</summary>
          <ul className="about__list" role="list">
            {MORE_LEFT_OUT.map((line) => (
              <li key={line} className="about__source">
                {line}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className="about__section" aria-labelledby="about-compared">
        <h2 id="about-compared">Compared with real figures</h2>
        <p>
          The model was run for {PLAYED} people who together resemble the adults of Bucharest and Ilfov. Some of what happened to
          them can be set beside published figures, in drawn worlds (“Nobody knows”) and in the three written futures. Counted on {REPORT_DATE}.
        </p>
        <p>Some fit and some do not.</p>
        <Fold part="compared" title="The figures side by side">
          {() => (
            <ul className="about__list" role="list">
              {COMPARED.map((c) => (
                <li key={c.what} className="about__source about__compared">
                  <p>
                    <strong>{c.what}</strong>
                  </p>
                  {/* The order of the report: drawn worlds, AI boom, fractured, managed. */}
                  <p>
                    In the game: Nobody knows {c.game[0]}, {(['ai-boom', 'fractured', 'managed'] as const).map((f, i) => `${nameOf(f)} ${c.game[i + 1]}`).join(', ')}
                  </p>
                  <p>Known: {c.known}</p>
                  <p className="about__meta">{c.verdict}</p>
                </li>
              ))}
            </ul>
          )}
        </Fold>
      </section>
    </>
  );
}
