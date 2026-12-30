# Two lives: the evidence

What each source says, how each number was made, what was not found, and every later correction. All sources were opened on 30 December 2026. "Opened" says how much of it we could read: **full** (the full text), **abstract**, or **data** (the table itself).

The numbers are in `public/simulations/two-lives/life.json`; each `note` there shows its own arithmetic. Assumptions are in `assumptions.json` beside it.

## The scale

- 50 is the average adult in Romania. 10 points is one standard deviation. Values are rounded to 0.5.
- A standardised difference or coefficient counts × 10. An odds ratio counts ln(OR) × √3 / π × 10, which is ln(OR) × 5.513.
- Trials and studies that follow people and control for how they started count in full. A study that only shows a link counts at half (`a-link-half`).
- An answer stands for a habit: people who usually do it are 0.8 standard deviations above the average, the others 0.8 below (`a-habit`).
- Where a study does not say how results differ between people, the two outcomes lie 10 points apart around the average (`a-spread`). With unequal chances the rarer outcome lies further from the average. Where the two outcomes are themselves what was measured (love returned or not, the heart or not), the measured distance is used.

## The start: countryside and cities in Romania

Eurostat, degree of urbanisation: cities stand for Bucharest, rural areas are the starting point for the village. "Gap" is countryside minus cities in points of our scale, plus meaning better in the countryside. "Equal income" is the average gap over the five income groups.

| Measure | Source | Countryside | Cities | Gap as measured | Gap at equal income |
|---|---|---|---|---|---|
| Life satisfaction, 0 to 10, mean of 2021 to 2025 | `eurostat-life-satisfaction-place` | 7.56 | 7.86 | −1.85 | +0.35 |
| Happy always or most of the time, 2022 | `eurostat-happy-weeks` | 39.1% | 51.1% | −2.69 | −1.14 |
| Feels left out, 2022 | `eurostat-left-out` | 7.1% | 5.9% | −1.09 | +0.79 |
| Has someone to rely on, 2022 | `eurostat-rely-on` | 69.0% | 69.2% | −0.05 | +0.65 |
| Satisfaction with relationships, 0 to 10, 2022 | `eurostat-relationships-place` | 7.6 | 8.0 | −2.47 | −0.25 |
| Sees family at least weekly, 2022 | `eurostat-getting-together` | 55.2% | 46.9% | +1.84 | +2.90 |
| Sees friends at least weekly, 2022 | `eurostat-getting-together` | 42.7% | 39.5% | +0.73 | +0.76 |
| Depressive symptoms, 2019 | `eurostat-depressive-symptoms` | 4.8% | 3.2% | −2.33 | not published |
| Crime or vandalism nearby, 2023 | `eurostat-crime-area` | 4.9% | 6.8% | +1.92 | not published by five groups; above and below the poverty line the gap runs in opposite directions (4.0% against 7.1%, and 6.5% against 2.7%) |

- The spread of life satisfaction is not published. We took 1.62, worked out from the shares of low (9.3%), medium (60.9%) and high (29.8%) satisfaction in 2022 (`eurostat-life-satisfaction-levels`), and used it for satisfaction with relationships too.
- **The choice that matters most here:** the places are compared at equal income (`a-same-income`), because it is one person living twice, with the same work and the same pay in both. As measured, the countryside is about 2.3 points less happy. That gap would give a start of about 49.5 against 50.5 instead of 50 and 50.
- All gaps are links, so half is counted, and half of that goes to each place. Every result is under 0.25 and rounds to 50.
- The village gets 0.5 more calm for closer neighbours: 1 standard deviation × 0.054 × 10 (`neighbourhood-cohesion-2026`, `a-close-neighbours`).

## Source by source

