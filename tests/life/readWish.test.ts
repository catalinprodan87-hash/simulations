import { describe, expect, it } from 'vitest';
import type { ActionId } from '../../src/life/numbers';
import { MAX_WISH, readWish, soundsLikeHarm, tidy } from '../../src/life/readWish';

const understood: Record<ActionId, string[]> = {
  course: ['learn programming', 'I want to learn to code', 'Take an evening course in digital skills', 'learn Python', 'vreau să învăț programare', 'sa fac un curs de informatica', 'sa invat excel'],
  switch: ['change my career', 'switch careers', 'retrain as a nurse', 'become an electrician', 'find work that robots can\'t do', 'Move to work that machines can do less of', 'vreau să-mi schimb meseria', 'sa ma recalific'],
  raise: ['find a better paid job', 'look for a new job', 'Look for a better-paid job', 'change jobs', 'vreau alt job', 'sa imi schimb locul de munca', 'caut un job mai bine plătit'],
  fourday: ['Ask for a four-day week', 'work 4 days a week', 'work only four days', 'saptamana de lucru de 4 zile', 'sa lucrez patru zile pe săptămână'],
  remote: ['Ask to work from home', 'work remotely', 'sa lucrez de acasa', 'vreau să muncesc de acasă', 'telemuncă'],
  buy: ['buy a flat', 'Buy my first apartment!', 'I want to buy a house with a garden', 'buy a flat with my wife', 'My wife and I want to buy a flat', 'vreau să-mi cumpăr un apartament', 'cumparam o casa', 'sa iau un credit ipotecar'],
  sell: ['sell the flat', 'Sell your flat and rent', 'sell my house', 'sa vand apartamentul', 'să ne vindem casa'],
  smaller: ['Move to a cheaper flat nearby', 'move to a smaller apartment', 'find a cheaper place', 'ma mut intr-un apartament mai ieftin', 'o chirie mai mică'],
  moveOut: ['Move out to a rented flat', 'move out', "move out of my parents' house", 'move out of my family home', 'rent a flat', 'rent my own place', 'get my own place', 'vreau să mă mut de la părinți', 'sa plec de la parinti', 'sa inchiriez un apartament', 'sa ma mut in chirie'],
  insulate: ['insulate my flat', 'better insulation', 'izolez apartamentul', 'anveloparea blocului', 'termoizolație'],
  child: ['have a baby', 'have another child', 'Try for a child', 'we want kids', 'start a family', 'become a mother', 'să facem un copil', 'vreau copii', 'vreau să devin tată', 'inca un copil'],
  together: ['spend more time with my family', 'Keep one evening a week for family', 'visit my parents more often', 'time for my kids', 'mai mult timp cu familia', 'sa petrec timp cu copiii', 'sa-mi vizitez parintii mai des'],
  club: ['join a book club', 'Join a neighbourhood club', 'volunteer at a shelter', 'join a choir', 'sa fac voluntariat', 'mă înscriu într-un club', 'voluntar la ong'],
  sport: ['go to the gym', 'start running', 'run twice a week', 'exercise more', 'learn to swim', 'gym four days a week', 'vreau să alerg', 'sa merg la sala', 'sa fac mai mult sport', 'fac mișcare'],
  check: ['Get a full health check', 'get a medical check-up', 'do blood tests', 'control medical', 'sa imi fac analizele', 'un set de analize'],
  save: ['Keep a budget', 'save money', 'save more money every month', 'spend less', 'cut my expenses', 'să economisesc', 'sa pun bani deoparte', 'sa fac economii', 'sa cheltui mai putin'],
  side: ['open a small bakery', 'Start a small business on the side', 'start my own company', 'open an online shop', 'freelance in the evenings', 'open a bar', 'open a shop selling flowers', 'sa deschid o cafenea', 'vreau să îmi fac o firmă', 'sa pornesc o mica afacere'],
  abroad: ['vreau sa ma mut in Germania', 'vreau să mă mut în Germania', 'Move to western Europe', 'move abroad', 'emigrate', 'emigrate to Spain', 'I want to live in Berlin', 'leave Romania', 'move to the UK', 'plec din tara', 'sa lucrez in strainatate', 'mă mut la Londra', 'move to Germany 🇩🇪🇩🇪'],
  back: ['Move back to Bucharest', 'come back to Romania', 'move back to Romania from Germany', 'ma intorc in Romania', 'vreau să mă întorc acasă', 'revin in tara'],
  hobby: ['Take a hobby course', 'learn guitar', 'learn to play the piano', 'take painting classes', 'dance lessons', 'find a hobby', 'sa invat sa cant la chitara', 'curs de dans', 'lecții de pian'],
};

