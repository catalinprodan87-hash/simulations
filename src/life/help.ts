/*
 * The Romanian help lines a moment can name (`help` in moments/). A number is here only if its operator gives it on a page of its own,
 * read on 1 January 2027 in a search extract, not at the source: look at every number and its hours again before each release.
 */
import type { HelpId } from './moments';

/** `source`: the page the number and its hours were read on. */
export type HelpLine = { name: string; number: string; what: string; hours: string; source: string };

export const HELP: Record<HelpId, HelpLine> = {
  child: {
    name: 'Telefonul Copilului',
    number: '116 111',
    what: 'Free advice from psychologists and social workers, for children and for their parents.',
    // Older pages of the same operator still say 8:00 to 20:00.
    hours: 'Monday to Friday, 10:00 to 20:00',
    source: 'https://telefonulcopilului.ro/116111/afla-cum-functioneaza-telefonul-copilului-116111/',
  },
  violence: {
    name: 'The national line against violence at home (ANES)',
    number: '0800 500 333',
    what: 'Free help for anyone hurt or threatened at home, and for people who know of it.',
    hours: 'Every day, day and night',
    source: 'https://anes.gov.ro/asistenta-pentru-victime/call-center/',
  },
  drugs: {
    name: 'The national drugs line (TelVerde Antidrog)',
    // The page writes it 0 800 8 700 700: a Romanian number has ten digits, and the first ten of these are 0800 870 070, as the police and the news write it.
    number: '0800 870 070',
    what: 'Free advice for anyone with a question about drugs, and for their family.',
    hours: 'Monday to Friday, 8:00 to 16:00',
    source: 'http://www.ana.gov.ro/telverde.php',
  },
  mood: {
    name: 'depreHUB',
    number: '0374 456 420',
    what: 'Psychologists and trained volunteers listen to anyone who feels low or anxious, and say where to find more help.',
    hours: 'Every day, day and night',
    source: 'https://deprehub.ro/helpline/',
  },
  emergency: {
    name: 'Emergency number',
    number: '112',
    what: 'Ambulance, police and fire service, when someone is in danger now.',
    hours: 'Every day, day and night',
    source: 'https://sts.ro/en/servicii/despre-112/',
  },
};
