# Your 2040, the living game: design

Status: **approved by the user on 31 Dec 2026.** It replaces the version table in 2026-12-29-your-2040-game-design.md; where the two differ, this one counts. Release 4 is being built: docs/superpowers/plans/2026-12-31-your-2040-r4-plan.md.

## 1. What and why
**In the user's words:** "a game where you can make decisions every year, decisions which change your future", with events that "pop-up by life probability and character data", where "the starting point it's not the same for everyone", and where "even if the user doesn't make any decisions, the world changes anyway".

**The core sentence:** two people never have the same odds, one person never has the same odds in two different years, and luck still decides.

**Non-goals:** advice; accounts; outcomes made up by live AI; life after 2040; other languages than English.
**Anti-goals:** a score; a "right" choice; an event because the story needs one; a label on a person because of where they live.

## 2. What the user decided (31 Dec 2026)
| Subject | Decision |
|---|---|
| Purpose | Both, life first: live a life; at big decisions compare 100 lives each way |
| Whose life | Shared with other people: their own lives or invented ones. The app behaves the same |
| The world | Nobody knows the future: start from 2026, follow the most probable course, add luck |
| Live Claude | Later, as an option. Outcomes are always calculated |
| Questions at the start | Education, habits and health, how you get on at home, childhood and support, and five more by priority. It may take long; every question has a skip |
| Neighbourhood | Mostly the person; the place adds a small, labelled part |
| Odds | "Why it happened", on tap |
| Pace | 3 or 4 moments a year |
| Death of the player | At the real rate |
| Your people | You influence, they decide |
| End | 2040 |
| Language | English only |
| Heavy events | Included, topics can be switched off |
| Missing data | Best assumption, labelled |
| Reviews | One review per release (now in CLAUDE.md) |

## 3. Where the live version falls short (measured 31 Dec 2026)
600 lives each, from 2026 to 2040, for three people of 38: an office worker in Titan (EUR 1,500), a single service worker in Rahova (EUR 600), a tech worker in Aviatiei (EUR 3,500).

- **Job losses between 2027 and 2033:** 9 to 10 in every 100 lives for all three in the managed future, 10 to 11 in the AI boom.
- **Falling ill for long:** the same for all three. Income and education play no part.
- **Separation:** depends on the couple's age and on nothing else: not on money, children, conflict or the year.
- **The year:** in the AI boom the office worker's yearly chance of losing the job goes from 1.4% in 2026 to 1.9% in 2035. That link exists, but 10 of the 41 world and city indicators reach a life.
- **Decisions:** one a year. Money left over disappears, because luck decides how much is saved.

## 4. How a chance is made
```
usual rate for this age and gender           (Romania, published)
  x your start      education, job, money, health, family, a little the place
  x this year       jobs, AI, prices, care, as they are in this life's world
  x what happened   your history: jobs lost, debt, conflict, habits
  x your choices    and what your people chose
  = your chance this year  ->  luck decides
```
**Rules that keep it honest**
1. **The group must fit the statistics.** Over all people of an age together, every chance has to come back to the published rate. If poorer people get higher odds, richer people get lower ones.
2. **Nothing is counted twice.** Low income, little education, a poor area and poor health come together. Each link counts only what is left after the others.
3. **Going together is not causing.** People who do sport are healthier partly because healthy people do sport. The start may use the whole difference; a decision may use only the part that studies call an effect.
4. **Chains are checked as a whole.** Job lost, debt, conflict, separation: each step can be right and the chain still too common. Long poverty, lone parents and repeated job loss are compared with real shares.
5. **Every number has a low, a middle and a high value,** a source or a stated assumption, and a label. Order: Romania, then Europe, then studies from elsewhere, then an assumption.
6. **The game speaks of chances in a group,** never of what a person is or will do.

## 5. The same decision in 2028 and in 2035
Four things have moved, even when nothing was decided:

| What moved | Example: looking for a better job |
|---|---|
| The world | More tasks done by AI, other unemployment, other pay |
| You | Seven years older; near 50 it takes longer to find work |
| Your history | Years in the job, savings, health, a course from 2026 that has aged |
| Your people | A child of 8 is now 15; a parent may need help |

