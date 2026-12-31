# Your 2040: what the model gives

Made by `npm run life:report`. The tables are counted anew each time; the findings are written by a person and kept.
Nothing here is a target. A share that looks odd is a reason to look at a number or a rule, never at the result itself.

## Findings

<!-- findings: written by a person, kept by the script -->
Read on 31 December 2026, for release 5 (your odds, a world for each life, help from family, debts). The tables are counted anew. No life was followed again draw by draw, so the hand traces of version 3 are no longer listed here; the points kept from earlier readings were checked against the tables below.

**The five largest gaps between the game and real shares**

- *Out of work, then work a year later:* 41 of 100 in the game. Two surveys of Romania disagree: 11 to 21 in the labour force survey, 35 to 43 in the income survey, so the game is near the second. The choice is in `a-life-job-finding`: the model has no way to stop looking, so its chances of finding work were set nearer to how long unemployment lasts than to the counted moves into work, and it looks only at Bucharest, where work is easier to find than in the country.
- *Debts and arrears:* about 7 of 100 years with money owed and 9 with less than the basic costs, against 15 to 19 of 100 people behind with a bill. Not the same measure: the game has no late bill, and whoever has savings pays. Likely causes: the answers about debts start at about 6 in 100 who struggle; every loan is paid on time until savings and borrowing run out; family gives money in a bad year (`support.given`); and large costs such as a car or a repair are left out.
- *Parents who bring up children alone:* 17 of 100 with a child under 18 in 2026 and 11 later, against 7 of 100 households with children. Most of this is the measure: the real figure counts households with one adult only, and the people played were given the census share of parents without a partner, who often live with others. The fall after 2026 comes from meeting a partner, at a chance that follows age only.
- *Buying a home:* 1.5 of 100 tenants a year against 2.9 who buy without help from family. Fewer can pay in the game.
- *Care for a parent:* 2.4 of 100 people of 45 to 64 help every week against 7.3 who care for someone in Romania's cities. The known figure holds partners, other relatives and smaller needs.

**Every chance against its published rate**

- In 2026 every chance averages its published rate within a few per cent, at every age, with 8,000 people. Not exactly: the answers are drawn a little differently from the shares the factor is averaged over. People with work are drawn with the schooling of workers and all others with the schooling of everybody, so the mix has a little more schooling than "everybody", and falling ill comes out at 0.96 to 0.98.
- *Going on to study is the exception:* 1.05 to 1.13, and in the lives 74 of 100 children go on against 65 put in. A child is given the higher of the two parents' schooling, while the factor was measured for one parent's schooling. So the group does not fit the published rate. This is for a person to decide on; nothing was changed here.
- Over the years the groups move away from the published rate, as they should: under 35 job loss falls to 0.87 (people stay longer in a job), from 55 falling ill and dying fall to about 0.91 and 0.92 (the ill and the unlucky have left the group, and those with more schooling are more of who is left).

**Chains**

- A job lost a year is followed by about 1.16 times the usual chance of separating, close to the 1.11 to 1.13 of plant closures. An illness is followed by 1.02 times: illness is not among what moves separating, while a Finnish study finds 1.1 to 1.4 times. It could be added.
- *Illness by schooling* is close in order and size from the game's own chances (14, 21 and 25 of 100 at 45 to 64 against 10, 18 and 24 in all Romania). But who is ill in 2026 is drawn without regard to schooling, for the people played and for "Surprise me".
- *Dying by schooling:* the gap between a degree and at most ten classes is 9 years for men against 6 published in 2017 (7.3 over ten years), and 3 for women against 1 (1.9). The women's published figures look broken, and countries nearby have 4.5, so the game's women's gap is probably still too small. The years left are 0.5 to 5 above those published for 2017; the death rates of the game are those expected for 2033.
- *Recessions:* 76 of 100 worlds have at least one from 2027 to 2040, 88 a year in which output per person falls. Every stretch of 14 years in Romania since 1996 had a fall; these stretches overlap, so they are not many separate cases.

**What else still holds**

- *A plan only ever shows as more money,* and `plan.kept` (speculative) with `cost.savedShare` carry the largest gaps in these tables. A plan does not help where nothing is left.
- *Care ends a job in about 0.1 of 100 lives,* and helping a parent makes lives worse in free time and never better: no figure was found for what it does to closeness.
- *The trip to work never counts in a move,* and a move to a cheaper neighbourhood never hurts a tenant: schools, noise and safety have no number.
- *Small changes* (a family evening, a club, exercise, a budget, a hobby, a health check) change 0 to 2 lives of 100.
<!-- end of findings -->

## What the model leaves out

<!-- left out: written by a person, kept by the script -->
Each of these is real. It is left out because no usable number was found, because the app does not ask, or to keep the model simple.

**Money**

- Help from family to buy a home, and gifts of money beyond what keeps a bad year afloat. About three in ten first-time buyers in England had such help; no figure for Romania was found.
- Inheritance. When parents or a partner's parents die, no home and no money comes from them. Someone who lived with them stays in the home that was theirs and pays what running it costs, but it is not counted as their own, and nothing is said about whose it is.
- What it costs a couple to move in together. When chance brings a partner, no move is paid.
- The parents' and the partner's own money: savings, a home let out, debts. Only a partner's pay and pension count, and for a parent the bill that is left after their pension.
- Large purchases: a car, big repairs, a wedding, a long trip. Money left over is spent or saved, never kept for one of these.
- That people with less money spend a larger part on food, and that a second child costs a little less than the first. Everyone has the same split of costs, and each child the share for their age.
- What happens when costs stay unpaid. People first use their savings, then live on less, then borrow up to a limit. After that bills stay unpaid, and nobody loses their home, their energy or their loan because of it.
- State help other than unemployment benefit, pensions and the child allowance: no minimum income, no help with heating, no pension from a partner or a parent who died.
- Late bills: rent, energy or an instalment paid months behind, which many households in Romania have.
- Changes in taxes, pension rules or benefits after 2026. Pensions follow pay as in the past, with some years without a rise.
- Tax on a pension from abroad, and most workplace pensions there. The pension is counted at the rules of 2026 and 2027.

**Work**

- Giving up looking for work. Someone out of work keeps looking until they find a job, retire or fall too ill. In the statistics part of the people who leave unemployment stop looking, so the model gives work to somewhat more people than really get it.
- Part-time work, second jobs and working past retirement age. Every job is full time, or four days a week if you ask for that.
- Starting a small business once retired. The figures found on hours, income and closures say nothing about retired people. One that already runs goes on after retirement.
- Going back to full-time studies.

**Home**

- The space and the light you lose in a cheaper or smaller flat. The result shows only the money.
- Only six neighbourhoods. A home anywhere else is counted as in the one chosen.
- What sets neighbourhoods apart besides rent, price and the trip to work: schools, noise, safety, reputation and the air. Over the years all six change as the city does.
- Where someone works, the age of the building, and pay that differs from one neighbourhood to another.
- The 100 lives moving from one neighbourhood to another on their own.
- What living on your own means to you. Moving out of your parents' home shows only as money.
- A sale shows in your savings and in "A home of my own". The money you get is not counted as money left each month.

**Family and health**

- A child's death. The published rate is low, and it is not drawn.
- A partner's gender, which is not asked. They die at the average rate of women and men.
- Schooling in who is ill already in 2026: for the people played it follows age and gender only.
- A partner's parents, children a new partner brings, and grandchildren.
- Children who do not live with you in 2026, and maintenance already paid or received then. What you get counts as part of your income and does not end when the child grows up.
- Money for a child who studies abroad, and money given to a grown child who has a home of their own and does not study. A grown child without work who moves out costs nothing any more: no figure says who pays for them.
- Studies that begin later than 19, and what a child's studies do to their pay.
- What a child costs by the parents' income. A student costs the same in every family.
- What happens to a parent whom nobody helps: their health, a home for the elderly, help from brothers, sisters or the other parent. No figure was found, so no number changes.
- Needs smaller than help every day with eating, getting up, dressing, using the toilet or washing, and getting better from them.
- What care does to those who give it: shorter hours, lower pay, health, closeness. Only the free time and the few jobs that end are counted.
- A paid family assistant and the allowances a household gets for someone with a severe disability. The usual bill put in is what is left after them, as far as the sources say.
- Paying for fewer hours of help, or for help part of the year.
- Getting better: a long-lasting illness stays. Its treatment costs nothing here, and mental health is not counted apart.
- What a child means to you, and what care means to you and your parent. The model counts money, hours and, for a child, a small average change in closeness to family.

