# Two lives: design brief

Status: approved by the user on 30 Dec 2026. No plan yet.
Prototype: `docs/superpowers/prototypes/two-lives/page.html`. A throwaway test: open it in a browser.

## 1. What and why

A short life game. You live the same life twice, side by side: in a small connected village and in Bucharest. At each moment you say what you would really do, and see how that plays out in both places.

It asks two questions:

1. **Can people live close enough that nobody is alone, and still be free?**
2. **How far is what you would do from what you wish you would do, and does the place you live in change that?**

It started as "a community that shares everything, so there is more happiness, less anxiety and depression, and more safety through strong family and community". Testing a throwaway version narrowed that to closeness and to the things people leave unsaid.

It is the second simulation in the app, next to Mankind 2040. It is not part of Your 2040.

## 2. What the test version taught us

The user played it on 30 Dec 2026 and it passed.

- **The strongest moments were about saying or not saying something:** telling someone you are sad, telling someone you love them. In moments like these, what people would do and what they wish they would do can differ. Version 1 is built around that.
- **The film-making moment did not land.** It is removed.
- **"What kind of person are you?" needs two answers.** The need for people or for space can change with age, so it is asked at birth and again at 40.
- **Worth keeping.** From the village: children growing up together, neighbours who notice, shorter workdays. From Bucharest: a modern hospital, privacy, more people to meet.
- **Not picked:** equal shares, shared meals, nature. So "no money" and "cut off from the world" are not part of version 1.

## 3. Goals, non-goals, anti-goals

**Goals**

- Playable on a phone in about four minutes, with no account and no typing.
- At least one moment makes the player stop and think.
- Every number has a source or a stated assumption, as in the rest of the app.

**Not in version 1**

- Running the village: harvests, votes, mines, punishment, riots, factions.
- 3D scenes, a map, or a year-by-year life.
- A village the player designs. That is version 2.
- Saving results to a server or sharing them with other players.

**It fails, even if it works, when**

- it teaches a lesson. Speaking up must be able to go badly, and staying silent must be able to go well, as often as the evidence says.
- the village always wins, or was tuned so that it does not.
- it reads like a personality test or like therapy.

## 4. How it plays

1. **Start.** One line on what it is, then the first moment.
2. **A moment.** Age, situation, and the question "What would you really do?" with two answers.
3. **The outcome.** Two short texts, village and Bucharest, and the three measures move: happiness, calm, safety and belonging.
4. **On the four "unsaid" moments only,** one more tap after the outcome: "And what do you wish you would do?" Answers: the same, the other one, not sure.
5. **The end.** Both lives as two lines from birth to 80. Then: "Which life would you choose?" (the village, Bucharest, something in between).
6. **The gap.** "In 2 of 4 moments, you wished for something else." No judgement, no advice. One button: "Live the life you wished for". It replays with the wished answers and the same luck, so only the choices differ. It may turn out better or worse.
7. **What would you keep from each?** Two sets of choices, as in the prototype, then "Live again".

### The moments

| Age | Situation | Unsaid moment |
|---|---|---|
| 0 | You are born. Do you love having people around, or need your own space? | |
| 7 | School is over and you have three hours until dinner | |
| 16 | You have been sad for weeks and don't know why | Yes |
| 26 | You could work more | |
| 29 | You fall in love and are not sure they feel the same | Yes |
| 33 | Your first child is born | |
| 40 | Who are you now: more people, or more space? | |
| 42 | Your chest hurts on the stairs | |
| 47 | Your father is getting old, and you have never told him what he means to you | Yes |
| 51 | A close friend lies to you | Yes |
| 68 | Your partner dies | |

Start from the prototype's texts: short, concrete, second person, one small detail, no moral. The moments at 40 and 47 are new.

### The village

A connected village of about 1,000 people within reach of a city. People earn money, visit and move away. Children grow up together, neighbours notice, workdays are shorter, everyone has a door they can close, and a hospital can be reached, though not as fast as in Bucharest.

It is invented, so say so on the screen and in "How this works". Each effect comes from research on real places and real people: rural Romania, cohousing, intentional communities, and studies of close and distant neighbours.

### Luck

Each answer has two or three possible outcomes per place, with chances from the evidence. The prototype had one fixed outcome per answer. That is its biggest weakness, because it quietly said that one answer is right.

## 5. Data and honesty

The repository's core principle applies in full.

- **Throw away every number in the prototype.** They were guesses. The strength of the "people or space" setting was also adjusted by hand to make the choices matter more. That is not allowed here.
- Each outcome has a chance, three effects, a confidence label (`projection`, `estimate` or `speculative`) and at least one source id or assumption id.
- Studies that only show a link must not be written up as causes. State the step from "linked" to "leads to" as an assumption.
- After the numbers are set, play every combination of answers with many random draws and report the results. If one place or one kind of answer wins far more often, check the evidence and the assumptions. Never adjust the result.

