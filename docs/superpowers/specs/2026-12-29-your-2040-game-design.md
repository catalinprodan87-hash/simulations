# Your 2040, the game: design and versions

Status: waiting for the user's confirmation. Date: 29 Dec 2026.
Replaces section 12.2 (Your 2040) of the first design, and its non-goals "a 3D, game-style world" and "stepping in" as far as the visitor's **own life** goes. Nobody can change the world's events.

## 1. What and why
**User's words:** the app goal becomes "your 2040"; it should feel "like you're in a videogame, exploring your possible life and make some choices (only if you want)". Keep the other exploring features. "The outcome it's not positive and not negative, it's based on actual data and the best assumptions. The life it's not fair, it's just life."

**Goals**
- You create a character, say what matters to you, choose a future, and live 2026 to 2040 in a real 3D Bucharest neighbourhood.
- The map shows your life and the city changing, year by year.
- Each year you can take a suggestion, write your own, or change nothing.
- Every number has a source or a stated assumption and a confidence label, one tap away.

**Non-goals:** financial, medical or legal advice; live AI; accounts; changing world events.

**Anti-goals:** a score, or winning and losing; suggestions that nearly always work; the three futures feeling the same; decorative "future" objects with no data behind them; slow or confusing on a phone.

## 2. The app around it
- **Mankind 2040 entry:** "Live your 2040" is the first and largest button. Below it, "Explore the world": Story mode, Explore, Compare, Reality check, How this works. None of these lose anything.
- **From inside a life:** links open Explore and Compare at your future and year, with "Back to my life". The life is kept in memory while the app stays open.
- **The 40 written lives** (today's Your 2040) stay as "Sample lives", because they also cover Romania and the world. Version 4 decides their future.

## 3. What the prototype taught us
Measured over 240 random people with the prototype's placeholder numbers:

| Finding | Measured | What the app does instead |
|---|---|---|
| Following the suggestions made life better for 97% of people | +22 points on average, against -2 without changes | Actions can fail or backfire, at researched rates |
| Two thirds of the suggestions had no downside | 67% | Every action has a cost in money, time, risk or closeness |
| "Helps in all 3 futures" said nothing | 98% of suggestions | Show results out of 100 lives, per future |
| The same person ended almost the same in each future | 4.6 points apart | Each future reaches the person through jobs, prices, rent, health and migration, with researched strengths |

## 4. The life model
- **Input:** gender, age, work, who you live with, home, income at home, savings, neighbourhood, and up to five things that matter.
- **One step a year.** City numbers come from the app's data for that future. Personal numbers (pay by job, age and gender; living costs; home prices and loans; chances of job loss, illness, separation, birth; what each action changes) live in one new data file. Each has a low, middle and high value, a confidence label, and a source or an assumption. The data check covers it.
- **Luck is real.** Each life draws its own luck, so the same choices can end differently. A replay of the same life in another future keeps the same luck, so the difference comes from the future.
- **100 lives like yours.** The model runs 100 lives with your data in the background. This gives sentences such as "61 of 100 people like you kept their job", and shows at the end where your life falls among them.
- **Hard things happen** at their real rates: job loss, illness, separation, debt, the death of a parent. One exception, stated openly in How this works: the player does not die.
- **Gender** changes pay and health only where data shows it. "Another gender" uses the average of women and men, and says so, because the statistics have no better number.
- **Meters** exist only for what you chose. There is no total.

**Checking the principle:** automatic tests compare thousands of simulated lives with the source data (job loss, births, separation, illness, home ownership, income spread). They check that the rates match. No test asks for a share of happy or unhappy endings. A short balance report lists how often each action helped, did nothing or hurt, for a person to read.

## 5. Suggestions and choices
- Up to three a year, ordered by how often they bring people like you closer to what you chose.
- Each says what it costs and its result out of 100 lives: "helped 58, changed little 25, hurt 17", with the other futures one tap away.
- If nothing helps, the app says so.
- **Write your own:** matched by keywords, always shown back before it counts. If it can't be calculated, it goes into the story and the numbers stay the same. No live AI.
- **Rhythm:** every year can be changed. In Play, quiet years pass by themselves and the game pauses only at turning points (job lost, child born, rent jump, illness), so 14 years don't feel like 14 forms.

## 6. The map
- Real buildings, streets, parks and water, prepared once per neighbourhood from OpenStreetMap and shipped with the app.
- Three layers: your life (home, family, work, moves), your city (objects tied to a news item or a number in the data), the mood (light, haze, lit windows, tied to energy prices, air and heat).
- Every city object can be tapped for the news item, year and label, and says it stands at an example spot. No real school, clinic or shop is ever shown closing.
- If you made changes, a dashed outline shows where you would live without them.
- Slow phones get fewer details automatically. Without 3D, the life still works with a flat picture of the neighbourhood.
- The look follows the Almanac style already in the app, with one yellow for "you".

## 7. Approaches
**The 3D map**
- *Own 3D scene (three.js), neighbourhoods prepared in advance:* game feel, full control of light and objects. Costs a second map engine, loaded only for this screen, and each neighbourhood must be prepared. **Picked:** it is what the user played.
- *The current map with 3D buildings:* the whole city at once, but little control and no game feel.
- *Drawn pictures:* light, but no real city.

**The life**
- *Calculated with luck, from researched numbers:* fits any person, honest about uncertainty. **Picked.**
- *Calculated without luck (the prototype):* simpler, but every life is tidy and fair.
- *Written lives:* the best prose, but only 40 people.

## 8. Versions
| Version | What you get |
|---|---|
| **1. Your life** | The full game in Titan, with researched numbers, luck, the 100 lives, suggestions, your own choices, all three futures and the new entry page |
| **2. Your city** | Six neighbourhoods, one per sector; moving between them; metro routes; more city changes |
| **3. Your people** | Partner, children and parents as characters with their own events; an "And if?" test, such as losing your job in 2030; saving a life on your device, only if you choose to; read aloud |
| **4. Beyond Bucharest** | Other Romanian cities, real data for the main countries Romanians move to, a look inside your home |

Each version is complete, goes live only after the full test, and is followed by the user's feedback before the next one is planned.

## 9. How version 1 is built
| Wave | At the same time | Then |
|---|---|---|
| 1. Foundation | (a) research the personal numbers; (b) life model with luck, on test numbers; (c) 3D neighbourhood | independent check of the research |
| 2. Game | (d) character, future and year screens; (e) suggestions, 100 lives, own words; (f) entry page and links | real numbers go in |
| 3. Truth | (g) balance report and rate tests; (h) phone, keyboard and screen-reader checks | whole review, fixes, full test, `main` |

Each part has its own files, so several agents can work side by side without touching each other's work. The current app stays live until version 1 passes.

## 10. Left to the builder
File names, the exact list of actions (start from the prototype's 21, drop those with no usable data), drawing details, and text within the content rules.