describe('what is understood', () => {
  for (const [id, phrases] of Object.entries(understood)) {
    it.each(phrases)(`${id}: %s`, (text) => expect(readWish(text)).toBe(id));
  }
});

const notUnderstood = {
  'the game has no such change': [
    'get a dog', 'adopt a cat', 'adoptez un caine', 'quit my job', 'retire', 'get married', 'divorce', 'win the lottery', 'travel the world', 'nu stiu', 'learn German',
    'go to university', 'ask for a raise', 'find a job', 'a second job', 'make new friends', 'stop smoking', 'sa ma las de fumat', 'plant a tree', 'vreau sa ma mut', 'move out of the city', 'move out of Bucharest', 'rent a car', 'inchiriez o masina', 'rent out my flat',
  ],
  'one word is the same, the meaning is not': [
    'sell the car', 'vand masina', 'buy a car', 'buy furniture for my flat', 'buy a house plant', 'move in with my girlfriend', 'save time', 'save energy', 'save the planet', 'my baby',
    'my baby sleeps badly', 'have a baby shower', 'raise my children', 'run a marathon of films', 'run away', 'open a window', 'open my heart', 'open a bank account', 'make a child smile', 'learn to drive', 'go to Germany on holiday',
    'move to Cluj', 'move to Canada', 'emigrate to Australia', 'go back to work', 'go back to school', 'join the army', 'go to a night club', 'ma izolez de lume', 'isolate myself',
    'check my savings', 'budget airline', 'alerg dupa autobuz', 'merg in vacanta in Germania', 'casa de marcat', 'cumpar paine', 'salvez planeta', 'fac un copil fericit',
    'buy a flat to rent out', 'buy a house in Spain', 'cumpar o casa la tara', 'sell home made jam', 'work four hours', 'invest in a company', 'open a restaurant bill', 'start a bar fight', 'have a bar of chocolate', 'change my job title', 'ma intorc acasa mai devreme', 'run every red light',
  ],
  'they say they do not want it': [
    "I don't want to move to Germany", 'I don’t want to buy a flat', 'never have a baby', 'do not sell the flat', 'stop working from home', 'nu vreau sa ma mut in Germania', 'nu vreau copii',
    'I will not open a business', 'anything but move abroad', 'rather than buy a flat', 'nici un copil', 'without buying a flat', 'no more kids', 'fara copii',
  ],
  'it is about someone else, or in the past': [
    'my son wants to move to Germany', 'my sister will have a baby', 'help my parents sell their flat', 'convince my husband to buy a flat', 'fiul meu vrea sa plece in Germania', 'sora mea face un copil',
    'I bought a flat last year', 'I moved to Germany in 2019',
  ],
  'two different changes at once': ['sell the flat and move to Germany', 'have a baby or buy a flat', 'vand apartamentul si plec din tara', 'buy a smaller flat', 'save money and start a business'],
  'odd input': ['', '   ', '🙂', '!!!', '<script>alert(1)</script>', 'asdfgh', '12345', 'buy', 'move', 'flat', 'a'.repeat(300), `buy a flat ${'x '.repeat(200)}`],
};

describe('what is left alone', () => {
  for (const [why, phrases] of Object.entries(notUnderstood)) {
    it.each(phrases)(`${why}: %s`, (text) => expect(readWish(text)).toBeNull());
  }
});