### Evidence to start from

Found by web search, and only summaries were read. Open and check each one before using it.

| For | Finding | Source | Watch out for |
|---|---|---|---|
| 16, 29, 47 | Students who hid their emotions had less social support and felt less close to others | [Srivastava and others, 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC4141473) | 278 US students. A link, not proof of cause |
| 16, 29 | Hiding emotions before college predicted weaker close relationships at the end of it | [Four-year study](https://pmc.ncbi.nlm.nih.gov/articles/PMC3587109) | Students only |
| Unsaid moments, the end | Recent regrets tend to be about things done, long-term regrets about things not done | [Field replication, 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10282588/) | [Another replication was mixed](https://forrt.org/flora-replication-atlas/doi/10.1037/0022-3514.67.3.357/) |
| Belonging | Lonely people are twice as likely to get depressed | [WHO, 2025](https://who.int/news/item/30-06-2025-social-connection-linked-to-improved-heath-and-reduced-risk-of-early-death) | Works in both directions |
| Bucharest and rural Romania | Loneliness survey in all 27 EU countries, with downloadable data | [EU Loneliness Survey](https://data.jrc.ec.europa.eu/dataset/82e60986-9987-4610-ab4a-84f0f5a9193b) | Check the size of the Romanian sample |
| The village | Members of intentional communities report high life satisfaction | [Grinde and others, 2018](https://ideas.repec.org/a/spr/soinre/v137y2018i2d10.1007_s11205-017-1615-3.html) | 913 people who chose that life |

**Still to find:** what happens after people say they love someone; emergency care times in rural Romania against Bucharest; working hours and wellbeing; losing a partner, with and without close neighbours; privacy and gossip in small places; how the need for company changes with age. Where nothing good exists, write an assumption and label it speculative.

## 6. Approaches

| Way | For | Against |
|---|---|---|
| **A. Its own module in this app (recommended)** | Shares the home page, look, tests and publishing. Stays separate from Your 2040 | Needs its own data format and routes |
| B. A mode inside Your 2040 | Could reuse the life engine | That engine starts at 18, runs from 2026 to 2040 and is built on Bucharest numbers. It is also being changed right now |
| C. A separate site | Total freedom | Loses the shared look, checks and home page |

## 7. How it fits the app

Checked against `main` on 30 Dec 2026 (commit 6062945). Check again before you plan.

- **Work separately.** Version 3 of Your 2040 is being built on `claude/funny-edison-xqhzj9`. Use a new branch from the latest `main`, and do not change `src/life/`, `src/scene/` or `src/ui/life/`.
- **Routes.** `/sim/:id` opens the Mankind screens for any id. `two-lives` needs its own route ahead of it, loaded only when opened, as the life game is.
- **Data.** `src/data/schema.ts` fixes three futures, the years 2026 to 2040 and three levels. Do not stretch it. Give Two lives its own schema and files under `public/simulations/two-lives/`.
- **Data check.** `npm run validate:data` runs over the folders in `public/simulations/` and expects Mankind's files. Teach it to use the right check for each simulation.
- **Home page.** Replace the "Next simulation" card in `registry.json`. Reword the introduction, which now speaks only of futures up to 2040.
- **Look.** Use the app's own styles and fonts. In the prototype the village is `#0d7f69`, Bucharest is `#4246d8` and the player is `#ffb21a`. All three already exist in the app.
- **Keep from the prototype:** the two scenes side by side, people gathering around you as belonging grows, the sky moving from dawn to night through life, and the Next button always in reach on a phone.

## 8. Done when

- A full life plays from start to end at 390×844 and 1280×800, by touch and by keyboard, in light and dark, and with reduced motion.
- Every outcome has a source or an assumption, and the data check fails if one is missing.
- In the evidence report, speaking up sometimes goes badly and silence sometimes goes well.
- "Live the life you wished for" uses the same luck as the first life. A test proves it.
- "How this works" says what is invented, what is sourced and what is assumed.
- `npm run check` passes, and the user has played it on his phone and still feels something.

## 9. Care

- The moment at 16 is about ordinary sadness. Do not add self-harm or suicide.
- This repository is public. Do not put anything private about the user in texts, commits or documents.

## 10. Later, only if version 1 earns it

- **Version 2: the village you design.** Set how close neighbours are, how long people work and how open the village is, then live there as a third life.
- Ideas kept for later: repairing harm instead of punishment, grudges passed down in families, a year outside at 18, reliving your life as someone you judged.

## 11. My calls, for the user to check

- The village is connected, not cut off, and it uses money.
- Two lives in version 1. The village you design waits for version 2.
- The moment about an ageing father replaces the film-making one.
- Only the four unsaid moments ask what you wish you would do.
- The name is "Two lives".