**The city and the future**

- News in the city, such as a flood, a blackout or a strike, does not strike your own life. Only yearly figures do: work, output, rents, energy prices, machines at work, travel time, air, births, loneliness and conflict near Romania.
- Life abroad is one average for western Europe. Its pay grows slowly, its costs and rents stay as they are in 2026, and the three futures do not change it, apart from the chances of losing and finding work.
- You cannot die in the life you play. In the 100 lives people do, as often as the statistics say.
- Ethnicity, religion and politics are not asked, and no chance differs by them. Roma people in Romania meet higher risks and worse treatment; the game cannot show it. Discrimination, contacts and character are not counted either.
- Epidemic, earthquake and war closer to home. A drawn world has recessions and energy crises only.

**Chances that are the same for everyone, though in life they differ**

- All long-lasting illnesses count alike, mild or severe, and raise the chance of dying by the same factor for every income.
- The chance of moving abroad follows age only, not children, a home or a parent who needs help.
- Finding a partner follows age only, not gender or children at home.
- The chance of separating is the same with and without children, and after an illness.
- Mothers and fathers of the same age need help equally often, and daughters and sons give it equally often. In life women give more of it.
- Care ends a job as often when it takes one hour a week as when it takes thirty.
- How often the 100 lives move out of their parents' home or buy a home does not follow age.
- All private work has the same basic chance of losing the job, apart from how much of it machines may do.
<!-- end of left out -->

## Who was played

300 people who together resemble the adults of Bucharest and Ilfov aged 18 to 90, 30 lives each in drawn worlds ("Nobody knows", the main case) and in each written future, making ordinary decisions as often as people do; and 14 typical people. The same people and the same luck come back in every run.

| Trait | Share | After |
| --- | --- | --- |
| Women | 53% | Eurostat, 1 January 2025 |
| Neighbourhood: Aviației / Obor / Titan / Berceni / Rahova / Drumul Taberei | 13% / 17% / 22% / 16% / 14% / 19% | the six sectors, census 2021: 13% / 17% / 22% / 16% / 14% / 19% |
| 18 to 29 / 30 to 44 / 45 to 59 / 60 and over | 15% / 29% / 27% / 29% | Eurostat, 1 January 2025 |
| With a job / looking / studying / retired | 64% / 2% / 6% / 28% | Eurostat labour survey, 2025 |
| Living with a partner | 53% | Census 2021 |
| Own / pay a loan / rent / with parents | 64% / 9% / 16% / 10% | Census 2021; loans are an own estimate |
| Couples with a child under 19 | 39% | own estimate; census 42% with one under 25 |
| Women of 30 to 49 without a partner who live with a child under 19 | 33% | census 27 to 45%, by age, children of any age |
| Living with a child of 19 to 25 | 6% | own estimate, with the app's own rate of leaving home |
| Couples: the man is older by, average / the woman is older | 3.5 years / 18% | the app's number for the average; the spread is an own estimate |
| With a living mother / father, at 18 to 44 | 92% / 73% | own estimate, from death rates; no figure for Romania was found |
| the same at 45 to 64 | 53% / 25% | the same; at 45 to 49 in the United States 74% / 55%, at 60 to 64 30% / 13% (2014) |
| Average pay of those who work | €1,400 | the app's pay numbers; INS has €1,398 |
| Savings: middle / average | €700 / €2,500 | survey of 2026, whole country |

The answers beyond the first questions are drawn as "Surprise me" draws them (`src/ui/life/drawStart.ts`): schooling by age, the rest from the published shares. No share is published for help from family or friends, so it is yes or no with even odds. The typical people answered none of them, so the average of people like them counts.

Left out: about 5% of adults, aged 25 to 54, who neither work, look for work, study nor are retired. The questions of the app have no answer for them. 22% start with a long-lasting illness, by age and sex as the model reckons it for Romania's cities. Nobody told what they pay for their home, so the usual rent and loan of their neighbourhood count. Pay does not differ by neighbourhood. The typical people all live in Titan.

## Does every chance still average its published rate?

The chances of the lives, added up and divided by the same chances with no answer counted (for dying: by the published rate of the age and gender). 1.00 means the answers and circumstances move people around the published rate and not the rate itself. In drawn worlds; "–" where fewer than 50 cases count. 2026: 8,000 people of each kind. Lived: 3,000 of each, 2 lives each.

**In 2026,** before anything has happened:

| Chance | City people, under 35 | City people, 35 to 54 | City people, 55 and over | "Surprise me", under 35 | "Surprise me", 35 to 54 | "Surprise me", 55 and over |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Losing a job | 1.03 | 1.01 | 1.00 | 1.07 | 1.00 | 0.98 |
| Finding work | 1.00 | 1.00 | – | 1.01 | 1.00 | 1.00 |
| A new long illness | 0.97 | 0.96 | 0.98 | 0.96 | 0.98 | 0.96 |
| Dying | 0.99 | 0.98 | 1.01 | 0.99 | 1.02 | 1.00 |
| Separating | 1.01 | 0.99 | 0.99 | 0.97 | 1.00 | 0.98 |
| A child going on to study | – | 1.07 | – | – | 1.13 | 0.98 |

**Over all the years lived.** People change as their lives go on: they stay longer in a job and with a partner, fall ill, run into debt, and the unlucky leave the groups.

| Chance | City people, under 35 | City people, 35 to 54 | City people, 55 and over | "Surprise me", under 35 | "Surprise me", 35 to 54 | "Surprise me", 55 and over |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Losing a job | 0.87 | 1.05 | 1.02 | 0.88 | 1.05 | 1.07 |
| Finding work | 1.03 | 0.99 | 1.02 | 1.01 | 0.99 | 1.01 |
| A new long illness | 0.94 | 0.96 | 0.91 | 0.92 | 0.97 | 0.91 |
| Dying | 1.00 | 0.97 | 0.92 | 0.97 | 1.00 | 0.92 |
| Separating | 0.94 | 1.04 | 0.99 | 0.94 | 1.01 | 0.97 |
| A child going on to study | – | 1.05 | 1.01 | – | 1.08 | 1.07 |

## Chains of luck, beside real shares

What one thing leading to another comes to. 3,000 people who resemble the city, with 2 lives each in every set of worlds, and as many "Surprise me" people in drawn worlds. "Surprise me" spreads ages and work evenly and is no picture of the city. A real figure is rarely the same measure.

|  | Nobody knows | AI boom | Fractured | Managed | "Surprise me", nobody knows | Real, Romania unless said |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Owe money beyond a home loan, share of the years 2027 to 2040 | 7.4% | 6.8% | 9.1% | 6.8% | 6.2% | 18.5% of people lived in a household behind with rent, a home loan, bills or instalments in 2025, 15.3% in 2024 (Eurostat ilc_mdes05) |
| Struggle with debts, the same years | 6.3% | 5.7% | 8.1% | 5.7% | 5.5% | about 6 in 100 at the start, which the answers are drawn from |
| Live on less than the basic costs, the same years | 8.7% | 7.5% | 11.3% | 7.8% | 7.3% | 18.5% of people lived in a household behind with rent, a home loan, bills or instalments in 2025, 15.3% in 2024 (Eurostat ilc_mdes05) |
| Owe money three years in a row or more, of lives that reach 2040 | 10.5% | 9.6% | 12.6% | 9.5% | 9.1% | not found |
| With a job: out of work and looking a year later | 1.0% | 1.0% | 1.0% | 0.8% | 0.9% | 0.5 to 0.9% of the employed were unemployed a year later, 2022 to 2025; 1.7% in 2020 (Eurostat lfsi_long_a). The model's rate of job loss was set from these, so it is no separate check |
| Out of work: with a job a year later | 40.5% | 39.2% | 37.6% | 44.0% | 45.0% | 11 to 21% of the unemployed had work a year later, 2022 to 2025 (Eurostat lfsi_long_a) |
| With a job in 2026, under 50: lose it at least once by 2040 | 16.9% | 17.4% | 17.3% | 15.1% | 15.5% | not found |
| the same: twice or more | 2.5% | 2.5% | 2.5% | 1.8% | 2.1% | not found |
| the same: three times or more | 0.1% | 0.1% | 0.1% | 0.1% | 0.1% | not found |
| With a child under 18: no partner, 2026 | 16.7% | 16.7% | 16.7% | 16.7% | 40.7% | of households with dependent children, 7% have one adult (146,000 of 2,019,000 in 2025, Eurostat lfst_hhnhtych); a parent who lives with their own parents is not counted there |
| With a child under 18: no partner, 2027 to 2040 | 10.7% | 10.6% | 10.6% | 10.5% | 22.5% | of households with dependent children, 7% have one adult (146,000 of 2,019,000 in 2025, Eurostat lfst_hhnhtych); a parent who lives with their own parents is not counted there |
| Chance of separating in the three years after a lost job, against other couples (usual rate of the age taken out) | 1.17 times | 1.15 times | 1.16 times | 1.15 times | 1.11 times | 11% more divorces where the husband's plant closed (Norway, rege-closure-divorce-2007), 13% after a lost job over 12 years (Sweden, eliason-divorce-2012) |
| the same after their own new long illness | 1.02 times | 1.02 times | 1.02 times | 1.02 times | 0.96 times | 43% more separations when both partners had a serious physical illness, 22% when only he had, 11% when only she had (Finland, couples of 40 to 70; Metsä-Simola and others, Journal of Epidemiology and Community Health 75, 2021, read in a search extract) |
| Long illness at 45 to 64, university degree, 2027 to 2040 | 15.0% | 15.1% | 15.2% | 15.0% | 15.4% | 9.6% in 2025 (Eurostat hlth_silc_05, all Romania) |
| Long illness at 45 to 64, high school or a trade, 2027 to 2040 | 20.2% | 20.2% | 20.4% | 20.0% | 22.1% | 17.7% in 2025 (Eurostat hlth_silc_05, all Romania) |
| Long illness at 45 to 64, at most ten classes, 2027 to 2040 | 23.5% | 23.2% | 23.5% | 23.0% | 24.3% | 23.6% in 2025 (Eurostat hlth_silc_05, all Romania) |