| Id | Finding used | Who, and how | Opened | Limits |
|---|---|---|---|---|
| `neighbourhood-cohesion-2026` | More neighbourhood cohesion, less depression later: β = −0.054 (95% CI −0.091 to −0.018) | 12 studies that follow people, 62,677 people | abstract | Depression only; no link with villages |
| `norman-half-sd-2003` | The smallest change people notice is on average 0.495 of a standard deviation | 38 studies | abstract | Health questionnaires of patients |
| `jokela-london-2015` | The link between extraversion and life satisfaction does not depend on the neighbourhood | 56,019 Londoners, 216 districts; link only | abstract | One city; openness did depend on it |
| `kim-extraversion-2018` | Extraversion and life satisfaction: β = 0.232, 0.225, 0.217 in North America, weaker or absent in the UK, Germany and Japan | five samples, 952 to 18,683 people each; link only | abstract | No size given outside North America |
| `loneliness-personality-2019` | Extraversion and loneliness: r = −0.33, but −0.09 with the other personality traits controlled (used). Extraversion and worry (neuroticism): r = −0.49 | 29,625 Dutch adults; link only | full | The worry figure is not controlled for other traits |
| `solitude-balance-2023` | People who are usually alone more: stress −1.11 (0 to 6) from none to all of the day, no difference in satisfaction (0.10) or loneliness (−0.02). On a day with more time alone: satisfaction −0.47, loneliness +0.61, stress −0.42 | 178 adults, 21 days | full | Between people it is a link only; spreads not given |
| `outdoor-play-2026` | Each extra day of outdoor play a week at 2 to 4: odds 0.88 and 0.93 for the two worse paths of anxiety and low mood; 0.95 and 0.94 for behaviour problems (not used) | 4,151 Scottish children followed for years, many controls | full | No measure of the children's mood before, so it counts at half; the authors do not claim a cause. Parents' reports; younger than 7. Days a week: spread 2.2 to 2.5 |
| `reading-pleasure-2024` | Early reading for pleasure and total mental health problems: r = −0.07 | more than 10,000 US children; link only | full | Reading at an earlier age |
| `suppression-four-years-2012` | Hiding feelings before college, closeness at the end of it: −0.21 points, −0.24 with personality controlled; standardised −0.20 and −0.23 | 276 US students, four years | full | Closeness at the start was known for only 68 of them, and p < 0.10. Without that control, in the whole sample: −0.15. Students only |
| `suppression-college-2009` | Hiding feelings goes with less support from friends (−0.23 to −0.33) and less closeness (−0.23 to −0.46); weaker for support from parents (−0.07 to −0.17) | 278 US students, first term | full | Mostly reported by the students themselves |
| `suppression-positive-affect-2021` | Hiding feelings and good mood: r = −0.158 overall; −0.12 for hiding good feelings (used for love and the father), **+0.18** for hiding bad ones | 41 samples, 11,010 people; link only | abstract | +0.003 in Eastern countries. The +0.18 is so unlike the rest that it may be a misprint, so at 16 happiness is set to 0, not to a gain for silence |
| `suppression-support-2018` | Hiding feelings goes with less support (−0.40), support with less distress later (−0.21); direct effect 0.03, not significant | 544 US students | full | The path is a model, not a trial |
| `german-hours-2022` | Life satisfaction (1 to 5) per weekly hour −0.0013 to −0.0018; per income step +0.043 to +0.054 | about 2,488 Germans; link only | full | Very small effects |
| `overtime-depression-2016` | 50 hours or more: depression risk 1.241 (0.880 to 1.750); any overtime 1.075 (0.834 to 1.387) | 7 studies that follow workers | abstract | Neither is statistically clear |
| `sws-love-friend-2023` | 30% of adults had confessed love to a friend; for half of them it was not returned | national survey in the Philippines, end of 2022 | newspaper report | One country, friends only |
| `breaking-up-2011` | A break-up lowers life satisfaction by 0.24 and raises distress by the same | 1,295 unmarried US adults, same people before and after | full | Aged 18 to 35 |
| `bhps-life-events-2012` | In standard deviations, against the life expected without the event: first child +0.34 that year, nothing lasting; partner's death −0.73 that year, −0.20 later. In raw points (1 to 7), against their own earlier level, first change then lasting change: partner's death −0.81 and −0.40, lost job −0.40 and −0.14, wedding +0.31 and first child +0.24, nothing lasting | British people followed for years, with matched controls | full | Life satisfaction only. Against people without the event a wedding does leave something (0.28 of 0.48 points) and a lost job does not |
| `luhmann-life-events-2012` | Death of a partner or relative: life satisfaction −0.48, mood 0.36 better than that, −0.02 for each year of age above the average. Birth: life satisfaction +0.50, mood 0.43 lower than that | 188 publications, 65,911 people | full | Average age at a bereavement 55 |
| `buecker-life-events-2021` | Loneliness rises at once and stays higher after a first child and after a partner's death | Dutch panel with matched controls | abstract | No size in the abstract |
| `grandparent-support-2023` | Grandparents' support and the mother's mental health: r = 0.16 | 10 studies, 3,381 people; link only | full | May run both ways |
| `chest-pain-causes-2015` | Any heart disease behind 9.7 to 14.8% of chest pain seen by family doctors; stable 6.6 to 11.2%, acute 1.5 to 3.6% | 11 studies, about 6,500 patients | full | All adult ages. We use 12% for any heart disease, with the effects of an acute event |
| `heart-event-wellbeing-2022` | After an acute heart event, against comparable people: social life −0.44; low mood −0.20 and anxiety −0.12, neither clear; general mental health +0.45, better. After three to four weeks in the clinic social life was +0.30 | 70 patients of a Swiss clinic, compared with German norms | full | Small; average age 67; everyone had rehabilitation |
| `heart-attack-delay-2024` | Risk of death, new heart attack or heart failure within a year, adjusted: 11.3% if treated 60 minutes after the call, 20.2% at 120 minutes, 18.8% at 6 and at 12 hours. Not adjusted: 13.9% within two hours, 21.2% at 2 to 6 hours, 13.4% at 6 to 12, 28.7% later | 1,822 patients, Copenhagen | full | Counts from the call, so it does not measure waiting to call |
| `romania-heart-delay-2024` | Coming through another hospital adds 3.1 hours; 35.5% are treated within two hours | 500 patients, Bucharest heart institute | abstract | One centre |
| `affection-health-2020` | Showing affection and health: r = 0.23; stronger for giving than for receiving | meta-analysis; link only | abstract | Health in a broad sense |
| `gratitude-letters-2018` | Writers of thank-you letters overestimate the awkwardness and underestimate how good the reader feels | experiments | abstract | No size in the abstract |
| `confronting-2024` | People overestimate how badly others respond to being confronted | six experiments | abstract | No size, and no comparison with staying silent |
| `resilience-spousal-loss-2017` | 66% are back at their earlier life satisfaction after about four years, 34% fall further and do not fully recover | 421 widowed Australians, followed | full | Only 19% are as steady in bad mood |
| `widowhood-loneliness-2022` | Loneliness in the first year +18.8 points for women (+109%) and +31.0 for men (+217%); later +57% and +110% | 749 widowed Australians, followed | full | One question on loneliness |
| `weekly-contact-2021` | Aged 65 and over, seeing others weekly: odds of loneliness 0.84 (0.65 to 1.10) and 0.70 (0.52 to 0.94), of depression 1.00 | 4,026 English people; contact, loneliness and depression two years earlier are controlled | full | The first is not statistically clear |
| `widowhood-buffer-2014` | Relationships before or in the first year do not soften the loss | 2,055 widowed people in Germany, Britain and Australia, followed | abstract | Asked in broad questions |

