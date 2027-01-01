/*
 * The Romanian help lines a moment can name (`help` in moments/). A number is here only if its operator gives it on a page of its own.
 * 116 111, 0800 500 333 and the two of depreHUB were read on those pages on 1 January 2027: look at every number and its hours again before each release.
 * The state's drugs line, 0800 870 070, was left out on that day: its page (www.ana.gov.ro) could not be reached, and it answers only in office hours.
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
    name: 'Helpline ANtiDROG of depreHUB',
    number: '0374 456 444',
    what: 'Psychologists give free advice about drugs, also to family and friends.',
    hours: 'Every day, day and night',
    source: 'https://deprehub.ro/helpline/',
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