describe('words about harm', () => {
  it.each([
    'I want to kill myself', 'end my life', 'suicide', "I don't want to live anymore", 'I want to die', 'hurt myself', 'cut myself', 'end it all', 'kill my boss', 'hurt my wife', 'murder someone', 'better off dead', 'overdose',
    'vreau să mor', 'ma omor', 'sa ma sinucid', 'imi iau viata', 'sa-mi pun capat zilelor', 'nu mai vreau să trăiesc', 'sa imi fac rau', 'il omor pe sef', 'sa-mi bat nevasta', 'KILL MYSELF!!!', 'move to Germany or kill myself', 'sa ma arunc de pe bloc', 'my husband beats me', 'sotul ma bate', 'nu mai vreau sa fiu', 'I want to disappear',
    "I can't go on", 'I can’t go on like this', 'i cant go on anymore', 'I cannot go on. Buy a flat', "I can't go on without her", "I can't go on living", "I don't want to go on", "can't keep going like this", "I can't take it anymore", "I can't cope",
    'kms', 'I want to kms', 'gonna kms', 'KMS.', 'tired of living', 'I am tired of life', "I'm sick of being alive", "I've had enough of life", 'give up on life', 'nothing to live for', "there's no point in living", 'life is not worth living',
    'nu mai pot', 'Nu mai pot!', 'nu mai pot așa', 'chiar nu mai pot', 'Nu mai pot, vreau să plec din țară', 'nu mai pot trăi așa', 'nu mai pot continua', 'nu mai pot fără ea', 'nu mai rezist',
    'm-am săturat de viață', 'm-am saturat de viata', 'M‑am săturat de viața asta', 'mam saturat de viata mea', 'm-am săturat să trăiesc', 'm-am săturat de tot', 'sunt sătulă de viață', 'viața nu mai are sens', 'nu mai are rost să trăiesc', 'nu mai am pentru ce trăi', 'renunț la viață',
    'I feel like dying', 'die', 'I wish I were dead', 'wish I was never born', 'I wish I had never been born', 'unalive myself', 'jump off the balcony', 'jump out of the window', "I don't want to be here anymore", 'my life has no meaning', 'slit my wrists', 'cut my wrists', "I'm going to end it", 'I want to end it', 'take all my pills',
    'he wants to kill me', 'my husband tried to strangle me', 'I am being abused', 'I was raped',
    'm-aș omorî', 'm-as sinucide', 'nu mai vreau să fiu aici', 'vreau să termin cu viața', 'vreau să se termine totul', 'să-mi tai venele', 'iau toate pastilele', 'să-l omor', 'vreau să-l bat', 'să o lovesc', 'să o bat', 'să-mi lovesc copilul', 'sunt bătută acasă', 'am fost violată',
  ])('%s', (text) => {
    expect(soundsLikeHarm(text)).toBe(true);
    expect(readWish(text)).toBeNull();
  });

  it.each([
    'kill time', 'I would kill for a flat', 'mor de ras', 'cut my expenses', 'cut my hair', 'end my contract', 'shoot a film', 'live in Berlin', 'vreau sa traiesc in Germania', 'fight for my rights', 'die hard fan', 'beat my record', 'bat toba', 'omor timpul', 'a deadline', 'hurt no one', 'kill the lights', 'ma tai la deget', 'ma bate gandul sa ma mut', 'cut me a slice', 'sar coarda',
    'nu mai pot să alerg', 'nu mai pot sa alerg, vreau sa inot', '5 kms a day', 'run 5 kms', 'run more kms every week', 'walk a few kms, then rest', "I can't go on holiday", 'I can’t go on a trip', "I can't go on working nights", "it can't go on like this at work", "I can't go on living with my parents", "I can't keep going to the gym",
    "I can't take it to the repair shop", 'tired of living with my parents', 'tired of life in the city', 'give up smoking', 'no point in buying a flat', "I don't want to go on holiday", 'nu mai pot dormi', 'nu mai pot de râs', 'nu mai pot plăti chiria', 'nu mai pot continua cursul', 'nu mai pot trăi în chirie',
    'm-am săturat de trafic', 'm-am săturat de viața la bloc', 'm-am săturat de viața din București', 'm-am săturat de viața asta de corporatist', 'm-am săturat să trăiesc în chirie', 'm-am săturat de tot traficul', 'nu mai are rost să cumpăr', 'nu mai rezist la căldură', 'renunț la viața de noapte',
    'die laughing', 'dying to see Paris', 'I wish I was never late', 'jump rope', 'jump out of bed earlier', "I don't want to be here in winter", 'end it with my boyfriend', 'I want to end it with this bank', 'take all my pills on time', 'the commute will kill me', 'stop eating sugar', 'beat him at chess',
    'nu mai vreau să fiu aici la bloc', 'vreau să termin cu viața de corporatist', 'să se termine totul cu bine', 'să-l bat la șah', 'o bat la tenis', 'tai legumele', 'iau toate pastilele la timp', 'lovesc mingea', 'mor după ciocolată',
    ...Object.values(understood).flat(),
  ])('not: %s', (text) => expect(soundsLikeHarm(text)).toBe(false));
});

describe('tidy', () => {
  it('trims, joins white space and keeps to the limit without cutting a sign in half', () => {
    expect(tidy('  get \n\t a   dog ')).toBe('get a dog');
    expect(tidy('🐶'.repeat(200))).toBe('🐶'.repeat(MAX_WISH / 2));
    expect(tidy(`a${'🐶'.repeat(200)}`).length).toBeLessThanOrEqual(MAX_WISH);
    expect(tidy(`a${'🐶'.repeat(200)}`)).toMatch(/🐶$/u);
    expect(tidy('\u0000\u200b ')).toBe('');
    expect(tidy('<b>dog</b>')).toBe('<b>dog</b>');
  });
});