## How the harder numbers were made

- **Loving company or space.** Happiness: 0.8 × 0.11 × 10 / 2 = 0.4. Calm: less worry +2.0 (0.8 × 0.49 × 10 / 2) and more stress −0.9 (0.8 × 1.11 × 0.2 × 10 / 2) conflict; the average is +0.5. Belonging: 0.8 × 0.09 × 10 / 2 = 0.4.
- **Hiding or saying what you feel** (at 16, 29 and 47). Belonging counts in full: 0.8 × 0.20 × 10 = 1.6. Calm goes through support: 0.8 × (0.40 × 0.21 + 0.03) × 10 / 2 = 0.5. Happiness: 0 at 16, where the feeling is a bad one; 0.8 × 0.12 × 10 / 2 = 0.5 at 29 and 47, where it is a good one.
- **Outdoor play.** ln(0.88) and ln(0.93) average −0.100, which is 0.55 points for each day. The spread is 2.35 days a week (the average of ages 2 to 4). 0.8 × 2.35 × 0.55 = 1.0, half of it 0.5. More reading takes 0.3 back, so 0.2, which rounds to 0.
- **Working more.** ln(1.241) × 5.513 = 1.2 less calm.
- **Help after the birth.** Parents who see family weekly, at equal income: 64.5% in the countryside and 51.7% in the cities. Help adds 0.6 calm where it comes and takes 0.6 where it does not: +0.2 in the village, 0.0 in Bucharest. Not by income, the gap for couples with children runs the other way (54.4% and 57.9%).
- **A heart event.** Happiness 0, calm −1.5, belonging −4.5. One long delay costs (20.2% − 11.3%) × 4.5 = 0.4, rounded to 0.5, of belonging. After two hours more delay adds nothing measurable, so the village and waiting do not add up. Bucharest and "today" is the only case without it, which is kind to Bucharest: only 35.5% are treated within two hours there.
- **A partner's death.** Happiness: 7.3 in the British study; in the meta-analysis 4.8 + 13 years × 0.2 = 7.4 at 68. Calm: 4.8 + 2.6 − 3.6 = 3.8. Loneliness: women 17.2 to 36.0% (5.5 points), men 14.3 to 45.3% (8.8), average 7.2. What stays: happiness 0.27 and 0.49 (the two ways of counting in the British study), average 0.38; loneliness 4.2 / 7.2 = 0.58; together about 0.5. No figure for calm. The 66% return to their earlier level, so for them nothing stays, and 0.7 stays for the other 34%, which gives about the same total.
- **Fading elsewhere** (`a-fade`). Lasting change divided by the first change: partner's death 0.40 / 0.81 = 0.49, lost job 0.14 / 0.40 = 0.35, wedding 0, first child 0. Average 0.21, rounded to 0.2. Against people without the event the average is also 0.21. The first child has its own figure, 0.