**By schooling,** worked out from the game's own chances, not from played lives: for someone who told only their schooling and whether they are ill, in the air of 2026. Years left at 30, published for Romania in 2017, the last year; over 2007 to 2017 the gap between a degree and at most ten classes averaged 7.3 years for men and 1.9 for women there. Long illness: the average of women and men in the game, all Romania in 2025 (Eurostat hlth_silc_05). In a played life, who is ill already in 2026 is drawn by age and gender only, whatever their schooling, so the gap there opens only as years pass.

| Schooling | Men, game | Men, published | Women, game | Women, published | Long illness at 45 to 64, game | published |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| University degree | 49.6 | 46.3 | 53.1 | 49.0 | 13.9% | 9.6% |
| High school or a trade | 46.4 | 41.7 | 52.6 | 50.7 | 21.1% | 17.7% |
| At most ten classes | 40.4 | 39.9 | 49.8 | 48.1 | 25.4% | 23.6% |

**Drawn worlds.** Of 100 worlds, 76 have at least one recession from 2027 to 2040, 88 at least one year in which output per person falls, and 68 at least one energy crisis (2000 worlds counted). Real, Romania: output per person fell in 1997 to 1999, 2009, 2010 and 2020, so every stretch of 14 years from 1996 to 2025 had at least one fall.

## Does what happens match what goes in?

A year of a life, per 100. "Goes in" is the chance the numbers give these people beforehand; the ages, the city and the habits are in it.

| Event | Goes in | Happened | Years counted |
| --- | ---: | ---: | ---: |
| Loses the job (people with a job) | 1.3 | 1.3 | 308,515 |
| Falls ill for long (people who are not) | 1.6 | 1.5 | 347,898 |
| Dies | 1.5 | 1.5 | 460,397 |
| Separates (couples) | 0.7 | 0.7 | 255,611 |
| Starts living with a partner (single people) | 2.5 | 2.4 | 204,786 |
| Has a child (couples under 45) | 7.2 | 7.2 | 100,581 |

Against figures the model was not given in this form:

|  | Nobody knows | AI boom | Fractured | Managed | Known |
| --- | ---: | ---: | ---: | ---: | ---: |
| Births a year per 1,000 women of 20 to 44, first five years | 44 | 45 | 43 | 46 | 44 (Eurostat 2024) |
| Deaths a year per 1,000 adults, first year | 12.6 | 12.6 | 12.6 | 12.6 | 13.5 (Eurostat 2024) |
| Out of work, average 2027 to 2040 | 2.8% | 3.0% | 3.2% | 2.3% | the city's own: 3.9%, 4.1%, 4.4%, 3.1% |
| The same without today's students | 2.4% | 2.6% | 2.8% | 2.0% | the same |
| Students with work one to three years after they finish | 91% | 90% | 89% | 94% | 92% in the region, 86% in Romania (2022 to 2025) |
| With a long illness in 2040, at 55 to 64 | 25% | 24% | 25% | 24% | Romania's cities: 36% in 2023, 22% in 2025 |
| at 65 to 74 | 48% | 48% | 49% | 47% | 63%; 48% |
| at 75 to 84 | 64% | 64% | 66% | 63% | 87%; 64% |
| at 85 and over | 75% | 75% | 76% | 75% | not published apart |
| With a partner in 2040, at 35 to 44 | 68% | 68% | 68% | 68% | 62% (census 2021) |
| at 45 to 64 | 65% | 65% | 65% | 65% | 64% |
| at 65 and over | 41% | 42% | 41% | 42% | 46% |
| Own their home in 2040 (2026: 74%) | 72% | 72% | 72% | 73% |  |
| Years in which tenants and people with parents could pay for a home | 2.9% | 2.8% | 2.9% | 3.0% | not published |
| Tenants and people with parents who buy, a year | 1.5% | 1.4% | 1.4% | 1.5% | 2.9% without help from family, 4.2% in all (sales of 2025) |
| Loan as a share of the price, homes bought with one: average | 67% | 67% | 67% | 68% | 63% of the value of the home (new loans, 2026) |
| the same: middle | 79% | 80% | 80% | 79% | not published |
| Lived with parents in 2026 and still do in 2040 | 16% | 16% | 18% | 15% | about 10% live with parents at 35 to 44 |
| the same: live in the home that was their parents', none of whom lives any more | 6% | 6% | 7% | 6% | not published |
| Move abroad a year, not retired | 0.9% | 0.9% | 0.9% | 0.9% | 1.5% under 40, 0.8% at 40 to 59 |
| Move abroad a year, retired | 0.2% | 0.2% | 0.2% | 0.2% | about 0.2% |
| Saved in the first year, middle worker, of income | 3% | 3% | 2% | 3% | 9% not spent (Romania 2020), money later spent on cars and repairs in it |
| Saved in the first year, all together, of income | 5% | 5% | 4% | 5% | 4.3% put into savings of all kinds, after new loans (Romania, 2019 to 2025) |

## Deaths of ill and other people

All four sets of lives together, a year. "Published" is the rate of the same people and years, which holds ill and others together; the model splits it with `death.illUnder65` (2.5 times) and `death.ill65plus` (1.8 times).

| Age | Ill: died per 1,000 | Not ill: died per 1,000 | All | Published for the same years | Ill against not ill of the same age and sex | Years counted, ill / not ill |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| under 45 | 1.8 | 0.7 | 0.8 | 0.8 | 2.1 times | 4,400 / 147,812 |
| 45 to 64 | 13.9 | 5.7 | 7.2 | 7.2 | 2.3 times | 32,123 / 150,609 |
| 65 and over | 59.9 | 22.6 | 45.2 | 48.6 | 2.0 times | 75,976 / 49,477 |

All ages: 15.4 died per 1,000 a year, against 16.4 published for the same years.

## Partners, children and parents

The people close to those played, in the same 30 lives each. All four sets of lives together where none is named; the luck is the same in all of them, so four times the cases are not four times the proof.

