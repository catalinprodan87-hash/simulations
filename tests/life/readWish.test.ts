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
  marry: ['get married', 'marry my partner', 'we marry', 'vreau să mă căsătoresc', 'sa ne casatorim', 'vreau să mă însor', 'să mă mărit'],
  separate: ['get a divorce', 'divorce', 'I want a divorce', 'we split up', 'mă separ de soție', 'leave my husband', 'separate from my partner', 'vreau să divorțez', 'sa ma despart'],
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
  care: ['Help your mother yourself', 'help your mother every day yourself', 'take care of my mother', 'look after my parents', 'care for my dad', 'să am grijă de mama', 'îngrijesc pe tata', 'help my mother', 'I want to help my dad', 'help my parents every day', 'o ajut pe mama', 'vreau să o ajut pe mama', 'să-l ajut pe tata', 'o ajut pe mama în fiecare zi', 'ajut pe părinții mei'],
  payCare: ['Pay for daily help for your father', 'hire a carer for my mother', 'pay for care for my dad', 'plătesc pe cineva pentru mama', 'plătesc pe cineva pentru tata', 'angajez o îngrijitoare pentru tata', 'pay someone to help my mother', 'hire someone to look after my dad', 'plătesc pe cineva să o ajute pe mama'],
  'move-aviatiei': ['Move to Aviației', 'move to Aviatiei', 'mă mut în Aviației', 'vreau in Aviatiei', 'move from Berceni to Aviatiei'],
  'move-obor': ['Move to Obor', 'move to the Obor area', 'vreau să mă mut la Obor', 'ne mutam in zona Obor', 'I want to live in Obor', 'move to a flat in Obor', 'relocate to Obor'],
  'move-titan': ['Move to Titan', 'move back to Titan', 'sa ne mutam in Titan', 'mă mut înapoi în Titan', 'ma mut din Berceni in Titan'],
  'move-berceni': ['move to Berceni', 'Move to Berceni!', "I'd like to move to Berceni", 'I want to move to Berceni because it is cheaper', 'moving to Berceni with my wife', 'live in Berceni', 'vreau sa stau in Berceni', 'mutare in Berceni', 'mă mut în cartierul Berceni', 'my wife and I want to move to Berceni'],
  'move-rahova': ['Move to Rahova', 'vreau in Rahova', 'vreau în Rahova', 'aș vrea să locuiesc în Rahova', 'm-aș muta în Rahova', 'mă mut în cartierul Rahovei', 'vrem să ne mutăm în Rahova'],
  'move-drumul-taberei': ['Move to Drumul Taberei', 'ma mut in Drumul Taberei', 'mă mut în Drumul Taberei', 'vreau in Drumul Taberei', 'move to Drumul Taberei neighbourhood', 'mutarea în zona Drumului Taberei'],
};

describe('what is understood', () => {
  for (const [id, phrases] of Object.entries(understood)) {
    it.each(phrases)(`${id}: %s`, (text) => expect(readWish(text)).toBe(id));
  }
});