## Read, but no number taken from it

- **The spec's leads.** Regret: in a 2023 field replication ([PMC10282588](https://pmc.ncbi.nlm.nih.gov/articles/PMC10282588/)) lifelong regrets were 51% about things done and 49% about things not done, so no difference; the [other replication](https://forrt.org/flora-replication-atlas/doi/10.1037/0022-3514.67.3.357/) was mixed. No regret effect is used. Intentional communities: 913 members report life satisfaction of 5.27 (men) and 5.47 (women) on a scale of 1 to 7 ([Grinde and others](https://ideas.repec.org/a/spr/soinre/v137y2018i2d10.1007_s11205-017-1615-3.html)); they chose that life. WHO on loneliness and depression: works in both directions.
- **Cohousing** ([PMC7539375](https://pmc.ncbi.nlm.nih.gov/articles/PMC7539375/)): 8 of 10 studies positive, quality low; the authors ask for extreme caution.
- **Gratitude exercises** ([PMC10393216](https://pmc.ncbi.nlm.nih.gov/articles/PMC10393216/)): 64 trials, but only two of them, with 283 people, measured life satisfaction: +0.48 on a scale of 1 to 7, low certainty. These are weeks of exercises, not one conversation.
- **Friendships that end** ([PMC8573342](https://pmc.ncbi.nlm.nih.gov/articles/PMC8573342/)): 179 students, imagined situations, not compared by how the friend reacts.
- **Chinese heart patients** ([PMC9677036](https://pmc.ncbi.nlm.nih.gov/articles/PMC9677036/)): people from the countryside arrive later; their worse year disappears once age and state on arrival are counted.
- **Mood after a heart attack** ([PMC4830576](https://pmc.ncbi.nlm.nih.gov/articles/PMC4830576/)): 79 Czech patients, depressive symptoms in 21.5% within a day, 9.2% at discharge, 13.8% after a year. No level from before the heart attack.
- **Networks over a life** ([abstract](https://pubmed.ncbi.nlm.nih.gov/22642230/)): circles of friends grow until young adulthood and shrink afterwards. It does not say how the effect of company on wellbeing changes, so 40 has the numbers of birth.
- **Friends who become partners** ([PMC8892041](https://pmc.ncbi.nlm.nih.gov/articles/PMC8892041/)): two thirds of couples started as friends. It does not say how often waiting works.
- **Forgiveness therapy** ([abstract](https://pubmed.ncbi.nlm.nih.gov/27009829/)): less depression and stress, but forgiving is not the same as telling a friend or staying silent.
- **Widows and time alone** ([PMC9851896](https://pmc.ncbi.nlm.nih.gov/articles/PMC9851896/)): slow, partial recovery; earlier networks explain little.

## Not opened

- EU Loneliness Survey (JRC): the site is closed until 3 January 2027. It has loneliness by country and place, and is the first thing to add.
- European Quality of Life Survey: not looked up, because Eurostat's tables cover the same questions with more recent figures.
- Lepinteur on shorter weeks in France and Portugal: page not found.
- Ackerman and others (2011) on saying "I love you": only the abstract, which gives no rate at which it is returned.
- The original report by Social Weather Stations: only a newspaper's report of it.

## Searched for and not found

- People followed from before to after a heart event, on mood, happiness and loneliness.
- How the need for company changes the effect of having it as people age.
- What unwanted advice after a birth does.
- How often someone listens when a teenager says they are sad.
- What shorter workdays in a village like this one are worth.
- What happens to people who tell a friend they know about a lie, against people who say nothing.
- How often love is returned after waiting.
- Gossip and privacy in small places, and what they do to teenagers who speak up.
- How often chest pain is the heart at 42, and what being told it is not the heart is worth.
- The size of the rise in loneliness after a first child.
- Whether the village or the city changes what saying or hiding a feeling does.
- Emergency times in rural Romania against Bucharest. The Bucharest study above gives only the cost of coming through another hospital.

## Where the two places differ

Only in three places. The start: closer neighbours give the village +0.5 calm; that its neighbours are closer is what we invented, what closeness does is measured. After the first child: help comes more often in the countryside, +0.5 calm. The heart: only Bucharest, and only if you go today, avoids a long delay, half a point of belonging in 12 of 100 cases. Everywhere else both places have the same numbers.

## Corrections

**After the independent review, 30 December 2026, before any life was added up:**

| Where | Was | Is | Why |
|---|---|---|---|
| Heart event | −4.5 on all three, 0.6 stays | 0, −1.5, −4.5, nothing stays | The full text shows normal mood; only social life was worse, and it recovered |
| Heart, two delays | another −0.5 | one delay at most | After two hours the risk does not rise further |
| First child, asking for help | different outcomes in each place | the same spread, averages from the evidence | The gap came from our own spread rule, not from a study |
| First child | 0.2 stays | nothing stays | Both studies find nothing lasting |
| Company or space, belonging | 1.5 | 0.5 | The figure with other traits controlled |
| Company or space, calm | −1 for company | +0.5 for company | A second finding pointed the other way; the average is used |
| Age 7 | 0.5 calm | 0 | The study has no measure of the children before |
| Age 16 | 70 to 30 when telling; happiness 0.5 | equal chances; happiness 0 | Unequal chances made silence win most draws; the evidence on hiding bad feelings conflicts |
| Father, happiness | 1 | 0.5 | The figure for good feelings |
| Losing a partner | 0.5 stays for all | 0 for 66 in 100, 0.7 for 34 | The study says who recovers |
| Luck | one draw for each moment | one draw for each answer | With one draw, speaking up won every single time at 29 and 47 |

After the evidence report a number changes only because a source or the arithmetic was wrong; the old value, the new one and the reason go here.

## Looked at again after the first report

The report ([report.md](report.md)) flags every side that does better in more than 70% of lives. Each was checked against its sources and arithmetic; none was wrong, so nothing was changed.

- **The village does better in 100% of lives, by 0.17 points on average.** That is a sixtieth of the usual distance between two people, and always under one point. It comes from three small numbers: +0.5 calm at the start for closer neighbours, +0.5 calm after the first child, 0.5 belonging in some heart cases. The first lasts all life, so it settles every comparison. It rests on what the village was invented to be. **With the starting levels as measured in Romania, not at equal income, Bucharest does better in 100% of lives, by the same 0.17 points.** So the evidence does not say that one place gives a better life than the other. The game must not say so either.
- **Six answers do better than the other in about 75% of lives** (company, telling someone, evenings, saying it, asking for help, telling your father). In a quarter of lives one answer goes well and the other badly, in a quarter the reverse, and in the other half both go the same way and a difference of a third of a point to 1.7 points decides. Counting only differences people would notice (5 points), it is about 25 against 25 in 100.
- **Letting people in at 68: 77.6%.** The same, with the chances of 34 and 66. The difference behind it is half a point.
- **Saying it goes badly in about 50% of cases and silence goes well in about 50%.** For most of these moments the 50 is an assumption, because no study counts how often it goes well.
- **Waiting at 29 never does clearly better,** because love returned or not moves life by 2.5 points each way, less than what counts as clear here. Saying it does in 25%.
