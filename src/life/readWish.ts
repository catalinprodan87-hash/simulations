/*
 * Reads the reader's own words, in English or Romanian, by keywords: which change of the game do they mean? A guess that is
 * wrong is worse than none, so anything unclear gives null, and the screen always shows back what was understood.
 */
import type { ActionId } from './numbers';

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
  'for (?:me|us|myself|ourselves|my family|our family)', 'in (?:bucharest|titan|\\d{4}|the (?:next|coming)|a few years|my own name)', 'of (?:my|our) own',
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

/* ---------------------------------------------------------------- the changes of the game */

const PHRASES: Record<ActionId, RegExp[]> = {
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
    word('(?:get|find|have) (?:my|our) own ', HOME, END),
    word('(?:mut|mutam|plec|plecam) (?:singur |singura )?(?:de la|din casa) ', any('parinti', 'parintii', 'parintilor', 'ai mei', 'mama', 'familie'), END),
    word('(?:inchiriez|inchiriem) (?:un |o )?', CASA, END),
    word('(?:mut|mutam|stau|stam) in chirie', END),
  ],
  insulate: [
    word('insulat(?:e|ing) ', EN, any(HOME, 'building', 'walls', 'windows', 'roof')),
    /\b(?:thermal |better |new |home )insulation\b/,
    word('(?:izolez|izolam) ', any('termic', 'peretii', 'blocul', CASA)),
    /\b(?:izolatie termica|izolatia (?:casei|apartamentului|blocului)|termoizol\w*|anvelop\w*|reabilitare termica)\b/,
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
  word('(?:ajut|conving|las|rog) (?:o |il |i |ii |pe )*', FAMILIE),
  // Leaving work is not something the game has.
  /\b(?:quit|resign|retire|demisionez|demisia|pensionez|pensie)\b/,
  // A trip, or for a while.
  /\b(?:holiday|holidays|vacation|trip|weekend|visit to|tourist|for a (?:week|month|day|few)|vacanta|concediu|excursie|city break|o saptamana|cateva zile)\b/,
  // A flat to earn from is not a home to live in.
  /\b(?:to rent out|rent it out|investment|to invest|de inchiriat|sa l inchiriez|sa o inchiriez|investitie)\b/,
  // Another country than the game has.
  /\b(?:to|in|for|la) (?:the )?(?:usa|us|states|united states|america|canada|australia|new zealand|dubai|japan|japonia|china|poland|polonia|hungary|ungaria|moldova|turkey|turcia|greece|grecia|bulgaria|statele unite|sua|asia|africa)\b/,
];

/** The change of the game these words mean, or null: no match, more than one, a "no", someone else's plan, or simply unclear. */
export function readWish(text: string): ActionId | null {
  if (text.trim().length > MAX_WISH || soundsLikeHarm(text)) return null;
  const words = plainWords(text).replace(MACHINES_CANT, '$1 unable').replace(SA_CANT, 'sa cint');
  if (!words || UNCLEAR.some((r) => r.test(words))) return null;
  const found = (Object.keys(PHRASES) as ActionId[]).filter((id) => PHRASES[id].some((r) => r.test(words)));
  return found.length === 1 ? found[0] : null;
}

/* ---------------------------------------------------------------- words about harm */

const PEOPLE = any('him', 'her', 'them', 'someone', 'somebody', 'people', 'everyone', '(?:my|our|his) \\w+', '(?:a|the) (?:man|woman|person|child|dog|cat|neighbours?)');
const OAMENI = any('il', 'l', 'o', 'ii', 'i', 'pe \\w+', 'pe cineva', 'oameni', 'nevasta', 'sotia', 'sotul', 'copilul', 'copiii', 'seful', 'vecinul', 'mama', 'tata(?:l)?');

/** Where such words stop, so that "nu mai pot" is heard and "nu mai pot să alerg" or "I can't go on holiday" is not. */
const stop = (...more: string[]) => `(?: ${any(...more)})?(?= *$| ${any(
  'any ?more', 'any longer', 'much longer', 'like this', 'this way', 'now', 'please', 'and i', 'but i',
  'asa', 'deloc', 'acum', 'si (?:nu|vreau)', 'dar', 'va rog', 'pur si simplu',
)}\\b)`;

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
  word('(?:hurt|beat|beat up|hit|attack|shoot|rape) (?:him|her|them|someone|somebody|people|(?:my|the|our) ', any(FAMILY, 'boss', 'partner', 'girlfriend', 'boyfriend', 'ex', 'neighbours?', 'child', 'baby', 'dog', 'cat'), ')(?! at (?!home))'),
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
  return HARM.some((r) => parts.some((words) => r.test(words)));
}