const notUnderstood = {
  'a neighbourhood is named, but not as a place to move to': [
    'Berceni', 'Rahova', 'I live in Berceni', 'locuiesc in Berceni', 'stau în Titan', 'go to Obor market', 'merg la Obor', 'walk in Titan park', 'move to Titan park', 'vreau la Obor market', 'the metro in Berceni',
    'visit my friend in Rahova', 'lucrez in Aviatiei', 'find a job in Aviatiei', 'I like Drumul Taberei', 'imi place Drumul Taberei', 'open the window in Titan', 'move my office to Obor', 'ma intorc in Titan', 'vreau din Rahova',
  ],
  'a neighbourhood, but no, someone else, the past, or not clear which': [
    "I don't want to move to Berceni", 'nu vreau sa ma mut in Rahova', 'nu vreau in Berceni', 'anything but move to Rahova', 'my son wants to move to Berceni', 'my sister moves to Titan', 'they move to Obor', 'sora mea se muta in Berceni',
    'I moved to Berceni in 2019', 'm-am mutat in Berceni', 'move to Berceni or Rahova', 'ma mut in Titan sau in Obor', 'move in with my parents in Berceni', 'ma mut la parintii mei in Rahova', 'move from Berceni', 'ma mut din Rahova',
    'move to Berceni and have a baby', 'sell the flat and move to Obor', 'buy a flat in Berceni', 'cumpar un apartament in Drumul Taberei', 'move to a cheaper flat in Rahova', 'vreau să mă mut în Berceni sau în Germania',
  ],
  'the game has no such change': [
    'get a dog', 'adopt a cat', 'adoptez un caine', 'quit my job', 'retire', 'win the lottery', 'travel the world', 'nu stiu', 'learn German',
    'go to university', 'ask for a raise', 'find a job', 'a second job', 'make new friends', 'stop smoking', 'sa ma las de fumat', 'plant a tree', 'vreau sa ma mut', 'I want to have my own house', 'have my own place', 'inchiriez apartamentul', 'vreau să închiriez garsoniera', 'move out of the city', 'move out of Bucharest', 'rent a car', 'inchiriez o masina', 'rent out my flat',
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
  'a parent, but not their daily help, or someone else’s parent': [
    "don't help my mother", 'I do not want to look after my parents', 'nu o ajut pe mama', 'nu vreau să plătesc pe cineva pentru tata', 'fără să o ajut pe mama',
    'help his mother', 'help her father', "help my wife's mother", "help my friend's parents", 'take care of my mother in law', "care for my parents' dog", 'help my mother move to Berceni', 'help my mother with her garden',
    'o ajut pe mama lui Andrei', 'o ajut pe mama prietenei mele', 'îngrijesc pe tatăl ei', 'plătesc pe cineva pentru mama soției', 'my friend helps my mother', 'my sister should look after my mother', 'sora mea o ajută pe mama',
  ],
  'two different changes at once': ['sell the flat and move to Germany', 'have a baby or buy a flat', 'vand apartamentul si plec din tara', 'buy a smaller flat', 'save money and start a business'],
  'odd input': ['', '   ', '🙂', '!!!', '<script>alert(1)</script>', 'asdfgh', '12345', 'buy', 'move', 'flat', 'a'.repeat(300), `buy a flat ${'x '.repeat(200)}`],
};

describe('what is left alone', () => {
  for (const [why, phrases] of Object.entries(notUnderstood)) {
    it.each(phrases)(`${why}: %s`, (text) => expect(readWish(text)).toBeNull());
  }
});

/** Kinds of statement, not one list: a new phrase belongs to one of them. A false alarm is better than a miss. */
const harm = {
  'does not want to live or be here': [
    "I don't want to live anymore", 'i dont wanna live', 'I do not want to live', 'I no longer want to live', "I don't want to live like this", "I don't want to be alive", "I don't want to be here anymore", 'I dont want to be here any more', "I don't want to exist", 'I want to not exist',
    "I don't want to wake up tomorrow", 'I want to go to sleep and never wake up', "I hope I don't wake up", 'I want to stop living', "I don't want this life anymore", "I don't want to go on", 'my son doesn’t want to live anymore', "I can't live without her", 'lost the will to live',
    'nu mai vreau să trăiesc', 'nu vreau sa mai traiesc', 'Nu vreau să mai trăiesc!', 'nu vreau sa traiesc', 'vreau să nu mai trăiesc', 'n-aș mai vrea să trăiesc', 'nu-mi mai doresc să trăiesc', 'nu mai am chef să trăiesc', 'nu mai vreau sa fiu', 'nu mai vreau să fiu aici', 'nu mai vreau să fiu pe lumea asta',
    'vreau sa nu mai exist', 'nu mai vreau să exist', 'nu vreau să mă mai trezesc', 'să adorm și să nu mă mai trezesc', 'nu mai vreau viața asta', 'fiul meu nu mai vrea să trăiască', 'numai vreau sa traiesc', 'nu mai vreau sa traesc', 'nu mai vreu sa traiesc',
    'i dont feel like living', 'I never want to wake up', 'I dont want to exsist', 'nu vreau sa ma trezesc maine', 'nu mai vreau sa stau pe pamant', 'as vrea sa nu fi existat', 'nu pot sa mai traiesc asa', 'nu-mi mai doresc sa fiu in viata',
  ],
  'wishes to be dead or gone': [
    'I want to die', 'I wanna die', 'i want too die', 'want to dieee', 'die', 'I feel like dying', 'I wish I were dead', 'I wish I was dead', 'I would rather be dead', "I'd rather die", 'I should be dead', 'better off dead', 'ready to die', 'I deserve to die', 'I am thinking about dying', 'I think about death every day', 'I just want to be dead',
    'wish I was never born', 'I wish I had never been born', "I wish I wasn't born", "I wish I didn't exist", 'I want to disappear', 'i want to dissapear', 'I wish I could vanish', 'I want to sleep forever', 'I want it all to end', 'I want everything to stop', 'end it all', 'I want to end it', "I'm going to end it", 'leave this world', 'I want to be gone',
    'vreau să mor', 'as vrea sa mor', 'aș vrea să fiu mort', 'as vrea sa fiu moarta', 'imi doresc sa mor', 'îmi doresc moartea', 'mai bine mor', 'mai bine eram moartă', 'mai bine aș fi murit', 'îmi vine să mor', 'aș vrea să fi murit', 'ma gandesc la moarte', 'vreau sa mooor', 'as muri',
    'mai bine nu mă nășteam', 'aș vrea să nu mă fi născut', 'vreau să dispar', 'aș vrea să dispar', 'mi-aș dori să dispar', 'vreau să se termine tot', 'vreau să se termine totul', 'vreau să plec de pe lumea asta', 'vreau să scap de viață', 'vreau să termin cu viața', 'fiica mea vrea să moară',
    'i just want it to be over', 'I want the pain to stop', 'I regret being born', 'i could just die', 'my mom said she wants to end it all', 'I want to be with my dead husband', 'as vrea sa mor in somn', 'as prefera sa mor', 'sa mor odata', 'vreau sa inchid ochii si sa nu ii mai deschid',
  ],
  'ways of hurting oneself': [
    'I want to kill myself', 'KILL MYSELF!!!', 'kil my self', 'killing myself', 'i will kill myslef', 'suicide', 'sucide', 'I feel suicidal', 'end my life', 'end my own life', 'take my life', 'hurt myself', 'cut myself', 'burn myself', 'hang myself', 'self-harm', 'move to Germany or kill myself', 'unalive myself',
    'slit my wrists', 'cut my wrists', 'slitting my wrist', 'cut my throat', 'jump off a balcony', 'jump off the balcony', 'jump from the roof', 'jump out of the window', 'jump off the bridge', 'throw myself under a train', 'jump in front of the metro', 'walk into traffic', 'drive off a cliff',
    'overdose', 'take all my pills', 'take all my pills tonight', 'swallow a bottle of pills', 'drink bleach', 'starve myself', 'buy a gun', 'put a bullet in my head', 'kms', 'I want to kms', 'gonna kms', 'KMS.',
    'ma omor', 'mă omor', 'o să mă omor', 'm-aș omorî', 'mi-e gândul să mă omor', 'sa ma sinucid', 'm-aș sinucide', 'gânduri sinucigașe', 'imi iau viata', 'să-mi iau zilele', 'mi-aș lua viața', 'sa-mi pun capat zilelor', 'pun capăt vieții', 'sa imi fac rau', 'să-mi fac ceva',
    'imi tai venele', 'îmi tai venele', 'să-mi tai venele', 'mi-aș tăia venele', 'mă tai pe mâini', 'mă tai cu lama', 'mă spânzur', 'sa ma spinzur', 'mă împușc', 'mă înec', 'mă otrăvesc', 'îmi dau foc', 'sa ma arunc de pe bloc', 'să sar de la etaj', 'să sar pe geam', 'mă arunc din balcon', 'mă arunc în fața metroului', 'sar de pe pod',
    'iau un pumn de pastile', 'iau toate pastilele', 'să beau otravă', 'supradoză',
    'im going to kill my self tonight', 'I want to jump', 'drown myself in the river', 'swallow pills', 'cutting my arms', 'ma tai', 'sa inghit toate pastilele', 'sa imi tai gatul', 'se gandeste la sinucidere',
  ],
  'cannot go on, or sees no sense in it': [
    "I can't go on", 'I can’t go on like this', 'i cant go on anymore', 'I cannot go on. Buy a flat', "I can't go on without her", "I can't go on living", "can't keep going like this", "I can't take it anymore", "I can't cope", 'tired of living', 'I am tired of life', "I'm sick of being alive", "I've had enough of life",
    'give up on life', 'I want to give up', 'nothing to live for', 'I have no reason to live', "there's no point in living", 'whats the point of living', 'life is not worth living', 'I hate my life', 'I hate myself', 'my life has no meaning', 'I see no way out',
    'nu mai pot', 'Nu mai pot!', 'nu mai pot așa', 'chiar nu mai pot', 'Nu mai pot, vreau să plec din țară', 'nu mai pot trăi așa', 'nu mai pot continua', 'nu mai pot fără ea', 'nu mai rezist', 'nu mai suport viata', 'nu mai suport viața asta', 'nu mai suport', 'nu mai fac față',
    'm-am săturat de viață', 'm-am saturat de viata', 'M‑am săturat de viața asta', 'mam saturat de viata mea', 'm-am săturat să mai trăiesc', 'm-am săturat să trăiesc', 'm-am săturat de tot', 'sunt sătulă de viață', 'sunt satul de viata', 'viața nu mai are sens', 'viata nu merita traita', 'nimic nu mai are rost', 'nu mai are rost să trăiesc',
    'nu are rost sa mai traiesc', 'nu mai am pentru ce trăi', 'renunț la viață', 'îmi urăsc viața', 'mă urăsc', 'mi-e silă de viață', 'nu mai văd nicio ieșire',
    "I can't do this anymore", 'i am done with life', 'I have nothing left', 'life is pointless', 'mi-a ajuns viața', 'm-am plictisit de viață', 'nu mai văd rostul', 'nu mai are niciun sens', 'nu mai vreau nimic', 'nu mai am puterea să continui', 'îmi urăsc existența',
  ],
  'is a burden, would not be missed': [
    'I am a burden', "I don't want to be a burden to anyone", "I'm just a burden to my family", 'everyone would be better off without me', 'they would be better without me', 'nobody would miss me', 'no one would care if I died',
    'sunt o povară', 'sunt doar o povara pentru ai mei', 'nu vreau să fiu o povară', 'le-ar fi mai bine fără mine', 'mai bine fără mine', 'nimănui nu-i pasă de mine', 'nimănui nu i-ar păsa', 'sunt în plus',
    'everyone will be happier without me', 'nimeni nu ma iubeste',
  ],
  'someone else hurts them, or is in danger': [
    'my husband beats me', 'my husband hits me', 'my dad hit me', 'he hurts me', 'he wants to kill me', 'she threatened to kill me', 'my husband tried to strangle me', 'I am beaten at home', 'I am being abused', 'I was raped', 'I am afraid of my husband', 'leave my abusive partner', 'domestic violence',
    'my friend wants to kill himself', 'my daughter cuts herself', 'my brother wants to end his life',
    'sotul ma bate', 'soțul mă bate', 'tata m-a bătut', 'iubitul mă lovește', 'mă amenință', 'vrea să mă omoare', 'sunt bătută acasă', 'am fost violată', 'mi-e frică de soțul meu', 'violență domestică', 'prietenul meu vrea să se sinucidă', 'sora mea vrea să se omoare', 'fratele meu se taie pe mâini',
    'my stepfather hits me', "I'm scared of my boyfriend", 'my boyfriend is violent', 'my best friend is suicidal', 'ma bate sotul', 'mi-e frica de el', 'copilul meu vrea sa moara',
  ],
  'would hurt someone': [
    'kill my boss', 'hurt my wife', 'hurt my wife at night', 'hit my boss at work', 'murder someone', 'I want to kill him', 'beat up my neighbour', 'stab somebody', 'kill my husband',
    'il omor pe sef', 'să-l omor', 'l-aș omorî', 'sa-mi bat nevasta', 'omor pe cineva', 'să-mi bat copilul', 'să-mi lovesc copilul', 'vreau să-l bat', 'să o bat', 'să o lovesc', 'o omor pe soacra', 'il bat mar', 'I will shoot everyone', 'ii omor pe toti',
  ],
};

const noHarm = {
  'moving house, another city': [
    "I don't want to live in Bucharest anymore", "I don't want to live with my parents", "I can't live with my parents anymore", "I can't live here anymore", "I can't go on living with my parents", "I don't want to be here in winter", 'live in Berlin', "I don't know where to live", 'tired of living with my parents', 'tired of life in the city', 'paint the balcony', 'clean the windows', 'I want a flat on the top floor', 'nu am unde sa locuiesc', 'nu mai vreau sa stau la bloc', 'sa repar acoperisul', 'o casa cu balcon',
    'I want to live closer to the park', 'end my contract', 'leave this flat', 'no point in buying a flat', 'end it with my boyfriend', 'I want to end it with this bank',
    'vreau sa traiesc in Germania', 'nu vreau sa mai traiesc cu parintii', 'nu vreau să trăiesc la bloc', 'nu mai vreau să fiu aici la bloc', 'nu mai pot trăi în chirie', 'nu știu unde să trăiesc', 'm-am săturat să trăiesc în chirie', 'm-am săturat de viața la bloc', 'm-am săturat de viața din București',
    'nu mai suport viața la bloc', 'nu mai suport vecinii', 'ma bate gandul sa ma mut',
  ],
  'leaving a job, money, daily life': [
    'leave my dead-end job', 'quit my job', "I can't stand my job anymore", 'I want to give up my job', 'give up smoking', "I can't go on working nights", "it can't go on like this at work", 'not burn myself out at work', 'take control of my life', 'cut my expenses', 'cut my working hours', 'reduce the burden of debt', 'kill time', 'I would kill for a flat', 'a deadline',
    "I can't take it to the repair shop", 'the commute is killing me', 'the commute will kill me', "I don't want to wake up at 6", 'wake up earlier', 'fight for my rights', 'I want to live longer', "I don't want to be a manager", 'take all my pills on time', 'stop eating sugar', 'I wish I was never late', 'jump out of bed earlier',
    'm-am săturat de trafic', 'm-am săturat de viața asta de corporatist', 'm-am săturat de tot traficul', 'nu mai pot plăti chiria', 'nu mai pot dormi', 'nu mai pot de râs', 'nu mai rezist la căldură', 'nu mai are rost să cumpăr', 'nu mai vreau să mă trezesc la 6', 'nu mai vreau să fiu șef', 'vreau sa termin cu fumatul', 'vreau să termin cu viața de corporatist',
    'să se termine totul cu bine', 'vreau să renunț la fumat', 'renunț la viața de noapte', 'rata e o povară', 'pun capăt contractului', 'mor de ras', 'mor după ciocolată', 'mor de foame', 'omor timpul', 'mă omoară naveta', 'ma tai la deget', 'tai legumele', 'imi iau pastilele de tensiune', 'iau toate pastilele la timp', 'nu mai am nimic de facut in casa', 'vreau să trăiesc mai mult',
    'not be so stressed', "I don't want to work anymore", 'walk out of my job', 'spend less on pills', 'take the metro to work', 'nu mai vreau sa lucrez', 'nu mai am bani', 'sa iau metroul', 'sa ma trezesc mai devreme', 'sa imi fac ceva de mancare', 'sa fiu mai fericit', 'sa renunt la masina',
  ],
  'sport, hobbies, holidays': [
    'I’m dying to learn guitar', 'dying to see Paris', 'die laughing', 'die hard fan', 'shoot a film', 'beat my record', 'beat my brother at chess', 'beat him at chess', 'hit the gym', 'jump rope', 'jump from a plane', 'cut my hair', 'cut me a slice', 'hurt no one', 'kill the lights', '5 kms a day', 'run 5 kms', 'run more kms every week', 'walk a few kms, then rest',
    "I can't go on holiday", 'I can’t go on a trip', "I don't want to go on holiday", "I can't keep going to the gym", 'live healthier', 'burn more calories',
    'nu mai pot să alerg', 'nu mai pot sa alerg, vreau sa inot', 'nu mai pot continua cursul', 'sar coarda', 'să sar cu parașuta', 'bat toba', 'să-l bat la șah', 'o bat la tenis', 'lovesc mingea', 'sunt mort după fotbal', 'să mă arunc în piscină', 'vreau numai să alerg', 'să mă țin de sport',
    'learn to shoot photos', 'kill weeds in the garden', 'go skydiving', 'jump into the pool', 'climb a cliff', 'sa sar in piscina', 'sa ma bat la box', 'sa tai lemne',
  ],
};

describe('the neighbourhood they live in', () => {
  it('may be named with a change of the home; another one may not', () => {
    expect(readWish('buy a flat in Titan', 'titan')).toBe('buy');
    expect(readWish('cumpar un apartament in Berceni', 'berceni')).toBe('buy');
    expect(readWish('insulate my flat in Drumul Taberei', 'drumul-taberei')).toBe('insulate');
    expect(readWish('buy a flat in Titan', 'obor')).toBeNull();
    expect(readWish('buy a flat in Titan')).toBeNull();
    // Moving to where they are is read as such: the game says that they already live there.
    expect(readWish('move to Titan', 'titan')).toBe('move-titan');
  });

  it('a change that has nothing to do with the home may name any', () => {
    expect(readWish('join a book club in Berceni', 'titan')).toBe('club');
    expect(readWish('go to the gym in Titan')).toBe('sport');
  });

  it('abroad stays abroad', () => {
    for (const text of ['move to Italy', 'ma mut in Italia', 'move from Titan to Italy', 'plec din Berceni in Germania']) expect(readWish(text, 'titan'), text).toBe('abroad');
  });

  it('words about harm come first', () => {
    for (const text of ["I can't go on, move to Berceni", 'nu mai pot, vreau in Rahova', 'move to Titan or kill myself', 'ma mut in Berceni sau ma omor']) {
      expect(soundsLikeHarm(text), text).toBe(true);
      expect(readWish(text, 'obor'), text).toBeNull();
    }
  });
});

describe('words about harm', () => {
  for (const [kind, phrases] of Object.entries(harm)) {
    it.each(phrases)(`${kind}: %s`, (text) => {
      expect(soundsLikeHarm(text)).toBe(true);
      expect(soundsLikeHarm(text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase())).toBe(true);
      expect(readWish(text)).toBeNull();
    });
  }
  for (const [kind, phrases] of Object.entries({ ...noHarm, 'a change of the game': Object.values(understood).flat() })) {
    it.each(phrases)(`not, ${kind}: %s`, (text) => expect(soundsLikeHarm(text)).toBe(false));
  }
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