## 6. The world
**Disagreement with "choose the most probable future":** nobody can give the three written futures reliable chances, and picking one would make every life share one world. Proposal instead:
- Each life draws its own world. It starts from 2026 and moves year by year between the three written futures. Most lives stay near the middle, some drift far. How far is a stated assumption, checked against how wrong past forecasts were.
- **Shocks** can come in any year, as often as in the past: recession, energy crisis, epidemic, a strong Vrancea earthquake, war coming closer. Rates to be researched.
- The player notices the world through news, prices, jobs and the map. The 2040 page says which course it took.
- The 100 lives use 100 worlds, so results spread more than today. That is more honest.
- Choosing a future by hand stays, for comparing. Story mode, Explore and Compare keep the three written futures.

## 7. The questions at the start
Six short chapters, each with "Skip this chapter", each question with "Skip". A skipped answer is drawn from what is usual for people like you, and the game says so.

| Chapter | Asks | Moves mostly |
|---|---|---|
| 1. You (today's questions) | age, gender, place, home | everything |
| 2. Education and work | education, kind of work, contract, years in the job | pay, losing and finding work, AI |
| 3. Money | pay, savings, debts and loans | debt, stress, choices you can afford |
| 4. Health and habits | illness, smoking, alcohol, drugs, sport, sleep, how you feel | illness, addiction, death, work |
| 5. Your people | partner (age, work, health, years together), each child (school, friends, health), parents; closeness and conflict | family events |
| 6. Your past and support | childhood money, who can help with money or time, friends | how hard a fall hits, how fast you recover |

**The five added by Claude, by priority:** (1) each child's school, friends and health; (2) the partner's education, work and health; (3) debts and loans; (4) how secure the job is; (5) how you feel: stress, mood, loneliness.

**Not asked:** ethnicity, religion, politics. They are sensitive and would tempt to label. The cost is real and is said openly: discrimination, for example against Roma people, exists and the game then shows it too low.

Everything stays on the device. Habits and health are saved only when the person chooses to save the life.

## 8. What can change what
Strong = S, some = s, almost none = -. "Now" says what the live version has.

| Area | Your start | The year | Your people | Your choices | Now |
|---|---|---|---|---|---|
| Losing the job | S education, contract, kind of work | S jobs, AI | - | s course, change of job | age, kind of work, year |
| Finding work, pay | S education, age | S | s who shares the care | S | age, year |
| Money left, debt | S | S prices, rent, energy | S children, one or two incomes | S spending, saving, loans | costs yes; saving is luck |
| Long illness | S age, income, education, habits | s air, care | s stress at home | s habits, checks | age, gender, air, sport |
| Addiction | S habits today, work, mood | s | S family, friends | s asking for help | missing |
| Separation | s age, years together, children | - no sound source yet | S conflict, closeness | s talking, counselling, time | age only |
| Child: school | S parents' education, money | s | S conflict, friends | s time, lessons, school | the same for every child |
| Child: bad company, drugs | s | s | S friends, closeness, school | s | missing |
| Mood, loneliness | S health, money | s | S | s | friends only, simple |
| Parents: illness, death | S their age | s care | - | - on dying, S on time and money | yes |
| Home | S money, inheritance | S prices, rates | s | S | yes |
| Victim of crime or violence | s | s | S | s leaving, asking for help | missing |

**What a choice almost never changes:** an accident, a parent's death, a recession, most serious illnesses in a single year. The game says so instead of pretending control.

## 9. Memory
New things followed for each life: closeness and conflict with the partner; for each child school, friends and closeness; stress and mood; habits; debts; years in the job. Each moves a little every year by itself and more through events and choices. They are shown in words ("You and Ana talk less than last year"), never as bars out of 100.

## 10. Events
**Three kinds.** *Turning points* stop the game and need a decision. *Ordinary moments* fill quiet years at their real rate. *World news* changes the odds for everyone. If a year brings nothing, the game says so and goes on: no event is added for excitement.

**Chains matter more than numbers.** Twenty linked events make more different lives than a hundred separate ones.

| Area | First events | Choices, examples |
|---|---|---|
| Couple | more arguments; partner wants a break; someone else shows interest in you; partner has met someone; separation; new partner; wedding | talk, counselling, more time, agree, wait, leave |
| Child | marks fall; new friends; first love; truancy; bad company; bullied; tries drugs; wants to quit school; which school; leaves home; pregnancy as a teenager | time, limits, talk to the school, lessons, change school, let be |
| Work | firm cuts jobs; AI takes over part of the job; offer elsewhere; conflict with the boss; burn-out; offer abroad; unpaid wages | take, refuse, learn, complain, leave |
| Money and home | rent rises; big repair; loan rate rises; fraud; debt collector; inheritance; building found unsafe in an earthquake | pay, borrow, move, ask family, contest |
| Health and habits | warning at a check; accident; drinking more; depression; addiction; long illness | doctor, stop, hide it, ask for help |
| Parents and wider family | fall; dementia; needs daily help; death; conflict about an inheritance; a brother or sister needs money | care, pay for care, share, refuse |
| Friends and chance | friend abroad; friendship ends; victim of theft; small win | go, call, let be |

**Your people decide too.** A choice moves their chance. They can still do something else.

**Heavy topics** (addiction, violence, suicide, death of a child) are told plainly, without detail or method. One question at the start leaves topics out. The player's own suicide is never played. Romanian help lines, checked before each release, are one tap away. With a topic off, the results say that they leave it out.

**Texts and rules are data files,** one per event: who can get it, the chance and what moves it, the choices, what each changes for whom, the sentences, the sources. A new event then needs little or no new code, and one automatic check covers them all.

## 11. Your own decisions
Map as the menu: tap the home, a person, the workplace. Limits are time, money and energy, not a fixed number. A decision can take years (a course, a loan, a habit). Big ones offer **"See 100 lives each way"**: separate or stay, move or stay, a child or not, abroad or not. It shows what happened to each member of the family, and never says which is right.

## 12. Death
At the real rate for age and health. The life ends; the page says what happens to partner, children, home and debts up to 2040, and offers the same start with new luck. Off when the topic is switched off.

## 13. Screen
```
+ 2031 - You, 43 --------- EUR 1,595 left - 14 h free +
|                                                     |
|            MAP, the whole screen                    |
|            tap home, people, work                   |
|   +-- Your partner wants to separate ------------+  |
|   | Try counselling - Talk - Agree - Wait        |  |
|   +----------------------------- Why? -----------+  |
+ Money    Work    Family    Home          Next year -+
```
Money opens the month: income, rent or loan, food, electricity, heating and gas, water, transport, each child, what is left and what you do with it, year by year.

## 14. Approaches considered
- **A. Calculated engine with event files (recommended).** Odds from data, texts and rules in files. Same rules for everyone, can be checked, free, works offline. Costs research, and texts repeat after many lives.
- **B. Live Claude decides what happens.** Endless variety. The odds would have no source and could not be compared between 100 lives; it costs money per life and sends private data away.
- **C. A mix, with Claude judging only unusual situations.** Tempting, but one life would then hold two kinds of truth. Claude may later understand own words and tell the story, on top of A.

## 15. Releases
| Release | What you get | Why here |
|---|---|---|
| **4. Your money and the big map** | Costs split and followed year by year, the cost of each child, saving as your decision, clearer job results, full-screen map with the decisions on it | Everything else is paid from this; useful at once |
| **5. Your start and your world** | The six chapters, odds by person, a world drawn for each life, "Why?" | The heart of the game. Events built before it would have to be redone |
| **6. You, your partner, your child** | The event engine, memory, about 15 linked events, several decisions a year, "100 lives each way" | The proof that it is a game. Stop and play before going on |
| **7. The rest of life** | Work, health and habits, parents, money, chance, shocks, death: about 25 more events | Same pattern, mostly files |
| **8. More places** | Ferentari, Tineretului and others | Makes the unequal start visible; changes odds little |
| **9. Claude, optional** | Own words understood, story told | Only when the game is good without it |

"Beyond Bucharest" waits until after 9. **Months:** not a release of its own. Events get a season inside the year; a decision every month would be 168 rounds, and almost all sources are yearly.

## 16. Building faster
- One review per release, of rules, numbers and privacy; small findings go to the next release (CLAUDE.md).
- Research first, for all the events of a release together, then building.
- Random lives by the thousand check every event file: rates, chains, sentences.
- One small playable step before a big one.

## 17. Risks
- **Research is the bottleneck,** not the code. Data for Romania by education and income exists for some areas and is thin for family life. Many effects of choices will be marked Speculative.
- **False precision.** More questions feel more exact than they are. The spread stays visible.
- **Old saved lives** can't be carried into new rules. They are kept as they were, or started again with the same answers.
- **Speed.** 100 lives each way with more rules, on a phone, must stay under a few seconds. Measured in release 5.
- **Other people play it.** Sensitive questions need the clearest words about where the answers stay.
