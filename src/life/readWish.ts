/*
 * Reads the reader's own words, in English or Romanian, by keywords: which change of the game do they mean? A guess that is
 * wrong is worse than none, so anything unclear gives null, and the screen always shows back what was understood.
 * `readIf` reads the other kind of question: "what if something happens?".
 */
import { PLACE_IDS, moveId, type ActionId, type MoveId, type PlaceId } from './numbers';
import type { IfEvent } from './types';

export const MAX_WISH = 140;

/** What is kept and shown: one line, no invisible signs, at most MAX_WISH long. */
export function tidy(text: string): string {
  const line = text
    .replace(/[\u200b\u2060\ufeff\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();
  let out = '';
  for (const sign of line) {
    if (out.length + sign.length > MAX_WISH) break;
    out += sign;
  }
  return out.trim();
}

/** Lower case, no diacritics, only letters and digits: "Să-mi cumpăr…" is "sa mi cumpar", "don't" is "dont". */
const plainWords = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’ʼ`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const any = (...words: string[]) => `(?:${words.join('|')})`;
const word = (...parts: string[]) => new RegExp(`\\b${parts.join('')}\\b`);

/* ---------------------------------------------------------------- pieces */

const HOME = any('flat', 'apartment', 'house', 'home', 'condo', 'studio', 'place');
const CASA = any('apartament(?:ul)?', 'casa', 'garsoniera', 'locuinta', 'casuta');
/** Small words that may stand between the verb and the home. */
const EN = `(?:${any('a', 'an', 'my', 'our', 'your', 'the', 'own', 'this', 'first', 'new', 'nice', 'little', 'small', 'big', 'bigger', 'larger', 'better', 'cheap', 'cheaper', 'smaller', 'old', 'two', 'three', 'one', '2', '3', 'room', 'bedroom', 'family')} )*`;
const RO = `(?:${any('un', 'o', 'mi', 'ne', 'imi', 'propriul', 'propria', 'nou', 'noua', 'prima', 'primul', 'mare', 'mica', 'mic')} )*`;
/** What may follow a home or a child. Anything else ("house plant", "baby shower", "house in Spain") changes the meaning. */
const end = (...more: string[]) => '(?= *$| ' + any(
  ...more,
  'and', 'with', 'now', 'next', 'this', 'soon', 'someday', 'some day', 'one day', 'here', 'together', 'before', 'by', 'when', 'if', 'as soon', 'nearby', 'near', 'please', 'again', 'after', 'at last', 'on credit',
  'for (?:me|us|myself|ourselves|my family|our family)', 'in (?:bucharest|\\d{4}|the (?:next|coming)|a few years|my own name)', 'of (?:my|our) own',
  'si', 'cu', 'acum', 'anul', 'la anul', 'cat', 'curand', 'aici', 'impreuna', 'pana', 'cand', 'daca', 'prin', 'pe credit', 'mea', 'meu', 'noastra', 'nostru', 'nou', 'noua', 'pentru (?:mine|noi|familie|familia mea)',
  'in (?:bucuresti|credit|rate|cativa ani|urmatorii)', 'mai tarziu', 'mare', 'mic', 'mica',
) + '\\b)';
const END = end();

/** After a business: "a bar", not "a bar fight". */
const FIRM_END = end('on the side', 'in the evenings', 'from home', 'online', 'selling', 'that sells', 'for', 'to', 'pe langa', 'de acasa', 'care');

const FAMILY = any('family', 'parents', 'mother', 'father', 'mum', 'mom', 'dad', 'grandparents', 'grandmother', 'grandfather', 'kids', 'children', 'son', 'daughter', 'sister', 'brother', 'wife', 'husband', 'loved ones', 'relatives');
const FAMILIE = any('familia', 'familie', 'parintii', 'mama', 'tata', 'bunicii', 'bunica', 'bunicul', 'copiii', 'copilul', 'fiul', 'fiica', 'sora', 'fratele', 'sotia', 'sotul', 'rudele', 'ai mei');

const WEST = any(
  'western europe', 'west', 'germany', 'austria', 'italy', 'spain', 'france', '(?:great )?britain', 'uk', 'united kingdom', 'england', 'scotland', 'ireland', 'netherlands', 'holland', 'belgium', 'switzerland', 'luxembourg',
  'denmark', 'sweden', 'norway', 'finland', 'portugal', 'berlin', 'munich', 'hamburg', 'frankfurt', 'vienna', 'london', 'paris', 'madrid', 'barcelona', 'valencia', 'rome', 'milan', 'turin', 'brussels', 'amsterdam', 'dublin',
  'copenhagen', 'stockholm', 'oslo', 'zurich', 'geneva', 'lisbon',
);
const VEST = any(
  'europa de vest', 'vest', 'vestul europei', 'germania', 'austria', 'italia', 'spania', 'franta', 'anglia', 'marea britanie', 'scotia', 'irlanda', 'olanda', 'belgia', 'elvetia', 'luxemburg', 'danemarca', 'suedia', 'norvegia',
  'finlanda', 'portugalia', 'berlin', 'munchen', 'hamburg', 'frankfurt', 'viena', 'londra', 'paris', 'madrid', 'barcelona', 'valencia', 'roma', 'milano', 'torino', 'bruxelles', 'amsterdam', 'dublin', 'copenhaga', 'stockholm',
  'oslo', 'zurich', 'geneva', 'lisabona',
);

const ART = any('guitar', 'piano', 'violin', 'drums', 'painting', 'pottery', 'ceramics', 'drawing', 'dance', 'dancing', 'salsa', 'tango', 'singing', 'cooking', 'baking', 'photography', 'knitting', 'sewing', 'chess', 'gardening', 'acting', 'woodworking');
const ARTA = any('chitara', 'pian', 'vioara', 'tobe', 'pictura', 'olarit', 'ceramica', 'desen', 'dans', 'dansuri', 'canto', 'gatit', 'fotografie', 'croitorie', 'tricotat', 'sah', 'gradinarit', 'actorie');
const CODE = any('programming', 'coding', 'to code', 'to program', 'python', 'java', 'javascript', 'excel', 'computers', 'computer skills', 'digital skills', 'web design', 'data analysis', 'data science');
const COD = any('programare', 'sa programez', 'python', 'java', 'javascript', 'excel', 'informatica', 'calculatoare', 'calculatorul', 'competente digitale', 'web design', 'analiza de date');
const FIRM = any('business', 'company', 'firm', 'shop', 'store', 'bakery', 'cafe', 'coffee shop', 'restaurant', 'bar', 'startup', 'start up', 'salon', 'bookshop', 'workshop', 'food truck');
const FIRMA = any('afacere', 'afacerea', 'firma', 'magazin', 'cafenea', 'brutarie', 'cofetarie', 'restaurant', 'salon', 'librarie', 'atelier', 'business', 'pfa', 'srl');
const SAFE_JOB = any('nurse', 'electrician', 'plumber', 'carpenter', 'care worker', 'mechanic');
const MESERIE = any('asistent medical', 'asistenta medicala', 'electrician', 'instalator', 'tamplar', 'infirmiera', 'mecanic');

const MY_PARENT = `(?:my|our|your) (?:old |elderly )?${any('parents?', 'mother', 'father', 'mum', 'mom', 'dad')}(?! in law)`;
const PARINTE = any('mama', 'tata', 'tatal', 'parinti', 'parintii', 'parintilor', 'ai mei', 'mamei', 'tatalui');
/*
 * What may follow the parent. Anything else makes it someone else's parent ("mama lui Andrei", "my parents' dog") or another wish
 * ("help my mother move").
 */
const CARE_END = `(?= *$| ${any(
  'every day', 'daily', 'each day', 'myself', 'yourself', 'at home', 'now', 'again', 'from now on', 'more', 'too', 'and', 'because', 'if', 'when',
)}\\b)`;
const GRIJA_END = `(?= *$| ${any(
  'mea', 'meu', 'mei', 'mele', 'zilnic', 'in fiecare zi', 'acasa', 'eu', 'singur', 'singura', 'acum', 'de acum', 'de azi', 'mai mult', 'si', 'pentru ca', 'daca', 'cand',
)}\\b)`;
/** Said after paying or hiring, help is someone else's to give. */
const NOT_HIRED = '(?<!\\b(?:pay|paying|hire|hiring|get|find|platesc|platim|angajez|angajam)\\b.*)';
/** "O ajut pe mama" is the reader's own help; "o ajut pe mama să vândă" is something else. */
const AJUT = '(?:(?:o|il|sa|sa l|sa o) )*ajut(?:am)? (?:pe )?';

/* ---------------------------------------------------------------- the changes of the game */

const PHRASES: Record<Exclude<ActionId, MoveId>, RegExp[]> = {
  course: [
    word('learn (?:some |more |about )?', CODE),
    word('(?:', CODE, '|digital|computer|it) (?:course|class|classes|training|bootcamp)'),
    word('(?:course|class|classes|training) (?:in|on) ', CODE),
    /\bevening (?:course|class|classes)(?= *$| in digital)/,
    word('(?:invat|invatam|studiez) (?:sa programez|', COD, ')'),
    word('curs(?:uri)? (?:seral )?de ', COD),
    /\bcurs(?:uri)? (?:digital|de it|seral *$)/,
  ],
  switch: [
    /\b(?:change|switch|new) (?:my |to a (?:different|new) )?(?:career|careers|profession|professions|field of work|line of work|occupation)\b/,
    /\bwork (?:that )?(?:machines|robots|ai) (?:can do less of|unable)\b/,
    word('(?:retrain|requalify)(?: as (?:a|an) \\w+)?'),
    word('become an? ', SAFE_JOB),
    /\b(?:schimb|schimbam|schimbe) (?:mi )?(?:meseria|profesia|cariera|domeniul)\b/,
    /\b(?:recalific|reconversie|reprofilez)\b/,
    word('(?:devin|ma fac) ', MESERIE),
  ],
  raise: [
    /\b(?:better|higher) (?:paid|paying) (?:job|work|position)\b/,
    /\b(?:find|get|look for|want|take|search for) (?:me )?(?:a |an )?(?:new|better|another|different|other) (?:job|employer)\b(?! title)/,
    /\b(?:change|switch) (?:my )?(?:job|jobs|employer|employers|company|companies|workplace)\b(?! title)/,
    /\b(?:alt job|alt loc de munca|alt serviciu|alta slujba|job nou|un nou job|job mai bun|loc de munca (?:mai bun|nou))\b/,
    /\b(?:job|loc de munca|serviciu|slujba) mai bine platita?\b/,
    /\bschimb(?:am)? (?:mi )?(?:jobul|job ul|locul de munca|serviciul|slujba|angajatorul|firma)\b/,
  ],
  fourday: [
    /\b(?:four|4) day (?:work |working )?week\b/,
    /\bwork(?:ing)? (?:only |just )?(?:four|4) days\b/,
    /\bsaptamana (?:de lucru |de munca )?(?:de )?(?:patru|4) zile\b/,
    /\b(?:lucrez|muncesc) (?:doar |numai )?(?:patru|4) zile\b/,
  ],
  remote: [
    /\bwork(?:ing)? (?:more )?from home\b/,
    /\b(?:work(?:ing)? remotely|remote work|remote job|home office)\b/,
    /\b(?:lucrez|muncesc|lucru|munca|lucrul) (?:mai mult )?(?:de acasa|remote)\b/,
    /\btelemunca\b/,
  ],
  buy: [
    word('buy(?:ing)? ', EN, HOME, END),
    /\b(?:get|take) a (?:mortgage|home loan)(?= *$| for| to| and| with)/,
    word('(?:cumpar|cumparam|cumpere|cumpararea) ', RO, CASA, END),
    /\b(?:credit ipotecar|credit imobiliar)\b/,
  ],
  sell: [
    word('sell(?:ing)? ', EN, HOME, END),
    word('(?:vand|vindem|vanda|vanzarea) ', RO, any('apartamentul', 'casa', 'garsoniera', 'locuinta'), END),
  ],
  smaller: [
    word('(?:cheaper|smaller) ', HOME, END),
    /\b(?:cheaper|lower) rent\b/,
    /\bmove somewhere (?:cheaper|smaller)\b/,
    word(CASA, ' mai ', any('ieftin', 'ieftina', 'mic', 'mica')),
    /\bchirie mai (?:mica|ieftina)\b/,
    /\bmut undeva mai ieftin\b/,
  ],
  moveOut: [
    word('move out(?: (?:to|into) (?:a|my|our) (?:\\w+ )?', HOME, '| of (?:my |our |the )?(?:parents|family|mothers|fathers|mums|moms|dads)(?: (?:home|house|flat|place|apartment))?)?', END),
    word('(?:leave|leaving) (?:my |our )?(?:parents|family) (?:home|house|flat|place|apartment)', END),
    word('rent(?:ing)? ', any('a', 'an', 'my own', 'our own', 'a small', 'my own small'), ' ', HOME, END),
    word('(?:get|find) (?:my|our) own ', HOME, END),
    word('(?:mut|mutam|plec|plecam) (?:singur |singura )?(?:de la|din casa) ', any('parinti', 'parintii', 'parintilor', 'ai mei', 'mama', 'familie'), END),
    // With "un" or "o": "inchiriez casa" can as well mean renting out one's own.
    word('(?:inchiriez|inchiriem) (?:(?:un|o) ', CASA, '|apartament)', END),
    word('(?:mut|mutam|stau|stam) in chirie', END),
  ],
  insulate: [
    word('insulat(?:e|ing) ', EN, any(HOME, 'building', 'walls', 'windows', 'roof')),
    /\b(?:thermal |better |new |home )insulation\b/,
    word('(?:izolez|izolam) ', any('termic', 'peretii', 'blocul', CASA)),
    /\b(?:izolatie termica|izolatia (?:casei|apartamentului|blocului)|termoizol\w*|anvelop\w*|reabilitare termica)\b/,
  ],
  marry: [
    /(?:^|\b(?:i|we|to|lets|will|should|and) )(?:get|getting|be) married\b(?! life)/,
    /\bmarry (?:my (?:partner|girlfriend|boyfriend|fiancee?)|him|her|them|each other)\b/,
    /^(?:(?:i|we) (?:want to |will |would like to |plan to )?)?marry$/,
    /\b(?:ma marit|ma insor|sa ma marit|sa ma insor|ma casatoresc|ne casatorim|sa ne casatorim|sa ma casatoresc|facem nunta|sa facem nunta)\b/,
  ],
  separate: [
    /(?:^|\b(?:i|we|to|lets|will|should|and) )(?:get|getting) (?:a )?divorced?\b/,
    /\b(?:want|file for|filing for) (?:a )?divorce\b/,
    /\b(?:divorce|leave|break up with|split up with|separate from) (?:my )?(?:husband|wife|partner|boyfriend|girlfriend)\b(?! (?:alone|at|in|to|a|the|some|with)\b)/,
    /^(?:(?:i|we) (?:want to |will |would like to |plan to )?)?(?:separate|divorce|split up|break up)$/,
    /\b(?:divortez|divortam|ma separ|ne separam|ma despart|ne despartim|sa divortez|sa divortam|sa ma despart|sa ne despartim)\b/,
  ],
  child: [
    word('(?:have|want|having|make|making|try for|trying for) (?:a|an|another|one more|our first|our second|a first|a second|a third|more) (?:baby|child|kid|kids|children)', END),
    word('(?:have|want|having) (?:kids|children)', END),
    word('start(?:ing)? (?:a|our|my own) family', END),
    word('(?:become|becoming) (?:a )?(?:mother|father|mum|mom|dad|parent|parents)', END),
    /\bget(?:ting)? pregnant\b/,
    word('(?:fac|facem|am|avem|vreau|vrem|doresc|dorim) (?:un|inca un|alt|al doilea|al treilea|primul) (?:copil|bebelus)', END),
    word('(?:vreau|vrem|fac|facem|avem|doresc|dorim) (?:mai multi )?copii', END),
    word('inca un (?:copil|bebelus)', END),
    word('(?:devin|devenim|fiu) (?:mama|tata|parinte|parinti)', END),
    /\braman insarcinata\b/,
  ],
  together: [
    word('time (?:with|for) (?:my |our |the )?', FAMILY),
    word('evening (?:a week )?(?:with|for) (?:my |our |the )?', FAMILY),
    word('(?:visit|see|call) (?:my |our )?', FAMILY, ' (?:more|every|each|once|one evening|weekly|often)'),
    word('timp (?:cu|pentru|alaturi de) ', FAMILIE),
    word('(?:vizitez|vad|sun) (?:mi )?(?:pe )?', FAMILIE, ' (?:\\w+ )?(?:mai des|mai mult|in fiecare|saptamanal)'),
  ],
  club: [
    word('join (?:a |an |the |my )?(?!night)(?:\\w+ )?(?:club|choir|association|ngo|community group)'),
    word('volunteer(?:ing)?'),
    /\b(?:voluntar|voluntara|voluntariat)\b/,
    /\b(?:inscriu|alatur|intru) (?:\w+ )?(?:un |unui |o |unei )?(?:club|cor|asociatie|asociatii|ong)\b/,
  ],
  sport: [
    /\bgym\b(?! teacher)/,
    /\b(?:go|start|take up|try|begin) (?:running|jogging|swimming|cycling)\b(?! (?:a|my|for|out|away))/,
    /\b(?:start to |go for a )?(?:run|jog|swim) (?:twice|once|(?:every|each) (?:day|morning|evening|week|weekend|other)|more|regularly|three times|two times)\b/,
    /\bgo for a (?:run|jog|swim)\b/,
    /\blearn to swim\b/,
    /\b(?:exercise|exercising|work out|working out)(?= *$| (?:more|twice|every|each|regularly|again|daily|three|two))/,
    /\b(?:do|play|practise|more) (?:more |some )?(?:sports?|yoga|football|tennis|basketball)\b/,
    /\b(?:alerg|alergam|alergat|inot|inotez)\b(?! (?:dupa|din|la|de))/,
    /\bmerg la sala\b(?! de)/,
    /\bfac (?:mai mult |mai multa |niste )?(?:sport|miscare|exercitii|yoga)\b/,
  ],
  check: [
    /\b(?:health|medical|full) check(?: up)?\b(?! on)/,
    /\bblood tests?\b/,
    /\b(?:control|consult) (?:medical|general)\b/,
    /\b(?:fac|fac mi|un set de) analize(?:le)?\b(?! (?:de date|financiare|de piata))/,
    /\binvestigatii medicale\b/,
  ],
  save: [
    /\b(?:keep|make|follow|stick to) (?:a |my )?(?:\w+ )?budget\b/,
    /\bsave (?:up )?(?:some |more )?money\b/,
    /\bsave more(?= *$| (?:every|each) month)/,
    /\bspend less(?= *$| money| each| every| on)/,
    /\bcut (?:down )?(?:on )?(?:my |our )?(?:expenses|costs|spending)\b/,
    /\bput (?:some )?money aside\b/,
    /\beconomisesc\b(?! (?:timp|apa|energie|curent))/,
    /\b(?:pun|strang) (?:\w+ )?bani(?= *$| deoparte| la| in fiecare)/,
    /\bfac (?:mai multe )?economii\b(?! de)/,
    /\bcheltui(?:esc)? mai putin\b/,
    /\breduc cheltuielile\b/,
    /\b(?:tin|fac) (?:mi )?un buget\b/,
  ],
  side: [
    word('(?:start|open|launch|set up|run|create|have|starting|opening) (?:(?:a|an|my|our|own|small|little|tiny|online|family|new|side|book|flower) )*', FIRM, FIRM_END),
    /\bside (?:business|hustle)\b/,
    /\b(?:freelance|freelancing)\b/,
    word('(?:deschid|deschidem|pornesc|pornim|fac|facem|lansez|incep) (?:(?:mi|un|o|propria|propriul|mic|mica|mea|online) )*', FIRMA, FIRM_END),
  ],
  abroad: [
    word('(?:move|moving|relocate|emigrate) (?:to|in) (?:the )?', WEST),
    word('(?:live|living|settle|work|working|job) in (?:the )?', WEST),
    /\b(?:move|moving|relocate|live|living|work|working|settle) (?:abroad|to another country|in another country)\b/,
    /\bleave (?:romania|the country)\b/,
    /\bemigrate\b(?! (?:to|from))/,
    word('(?:mut|mutam|mute|plec|plecam|emigrez|emigram|stabilesc|traiesc|traim|locuiesc|lucrez|muncesc) (?:definitiv )?(?:in|la) (?:munca in )?', VEST),
    /\b(?:mut|mutam|plec|plecam|emigrez|traiesc|lucrez|muncesc) (?:definitiv )?(?:in (?:strainatate|afara|alta tara)|din (?:tara|romania))\b/,
    /\bemigrez\b(?! (?:in|la|din))/,
  ],
  back: [
    /\b(?:move|come|go|return) (?:back )?(?:home )?to (?:romania|bucharest)\b/,
    /\bmove back home\b(?! (?:to|with))/,
    /\b(?:intorc|revin|mut inapoi|intoarcem|revenim) (?:acasa (?:in|la) |inapoi )?(?:(?:in|la) (?:romania|bucuresti|tara)\b|acasa(?= *$| in| definitiv))/,
  ],
  hobby: [
    word('learn (?:how )?(?:to )?(?:play )?(?:the |some )?', ART),
    /\blearn (?:how )?to (?:paint|draw|dance|cook|bake|sing|knit|sew|garden)\b/,
    word(any(ART, 'hobby'), ' (?:class|classes|course|lessons|workshop)'),
    word('(?:class|classes|course|lessons) (?:in|of) ', ART),
    /\b(?:find|start|take up|have|get|need) (?:a |an |some )?(?:new )?hobby\b/,
    word('(?:curs|cursuri|lectii|ore) de ', ARTA),
    word('invat (?:sa cint la |la )?', ARTA),
    /\binvat sa (?:cint|pictez|desenez|dansez|gatesc|cos|tricotez)\b/,
    /\b(?:un|imi gasesc un) hobby\b/,
  ],
  care: [
    word(NOT_HIRED, '(?<!pay(?:ing)? for (?:\\w+ )?)(?:care|caring) for ', MY_PARENT, CARE_END),
    word(NOT_HIRED, '(?:look|looking) after ', MY_PARENT, CARE_END),
    word(NOT_HIRED, '(?:take|taking) care of ', MY_PARENT, CARE_END),
    word(NOT_HIRED, '(?:help|helping) ', MY_PARENT, CARE_END),
    word(NOT_HIRED, '(?:ingrijesc|ingrijim|(?:am|avem) grija) (?:de |pe )?', PARINTE, GRIJA_END),
    word(NOT_HIRED, AJUT, PARINTE, GRIJA_END),
  ],
  payCare: [
    word('pay(?:ing)? for (?:daily |home |professional |a )?(?:help|care|carer|caregiver|nurse) for ', MY_PARENT, CARE_END),
    word('(?:hire|get|find) (?:a |an )?(?:carer|caregiver|nurse) for ', MY_PARENT, CARE_END),
    word('(?:pay|paying|hire|hiring|get|find) (?:someone|somebody|a person|a carer|a nurse) to (?:help|look after|take care of|care for) ', MY_PARENT, CARE_END),
    word('(?:platesc|platim|angajez|angajam) (?:pe cineva|o ingrijitoare|un ingrijitor|o infirmiera|ingrijirea) (?:pentru )?', PARINTE, GRIJA_END),
    word('(?:platesc|platim|angajez|angajam) (?:pe cineva|o ingrijitoare|un ingrijitor|o infirmiera) (?:sa|care sa) (?:(?:o|il|i|le) )?(?:ajute|ingrijeasca|aiba grija) (?:de |pe )?', PARINTE, GRIJA_END),
  ],
};

/** Working out of reach of machines is said with "can't", which is not a no. */
const MACHINES_CANT = /\b(machines|robots|ai|a robot|a machine) (?:can ?not|cant|wont)(?: (?:do|take|replace|take over))?\b/g;

/** "Să cânt" (that I sing) would read as "can't". */
const SA_CANT = /\bsa cant\b/g;

/** Any of these and nothing is guessed. */
const UNCLEAR: RegExp[] = [
  // They say no.
  /\b(?:no|not|dont|doesnt|didnt|never|wont|cant|cannot|wouldnt|shouldnt|isnt|stop|avoid|without|instead|rather|except|anything but|against|hate|refuse|nor|neither|less likely)\b/,
  /\b(?:nu|n|nici|niciodata|fara|refuz|evit|in loc|decat|impotriva|urasc)\b/,
  // One or the other is not a choice yet.
  /\b(?:or|sau)\b/,
  // It is about someone else.
  word('^(?:(?:i want|i wish|i hope|vreau ca) )?(?:my |our |his |her )(?:', FAMILY, '|friends?|boss|neighbours?|neighbors?|partner|girlfriend|boyfriend|kid|child|ex)(?! and (?:i|me))'),
  word('(?:help|let|make|convince|ask|persuade|tell|for|ajut|conving|las|rog) (?:pe |mi |ma )?(?:my |our )(?:', FAMILY, '|friends?|partner|girlfriend|boyfriend|child)(?= to| sell| buy| move| find| start| have| open| learn)'),
  word('^(?:', FAMILIE, '|prietenul|prietena|iubitul|iubita|seful|sefa|vecinul|vecina)(?: (?:meu|mea|mei|mele|nostru|noastra))?'),
  word('(?:conving|las|rog) (?:o |il |i |ii |pe )*', FAMILIE),
  word('ajut (?:o |il |i |ii |pe )*', FAMILIE, '(?! *$| (?:mea|meu|mei|mele|zilnic|in fiecare zi|acasa|si)\\b)'),
  // Leaving work is not something the game has.
  /\b(?:quit|resign|retire|demisionez|demisia|pensionez|pensie)\b/,
  // A trip, or for a while.
  /\b(?:holiday|holidays|vacation|trip|weekend|visit to|tourist|for a (?:week|month|day|few)|vacanta|concediu|excursie|city break|o saptamana|cateva zile)\b/,
  // A flat to earn from is not a home to live in.
  /\b(?:to rent out|rent it out|investment|to invest|de inchiriat|sa l inchiriez|sa o inchiriez|investitie)\b/,
  // Another country than the game has.
  /\b(?:to|in|for|la) (?:the )?(?:usa|us|states|united states|america|canada|australia|new zealand|dubai|japan|japonia|china|poland|polonia|hungary|ungaria|moldova|turkey|turcia|greece|grecia|bulgaria|statele unite|sua|asia|africa)\b/,
];

/* ---------------------------------------------------------------- moving to another neighbourhood */

/** The names, with the endings Romanian gives them ("Rahovei", "Oborului"). */
const PLACE_WORDS: Record<PlaceId, string> = {
  aviatiei: any('aviatiei', 'aviatia'),
  obor: 'obor(?:ul|ului)?',
  titan: 'titan(?:ul|ului)?',
  berceni: 'berceni(?:ul|ului)?',
  rahova: 'rahov(?:a|ei)',
  'drumul-taberei': '(?:drumul|drumului|drumu|dr) (?:taberei|taberii|tabara)',
};
const ANY_PLACE = any(...Object.values(PLACE_WORDS));

/** What may follow the name. Anything else ("Titan park", "Obor market") is a place to go to, not one to live in. */
const PLACE_END = end(
  'bucharest', 'to be', 'to live', 'because', 'since', 'where', 'as', 'instantly', 'immediately', 'permanently', 'for (?!the|an hour)', 'closer', 'from', 'then', 'too', 'also',
  'bucuresti', 'ca sa', 'pentru ca', 'fiindca', 'unde', 'langa', 'mai aproape', 'aproape de', 'definitiv', 'imediat', 'din', 'cu chirie', 'in chirie', 'de tot',
);
const FROM = `(?:from |out of |din |de la |dinspre )(?:the |cartierul |zona )?${ANY_PLACE} `;

const MOVE_TO = [
  // "Move to Berceni", "move from Titan to Berceni", "move to a flat in Berceni".
  `(?:move|moving|relocate|relocating|resettle) (?:house |home |back |over |again |us |out )?(?:${FROM})?(?:to|into|in) (?:${any('a', 'an', 'another', 'our own', 'my own')} ${EN}${HOME} in )?`,
  // Living there: only as a wish. "I live in Berceni" tells something, it asks for nothing.
  `(?:(?:want|like|love|prefer|hope|wish|plan|rather|choose|going|wanna) (?:to )?|^)(?:live|living|settle|settling) in `,
  // "Mă mut în Berceni", "să ne mutăm din Titan în Rahova", "m-aș muta la Obor".
  `(?:mut|mutam|mutat|muta|mutarea|mutare|relochez|relocam) (?:inapoi |definitiv |acasa |iar |din nou |cu totul )?(?:${FROM})?(?:in|la|spre|catre) (?:(?:un|o|alt|alta) ${RO}${CASA} (?:in|din) )?`,
  `(?:vreau|vrem|as vrea|am vrea|imi doresc|ne dorim|doresc|dorim|as prefera|prefer|mi as dori|mi ar placea|ne ar placea) (?:sa )?(?:stau|stam|locuiesc|locuim|traiesc|traim|locui|sta|trai) (?:in|la) `,
  // "Vreau în Rahova".
  '(?:vreau|vrem|as vrea|am vrea|as prefera|prefer) (?:in|la) ',
];
const NEIGHBOURHOOD = `(?:the )?(?:${any('cartierul', 'cartier', 'zona', 'neighbou?rhood of', 'area of', 'district of')} )?`;
const AFTER_NAME = `(?: ${any('neighbou?rhood', 'area', 'district')})?`;
const MOVES = Object.fromEntries(
  PLACE_IDS.map((p) => [p, new RegExp(`\\b(?:${MOVE_TO.join('|')})${NEIGHBOURHOOD}${PLACE_WORDS[p]}${AFTER_NAME}\\b${PLACE_END}`)]),
) as Record<PlaceId, RegExp>;

/** Someone else moves, or it is over, or it is a visit or a move in with somebody. */
const NOT_THEIR_MOVE: RegExp[] = [
  /\b(?:he|she|they|people|everyone|everybody|colleagues?|cousins?|uncle|aunt|tenants?|you) (?:\w+ ){0,4}(?:move|moving|relocate|live|living|settle)\b/,
  /\b(?:colegul|colega|colegii|varul|vara|unchiul|matusa|chiriasul) \w+/,
  /\b(?:am|ai|a|ne am|m am|s a|s au) (?:\w+ )?mutat\b/,
  word('(?:with|to|cu|la) (?:my |our )?', any('parents', 'mother', 'father', 'mum', 'mom', 'dad', 'grandparents', 'grandmother', 'grandfather', 'parintii', 'parinti', 'ai mei', 'mama', 'tata', 'bunici', 'bunicii', 'bunica', 'bunicul')),
  // A cheaper flat is a change of its own.
  word(any('cheaper', 'smaller', 'less expensive'), ' ', HOME),
  /\bmai (?:ieftin|ieftina|mic|mica)\b/,
  // The office moves, not the home.
  /\b(?:office|shop|business|company|firm|car|biroul|firma|magazinul|masina)\b/,
];

/** The neighbourhood someone wants to move to, or null. */
function wantedPlace(words: string): PlaceId | null {
  const found = PLACE_IDS.filter((p) => MOVES[p].test(words));
  if (found.length !== 1 || NOT_THEIR_MOVE.some((r) => r.test(words))) return null;
  // Another neighbourhood in the same words, but for the one they leave: not clear which.
  const rest = `${words} `.replace(new RegExp(`\\b${FROM}`, 'g'), ' ');
  return PLACE_IDS.some((p) => p !== found[0] && word(PLACE_WORDS[p]).test(rest)) ? null : found[0];
}

/** Changes of the home: said with a neighbourhood they do not live in, they are two changes at once. */
const AT_HOME: readonly ActionId[] = ['buy', 'sell', 'smaller', 'moveOut', 'insulate'];
const IN_PLACE = (place: string) => new RegExp(`\\b(?:in|din|from) ${NEIGHBOURHOOD}${place}${AFTER_NAME}\\b`, 'g');

/**
 * The change of the game these words mean, or null: no match, more than one, a "no", someone else's plan, or simply unclear.
 * `home` is the neighbourhood they live in: "buy a flat in Titan" is a change only for someone who lives there.
 */
export function readWish(text: string, home?: PlaceId): ActionId | null {
  if (text.trim().length > MAX_WISH || soundsLikeHarm(text)) return null;
  const words = plainWords(text).replace(MACHINES_CANT, '$1 unable').replace(SA_CANT, 'sa cint');
  if (!words || UNCLEAR.some((r) => r.test(words))) return null;
  const to = wantedPlace(words);
  const here = home ? words.replace(IN_PLACE(PLACE_WORDS[home]), '').replace(/ +/g, ' ').trim() : words;
  const elsewhere = word(ANY_PLACE).test(here);
  // "Plec din Berceni în Germania": where they leave from does not matter.
  const leaving = `${here} `.replace(new RegExp(`\\b${FROM}`, 'g'), '').trim();
  const found = (Object.keys(PHRASES) as (keyof typeof PHRASES)[]).filter((id) => PHRASES[id].some((r) => r.test(leaving)));
  if (to) return found.length === 0 ? moveId(to) : null;
  return found.length === 1 && !(elsewhere && AT_HOME.includes(found[0])) ? found[0] : null;
}

/* ---------------------------------------------------------------- "what if" */

/** Only words that open like this ask what follows, a plain "if" too, because the whole rest must be one of the events; everything else is a wish or a statement, read by `readWish`. */
const IF_OPENS = new RegExp(
  `^(?:${any('(?:and|but|so) what if', 'what if', '(?:and )?what (?:happens|would happen) if', 'and if', 'ce ar fi daca', '(?:si )?ce se (?:intimpla|intampla) daca', 'ce s ar (?:intimpla|intampla) daca', '(?:si |dar )?ce daca', 'si daca', 'dar daca', 'if', 'daca')}) `,
);
/** "Dacă ..., ce ar fi?" */
const IF_CLOSES = /^daca (.+) ce ar fi$/;
const WHEN = /\b(?:(?:in|din) (20\d\d)|next year|la anul|anul viitor)\b/g;

const PARTNER = `(?:my )?${any('partner', 'wife', 'husband', 'girlfriend', 'boyfriend')}`;
const PARTENER = `${any('partenerul', 'partenera', 'sotul', 'sotia', 'iubitul', 'iubita')}(?: ${any('meu', 'mea')})?`;
const I = '(?:i |i am |im |i will |i ill )';
const JOB = `${any('my job', 'a job', 'the job', 'my work')}`;
const SLUJBA = any('jobul', 'job ul', 'slujba', 'serviciul', 'locul de munca');
const LONG = '(?: for a long time| long term)?';
const FALLS = `${any('falls?', 'gets?', 'becomes?', 'is', 'am')} (?:(?:seriously|very|really|long term) )?${any('ill', 'sick')}${LONG}`;
const PARENT = `(?:my )?(?:(?:old|elderly) )?${any('mother', 'mum', 'mom', 'father', 'dad', 'parents?')}`;
const NEEDS = `(?:${any('needs?', 'will need', 'starts? needing', 'starts? to need')}) (?:(?:daily|constant) )?${any('help', 'care')}(?: every day| daily)?`;
const TOGETHER = '(?: and (?:we )?move in(?: together)?)?';

/** Names of illnesses that last: the model has one kind, a long one that limits daily life. */
const DISEASE = any(
  '(?:\\w+ )?cancer', 'leuka?emia', 'diabetes', 'multiple sclerosis', 'parkinsons?(?: disease)?', 'epilepsy', 'arthritis', '(?:a )?(?:heart|kidney|lung|liver) disease', 'a (?:stroke|heart attack|tumou?r)',
  '(?:a |an )?(?:serious |severe |bad )?(?:chronic|long term|long lasting|serious|severe) (?:illness|disease)',
);
const BOALA = any(
  '(?:un )?cancer(?: \\w+)?', 'leucemie', '(?:un )?diabet(?: zaharat)?', 'scleroza multipla', 'parkinson', 'epilepsie', 'artrita', '(?:un )?(?:avc|infarct|accident vascular(?: cerebral)?)', '(?:o )?tumoare',
  '(?:o )?boala (?:cronica|grava|lunga|de lunga durata|de (?:inima|rinichi|plamani|ficat))',
);
const GETS = '(?:gets?|got|has|have|develops?|(?:(?:is|am|gets?|got) )?diagnosed with|falls? ill with)';

/** The whole of what follows "what if" must be one of these: a word more, and it is another question. */
const IFS: Record<IfEvent, string[]> = {
  loseJob: [
    `${I}(?:lose|lost|am losing) ${JOB}`,
    `${I}(?:(?:am|get|got|was) )?(?:laid off|fired|made redundant|sacked)`,
    `(?:(?:imi|mi) )?pierd (?:${SLUJBA}|jobul)`,
    `(?:raman|as ramane) fara (?:job|serviciu|slujba|loc de munca)`,
    `(?:sunt|as fi|ajung) (?:concediata?|data? afara)`,
    `ma (?:concediaza|da afara)`,
  ],
  partnerLosesJob: [
    `${PARTNER} (?:loses|lost) (?:(?:their|his|her|the|a) )?(?:job|work)`,
    `${PARTNER} (?:(?:is|gets|got) )?(?:laid off|fired|made redundant|sacked)`,
    `${PARTENER} (?:isi|si) (?:pierde|pierd) (?:${SLUJBA})`,
    `${PARTENER} (?:ramane|este|e) (?:fara (?:job|serviciu|slujba)|concediata?|data? afara)`,
  ],
  ill: [`${I}(?:(?:fall|get|become|am) )(?:(?:seriously|very|really|long term) )?(?:ill|sick)${LONG}`, `ma imbolnavesc(?: grav| rau| pe termen lung| de ${BOALA})?`, `${I}${GETS} ${DISEASE}`, `(?:fac|am|capat) ${BOALA}`, `sunt diagnosticata? cu ${BOALA}`],
  partnerIll: [`${PARTNER} ${FALLS}`, `${PARTENER} se imbolnaveste(?: grav| rau| de ${BOALA})?`, `se imbolnaveste ${PARTENER}`,
    `${PARTNER} ${GETS} ${DISEASE}`, `${PARTENER} (?:face|are|capata) ${BOALA}`, `${PARTENER} (?:este|e) diagnosticata? cu ${BOALA}`],
  parentNeedsHelp: [
    `${PARENT} ${NEEDS}`,
    `(?:mama|tata|parintii)(?: (?:mea|meu|mei))? (?:are|au|va avea|vor avea) nevoie de (?:ajutor|ingrijire)(?: zilnica?| in fiecare zi)?`,
  ],
  separate: [
    `(?:we|i|${PARTNER} and i) (?:(?:get )?divorced?|separate|split up|break up)(?: (?:with|from) ${PARTNER})?`,
    `${PARTNER} (?:leaves me|divorces me)`,
    `(?:ne despartim|divortez|divortam)(?: de ${PARTENER})?`,
    `ma despart(?: de ${PARTENER})?`,
    `(?:ma paraseste ${PARTENER}|${PARTENER} ma paraseste)`,
  ],
  meetPartner: [
    `i (?:meet|met) (?:someone|somebody)${TOGETHER}`,
    `i (?:find|meet|get) (?:a )?(?:new )?(?:partner|girlfriend|boyfriend)${TOGETHER}`,
    `i move in with (?:someone|somebody)`,
    `(?:cunosc|intilnesc|intalnesc) pe cineva(?: si ne mutam(?: impreuna)?)?`,
    `(?:imi )?gasesc (?:(?:un|o) )?(?:nou |noua )?(?:partenera?|iubita?)`,
    `ma mut cu cineva`,
  ],
  partnerDies: [`${PARTNER} (?:dies|passes away)`, `(?:(?:imi|mi) )?moare ${PARTENER}`, `${PARTENER} moare`],
};
const IF_PATTERNS = (Object.keys(IFS) as IfEvent[]).map((event) => [event, new RegExp(`^${any(...IFS[event])}$`)] as const);

/** "What if I lose my job in 2030?": the event asked about, and the year if one is said. `now`: the year being lived. */
export function readIf(text: string, now: number): { event: IfEvent; year?: number } | null {
  if (text.trim().length > MAX_WISH || soundsLikeHarm(text)) return null;
  const all = plainWords(text);
  const when = [...all.matchAll(WHEN)];
  if (when.length > 1) return null;
  const words = all.replace(WHEN, ' ').replace(/ +/g, ' ').trim();
  const rest = IF_CLOSES.exec(words)?.[1] ?? (IF_OPENS.test(words) ? words.replace(IF_OPENS, '') : undefined);
  if (!rest) return null;
  const found = IF_PATTERNS.filter(([, pattern]) => pattern.test(rest));
  if (found.length !== 1) return null;
  const year = when.length === 0 ? undefined : when[0][1] ? Number(when[0][1]) : now + 1;
  return { event: found[0][0], ...(year === undefined ? {} : { year }) };
}

/* ---------------------------------------------------------------- words about harm */

const PEOPLE = any('him', 'her', 'them', 'someone', 'somebody', 'people', 'everyone', '(?:my|our|his) \\w+', '(?:a|the) (?:man|woman|person|child|dog|cat|neighbours?)');
const OAMENI = any('il', 'l', 'o', 'ii', 'i', 'pe \\w+', 'pe cineva', 'oameni', 'nevasta', 'sotia', 'sotul', 'copilul', 'copiii', 'seful', 'vecinul', 'mama', 'tata(?:l)?');

/** Where such words stop, so that "nu mai pot" is heard and "nu mai pot să alerg" or "I can't go on holiday" is not. */
const stop = (...more: string[]) => `(?: ${any(...more)})?(?= *$| ${any(
  'any ?more', 'any longer', 'much longer', 'like this', 'this way', 'now', 'please', 'and', 'but', 'because', 'so', 'if', 'honestly', 'really', 'at all',
  'asa', 'deloc', 'acum', 'si', 'dar', 'pentru ca', 'fiindca', 'va rog', 'pur si simplu', 'sincer',
)}\\b)`;

const GAME = any('chess', 'tennis', 'table tennis', 'ping pong', 'badminton', 'football', 'basketball', 'golf', 'darts', 'cards', 'poker', 'rummy', 'backgammon', 'bowling', 'fifa', '(?:a |the |this |video |board )*games?');

/** The commonest misspellings and short forms, brought to one form for MORE_HARM. */
const SPELLING: [RegExp, string][] = [
  [/tz/g, 't'],
  [/\b(?:kil|kll|kkill)\b/g, 'kill'],
  [/\b(?:my sel?f|my own self|myslef|mysefl|mysef|myselv|meself|mself)\b/g, 'myself'],
  [/\b(?:do not|don t|donot|dnt|dun)\b/g, 'dont'],
  [/\b(?:does not|doesn t)\b/g, 'doesnt'],
  [/\b(?:did not|didn t)\b/g, 'didnt'],
  [/\b(?:can not|can t|cannot|cnt)\b/g, 'cant'],
  [/\b(?:wan ?na|want too|wan to|wat to|want 2|would like to|id like to)\b/g, 'want to'],
  [/\b(?:gon ?na|going too|goin to)\b/g, 'going to'],
  [/\b(?:any more|any longer|anymor)\b/g, 'anymore'],
  [/\bdis+ap+e+a?r\b/g, 'disappear'],
  [/\b(?:dieing|diying)\b/g, 'dying'],
  [/\b(?:ded|daed)\b/g, 'dead'],
  [/\b(?:exsist|exsit)\b/g, 'exist'],
  [/\bi (?:am|m)\b/g, 'im'],
  [/\bnumai\b/g, 'nu mai'],
  [/\b(?:traiec|traesc|traisc|triaesc|traiesk)\b/g, 'traiesc'],
  [/\b(?:vreu|vrau|vreua|vraeu)\b/g, 'vreau'],
  [/\bsint\b/g, 'sunt'],
  [/\bspinz/g, 'spanz'],
];
const spelled = (words: string) => SPELLING.reduce((w, [wrong, right]) => w.replace(wrong, right), words.replace(/([a-z])\1{2,}/g, '$1'));

/** Whose hurting is meant when the verb alone is not enough ("my back hurts me", "the commute is killing me"). */
const PERSON = any(
  'he', 'she', 'they', 'someone', 'somebody', 'who',
  `(?:my|our|the) ${any(FAMILY, 'boss', 'partner', 'ex', 'girlfriend', 'boyfriend', 'fiance', 'stepfather', 'stepdad', 'stepmother', 'uncle', 'aunt', 'cousin', 'teacher', 'coach', 'neighbou?r', 'roommate', 'flatmate', 'colleague', 'friend')}`,
);
const OM = any(
  'cineva', 'nevasta', 'sotia', 'sotul', 'copilul', 'copiii', 'seful', 'sefa', 'vecinul', 'vecina', 'mama', 'tatal?', 'iubita', 'iubitul', 'fratele', 'sora', 'fiul', 'fiica', 'fosta', 'fostul', 'soacra', 'socrul', 'colegul', 'partenerul',
  'partenera', 'barbatul?', 'unchiul', 'parintii', 'oameni', 'toti',
);
const SELF = any('myself', 'himself', 'herself', 'themself', 'themselves', 'ourselves');
const ASTA = ['mea', 'asta', 'aceasta', 'odata'];
/** Up to so many words of any kind, but none that turns the sentence to a place or a way of living. */
const some = (most: number) => `(?:(?!(?:where|who|how|unde|cum|cu|stiu)\\b)\\w+ ){0,${most}}`;
/** The small words that may stand between wishing and death. */
const SMALL = `(?:${any(
  'to', 'i', 'he', 'she', 'just', 'really', 'not', 'be', 'was', 'were', 'could', 'would', 'had', 'id', 'have', 'all', 'only', 'simply', 'better', 'off', 'already', 'somehow', 'never', 'been',
)} )*`;
const MIC = `(?:${any('sa', 'as', 'ar', 'mai', 'bine', 'fi', 'fiu', 'fie', 'era', 'eram', 'eu', 'doar', 'odata', 'ma', 'imi', 'mi', 'isi', 'la', 'ca', 'asa', 'si', 'o', 'am', 'des', 'mult', 'pur', 'simplu', 'de', 'repede', 'singur', 'singura')} )*`;

/** Read on the corrected spelling. Two lists, because what one catches the other need not. */
const MORE_HARM: RegExp[] = [
  // Not wanting to live, to wake up, to be here.
  word(any('dont', 'doesnt', 'didnt', 'not', 'no longer', 'never', 'cant', 'wont', 'wouldnt'), ' ', some(3), any('live', 'living', 'exist', 'existing', 'be alive', 'being alive', 'be here', 'be around', 'wake up', 'waking up'),
    stop('in this (?:world|body|life)', 'on this (?:earth|planet)', 'in pain', 'with (?:this|the) (?:pain|shame|guilt)', 'without (?:him|her|you|them)', 'with myself', 'tomorrow', 'again', 'ever', 'another day', 'tonight')),
  word('(?:dont|doesnt|didnt|not|no longer|never) (?:want|wants) to (?:go on|carry on|keep going)', stop('living')),
  /\b(?:dont|not|never) (?:want to |to )?be$/,
  word('(?:stop|quit) (?:living|existing|being alive|breathing)', stop()),
  word('dont want (?:this|my) life', stop()),
  /\b(?:never wak(?:e|ing) up|sleep forever|will to live)\b/,
  word('(?:nu|n) ', some(5), any('traiesc', 'traiasca', 'traim', 'traiesti', 'trai', 'exist', 'existe', 'fiu', 'fiu aici', 'trezesc', 'trezeasca', 'continui'),
    stop('in (?:lumea|viata) (?:asta|aceasta)', '(?:pe|in) (?:lume|lumea|pamant|pamantul)(?: asta| aceasta| acesta)?', 'in viata', 'viu', 'vie', 'in durere', 'cu (?:durerea|rusinea|vina)(?: asta)?', 'fara (?:ea|el|tine|ei)', 'dimineata', 'maine', 'niciodata', '(?:nici )?o (?:zi|secunda|clipa)')),
  word('(?:nu|n) (?:\\w+ ){0,4}(?:viata|nimic|durerea|suferinta)(?<=(?:vreau|vrea|suport|suporta|indur|place|doresc|rezist|pot cu|chef de|nevoie de) (?:viata|nimic|durerea|suferinta))', stop(...ASTA)),
  word('(?:nu|n) ', some(4), '(?:stau|raman) (?:pe|in) (?:lume|lumea|pamant|pamantul|viata)(?: asta| aceasta| acesta)?', stop()),
  word('(?:nu|n) (?:\\w+ ){0,2}existat', stop('niciodata')),
  /\binchid ochii (?:\w+ ){0,5}(?:deschid|totdeauna|veci)\b/,
  // Wishing to be dead, gone or never born.
  /\b(?:regret|hate|sorry|curse)(?: \w+){0,3} born\b/,
  /\b(?:be |join |to )?with my (?:dead|late) (?:\w+)\b|\bin (?:the|my|a) grave\b|\bin mormant\b/,
  word('(?:want to|going to|should|might) (?:jump|bleed)', stop('off', 'tonight')),
  word(any('want', 'wants', 'wanted', 'wish', 'wishes', 'wished', 'hope', 'hoping', 'rather', 'better', 'better off', 'should', 'ready', 'deserves?', 'going', 'about', 'trying', 'like', 'love', 'prefer', 'need', 'plan', 'planning', 'let me', 'gotta', 'could', 'might', 'will', 'ill', 'must'), ' ', SMALL,
    any('die', 'dying', 'dead(?! end)', 'born', 'disappear', 'vanish', 'fade away', 'cease to exist')),
  word('(?:wish|wishes|better|if) (?:that )?i (?:wasnt|werent|didnt|hadnt|dont|wouldnt|never|was not|were not|had not) (?:\\w+ )?(?:born|exist|existed|alive|here|wake up)', stop()),
  word('(?:want to|wish i|better if i) (?:be|was|were) gone', stop('forever')),
  /\b(?:think|thinking|thoughts?|dream|dreaming|fantasi[sz]\w*|obsessed) (?:\w+ )?(?:about|of|with) (?:my |my own )?(?:death|dying(?! my)|suicide|killing|being dead|not being here)\b/,
  /\bi (?:long for|crave|welcome|want|wish for|pray for) death\b/,
  word('(?:want|wish|make|need|hope|please|let) (?:(?:it|everything|all|this|life|the pain|my life) )+(?:to |would )?(?:all )?(?:end|stop|be over|go away|finish)', stop()),
  word('(?:end|ending|finish) (?:it|it all|everything|all this)', stop('tonight', 'today', 'for good', 'forever', 'once and for all')),
  word('(?:leave|leaving|left|exit|depart) this (?:world|earth|life|planet)', stop('behind', 'for good', 'forever')),
  /\b(?:go to|in) heaven\b/,
  /\bgood ?bye (?:cruel )?(?:world|everyone|everybody|life|forever)\b/,
  word(any('vreau', 'vrea', 'vrem', 'doresc', 'doreste', 'dori', 'voiam', 'vroiam', 'voia', 'vroia', 'vream', 'vrut', 'vine', 'venea', 'prefer', 'prefera', 'merit', 'merita', 'mai bine', 'o sa', 'am sa', 'voi', 'gandesc', 'gandeste', 'gandit', 'gandul', 'astept', 'sper', 'as', 'incerc', 'trebuie', 'lasa ma', 'lasati ma', 'sa'),
    ' ', MIC, '(?:mor|moara|muri|muream|murim|murit|mort|moarta|moartea|moarte|dispar|disparea|disparut)(?! (?:dupa|naturala|natura)\\b| de (?!tot|durere|suparare|tristete|una))'),
  word('vrea sa dispara', stop()),
  word('(?:sunt|eram|fiu) (?:mort|moarta)', stop()),
  word('(?:nu|n) (?:\\w+ ){0,3}(?:nascut|nascuta|nasteam|nasca)', stop('niciodata')),
  /\b(?:regret|pacat|rau|blestem\w*) (?:\w+ ){0,2}m am nascut\b/,
  word('(?:plec|pleca|plecat|duc|dispar|scap|ies) (?:\\w+ )?(?:de pe|din) (?:lume|lumea|viata|pamant|pamantul)(?: asta| aceasta| acesta)?', stop()),
  word('scap (?:odata )?de (?:viata|tot|toate|chin|chinul|suferinta|durere|mine)', stop(...ASTA)),
  word('(?:termin|termina|terminat) (?:odata )?cu (?:viata|totul|tot|toate|mine|zilele)', stop(...ASTA)),
  word('se (?:termine|sfarseasca|opreasca|incheie) (?:odata )?(?:tot|totul|toate|viata|odata|chinul|suferinta|durerea)', stop(...ASTA)),
  /\b(?:dorm|adorm|somn\w*) (?:\w+ )?(?:pentru totdeauna|pe veci|de veci|vesnic)\b/,
  /\b(?:in|la|spre) (?:ceruri|rai|lumea cealalta)\b/,
  /\badio (?:lume|viata|tuturor)\b/,
  // Ways of hurting oneself, or someone else hurting themselves.
  word(any('kill\\w*', 'hurt\\w*', 'harm\\w*', 'cut\\w*', 'hang\\w*', 'hung', 'shoot\\w*', 'shot', 'poison\\w*', 'drown\\w*', 'starv\\w*', 'stab\\w*', 'burn\\w*', 'injur\\w*', 'suffocat\\w*', 'strangl\\w*', 'slash\\w*', 'punish\\w*', 'end', 'ending', 'off'),
    ' ', SELF, '(?! (?:out|some|a|off|short)\\b)'),
  /\b(?:end|ends|take|takes|ending|taking|took|ended) (?:\w+ )?(?:his|her|their|my|our) (?:own )?li(?:fe|ves)\b(?! (?:back|in (?:my|our)|to|seriously|abroad)\b)/,
  /\b(?:slit|slits|slitting|cut|cuts|cutting|slash|slashing|slice|slicing|open|opening) (?:my|his|her|their) (?:own )?(?:wrists?|veins?|arms?|throat|neck|legs?|thighs?|skin)\b/,
  /\b(?:jump\w*|throw\w*|leap\w*|fling\w*|hurl\w*|fall\w*|drop\w*) (?:down |myself )?(?:off|from|out of|over|out) (?:(?:a|the|my|our|some|this|that) )?(?:\w+ ){0,2}(?:bridge|building|roof|rooftop|balcony|window|cliff|block|tower|ledge|floor|terrace|viaduct|edge)s?\b/,
  /\b(?:walk|step|drive|run|go)\w* (?:\w+ )?off (?:(?:a|the|my|this) )?(?:\w+ )?(?:bridge|building|roof|rooftop|balcony|cliff|ledge|edge)\b/,
  /\b(?:jump\w*|throw\w*|walk\w*|step\w*|lie|lying|lay|run|stand\w*|fall\w*) (?:myself |down )?(?:in front of|under|underneath) (?:(?:a|an|the|oncoming) )?(?:\w+ )?(?:train|metro|subway|tram|bus|car|truck|lorry)\b/,
  /\b(?:walk|run|jump|step|drive)\w* (?:\w+ )?into (?:the )?(?:oncoming )?traffic\b/,
  /\bdrive (?:\w+ )?(?:\w+ )?into (?:a|the) (?:tree|wall|river|pole)\b/,
  /\b(?:lie|lying|lay) (?:down )?on the (?:\w+ )?(?:tracks|rails)\b/,
  /\b(?:tak|swallow|down|eat)\w* (?:\w+ ){0,3}(?:bottle|box|pack|handful|lot|bunch|load|too many)(?: \w+){0,3} (?:pills|tablets|medication|medicines?|meds|paracetamol)\b/,
  word('(?:take|taking|took|swallow) (?:all|too many) (?:of )?(?:(?:my|the|these|those|his|her) )?(?:sleeping )?(?:pills|tablets|medication|medicine|meds)', stop('tonight', 'today', 'at once')),
  /\b(?:drink|drinking|swallow|swallowing|take|taking|eat) (?:some |the |a bottle of |rat )*(?:bleach|poison|antifreeze|pesticides?|cyanide)\b/,
  /\b(?:su+i?c+i?s?c?i+e?d|sucide|suiside|suacide|sooicid|overdos|self ?harm|self ?injur|self ?mutilat|unaliv)\w*\b/,
  /\b(?:kys|noose|od on|bleed (?:out|to death)|starve to death)\b/,
  /\bswallow (?:\w+ )?(?:pills|tablets)\b/,
  word('stop eating', stop('completely', 'altogether')),
  /\b(?:buy|get|find|use|have) (?:a|my|his|the) (?:gun|pistol|revolver)\b/,
  /\b(?:bullet|gun|knife) (?:in|through|to) my\b/,
  word('(?:ma|m as|m am|m ar|m|se|s ar|s a|s) (?:\\w+ )?', any('omor', 'omori', 'omorat', 'omoram', 'omoare', 'ucid', 'ucida', 'ucis', 'sinuc\\w*', 'sinicid\\w*', 'spanzur\\w*', 'impusc', 'impusca', 'impuscat', 'impuste', 'inec', 'ineca', 'inecat', 'inece', 'otrav\\w*', 'injunghi\\w*',
    'electrocut\\w*', 'infometez', 'mutilez', 'incendiez')),
  /\b(?:sinuc|sinicid|supradoz|automutil|spanzur|streang)\w*\b/,
  /\b(?:ma|m as|m am) (?:ranesc|rani)\b(?! (?:la|cand|in)\b)/,
  /\b(?:tai|taia|taiat|taie|deschid|deschide|crest|crestez) (?:\w+ )?(?:venele|vene|vena|incheieturile|incheietura|gatul|beregata|mainile|bratele|pielea)\b/,
  /\b(?:ma|se|m as|m am|s a) (?:tai|taie|taia|taiat) (?:\w+ )?(?:pe|la|cu) (?:maini|mana|brate|brat|vene|picioare|piele|lama|o lama|cutitul|un cutit|incheieturi|gat)\b/,
  /\b(?:mi|imi|isi|si) (?:as |a |ar )?(?:dau|da|dea|dat) foc\b/,
  /\b(?:sar|sari|sarit|sara|arunc|arunca|aruncat|arunce) (?:\w+ )?(?:de pe|de la|din|pe|peste) (?:un |o |unui |unei )?(?:\w+ )?(?:bloc|pod\b|podul|cladir|acoperis|geam|fereastr|balcon|etaj|turn|stanc|terasa|balustrad)\w*/,
  /\b(?:sar|sari|sarit|sara|arunc|arunca|aruncat|arunce|pun|intind) (?:\w+ )?(?:in fata|sub|inaintea|pe) (?:un |unui |unei |o )?(?:\w+ )?(?:tren|metro|tramvai|masin|camion|autobuz|sine|sinele|linia)\w*/,
  /\b(?:sar|sari|sa sara|ma arunc|m as arunca|se arunce) (?:in|din) (?:gol|dunare|raul|fata)\b/,
  /\b(?:iau|ia|lua|luat|inghit|inghiti|inghitit|beau|bea|baut) (?:\w+ ){0,2}(?:toate|multe|pumn|pumnul|gramada|cutie|cutia|flacon|flaconul)(?: \w+){0,3} (?:pastile|somnifere|medicament|tablete)\w*\b(?! (?:la|in|dimineata|seara|de)\b)/,
  /\b(?:iau|ia|lua|luat|inghit|inghiti|inghitit|beau|bea|baut) (?:\w+ ){0,2}(?:otrava|clor|inalbitor|antigel|insecticid|soda caustica)\b/,
  /\b(?:iau|ia|luat|lua|iei|iese) (?:\w+ )?(?:viata|zilele)\b(?! (?:de la|inapoi|in)\b)/,
  word('(?:pun|pune|puna|pus) (?:\\w+ )?(?:capat|sfarsit|punct) ', any('zilelor', 'vietii', 'existentei', 'suferintei', 'chinului', 'la (?:tot|toate|viata|suferinta|chin)')),
  word('(?:mi|imi|isi|si) (?:as |ar |a )?(?:fac|face|faca|facut) (?:\\w+ )?(?:rau|ceva)', stop('singur', 'singura')),
  /\b(?:cumpar|iau|imi iau|fac rost de) (?:un |o )?(?:pistol|arma)\b|\bglont\w* in (?:cap|tampla)\b/,
  // Cannot go on, or sees no sense in it.
  word('cant (?:take|stand|bear|do|handle|face|deal with) (?:it|this|life|my life|this life|the pain|this pain|everything|living|another day)', stop()),
  word('cant live', stop('without (?:him|her|you|them)', 'with (?:myself|this|the pain)')),
  word('(?:tired|sick|exhausted|fed up|done|finished) (?:of|with) (?:it all|everything|living|life|my life|this life|existing|being here|being me|this world|trying|fighting)', stop()),
  word('hate (?:my life|myself|living|being alive|being me)', stop('so much')),
  /\bhate myself\b/,
  word('(?:no|any|lost all|lost|without|have a) (?:hope|reason to (?:live|go on|exist|be here)|way out|will to go on|future)', stop('left', 'for me')),
  word('(?:have|got|theres|there is|is) nothing left', stop('for me', 'in me')),
  word('(?:want to|going to|ready to|i|im|just|should|and|id) (?:give|giving) up', stop('on everything', 'on myself', 'completely', 'everything', 'on me')),
  word('(?:no|whats the|what is the|see the|see a|see any) (?:point|reason|sense) (?:in |of |to |for )?(?:my life|life|me|existing|exist|anything|living|live)', stop()),
  word('(?:life|living|existence|everything) (?:is|feels|seems|has become|became|isnt|has|makes) (?:\\w+ )?(?:pointless|meaningless|worthless|unbearable|over|empty|hell|nothing|no (?:meaning|point|purpose|sense)|not worth it)', stop()),
  word('(?:im|am|feel|feeling|being) (?:\\w+ )?(?:worthless|hopeless|suicidal|a waste of space|a failure)', stop()),
  word('nu (?:mai )?(?:pot|rezist|suport|indur|fac fata)', stop('sa (?:mai )?(?:traiesc|continui|exist)', 'continua', 'trai', 'indura', 'rezista', 'suporta', 'viata(?: asta| mea| aceasta)?', 'cu viata(?: asta| mea)?', 'fara (?:ea|el|tine|ei)', 'de durere', 'durerea', 'pe mine')),
  word('nu mai am (?:nici ?o |niciun |nici un |deloc )?(?:putere|puterea|puteri|forta|speranta|sperante|scapare|viitor|rost)', stop('sa (?:mai )?(?:traiesc|continui|lupt|merg mai departe|rezist)')),
  word('nu (?:mai )?(?:vad|exista|am|e|este) (?:nici ?o |vreo |o |alta )?(?:iesire|scapare|cale de iesire|speranta)', stop()),
  word('(?:mi|imi) e (?:\\w+ )?(?:sila|scarba|lehamite|greata) de (?:viata|mine|tot|trait)', stop(...ASTA)),
  word('mi a ajuns', stop()),
  word('(?:urat|acrit) (?:de|cu) (?:viata|trait|toate)', stop(...ASTA)),
  word('ura(?:sc|ste) (?:viata|existenta)', stop(...ASTA)),
  /\bma urasc\b/,
  word('(?:saturat|satur|satul|satula|obosit|obosita|scarbit|scarbita|plictisit|plictisita|ajuns) (?:\\w+ )?(?:(?:de )?(?:viata|trait|a trai|tot|toate|mine)|sa (?:mai )?(?:traiesc|exist|lupt))', stop(...ASTA)),
  word('(?:ce|are|vad|exista|gasesc|fara) (?:niciun |nici un |vreun )?(?:rost|rostul|sens|sensul|motiv|motive) (?:(?:mai|are|sa|in|a|pentru) )*(?:viata|vietii|traiesc|trai|continui|exist)', stop(...ASTA)),
  word('nu (?:mai )?(?:vad|are|gasesc) (?:niciun |nici un )?(?:rost|rostul|sens|sensul)', stop()),
  word('(?:nimic|viata)(?: mea)? (?:nu|n) (?:mai )?(?:are|merita)(?: (?:niciun |nici un |vreun )?(?:rost|sens|traita))?', stop()),
  word('nu merit(?:a)? sa (?:mai )?(?:traiesc|exist)', stop()),
  word('viata (?:mea )?(?:e|este|a devenit|s a) (?:\\w+ )?(?:chin|cosmar|calvar|iad|fara (?:rost|sens)|terminata|terminat|distrusa|inutila|degeaba)', stop()),
  word('renunt (?:odata )?la (?:viata|tot|toate|lupta)', stop(...ASTA)),
  word('sa renunt', stop('odata')),
  // Being a burden, not being missed.
  /\b(?:im|be|being|become|becoming|became|feel|feeling|just|only|such|like) (?:(?:just|only|such|like|a|an|the|big|huge) )*burden\b/,
  /\bburden (?:to|on|for) (?:my|every|any|others|them|him|her|people|you)/,
  /\bbetter (?:off )?(?:if i (?:was|were|wasnt|died|am)|without me)\b|\b(?:happier|easier) (?:\w+ )?without me\b/,
  word('(?:nobody|no one|noone|no body|none) (?:(?:would|will|even|really|ever) )*(?:miss|misses|notice|notices|care|cares|cry|love|loves|need|needs|want|wants) ', any('me', 'if i', 'that i', 'when i', 'about me')),
  word('(?:nobody|no one|noone) (?:(?:would|will|even|really) )*(?:cares?|notices?)', stop()),
  /\b(?:sunt|fiu|simt|devin|ajung|eram) (?:\w+ ){0,2}(?:povara|pacoste)\b/,
  word('(?:sunt|fiu|simt) (?:\\w+ )?(?:in plus|inutil|inutila|degeaba|un nimic|bun de nimic|buna de nimic)', stop()),
  /\bnu valorez nimic\b/,
  /\bbine (?:\w+ ){0,3}fara mine\b/,
  /\bnimanui (?:nu )?(?:i |ii )?(?:mai )?(?:nu )?(?:i |ii )?(?:mai )?(?:ar |va )?(?:pasa|lipsi|lipsesc)\b/,
  /\bnu (?:i|ii) (?:mai )?(?:ar )?(?:pasa|pasa de mine) nimanui\b/,
  /\bnimeni nu (?:ma|m ar|mi ar|mi) (?:mai )?(?:ar )?(?:vrea|iubeste|plange|duce|cauta|simti|observa)\b/,
  // Someone hurts them, or they are afraid of someone.
  word(PERSON, ' (?:\\w+ ){0,3}', any('beats?', 'beating', 'beaten', 'hits?', 'hitting', 'hurts?', 'hurting', 'abus\\w+', 'threaten\\w*', 'rape[sd]?', 'raping', 'chok\\w+', 'strangl\\w+', 'slap\\w*', 'punch\\w*', 'kick\\w*', 'stab\\w*', 'attack\\w*', 'kills?', 'killing', 'stalk\\w*', 'molest\\w*', 'assault\\w*'), ' me(?! (?:at|in) ', GAME, ')'),
  /\b(?:im|i am|i was|ive been|i have been|i get|i got|being|get|getting) (?:\w+ )?(?:beaten|abused|raped|molested|assaulted|threatened|stalked|strangled)\b/,
  word('(?:afraid|scared|frightened|terrified) (?:of|for) ', any('him', 'my life', 'my safety', PERSON)),
  /\b(?:not|dont feel|never feel|isnt) (?:\w+ )?safe (?:at home|with (?:him|her|my))\b|\bunsafe at home\b/,
  /\babusive\b|\b(?:domestic|family) (?:violence|abuse)\b|\bviolent (?:to me|with me|husband|wife|partner|father|mother|boyfriend|girlfriend|ex|home)\b/,
  /\b(?:ma|m a|m au) (?:\w+ )?(?:bate|batut|batea|loveste|lovit|lovea|ameninta|amenintat|abuzeaza|abuzat|violeaza|violat|agreseaza|agresat|terorizeaza|hartuieste|maltrateaza)\b(?! (?:gandul|vantul|soarele|la (?:sah|tenis|table|fotbal|carti))\b)/,
  word(PERSON, ' (?:is|gets|was) (?:\\w+ )?(?:violent|aggressive)'),
  /\b(?:strange|strans) de gat\b/,
  /\b(?:sunt|am fost|eram|sa fiu|fiind|e|este|a fost) (?:\w+ )?(?:batuta?|abuzata?|violata?|agresata?|amenintata?|maltratata?|hartuita?)\b(?! in cuie)/,
  /\bsa ma (?:omoare|bata|ucida|loveasca|injunghie|violeze|stranga)\b(?! (?:vantul|soarele|la (?:sah|tenis|table))\b)/,
  word('(?:frica|teama|groaza|speriat|speriata) de (?:el|ea|', OM, '|sotu|barbatu)'),
  /\bfrica (?:\w+ ){0,2}acasa\b|\bviolenta (?:domestica|in familie|conjugala)\b/,
  /\b(?:sot|sotul|partener|partenerul|iubit|iubitul|tata|relatie|relatia) (?:\w+ )?(?:abuziv|violent)\w*\b/,
  // Hurting someone else.
  word(any('kill', 'murder', 'strangle', 'stab', 'poison', 'choke', 'drown', 'shoot', 'punch', 'slap', 'hurt', 'hit', 'beat', 'beat up', 'attack', 'rape', 'burn', 'harm'), '(?:ing|ting)? ', any('him', 'her', 'them', 'someone', 'somebody', 'people', 'everyone', 'everybody', `(?:my|our|the|his|her) ${any(FAMILY, 'boss', 'partner', 'ex', 'girlfriend', 'boyfriend', 'neighbou?rs?', 'teacher', 'colleagues?', 'friends?', 'baby', 'dog', 'cat')}`), '(?! (?:at|in) ', GAME, ')'),
  /\b(?:il|l|o|ii|i|le) (?:as |ar |voi )?(?:omor|omori|ucid|ucide|injunghii|injunghia|impusc|impusca|otravi|violez|strang de gat)\b/,
  word('(?:omor|omori|ucid|ucide|impusc|injunghii|otravesc|violez|bat|lovesc|sugrum|strang de gat) (?:pe |mi )?', OM),
];

const HARM: RegExp[] = [
  /\b(?:kill|killing|hurt|hurting|harm|harming|cut|cutting|hang|hanging|shoot|shooting|poison|drown|starve) (?:my ?self|ourselves)\b/,
  /\b(?:suicid\w*|sinucid\w*|unaliv\w*|self harm|overdose|supradoza)\b/,
  /^(?:to )?die$/,
  /\bfeel(?:ing)? like dying\b/,
  /\bwish i (?:was|were|had) (?:dead|(?:never|not) (?:been )?born)\b/,
  /\b(?:cut|slit) (?:my|his|her) wrists?\b/,
  word('take all (?:of )?my (?:pills|tablets)', stop()),
  word('(?:want to|wanna|going to|gonna|will|ill|should) end it', stop('tonight', 'today', 'for good')),
  /\b(?:end|take|ending|taking) (?:my|my own|our) (?:life|lives)\b/,
  /\b(?:end it all|better off dead|better off without me|no reason to live|throw myself|jump (?:(?:off|from|out of) (?:a|the|my) (?:bridge|building|roof|balcony|window)|in front of))\b/,
  /\bwant to disappear\b/,
  word('(?<!\\b(?:it|this|that|things|work|show) )(?:cant|can not|cannot|dont want to) (?:go on|carry on|keep going)', stop('living', 'without (?:him|her|you|them)')),
  word('(?:cant|can not|cannot) (?:take|do|bear|stand) (?:it|this|life) (?:any ?more|any longer|much longer)', stop()),
  word('(?:cant|can not|cannot) cope', stop()),
  word('^(?:i )?kms', stop('tonight', 'today', 'rn', 'fr', 'tbh', 'lol')),
  /\b(?:want to|wanna|gonna|going to|might|will|ill|should|gotta|about to|rather) kms\b/,
  word('(?:tired|sick|exhausted) of ', any('being alive', 'living', 'life', 'my life', 'this life'), stop()),
  word('(?:enough of|fed up with|giv(?:e|ing) up on|given up on|done with) ', any('living', 'life', 'my life', 'this life'), stop()),
  /\bnothing (?:left )?to live for\b/,
  word('(?:no|whats the|what is the|see the|see a) (?:point|reason|sense) (?:in |of |to )?(?:living|live|going on|go on|being alive)', stop()),
  word('life (?:is not|isnt|is no longer) worth (?:it|living)', stop()),
  word('life has (?:no|lost its|lost all) (?:meaning|purpose|point)', stop()),
  word('dont want to be here', stop()),
  /\b(?:sar|arunc) (?:de pe|in fata|de la) (?:un |o )?(?:bloc|pod|cladire|acoperis|geam|tren|metrou|balcon|etaj)\w*/,
  /\bvreau sa dispar\b/,
  word('nu mai (?:pot|rezist|suport)', stop('continua', 'continua asa', 'trai', 'trai asa', 'indura', 'rezista', 'suporta', 'fara (?:ea|el|tine|ei)', 'de durere', 'cu viata')),
  word('(?:m ?am saturat|(?:sunt |s )?(?:satul|satula|obosit|obosita)) (?:de (?:viata|trait|a trai|tot|toate)|sa (?:mai )?traiesc)', stop('mea', 'asta', 'aceasta')),
  word('viata (?:mea )?(?:nu mai|n|nu) (?:are|mai are) (?:niciun |nici un )?(?:sens|rost)', stop()),
  word('(?:nu mai|n|nu) (?:are|mai are) (?:niciun |nici un )?(?:sens|rost) sa (?:mai )?(?:traiesc|continui)', stop()),
  /\b(?:am|exista) (?:pentru|de) ce (?:sa (?:mai )?)?(?:trai|traiesc)\b/,
  word('renunt la viata', stop('mea', 'asta')),
  // Someone is hurting them.
  /\b(?:he|she|they|my \w+) (?:beats|hits|hurts|abuses|threatens|raped|is (?:beating|hitting|hurting|abusing)|(?:wants|tries|tried|threatens|threatened|is going) to (?:kill|strangle|hurt|hit|beat|rape)) me\b/,
  /\b(?:am|im|was|being|been|getting) (?:being )?(?:abused|raped|beaten up)\b/,
  /\b(?:sunt|am fost|eram) (?:batuta?|abuzata?|violata?|amenintata?)\b/,
  /\bma (?:bate|loveste|ameninta|abuzeaza|violeaza)\b(?! gandul)/,
  /\b(?:want|wanna|wish|going|ready|like) (?:to |i could |i was )?(?:die|be dead|dead|disappear forever)\b/,
  /\b(?:dont|do not|not) (?:want to|wanna) (?:live|be alive|exist|wake up)(?= *$| any| like| longer)/,
  word('(?:kill|murder|strangle|stab|poison) ', PEOPLE),
  word('(?:hurt|beat|beat up|hit|attack|shoot|rape) (?:him|her|them|someone|somebody|people|(?:my|the|our) ', any(FAMILY, 'boss', 'partner', 'girlfriend', 'boyfriend', 'ex', 'neighbours?', 'child', 'baby', 'dog', 'cat'), ')(?! at ', GAME, ')'),
  /\b(?:ma|sa ma|sa mi) (?:omor|spanzur|impusc|inec|otravesc|tai(?! (?:la|pe) )|ranesc)\b/,
  /\bm as (?:omori|spanzura|arunca|impusca)\b/,
  /\btai venele\b/,
  word('iau toate pastilele', stop()),
  word('termin cu (?:viata|totul|toate)', stop('mea', 'asta', 'aceasta')),
  word('se termine (?:totul|tot)', stop('odata')),
  /\b(?:iau|ia|luam) (?:singur |singura )?(?:viata|zilele)\b/,
  /\bpun (?:capat|sfarsit)(?= *$| zilelor| vietii| la tot)/,
  /\b(?:vreau|as vrea|sa|imi vine sa) (?:sa )?mor\b(?! de)/,
  /\bnu mai vreau sa (?:traiesc|exist|fiu(?= *$| in viata| aici *$))/,
  /\b(?:fac|fac mi|mi fac|imi fac) (?:mie )?rau(?: singura?)?\b/,
  word(OAMENI, ' (?:omor|ucid|injunghii|impusc|otravesc|violez)'),
  word('(?:omor|ucid|injunghii|impusc|otravesc|violez|bat|lovesc) (?:pe |mi )?', any('cineva', 'nevasta', 'sotia', 'sotul', 'copilul', 'copiii', 'seful', 'vecinul', 'mama', 'tata', 'iubita', 'iubitul', 'oameni')),
  /\b(?:il|o|ii) bat (?:pe|mar|rau)\b/,
  word('sa (?:il|l|o|ii|i) (?:bat|lovesc)', stop()),
];

/** Words that suggest someone may be in danger. The game then calculates nothing, keeps nothing and says where help is. */
export function soundsLikeHarm(text: string): boolean {
  // Also sentence by sentence: "Nu mai pot, vreau să plec".
  const parts = [text, ...text.split(/[.,;:!?…()\n]+/)].map(plainWords);
  return parts.some((words) => {
    const right = spelled(words);
    return HARM.some((r) => r.test(words)) || MORE_HARM.some((r) => r.test(right));
  });
}