| Event | Goes in, of 100 | Happened | Cases | The number comes from |
| --- | ---: | ---: | ---: | ---: |
| Goes on to study (children who turn 19) | 65.0 | 73.5 | 9,524 | own estimate for Bucharest |
| Leaves the parents' home for any reason, 19 to 24 | 9.0 | 8.9 | 40,904 | set from the shares at home, below |
| the same, 25 to 29 | 11.0 | 10.7 | 16,532 | the same |
| the same, from 30 | 8.0 | 7.3 | 6,908 | the same |
| Moves abroad, 19 to 29 (children) | 2.0 | 2.0 | 71,828 | people of 20 to 29 who left Bucharest, 2020 to 2024 |
| the same, from 30 | 1.5 | 1.6 | 15,064 | as for all adults |
| Partner falls ill for long (partners who are not) | 1.4 | 1.4 | 200,436 | as for the reader |
| A partner who falls ill stops working (those with a job) | 7.0 | 5.6 | 1,599 | as for the reader |
| Partner dies | 1.1 | 1.1 | 255,611 | Eurostat, women and men together |
| Parent starts to need help every day (parents who do not) | 0.9 | 0.9 | 390,120 | worked out from the shares, below |
| Parent dies | 3.3 | 3.2 | 407,028 | Eurostat, mothers and fathers apart |
| Gives the help (once for each parent who needs it) | 40.0 | 40.3 | 4,176 | no figure for Romania |
| Care ends a job (once, those with a job) | 3.0 | 3.7 | 1,299 | no figure for Romania |
| Maintenance is paid (once for each separation with children) | 20.0 | 28.0 | 599 | single parents who got it: 18% in 2021, 13% on average since 2015 (OECD) |

A chance is for one year, unless the line says once.

**Children who turned 19 after 2026**, of 100 of that age. "With a parent" is with the reader or with the other parent.

| Age | Study | Work | Neither | With a parent | A home of their own here | Abroad | Years counted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 19 | 74 | 22 | 5 | 100 | 0 | 0 | 9,468 |
| 20 | 63 | 31 | 6 | 91 | 6 | 2 | 8,488 |
| 21 | 54 | 39 | 7 | 83 | 13 | 4 | 8,092 |
| 22 | 43 | 49 | 9 | 75 | 19 | 6 | 7,388 |
| 23 | 26 | 63 | 10 | 68 | 24 | 8 | 6,900 |
| 24 | 13 | 76 | 11 | 62 | 29 | 9 | 5,948 |
| 25 to 29 | 1 | 88 | 10 | 47 | 39 | 14 | 20,400 |
| 30 to 32 | 0 | 89 | 11 | 31 | 51 | 18 | 3,568 |

Beside figures from outside. A number of the model was set from those marked *, so they are no separate check.

|  | Nobody knows | AI boom | Fractured | Managed | Known |
| --- | ---: | ---: | ---: | ---: | ---: |
| Children of 19 to 22 who study | 59% | 59% | 59% | 59% | 46% of people of that age in Bucharest-Ilfov were in education (census 2021) * |
| Children of 20 to 24 who live with a parent | 77% | 77% | 77% | 77% | 74% in Romania (survey, 2022 to 2025); 62% of the children of Bucharest-Ilfov (census) * |
| Children of 25 to 29 who live with a parent | 47% | 47% | 47% | 47% | 48% in Romania (survey, 2022 to 2025); 37% of the children of Bucharest-Ilfov (census) * |
| Children of 30 to 32 who live with a parent | 31% | 31% | 31% | 31% | at 30 to 34: about 27% (survey); 26% (census) * |
| Children of 19 to 24 who do not study: with work | 85% | 85% | 85% | 85% | 73% (survey, 2022 to 2025), 88% (census 2021) * |
| Children of 25 to 29 who do not study: with work | 90% | 90% | 90% | 90% | 88% (survey), 92% (census) * |
| Children of 25 to 29 who live abroad | 14% | 14% | 14% | 14% | not published |
| People of 45 to 64 with a living parent, 2027 to 2040 | 63.8% | 63.8% | 63.8% | 63.8% | not found for Romania |
| People of 45 to 64 with a parent who needs help every day, 2027 to 2040 | 6.0% | 6.0% | 6.0% | 6.0% | not published |
| People of 45 to 64 who help a parent every week, 2027 to 2040 | 2.4% | 2.4% | 2.4% | 2.4% | 7.3% care for a relative of any kind at least once a week (Romania's cities, 2019) |
| Hours a week of those who help and have a job, average | 12.5 | 12.5 | 12.5 | 12.5 | half give less than 9 (put in) |
| Hours a week of those who help and have no job, average | 23.3 | 23.4 | 23.4 | 23.3 | half give less than 19 (put in) |
| Single parents of a child under 18 who get maintenance, 2027 to 2040 | 4% | 4% | 4% | 4% | 18% in 2021, 13% on average since 2015 (Romania, OECD) * |
| Single parents who separated after 2026: with maintenance | 20% | 20% | 20% | 20% | the same * |
| Partners of 2026 with a long illness in 2040, at 45 to 64 | 15% | 15% | 16% | 15% | the people played themselves: 18%, 18%, 19%, 18% |
| Partners of 2026 with a long illness in 2040, at 65 and over | 59% | 59% | 59% | 58% | the people played themselves: 58%, 58%, 59%, 57% |

**Parents who need help every day**

| Age of the parent | Published for the age group | Goes in, at the ages lived | In the lives | Of them, helped by the reader | Years counted |
| --- | ---: | ---: | ---: | ---: | ---: |
| under 65 | – | 1.0% | 0.9% | 21% | 155,776 |
| 65 to 74 | 2.1% | 2.2% | 2.4% | 35% | 116,596 |
| 75 to 84 | 8.2% | 7.9% | 7.9% | 38% | 87,804 |
| 85 and over | 18.2% | 19.1% | 18.3% | 38% | 32,500 |

Of 100 lives, 12.1 have a parent who needs help every day at some time up to 2040, in 4.6 the reader helps every week, and in 0.1 that ends a job.

**Deaths**, per 1,000 a year

| Who, by age | Died | Published for the same years | Years counted |
| --- | ---: | ---: | ---: |
| Parents, under 65 | 7.4 | 7.7 | 167,428 |
| Parents, 65 to 74 | 26.1 | 25.3 | 121,060 |
| Parents, 75 to 84 | 56.0 | 55.8 | 86,516 |
| Parents, 85 and over | 122.8 | 128.1 | 32,024 |
| Partners, under 45 | 0.6 | 0.8 | 90,817 |
| Partners, 45 to 64 | 6.9 | 7.4 | 110,822 |
| Partners, 65 and over | 35.8 | 35.1 | 53,972 |

Parents who need help every day died 3.3 times as often as others of the same age and sex; 3.2 times is put in. The partner's gender is not asked, so the rate of women and men together is used. Partners of women died 13.2 per 1,000 a year; for men of the same ages 16.7 is published. Partners of men died 8.7; for women of the same ages it is 6.3.

**A family's month** in 2026, for a couple with one child in Titan, every number in the middle. "Goes out" is housing, energy and basic costs for all of them.

| The child | Adds at home | Paid while they study elsewhere | Goes out: rents | Goes out: owns without a loan |
| --- | ---: | ---: | ---: | ---: |
| at 18, at school | €260 | €0 | €1,670 | €1,060 |
| from 19, studies and lives at home | €250 | €0 | €1,660 | €1,040 |
| studies and has moved out | €0 | €480 | €1,740 | €1,270 |
| studies abroad | €0 | €0 | €1,260 | €790 |
| works and lives at home | €40 | €0 | €1,450 | €840 |
| the same, for the one in ten who pay in most | -€170 | €0 | €1,240 | €620 |
| the same, for the one in ten who cost most | €120 | €0 | €1,530 | €920 |
| neither studies nor works, at home | €260 | €0 | €1,670 | €1,050 |
| has a home of their own and does not study | €0 | €0 | €1,260 | €790 |

In the lives of drawn worlds, an only child costs a month on average, wherever the child lives: €260 at 15 to 18, €170 at 19 to 21, €90 at 22 to 24, €20 at 25 to 29. The dearer rent for a family is not in it.

## Plans for saving

A plan made in 2026 and kept to until 2040, beside no plan, with the same luck. Of a plan people keep 40% in the middle (one in ten 5% or less, one in ten 90% or more, cut at 100); without one they save 6% of what is left (0 to 22). Both numbers are speculative (`plan.kept`, `cost.savedShare`). Each cell: savings in 2040 (one in ten has less than the first amount, half less than the second, nine in ten less than the third; below zero = owed; a home is not in it), then the share of lives that owe money, home loans not counted. Over the lives that reach 2040.

All 300 people, 10 lives each:

|  | Nobody knows | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: | ---: |
| As usual | €0 / €9,200 / €56,000, 6% | €0 / €10,700 / €64,900, 5% | €0 / €6,400 / €44,100, 9% | €0 / €9,700 / €58,200, 5% |
| Plan: nothing | €0 / €90 / €7,400, 7% | €0 / €190 / €7,600, 6% | -€160 / €0 / €6,700, 10% | €0 / €190 / €7,400, 6% |
| Plan: a quarter | €230 / €18,300 / €76,300, 6% | €1,500 / €21,800 / €85,500, 5% | €0 / €13,700 / €61,300, 8% | €1,100 / €19,500 / €78,500, 5% |
| Plan: half | €620 / €28,200 / €123,600, 6% | €2,600 / €33,200 / €139,400, 5% | €0 / €20,700 / €100,300, 8% | €1,900 / €29,900 / €126,800, 5% |
| Plan: three quarters | €1,000 / €37,700 / €174,600, 6% | €3,400 / €45,500 / €198,000, 5% | €0 / €27,700 / €136,400, 8% | €2,400 / €39,900 / €178,600, 5% |

The typical people, drawn worlds, 200 lives each:

|  | As usual | Plan: nothing | Plan: a quarter | Plan: half | Plan: three quarters |
| --- | ---: | ---: | ---: | ---: | ---: |
| Student of 20, with parents | €360 / €6,200 / €25,300, 4% | €0 / €470 / €470, 6% | €1,100 / €13,100 / €32,600, 4% | €2,300 / €16,300 / €51,000, 3% | €2,300 / €20,100 / €80,100, 3% |
| Shop worker of 24, rents | -€14,000 / €1,100 / €19,400, 29% | -€14,000 / €0 / €0, 30% | -€14,000 / €2,500 / €23,500, 28% | -€14,000 / €3,800 / €33,000, 27% | -€14,000 / €5,700 / €44,900, 27% |
| Office worker of 29, rents alone | -€1,300 / €7,200 / €22,500, 11% | -€3,000 / €3,700 / €3,700, 12% | €0 / €10,400 / €29,900, 10% | €0 / €12,600 / €45,700, 10% | €0 / €18,400 / €62,700, 8% |
| IT couple of 33, rents | €4,300 / €22,600 / €80,500, 1% | €0 / €6,900 / €18,600, 1% | €8,200 / €41,400 / €96,800, 0% | €16,300 / €65,800 / €166,800, 0% | €21,600 / €91,000 / €248,100, 0% |
| Nurse of 38, two children, home loan | €2,100 / €13,800 / €54,700, 3% | €0 / €2,800 / €2,800, 4% | €3,900 / €29,300 / €59,500, 2% | €5,400 / €44,500 / €98,500, 2% | €8,600 / €60,100 / €140,700, 2% |
| Driver of 41, one child, owns | €2,800 / €18,100 / €69,500, 1% | €0 / €2,800 / €2,800, 1% | €8,100 / €36,600 / €74,200, 0% | €10,700 / €54,100 / €121,800, 0% | €14,200 / €73,600 / €170,000, 0% |
| Lone mother of 36, shop work, rents | -€25,300 / -€13,000 / €15,800, 63% | -€25,300 / -€13,000 / €0, 64% | -€25,300 / -€13,000 / €19,000, 63% | -€25,300 / -€13,000 / €25,400, 63% | -€25,300 / -€13,000 / €33,100, 63% |
| Teacher of 47, owns | €5,600 / €25,000 / €68,500, 1% | €2,700 / €5,600 / €5,600, 1% | €14,500 / €46,600 / €82,200, 0% | €19,000 / €67,400 / €133,700, 0% | €24,800 / €88,400 / €192,800, 0% |
| Out of work at 44, owns | €1,900 / €15,900 / €52,400, 1% | €0 / €1,900 / €1,900, 1% | €7,400 / €28,900 / €72,200, 1% | €7,600 / €46,200 / €113,200, 1% | €10,700 / €66,400 / €157,700, 2% |
| Civil servant of 58, owns | €9,400 / €23,900 / €52,200, 1% | €9,300 / €9,300 / €9,300, 1% | €15,400 / €33,800 / €56,000, 1% | €19,100 / €47,500 / €86,700, 0% | €22,500 / €56,600 / €115,500, 0% |
| Retired couple of 69, own | €3,700 / €11,700 / €31,300, 0% | €3,700 / €3,700 / €22,400, 0% | €6,000 / €18,100 / €33,500, 0% | €7,200 / €25,300 / €56,400, 0% | €7,300 / €29,800 / €68,400, 0% |
| Widow of 77, owns, one pension | €790 / €1,900 / €5,700, 0% | €500 / €930 / €930, 0% | €790 / €2,900 / €6,300, 0% | €790 / €4,000 / €9,900, 0% | €1,000 / €5,200 / €14,400, 0% |
| Office worker of 52, a child of 20 at home, owns | €5,600 / €25,100 / €71,400, 1% | €4,900 / €5,600 / €5,600, 2% | €13,900 / €42,900 / €74,000, 2% | €17,000 / €61,200 / €118,900, 1% | €23,800 / €76,000 / €172,500, 1% |
| Lone mother of 45, a child of 17, rents | -€21,700 / -€3,200 / €9,500, 55% | -€21,700 / -€3,900 / €0, 56% | -€21,700 / -€3,200 / €11,500, 55% | -€21,700 / -€2,800 / €18,600, 54% | -€21,700 / -€2,800 / €24,100, 54% |

## What a child costs by age

A child at home, in euros of 2026, after the state child allowance. The middle, and in brackets with the adult's costs and the child's share both at their low and both at their high value. Every future alike. Not in it: a car, the dearer rent or price of a flat for a family and the change in a parent's pay after a birth (the last two are counted apart in a life). A budget or life abroad changes it.

| Age | Share of an adult's basic costs | A month | All these years |
| --- | ---: | ---: | ---: |
| 0 to 5 | 34% (12% to 62%) | €129 (€37 to €291) | €9,302 (€2,635 to €20,981) |
| 6 to 14 | 50% (27% to 72%) | €190 (€82 to €338) | €20,520 (€8,894 to €36,547) |
| 15 to 18 | 69% (32% to 97%) | €262 (€98 to €456) | €12,586 (€4,685 to €21,883) |
| Birth to 18 |  |  | €42,408 (€16,214 to €79,411) |

From birth to 18 means the 19 years at the ages 0 to 18. Studies and help to grown children come after and are not in the total.

## Pensions from abroad

Of the lives that reach 2040.

|  | Nobody knows | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: | ---: |
| Have earned a pension abroad | 9.2% | 9.1% | 9.1% | 9.2% |
| Are retired and are paid one | 0.6% | 0.6% | 0.6% | 0.6% |
| Their partner of 2040 has earned one | 4.7% | 4.6% | 4.6% | 4.8% |
| A month from abroad, those paid, middle | €320 | €320 | €310 | €330 |
| Lives that reach 2040 | 7,226 | 7,226 | 7,223 | 7,226 |

## The six neighbourhoods

The same 300 people, all of them put in one neighbourhood after another, with the same luck: what differs comes from the neighbourhood alone. Owners have the flat and the loan of that place whether or not a bank would lend it to them. Drawn worlds; 2040 from 10 lives each, without those abroad then.

**2026**

|  | Aviației | Obor | Titan | Berceni | Rahova | Drumul Taberei |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A tenant pays for the flat a month, average | €940 | €580 | €610 | €560 | €530 | €520 |
| Someone with a loan pays a month, average | €780 | €500 | €470 | €430 | €420 | €450 |
| A two-room flat costs | €192,000 | €116,000 | €108,000 | €98,000 | €94,000 | €101,000 |
| Trip to work each way, minutes | 31 | 32 | 39 | 41 | 42 | 40 |
| Free hours a week of those who work, average | 25.6 | 25.5 | 24.3 | 24.0 | 23.8 | 24.1 |
| Left a month after basic costs, middle | €550 | €610 | €600 | €620 | €630 | €630 |
| Left a month after basic costs, average | €700 | €790 | €790 | €800 | €800 | €800 |
| Short of money each month | 18.7% | 15.7% | 15.7% | 15.7% | 15.7% | 15.7% |

**2040**

|  | Aviației | Obor | Titan | Berceni | Rahova | Drumul Taberei |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A tenant pays for the flat a month, average | €1,200 | €750 | €790 | €720 | €690 | €670 |
| Someone with a loan pays a month, average | €630 | €470 | €440 | €420 | €410 | €430 |
| A two-room flat costs | €247,500 | €149,500 | €139,200 | €126,300 | €121,200 | €130,200 |
| Trip to work each way, minutes | 29 | 30 | 37 | 39 | 40 | 38 |
| Free hours a week of those who work, average | 25.7 | 25.5 | 24.3 | 24.0 | 23.8 | 24.2 |
| Left a month after basic costs, middle | €970 | €1,100 | €1,100 | €1,100 | €1,100 | €1,100 |
| Left a month after basic costs, average | €1,400 | €1,500 | €1,500 | €1,600 | €1,600 | €1,600 |
| Short of money each month | 16.0% | 11.6% | 11.9% | 11.2% | 10.9% | 10.7% |

## Moving to another neighbourhood

Drawn worlds, tried in 2026 as below, by every third person. Each cell: helped / little / hurt of 100 lives, and in brackets for how many of the people the move is possible.

By where they start:

| Move | From Aviației | From Obor | From Titan | From Berceni | From Rahova | From Drumul Taberei |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Move to Aviației | · | 0 / 45 / 55 (9 of 17) | 0 / 37 / 63 (11 of 23) | 0 / 22 / 78 (5 of 12) | 0 / 2 / 98 (3 of 12) | 0 / 79 / 21 (5 of 16) |
| Move to Titan | 5 / 84 / 11 (9 of 9) | 0 / 98 / 2 (17 of 17) | · | 0 / 51 / 49 (6 of 12) | 0 / 41 / 59 (8 of 12) | 0 / 62 / 38 (13 of 16) |
| Move to Berceni | 5 / 84 / 11 (9 of 9) | 5 / 93 / 2 (17 of 17) | 5 / 90 / 5 (23 of 23) | · | 0 / 69 / 31 (8 of 12) | 0 / 100 / 0 (13 of 16) |
| Move to Rahova | 5 / 84 / 11 (9 of 9) | 5 / 93 / 2 (17 of 17) | 14 / 81 / 5 (23 of 23) | 0 / 100 / 0 (10 of 12) | · | 0 / 98 / 2 (15 of 16) |
| Move to Drumul Taberei | 5 / 84 / 11 (9 of 9) | 5 / 93 / 2 (17 of 17) | 11 / 81 / 8 (23 of 23) | 0 / 87 / 13 (9 of 12) | 0 / 57 / 43 (9 of 12) | · |
| Move to Obor | 5 / 83 / 12 (9 of 9) | · | 0 / 67 / 33 (18 of 23) | 0 / 50 / 50 (6 of 12) | 0 / 38 / 62 (8 of 12) | 0 / 53 / 47 (13 of 16) |

By renting or owning (nobody who lives with their parents can move):

| Move | Rents | Owns without a loan | Pays a loan |
| --- | ---: | ---: | ---: |
| Move to Aviației | 0 / 46 / 54 (9 of 15) | 0 / 39 / 61 (18 of 55) | 0 / 34 / 66 (6 of 10) |
| Move to Titan | 0 / 99 / 1 (8 of 12) | 1 / 67 / 32 (40 of 48) | 0 / 81 / 19 (5 of 6) |
| Move to Berceni | 1 / 99 / 0 (10 of 13) | 1 / 89 / 10 (53 of 57) | 25 / 75 / 0 (7 of 7) |
| Move to Rahova | 13 / 87 / 0 (11 of 12) | 1 / 94 / 5 (53 of 55) | 27 / 73 / 0 (10 of 10) |
| Move to Drumul Taberei | 12 / 88 / 0 (12 of 13) | 1 / 85 / 14 (46 of 51) | 19 / 63 / 18 (9 of 9) |
| Move to Obor | 0 / 99 / 1 (6 of 10) | 1 / 54 / 45 (42 of 54) | 0 / 65 / 35 (6 of 8) |

## Money

|  | 2026 | Nobody knows, 2040 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Income of the household a month, middle | €1,500 | €2,200 | €2,400 | €1,700 | €2,200 |
| Left each month after basic costs, middle | €600 | €1,100 | €1,400 | €700 | €1,200 |
| Savings, middle | €700 | €9,500 | €11,200 | €6,700 | €10,100 |
| Savings, average | €2,500 | €19,800 | €22,800 | €15,300 | €20,700 |
| Owe money (home loans not counted) | 0% | 7% | 6% | 10% | 6% |
| Average pay, change since 2026 |  | +54% | +81% | +21% | +58% |
| Output per person in the city, change |  | +41% | +62% | +15% | +44% |
| Pension of people already retired, change |  | +21% | +34% | +2% | +21% |
| Died before the end of 2040 |  | 20% | 20% | 20% | 20% |

**Short of money each month**: what comes in is less than housing, energy and basic costs. In brackets: how many of the 300 are in the group.
Known (Eurostat 2025), none of it the same measure: 23% of people in Romania live in a household that makes ends meet with difficulty or great difficulty, 37% of people over 65 who live alone and 37% of single parents; in the region of Bucharest 22% cannot pay an unexpected bill and 3% are at risk of poverty by the national line.

|  | 2026 | Nobody knows, 2040 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Everyone | 16% (300) | 12% (241) | 10% (241) | 18% (241) | 10% (241) |
| Working | 11% (191) | 5% (154) | 4% (154) | 8% (154) | 4% (156) |
| Out of work | 50% (6) | 59% (6) | 55% (6) | 63% (6) | 55% (4) |
| Studying | 33% (18) | – | – | – | – |
| Retired, alone | 37% (46) | 31% (47) | 26% (47) | 45% (47) | 30% (47) |
| Retired, with a partner | 0% (39) | 6% (34) | 4% (34) | 15% (34) | 6% (34) |
| Rents | 31% (49) | 22% (55) | 19% (55) | 29% (55) | 19% (55) |
| Pays a home loan | 14% (28) | 4% (34) | 2% (33) | 9% (33) | 2% (34) |
| Owns without a loan | 15% (193) | 9% (128) | 7% (128) | 15% (128) | 8% (128) |
| With parents, or in the home that was theirs | 0% (30) | 3% (7) | 3% (6) | 3% (7) | 2% (6) |
| Alone with children under 19 | 58% (12) | 23% (4) | 17% (4) | 32% (4) | 20% (4) |
| With a child who studies | 20% (7) | 8% (14) | 5% (14) | 11% (14) | 6% (14) |
| Alone, with a child who studies | 65% (1) | 19% (3) | 12% (3) | 26% (3) | 15% (3) |
| Abroad | – | 16% (18) | 16% (18) | 19% (18) | 15% (18) |

Live on less than the basic costs in 2040: Nobody knows 7%, AI boom 6%, Fractured 11%, Managed 6%. In at least one year: 21%, 19%, 25%, 19%.

## Actions

Each action is tried in 2026 by every third person for whom it is possible (every sixth in a written future), over 100 lives, with and without it and with the same luck. "Helped / little / hurt" counts the three things each person picked, as the app shows it. Every pick of three things is equally common. Coming back is tried in 2029 by those who moved abroad in 2026.

| Action | People | Nobody knows | AI boom | Fractured | Managed | More lives helped than hurt for |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Evening for family | 100 | 2 / 98 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 28% |
| Club | 100 | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 30% |
| Exercise | 87 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 9% |
| Health check | 93 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0% |
| Budget | 100 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 16% |
| Hobby course | 91 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 18% |
| Evening course | 57 | 3 / 96 / 1 | 3 / 96 / 1 | 2 / 97 / 1 | 3 / 96 / 1 | 43% |
| Safer kind of work | 63 | 1 / 97 / 2 | 2 / 97 / 1 | 1 / 98 / 1 | 1 / 98 / 1 | 24% |
| Better-paid job | 66 | 2 / 97 / 1 | 2 / 96 / 2 | 2 / 97 / 1 | 2 / 97 / 1 | 29% |
| Four-day week | 66 | 10 / 81 / 9 | 10 / 81 / 9 | 10 / 81 / 9 | 10 / 81 / 9 | 29% |
| Work from home | 31 | 4 / 96 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 18% |
| Cheaper flat | 13 | 32 / 68 / 0 | 49 / 51 / 0 | 47 / 53 / 0 | 48 / 52 / 0 | 53% |
| Try for a child | 27 | 0 / 79 / 21 | 0 / 74 / 26 | 0 / 74 / 26 | 0 / 75 / 25 | 0% |
| Side business | 60 | 8 / 75 / 17 | 8 / 73 / 19 | 8 / 73 / 19 | 8 / 73 / 19 | 29% |
| Move abroad | 73 | 10 / 62 / 28 | 11 / 62 / 27 | 15 / 62 / 23 | 12 / 63 / 25 | 26% |
| Move to Aviației | 33 | 0 / 40 / 60 | 0 / 41 / 59 | 0 / 41 / 59 | 0 / 41 / 59 | 1% |
| Move to Titan | 53 | 1 / 73 / 26 | 2 / 81 / 17 | 2 / 78 / 20 | 2 / 78 / 20 | 6% |
| Move to Berceni | 70 | 3 / 90 / 7 | 6 / 90 / 4 | 6 / 90 / 4 | 6 / 90 / 4 | 13% |
| Move to Rahova | 74 | 6 / 90 / 4 | 10 / 88 / 2 | 9 / 89 / 2 | 10 / 88 / 2 | 18% |
| Move to Drumul Taberei | 67 | 6 / 82 / 12 | 12 / 80 / 8 | 9 / 81 / 10 | 10 / 82 / 8 | 15% |
| Sell and rent | 74 | 0 / 43 / 57 | 0 / 47 / 53 | 0 / 48 / 52 | 0 / 47 / 53 | 3% |
| Move to Obor | 54 | 1 / 60 / 39 | 2 / 67 / 31 | 2 / 67 / 31 | 2 / 67 / 31 | 12% |
| Insulate the flat | 62 | 0 / 99 / 1 | 0 / 99 / 1 | 0 / 99 / 1 | 0 / 99 / 1 | 0% |
| Move out of the parents' home | 5 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0% |
| Buy a flat | 1 | 41 / 59 / 0 | 50 / 50 / 0 | 32 / 68 / 0 | 42 / 58 / 0 | 100% |
| Come back | 73 | 18 / 63 / 19 | 18 / 63 / 19 | 13 / 62 / 25 | 16 / 64 / 20 | 26% |

For how many of the 100 people who tried does the best action help more lives than it hurts, drawn worlds: by at least 1 in 100 for 88%, by at least 5 in 100 for 68%, by at least 10 in 100 for 45%, by at least 20 in 100 for 34%.

What drives it, in drawn worlds: of 100 lives, how many come closer (+) to each of the nine things and how many end further away (-), whoever picked it. Savings and home: average difference in 2040 in savings and what the home is worth together, less what is owed on it.

| Action | What moves | Savings and home |
| --- | --- | --- |
| Evening for family | family +4 | €0 |
| Club | friends +6 | €0 |
| Exercise | nothing in 1 life of 100 | €0 |
| Health check | nothing in 1 life of 100 | -€30 |
| Budget | nothing in 1 life of 100 | €120 |
| Hobby course | learning +2 | -€50 |
| Evening course | money +7 -3 | €120 |
| Safer kind of work | money +3 -4 | -€130 |
| Better-paid job | money +4 -2, free time +1 -2 | €70 |
| Four-day week | free time +38, money -35 | -€1,900 |
| Work from home | free time +15 | €0 |
| Cheaper flat | money +79 | €3,100 |
| Try for a child | money -41, free time -19 | -€2,300 |
| Side business | free time -52, money +29 -1 | €1,500 |
| Move abroad | money +32 -57, work +2 -39, a home of my own -5, free time +3 | -€8,500 |
| Move to Aviației | money -99, a home of my own -75 | €41,000 |
| Move to Titan | money +3 -50, a home of my own +3 -29 | -€7,300 |
| Move to Berceni | money +5 -16, a home of my own +3 -4 | -€12,800 |
| Move to Rahova | money +12 -8, a home of my own +4 -3 | -€15,300 |
| Move to Drumul Taberei | money +11 -18, a home of my own +4 -12 | -€11,900 |
| Sell and rent | a home of my own -98, money -97 | -€78,700 |
| Move to Obor | money +5 -70, a home of my own +2 -50 | -€150 |
| Insulate the flat | money -3 | -€120 |
| Move out of the parents' home | money -70, a home of my own -6 | -€5,900 |
| Buy a flat | a home of my own +41, money +16 -2 | €4,700 |
| Come back | money +47 -39, work +11 -35, free time -2, a home of my own +2 | €2,100 |

By age, drawn worlds:

| Action | 18 to 39 | 40 to 64 | 65 and over |
| --- | ---: | ---: | ---: |
| Evening for family | 1 / 99 / 0 | 2 / 98 / 0 | 3 / 97 / 0 |
| Club | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 |
| Exercise | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Health check | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Budget | 1 / 99 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Hobby course | 0 / 100 / 0 | 0 / 100 / 0 | 4 / 96 / 0 |
| Evening course | 3 / 96 / 1 | 2 / 97 / 1 | – |
| Safer kind of work | 2 / 96 / 2 | 1 / 98 / 1 | – |
| Better-paid job | 2 / 97 / 1 | 1 / 98 / 1 | – |
| Four-day week | 6 / 82 / 12 | 13 / 80 / 7 | – |
| Work from home | 4 / 96 / 0 | 4 / 96 / 0 | – |
| Cheaper flat | 41 / 59 / 0 | 30 / 70 / 0 | 0 / 100 / 0 |
| Try for a child | 0 / 77 / 23 | 0 / 82 / 18 | – |
| Side business | 11 / 76 / 13 | 7 / 73 / 20 | – |
| Move abroad | 18 / 54 / 28 | 9 / 62 / 29 | 0 / 78 / 22 |
| Move to Aviației | 0 / 47 / 53 | 0 / 36 / 64 | – |
| Move to Titan | 0 / 74 / 26 | 1 / 71 / 28 | 0 / 79 / 21 |
| Move to Berceni | 4 / 94 / 2 | 4 / 86 / 10 | 0 / 93 / 7 |
| Move to Rahova | 7 / 91 / 2 | 9 / 87 / 4 | 0 / 94 / 6 |
| Move to Drumul Taberei | 9 / 89 / 2 | 6 / 76 / 18 | 0 / 89 / 11 |
| Sell and rent | 0 / 23 / 77 | 0 / 39 / 61 | 0 / 64 / 36 |
| Move to Obor | 0 / 55 / 45 | 1 / 60 / 39 | 1 / 76 / 23 |
| Insulate the flat | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 97 / 3 |
| Move out of the parents' home | 0 / 100 / 0 | 0 / 99 / 1 | – |
| Buy a flat | – | 41 / 59 / 0 | – |
| Come back | 20 / 54 / 26 | 16 / 63 / 21 | 22 / 78 / 0 |

## Care for a parent

Helping a parent every week, or paying for daily help, tried in 2026 by 102 people whose parent already needs help every day: the 300 people, taken again and again with other luck until enough of them have one. Over 100 lives, against the same lives in which nothing is chosen for this parent.

| Choice | Possible for | Nobody knows | AI boom | Fractured | Managed | What moves, drawn worlds | Savings and home |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Help a parent | 102 | 0 / 79 / 21 | 0 / 79 / 21 | 0 / 79 / 21 | 0 / 79 / 21 | free time -56, work -3, money -3 | -€310 |
| Pay for a parent's help | 83 | 0 / 89 / 11 | 0 / 88 / 12 | 0 / 89 / 11 | 0 / 88 / 12 | money +1 -40 | -€3,000 |

## Typical people

Of 100 lives: how many reach 2040, and what is left each month then (one in ten has less than the first amount, half less than the second, nine in ten less than the third).

|  | Nobody knows | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: | ---: |
| Student of 20, with parents | 100: €110 / €1,200 / €3,100 | 100: €160 / €1,400 / €3,300 | 100: €10 / €980 / €2,200 | 100: €170 / €1,300 / €3,100 |
| Shop worker of 24, rents | 99: -€290 / €620 / €2,300 | 99: -€210 / €760 / €2,800 | 99: -€390 / €320 / €1,800 | 99: -€60 / €700 / €2,300 |
| Office worker of 29, rents alone | 99: -€180 / €870 / €2,800 | 99: -€110 / €1,000 / €3,400 | 99: -€300 / €620 / €2,000 | 99: €30 / €1,000 / €2,800 |
| IT couple of 33, rents | 98: €820 / €3,000 / €4,900 | 98: €1,200 / €3,900 / €5,600 | 98: €620 / €2,200 / €3,300 | 98: €1,400 / €3,300 / €4,600 |
| Nurse of 38, two children, home loan | 99: -€20 / €1,600 / €3,000 | 99: €230 / €2,400 / €3,300 | 99: -€270 / €1,100 / €1,800 | 99: €160 / €1,900 / €2,700 |
| Driver of 41, one child, owns | 93: €420 / €2,100 / €3,100 | 93: €820 / €2,700 / €3,500 | 93: €300 / €1,500 / €2,100 | 93: €660 / €2,300 / €3,000 |
| Lone mother of 36, shop work, rents | 99: -€580 / €190 / €2,100 | 99: -€510 / €310 / €2,300 | 99: -€670 / -€50 / €1,200 | 99: -€440 / €240 / €2,000 |
| Teacher of 47, owns | 96: €530 / €2,100 / €3,400 | 96: €880 / €2,900 / €3,700 | 96: €340 / €1,600 / €2,200 | 96: €740 / €2,400 / €3,200 |
| Out of work at 44, owns | 89: €280 / €1,900 / €3,400 | 89: €590 / €2,400 / €4,100 | 89: €180 / €1,300 / €2,600 | 89: €530 / €2,100 / €3,400 |
| Civil servant of 58, owns | 71: €70 / €550 / €1,000 | 71: €90 / €770 / €1,100 | 71: -€230 / €290 / €440 | 71: -€10 / €620 / €860 |
| Retired couple of 69, own | 43: -€250 / €480 / €940 | 43: -€270 / €600 / €1,200 | 43: -€320 / €250 / €600 | 43: -€240 / €490 / €970 |
| Widow of 77, owns, one pension | 32: €20 / €180 / €350 | 32: €150 / €200 / €430 | 32: -€30 / €10 / €100 | 32: €100 / €140 / €320 |
| Office worker of 52, a child of 20 at home, owns | 91: -€120 / €780 / €1,300 | 91: €70 / €1,100 / €1,500 | 91: -€170 / €520 / €760 | 91: €20 / €930 / €1,300 |
| Lone mother of 45, a child of 17, rents | 96: -€630 / €250 / €1,400 | 96: -€650 / €330 / €1,700 | 96: -€670 / €10 / €880 | 96: -€560 / €280 / €1,500 |

Their actions in drawn worlds (helped / little / hurt), where at least 5 lives in 100 change:

|  | Actions |
| --- | --- |
| Student of 20, with parents | Club 4 / 94 / 2 |
| Shop worker of 24, rents | Better-paid job 6 / 92 / 2; Four-day week 0 / 74 / 26; Cheaper flat 89 / 11 / 0; Club 4 / 94 / 2; Move to Rahova 44 / 56 / 0; Move to Drumul Taberei 77 / 23 / 0 |
| Office worker of 29, rents alone | Evening course 8 / 91 / 1; Better-paid job 7 / 90 / 3; Four-day week 0 / 71 / 29; Cheaper flat 89 / 11 / 0; Side business 26 / 73 / 1; Move abroad 56 / 24 / 20; Move to Rahova 43 / 57 / 0; Move to Drumul Taberei 71 / 29 / 0 |
| IT couple of 33, rents | Better-paid job 1 / 95 / 4; Four-day week 30 / 70 / 0; Work from home 13 / 87 / 0; Buy a flat 33 / 67 / 0; Try for a child 0 / 85 / 15; Evening for family 4 / 95 / 1; Side business 0 / 53 / 47; Move abroad 1 / 24 / 75; Move to Aviației 0 / 19 / 81; Move to Obor 0 / 55 / 45; Move to Berceni 16 / 84 / 0; Move to Rahova 16 / 84 / 0; Move to Drumul Taberei 11 / 89 / 0 |
| Nurse of 38, two children, home loan | Four-day week 33 / 67 / 0; Try for a child 0 / 55 / 45; Evening for family 4 / 95 / 1; Side business 0 / 53 / 47 |
| Driver of 41, one child, owns | Evening course 11 / 87 / 2; Safer kind of work 2 / 95 / 3; Better-paid job 7 / 90 / 3; Four-day week 0 / 70 / 30; Sell and rent 0 / 1 / 99; Try for a child 0 / 60 / 40; Evening for family 4 / 95 / 1; Side business 27 / 72 / 1; Move abroad 44 / 26 / 30; Move to Aviației 0 / 1 / 99; Move to Obor 0 / 1 / 99 |
| Lone mother of 36, shop work, rents | Better-paid job 7 / 91 / 2; Four-day week 0 / 73 / 27; Cheaper flat 93 / 7 / 0; Evening for family 4 / 95 / 1; Move to Rahova 88 / 12 / 0; Move to Drumul Taberei 92 / 8 / 0 |
| Teacher of 47, owns | Four-day week 31 / 69 / 0; Work from home 17 / 83 / 0; Side business 0 / 52 / 48; Move abroad 6 / 93 / 1 |
| Out of work at 44, owns | Sell and rent 0 / 5 / 95; Try for a child 0 / 74 / 26; Side business 28 / 71 / 1; Move to Obor 0 / 8 / 92; Move to Berceni 0 / 95 / 5; Move to Rahova 0 / 95 / 5; Move to Drumul Taberei 1 / 94 / 5 |
| Civil servant of 58, owns | Evening course 7 / 88 / 5; Safer kind of work 1 / 95 / 4; Better-paid job 6 / 90 / 4; Sell and rent 0 / 3 / 97; Side business 3 / 70 / 27; Move abroad 59 / 9 / 32; Move to Obor 0 / 76 / 24; Move to Berceni 1 / 87 / 12; Move to Rahova 2 / 86 / 12; Move to Drumul Taberei 0 / 88 / 12 |
| Retired couple of 69, own | Evening for family 7 / 92 / 1; Club 9 / 89 / 2 |
| Widow of 77, owns, one pension | Sell and rent 0 / 4 / 96; Move to Berceni 0 / 73 / 27; Move to Rahova 0 / 73 / 27; Move to Drumul Taberei 0 / 73 / 27 |
| Office worker of 52, a child of 20 at home, owns | Evening course 9 / 88 / 3; Better-paid job 5 / 91 / 4; Work from home 17 / 83 / 0; Sell and rent 1 / 2 / 97; Evening for family 4 / 95 / 1; Side business 4 / 72 / 24; Move abroad 48 / 18 / 34; Move to Aviației 0 / 1 / 99; Move to Obor 0 / 2 / 98; Move to Rahova 2 / 95 / 3 |
| Lone mother of 45, a child of 17, rents | Better-paid job 6 / 91 / 3; Four-day week 0 / 71 / 29; Cheaper flat 91 / 9 / 0; Evening for family 4 / 95 / 1; Side business 28 / 71 / 1; Move to Rahova 67 / 33 / 0; Move to Drumul Taberei 89 / 11 / 0 |

## What the results lean on

One number at a time at its low and its high value, all others in the middle, drawn worlds. The shares of the answers, and the relative risks of dying and studying, are left out: money hardly depends on them. These are the numbers worth checking first. Fewer lives are played here than above, so only the differences count.

Short of money in 2040 (10.1% with every number in the middle of its range):

| Number | Low value | High value |
| --- | ---: | ---: |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | 7.9% | 14.6% |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | 14.0% | 8.5% |
| First state pension as a share of the last net pay (`pay.pensionShare`) | 12.1% | 8.5% |
| Employees in Bucharest or Romania who lose their job (not by choice) (`jobLoss.base`) | 9.5% | 11.9% |
| Building costs, repairs, tax and insurance of a flat you own (`cost.ownHome`) | 9.3% | 11.3% |
| Share of the growth in real pay that reaches pensions already being paid, in a year in which they are raised (`pay.pensionGrowthPass`) | 11.9% | 9.9% |
| Energy bill of a two-room flat in 2026 (`cost.energy`) | 9.5% | 11.3% |
| Change in pay when changing employer by choice (`act.raise.pay`) | 11.3% | 9.5% |

Middle savings in 2040 (€8,500):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the money left after basic costs that people really save (`cost.savedShare`) | €2,100 | €32,000 |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | €7,300 | €9,700 |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | €9,700 | €7,300 |
| How one person's pay in western Europe differs from the typical pay there, moved by their own pay at home (`act.abroad.paySpread`) | €7,700 | €9,100 |
| Return on savings after inflation (`savings.realReturn`) | €8,200 | €9,400 |
| Change in pay when changing employer by choice (`act.raise.pay`) | €7,900 | €8,900 |
| Own money needed for a home loan, as a share of the price (`loan.deposit`) | €7,800 | €8,900 |
| Employees in Bucharest or Romania who lose their job (not by choice) (`jobLoss.base`) | €8,800 | €7,800 |
