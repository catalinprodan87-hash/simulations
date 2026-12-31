# Your 2040: what the model gives

Made by `npm run life:report`. The tables are counted anew each time; the findings are written by a person and kept.
Nothing here is a target. A share that looks odd is a reason to look at a number or a rule, never at the result itself.

## Findings

<!-- findings: written by a person, kept by the script -->
Read on 30 December 2026, for version 3 (partners with their own age, grown children, living parents, care).

**Release 4, read on 31 December 2026** (the month split, a child by age, plans for saving, a new job's pay). The tables are counted anew; the findings below this block were written for version 3 and their lives were not followed again by hand.

- *A plan only ever shows as more money.* In the managed future the middle savings in 2040 are €9,600 with no plan, €19,600 planning a quarter, €30,000 half and €39,600 three quarters. The share who owe money hardly moves (6 or 7%). This follows from `plan.kept` (speculative, 40% in the middle), from the assumption that a larger plan never lowers what someone saves, and from the money not saved going on things the model does not follow, so that giving them up costs nothing here. It is the weakest base for the largest gap in these tables.
- *A plan to save nothing* leaves savings where they began: one person's ten, fifty and ninety in a hundred are often the same amount.
- *A plan does not help where nothing is left.* The lone mothers of 36 and 45 are in debt in 46 to 64 of 100 lives under every plan, and the one in ten who owe most owe the same.
- *A child costs more than in version 3,* above all from 15: an only child now costs €260 a month at 15 to 18, against €150. Of people alone with children under 19, 16 to 31% are short in 2040, against 14 to 25% (the groups are 4 to 5 people).
- *A student of 19 at home (€250 a month) costs a little less than a child of 18 at school (€260).* The two numbers were researched apart (`grown.studyCost`, `cost.child15to18`).
- *The reasoning of `a-life-child-by-age` says a bigger flat and lost pay are left out.* They are not in the child's share, but the model counts a larger flat in the usual rent and the price, and changes pay after a birth.
- *Where you stand in 2040* sets your own life, with its plan, beside 100 lives from 2026 that have no plan, as they have none of your changes.

**What fits.** Every event happens about as often as the numbers say. Ill and other people together die as often as published (16.2 and 16.1 per 1,000 a year), and parents and partners do too, age by age. Of the parents of 65 to 74, 75 to 84 and 85 and over, 2.4%, 7.9% and 18.3% need help every day, against 2.1%, 8.2% and 18.2% published. Couples, first jobs after studies and average pay are close to the published figures. That grown children study, work and leave home about as often as known is no check: their numbers were set from the same figures.

**Followed by hand, draw by draw**

- *Care that ends a job.* A woman of 48 whose mother is 77. The draw for the need was 0.0004, under a chance of 0.0135; for giving the help 0.370, under 0.40; for leaving the job 0.0163, under 0.03. She gives less than one hour a week, and the job ends all the same: how many hours the care takes does not count in that draw.
- *Help that is paid.* A single woman of 52 with €1,100 of pay and €6,000 saved, whose mother of 80 needs help in 2026. Her bill comes to about €1,090 a month, one of the higher ones: one family in ten pays €1,000 or more. After a year €364 of the savings are left and the help ends, because savings and a year of what is left each month no longer cover another year of it. Her mother then has no help until she dies in 2039. Before this rule was added, the bill went on and she owed about €25,000 by then.
- *A lone mother of 45, a child of 17, rents.* Over 200 lives she is short in 96% of the years with the child at school, in 90% of those with a student at home, in 95% of those with a student who has moved out and in 54% of those with a child at home who works. The parent's income plays no part in whether the child studies or in what it costs.

**New in version 3: what looks too good, too bad or too tidy**

- *Care hardly shows.* Of people of 45 to 64, 2.4% help a parent every week; in Romania's cities 7.3% care for someone. The known figure holds partners, parents-in-law, disabled children and lesser needs, so the two are not the same measure. `help.given` (40%) is an assumption; at 100% it would come to about 6%.
- *Care ends a job in 0.1 of 100 lives.* `act.care.stopsWork` is 3% and is drawn once, at the start. Fewer hours or lower pay for those who stay in work have no number.
- *A need that lasts.* It never ends before the parent dies. In life some people get better. A figure for recovery would be needed, and with it more new cases for the same shares.
- *Paying for help is all or nothing.* The bill lies between €0 and more than €1,000 by luck, not by what the family can pay or what help is needed. It does not begin when savings and a year of what is left do not cover a year of it, and it ends at once when they no longer do; no family pays for fewer hours instead. It would need a figure for what families of different incomes pay and when they stop.
- *Paying seems cheap in savings.* It takes far less off savings and home by 2040 than the sum of the bills, because `cost.savedShare` is 6%, so most of what is not paid would have been spent, not saved, and because the help ends when it cannot be paid. The money left each month shows the bill in full.
- *Helping hurts and never helps here.* Giving the help makes 21 lives of 100 worse and none better, by free time, work and money. Closeness to the parent is among the nine things that can matter, but no figure was found for what care does to it, so it stays as it was.
- *A student costs the same in every family.* About €250 a month at home and €480 in a home of their own. With one low pay that is more than is left. Costs and the share who study would need figures by the parents' income. `grown.studyCostAway` also stays at the euros of 2026, while part of it is a rent and rents rise.
- *A child abroad costs nothing.* When a child studies abroad, the parents' month gets €250 or €480 lighter. No figure for what parents pay then was found.
- *Rent falls in the year the last child leaves,* by about 21%, because the usual rent with children at home is that of a larger flat (`rent.family`). Nobody moves and no move is paid.
- *Single parents and maintenance.* 3% of those with a child under 18 get it, against 18% or 13% published. Those who separated after 2026 come to 16%. The others were alone in 2026 already: the app asks for maintenance as part of their income, and the people played here do not have it apart. It would need a question of its own.
- *Maintenance after 24.7 of 100 separations, not 20.* The 486 cases are about 160 different ones, the same in all three futures; a gap of this size comes up by luck in about one run of eight.
- *Partners are healthier than readers.* At 45 to 64, 14% of the partners of 2026 have a long illness in 2040, against 19% of the people played; at 65 and over 45% against 61%. Their health in 2026 is not asked, so they start without an illness.
- *Partners of women die too rarely and partners of men too often:* 13.5 a year per 1,000 where the published rate for men is 16.6, and 8.6 where that for women is 6.0. The partner's gender is not asked.
- *The three futures are alike for children and parents.* Only money, work and illness follow the city; studies, leaving home, the need for help and deaths do not.

**What version 2's findings still say**

- *The trip to work never counts in a move.* Free hours differ by 1.8 a week between Aviației and Rahova, and `little.time` asks for 2. So "helped" and "hurt" after a move come from money and owning a home only.
- *A few euros decide a move.* The shop worker of 24 is helped in 86 lives of 100 by moving from Titan to Drumul Taberei and in 35 by moving to Rahova, where the usual rent is €12 a month higher: the two savings fall on either side of `little.money`, €85.
- *Cheaper neighbourhoods have no drawback here.* Tenants who move to Rahova, Berceni or Drumul Taberei are helped in 11 to 17 lives of 100 and hurt in none. Schools, noise, safety and the distance from people one knows have no number.
- *Moving to the dearest place makes people richest.* Whoever moves to Aviației owns €41,800 more by 2040, with less money every month; whoever moves to Rahova owns €15,600 less. The payments of a loan turn money that would be spent into a home, and people save only 6% of what is left. The gap rests on that one weak number.
- *Owners pay alike everywhere,* because a flat twice as dear costs the same to run (`cost.ownHome`), and pay does not differ by neighbourhood. So in 2026 people are short of money exactly alike in five of the six (15.7%).
- *Long illness in 2040* is 26% at 55 to 64 and 68% at 75 to 84, against 29% and 75% in the middle of the two surveys of cities. The chances were set without ill people dying sooner, and the air gets cleaner in the futures.
- *Pensions from abroad.* 9% of lives that reach 2040 have earned one and 0.6% are paid one by then: most who go are young.
- *Savings.* All together save 3% of their income in the first year, against 4.3% put into savings of all kinds. `cost.savedShare` was set to come close to that, so it is no check, and it is by far the strongest lever on savings.
- *Births.* 43 to 46 a year per 1,000 women, against 44 published. The chances were set to give the published births.
- *Homes.* 1.5 to 1.6% of people without a home buy one in a year, against 2.9% who do so without help from their family. In about 3% of years they could pay.
- *Pay.* `pay.growthPass` lifts average pay by 59% in the managed future while output per person rises by 44%. It is the strongest lever on who is short of money.
- *Out of work.* 2.6% in the managed future, against 3.1% in the city's own figures. These people get older together and no new graduates join them.
- *Alone with children under 19.* 58% are short of money in 2026 and 14 to 25% of those in the group in 2040. The groups are 12 and 5 people, too few to say much.
- *Moving abroad* leaves less money in 58 lives of 100 and more in 31. In real life people who move expect to gain from it; the model lets anyone move.
- *Living with parents.* 15 to 19% of those who did in 2026 still do in 2040, against about 10% at 35 to 44. Another 6% live in the home that was their parents', none of whom lives any more. Since a couple that cannot pay for a flat of its own lives with the parents, 2 to 4 of 100 are such couples; before, chance moved them into a flat that they could not pay for. `ordinary.leaveParents` was set to the published shares when everyone who found a partner moved out, so it may now be a little low.
- *Small changes.* A family evening, a club, exercise, a budget, a hobby and a health check change 0 to 2 lives of 100, because most people give a weekly habit up within a few years.
- *A child, selling the home and moving out of the parents' home* help no life in 100 and hurt 16, 58 and 22. What a child, quiet or a place of one's own means is not among the nine things that can matter.
- *The futures* change how much people have, but hardly which changes help.
<!-- end of findings -->

## What the model leaves out

<!-- left out: written by a person, kept by the script -->
Each of these is real. It is left out because no usable number was found, because the app does not ask, or to keep the model simple.

**Money**

- Help from family to buy a home, and gifts of money. About three in ten first-time buyers in England had such help; no figure for Romania was found.
- Inheritance. When parents or a partner's parents die, no home and no money comes from them. Someone who lived with them stays in the home that was theirs and pays what running it costs, but it is not counted as their own, and nothing is said about whose it is.
- What it costs a couple to move in together. When chance brings a partner, no move is paid.
- The parents' and the partner's own money: savings, a home let out, debts. Only a partner's pay and pension count, and for a parent the bill that is left after their pension.
- Large purchases: a car, big repairs, a wedding, a long trip. Money left over is spent or saved, never kept for one of these.
- That people with less money spend a larger part on food, and that a second child costs a little less than the first. Everyone has the same split of costs, and each child the share for their age.
- What happens when costs stay unpaid. People first use their savings, then live on less, then borrow up to a limit. After that bills stay unpaid, and nobody loses their home, their energy or their loan because of it.
- State help other than unemployment benefit, pensions and the child allowance: no minimum income, no help with heating, no pension from a partner or a parent who died.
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
- A partner's gender and their health in 2026, which are not asked. They start without a long-lasting illness and die at the average rate of women and men.
- A partner's parents, children a new partner brings, and grandchildren.
- Children who do not live with you in 2026, and maintenance already paid or received then. What you get counts as part of your income and does not end when the child grows up.
- Money for a child who studies abroad, and money given to a grown child who has a home of their own and does not study. A grown child without work who moves out costs nothing any more: no figure says who pays for them.
- Studies that begin later than 19, and what a child's studies do to their pay.
- What a child costs by the parents' income. A student costs the same in every family, and children study as often in every family.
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
- Two people with the same answers get the same chances. Education, contacts, discrimination and character are not asked and not counted.

**Chances that are the same for everyone, though in life they differ**

- All long-lasting illnesses count alike, mild or severe, and raise the chance of dying by the same factor for every income.
- The chance of moving abroad follows age only, not children, a home or a parent who needs help.
- Finding a partner follows age only, not gender or children at home.
- The chance of separating is the same with and without children.
- Mothers and fathers of the same age need help equally often, and daughters and sons give it equally often. In life women give more of it.
- Care ends a job as often when it takes one hour a week as when it takes thirty.
- How often the 100 lives move out of their parents' home or buy a home does not follow age.
- All private work has the same basic chance of losing the job, apart from how much of it machines may do.
<!-- end of left out -->

## Who was played

300 people who together resemble the adults of Bucharest and Ilfov aged 18 to 90, 30 lives each in every future, making ordinary decisions as often as people do; and 14 typical people. The same people and the same luck come back in every run.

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
| Savings: middle / average | €800 / €3,900 | survey of 2026, whole country |

Left out: about 5% of adults, aged 25 to 54, who neither work, look for work, study nor are retired. The questions of the app have no answer for them. 22% start with a long-lasting illness, by age and sex as the model reckons it for Romania's cities. Nobody told what they pay for their home, so the usual rent and loan of their neighbourhood count. Pay does not differ by neighbourhood. The typical people all live in Titan.

## Does what happens match what goes in?

A year of a life, per 100. "Goes in" is the chance the numbers give these people beforehand; the ages, the city and the habits are in it.

| Event | Goes in | Happened | Years counted |
| --- | ---: | ---: | ---: |
| Loses the job (people with a job) | 1.5 | 1.4 | 230,706 |
| Falls ill for long (people who are not) | 1.7 | 1.7 | 257,981 |
| Dies | 1.6 | 1.6 | 344,271 |
| Separates (couples) | 0.8 | 0.8 | 190,170 |
| Starts living with a partner (single people) | 2.5 | 2.4 | 154,101 |
| Has a child (couples under 45) | 7.2 | 7.3 | 75,261 |

Against figures the model was not given in this form:

|  | AI boom | Fractured | Managed | Known |
| --- | ---: | ---: | ---: | ---: |
| Births a year per 1,000 women of 20 to 44, first five years | 45 | 43 | 46 | 44 (Eurostat 2024) |
| Deaths a year per 1,000 adults, first year | 12.2 | 12.2 | 12.2 | 13.5 (Eurostat 2024) |
| Out of work, average 2027 to 2040 | 3.3% | 3.5% | 2.6% | the city's own: 4.1%, 4.4%, 3.1% |
| The same without today's students | 2.8% | 3.0% | 2.1% | the same |
| Students with work one to three years after they finish | 87% | 86% | 91% | 92% in the region, 86% in Romania (2022 to 2025) |
| With a long illness in 2040, at 55 to 64 | 26% | 27% | 26% | Romania's cities: 36% in 2023, 22% in 2025 |
| at 65 to 74 | 52% | 52% | 51% | 63%; 48% |
| at 75 to 84 | 68% | 68% | 68% | 87%; 64% |
| at 85 and over | 78% | 79% | 78% | not published apart |
| With a partner in 2040, at 35 to 44 | 67% | 67% | 67% | 62% (census 2021) |
| at 45 to 64 | 65% | 65% | 65% | 64% |
| at 65 and over | 40% | 40% | 40% | 46% |
| Own their home in 2040 (2026: 74%) | 72% | 72% | 73% |  |
| Years in which tenants and people with parents could pay for a home | 2.9% | 2.9% | 3.1% | not published |
| Tenants and people with parents who buy, a year | 1.5% | 1.4% | 1.6% | 2.9% without help from family, 4.2% in all (sales of 2025) |
| Loan as a share of the price, homes bought with one: average | 68% | 67% | 68% | 63% of the value of the home (new loans, 2026) |
| the same: middle | 80% | 80% | 79% | not published |
| Lived with parents in 2026 and still do in 2040 | 16% | 19% | 15% | about 10% live with parents at 35 to 44 |
| the same: live in the home that was their parents', none of whom lives any more | 6% | 6% | 6% | not published |
| Move abroad a year, not retired | 0.9% | 0.9% | 0.9% | 1.5% under 40, 0.8% at 40 to 59 |
| Move abroad a year, retired | 0.2% | 0.2% | 0.2% | about 0.2% |
| Saved in the first year, middle worker, of income | 3% | 2% | 3% | 9% not spent (Romania 2020), money later spent on cars and repairs in it |
| Saved in the first year, all together, of income | 3% | 3% | 3% | 4.3% put into savings of all kinds, after new loans (Romania, 2019 to 2025) |

## Deaths of ill and other people

All three futures together, a year. "Published" is the rate of the same people and years, which holds ill and others together; the model splits it with `death.illUnder65` (2.5 times) and `death.ill65plus` (1.8 times).

| Age | Ill: died per 1,000 | Not ill: died per 1,000 | All | Published for the same years | Ill against not ill of the same age and sex | Years counted, ill / not ill |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| under 45 | 1.8 | 0.7 | 0.8 | 0.8 | 2.1 times | 3,342 / 110,856 |
| 45 to 64 | 14.9 | 5.9 | 7.5 | 7.2 | 2.4 times | 24,791 / 112,202 |
| 65 and over | 60.9 | 26.5 | 48.0 | 48.0 | 1.7 times | 58,157 / 34,923 |

All ages: 16.2 died per 1,000 a year, against 16.1 published for the same years.

## Partners, children and parents

The people close to those played, in the same 30 lives each. All three futures together where none is named; the luck is the same in all three, so three times the cases are not three times the proof.

| Event | Goes in, of 100 | Happened | Cases | The number comes from |
| --- | ---: | ---: | ---: | ---: |
| Goes on to study (children who turn 19) | 65.0 | 63.2 | 7,125 | own estimate for Bucharest |
| Leaves the parents' home for any reason, 19 to 24 | 9.0 | 8.9 | 30,621 | set from the shares at home, below |
| the same, 25 to 29 | 11.0 | 10.6 | 12,462 | the same |
| the same, from 30 | 8.0 | 7.3 | 5,178 | the same |
| Moves abroad, 19 to 29 (children) | 2.0 | 2.0 | 53,845 | people of 20 to 29 who left Bucharest, 2020 to 2024 |
| the same, from 30 | 1.5 | 1.7 | 11,371 | as for all adults |
| Partner falls ill for long (partners who are not) | 1.9 | 1.8 | 173,253 | as for the reader |
| A partner who falls ill stops working (those with a job) | 7.0 | 6.5 | 1,382 | as for the reader |
| Partner dies | 1.1 | 1.1 | 190,170 | Eurostat, women and men together |
| Parent starts to need help every day (parents who do not) | 0.9 | 0.9 | 292,587 | worked out from the shares, below |
| Parent dies | 3.2 | 3.2 | 305,247 | Eurostat, mothers and fathers apart |
| Gives the help (once for each parent who needs it) | 40.0 | 40.9 | 3,105 | no figure for Romania |
| Care ends a job (once, those with a job) | 3.0 | 3.7 | 980 | no figure for Romania |
| Maintenance is paid (once for each separation with children) | 20.0 | 24.7 | 486 | single parents who got it: 18% in 2021, 13% on average since 2015 (OECD) |

A chance is for one year, unless the line says once.

**Children who turned 19 after 2026**, of 100 of that age. "With a parent" is with the reader or with the other parent.

| Age | Study | Work | Neither | With a parent | A home of their own here | Abroad | Years counted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 19 | 63 | 30 | 7 | 100 | 0 | 0 | 7,074 |
| 20 | 54 | 37 | 8 | 91 | 6 | 2 | 6,330 |
| 21 | 47 | 44 | 9 | 83 | 13 | 4 | 6,045 |
| 22 | 38 | 52 | 10 | 75 | 19 | 6 | 5,535 |
| 23 | 23 | 65 | 11 | 68 | 24 | 8 | 5,172 |
| 24 | 11 | 77 | 12 | 62 | 29 | 9 | 4,446 |
| 25 to 29 | 1 | 89 | 10 | 47 | 38 | 14 | 15,309 |
| 30 to 32 | 0 | 89 | 11 | 30 | 51 | 19 | 2,664 |

Beside figures from outside. A number of the model was set from those marked *, so they are no separate check.

|  | AI boom | Fractured | Managed | Known |
| --- | ---: | ---: | ---: | ---: |
| Children of 19 to 22 who study | 51% | 51% | 51% | 46% of people of that age in Bucharest-Ilfov were in education (census 2021) * |
| Children of 20 to 24 who live with a parent | 77% | 77% | 77% | 74% in Romania (survey, 2022 to 2025); 62% of the children of Bucharest-Ilfov (census) * |
| Children of 25 to 29 who live with a parent | 47% | 47% | 47% | 48% in Romania (survey, 2022 to 2025); 37% of the children of Bucharest-Ilfov (census) * |
| Children of 30 to 32 who live with a parent | 30% | 30% | 30% | at 30 to 34: about 27% (survey); 26% (census) * |
| Children of 19 to 24 who do not study: with work | 84% | 84% | 84% | 73% (survey, 2022 to 2025), 88% (census 2021) * |
| Children of 25 to 29 who do not study: with work | 90% | 90% | 90% | 88% (survey), 92% (census) * |
| Children of 25 to 29 who live abroad | 14% | 14% | 14% | not published |
| People of 45 to 64 with a living parent, 2027 to 2040 | 63.8% | 63.8% | 63.8% | not found for Romania |
| People of 45 to 64 with a parent who needs help every day, 2027 to 2040 | 6.1% | 6.1% | 6.1% | not published |
| People of 45 to 64 who help a parent every week, 2027 to 2040 | 2.4% | 2.4% | 2.4% | 7.3% care for a relative of any kind at least once a week (Romania's cities, 2019) |
| Hours a week of those who help and have a job, average | 12.5 | 12.5 | 12.5 | half give less than 9 (put in) |
| Hours a week of those who help and have no job, average | 23.1 | 23.1 | 23.1 | half give less than 19 (put in) |
| Single parents of a child under 18 who get maintenance, 2027 to 2040 | 3% | 3% | 3% | 18% in 2021, 13% on average since 2015 (Romania, OECD) * |
| Single parents who separated after 2026: with maintenance | 16% | 16% | 16% | the same * |
| Partners of 2026 with a long illness in 2040, at 45 to 64 | 14% | 15% | 14% | the people played themselves: 19%, 19%, 19% |
| Partners of 2026 with a long illness in 2040, at 65 and over | 45% | 46% | 44% | the people played themselves: 61%, 62%, 61% |

**Parents who need help every day**

| Age of the parent | Published for the age group | Goes in, at the ages lived | In the lives | Of them, helped by the reader | Years counted |
| --- | ---: | ---: | ---: | ---: | ---: |
| under 65 | – | 1.0% | 0.9% | 21% | 116,838 |
| 65 to 74 | 2.1% | 2.2% | 2.4% | 36% | 87,543 |
| 75 to 84 | 8.2% | 7.9% | 7.9% | 39% | 65,967 |
| 85 and over | 18.2% | 19.0% | 18.3% | 38% | 24,111 |

Of 100 lives, 12.0 have a parent who needs help every day at some time up to 2040, in 4.6 the reader helps every week, and in 0.1 that ends a job.

**Deaths**, per 1,000 a year

| Who, by age | Died | Published for the same years | Years counted |
| --- | ---: | ---: | ---: |
| Parents, under 65 | 7.4 | 7.7 | 125,583 |
| Parents, 65 to 74 | 26.1 | 25.3 | 90,897 |
| Parents, 75 to 84 | 55.9 | 55.8 | 64,995 |
| Parents, 85 and over | 122.3 | 127.7 | 23,772 |
| Partners, under 45 | 0.6 | 0.8 | 67,851 |
| Partners, 45 to 64 | 7.6 | 7.4 | 82,743 |
| Partners, 65 and over | 35.1 | 34.4 | 39,576 |

Parents who need help every day died 3.3 times as often as others of the same age and sex; 3.2 times is put in. The partner's gender is not asked, so the rate of women and men together is used. Partners of women died 13.5 per 1,000 a year; for men of the same ages 16.6 is published. Partners of men died 8.6; for women of the same ages it is 6.0.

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

In the lives, managed future, an only child costs a month on average, wherever the child lives: €260 at 15 to 18, €160 at 19 to 21, €90 at 22 to 24, €20 at 25 to 29. The dearer rent for a family is not in it.

## Plans for saving

A plan made in 2026 and kept to until 2040, beside no plan, with the same luck. Of a plan people keep 40% in the middle (one in ten 5% or less, one in ten 90% or more, cut at 100); without one they save 6% of what is left (0 to 22). Both numbers are speculative (`plan.kept`, `cost.savedShare`). Each cell: savings in 2040 (one in ten has less than the first amount, half less than the second, nine in ten less than the third; below zero = owed; a home is not in it), then the share of lives that owe money, home loans not counted. Over the lives that reach 2040.

All 300 people, 10 lives each:

|  | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: |
| As usual | €0 / €10,600 / €65,800, 6% | -€950 / €6,500 / €46,100, 11% | €0 / €9,600 / €59,500, 6% |
| Plan: nothing | €0 / €280 / €7,700, 7% | -€2,000 / €50 / €7,400, 13% | €0 / €280 / €7,700, 7% |
| Plan: a quarter | €1,300 / €22,000 / €86,300, 5% | -€620 / €13,800 / €62,800, 11% | €850 / €19,600 / €79,900, 6% |
| Plan: half | €2,200 / €33,300 / €139,500, 5% | -€160 / €21,000 / €101,500, 10% | €1,700 / €30,000 / €127,900, 6% |
| Plan: three quarters | €2,900 / €45,000 / €198,800, 5% | €0 / €28,000 / €138,000, 10% | €2,200 / €39,600 / €178,500, 6% |

The typical people, managed future, 200 lives each:

|  | As usual | Plan: nothing | Plan: a quarter | Plan: half | Plan: three quarters |
| --- | ---: | ---: | ---: | ---: | ---: |
| Student of 20, with parents | €310 / €6,400 / €27,900, 3% | €0 / €470 / €470, 5% | €2,100 / €13,700 / €34,300, 3% | €3,100 / €16,100 / €55,400, 3% | €3,700 / €20,100 / €85,600, 3% |
| Shop worker of 24, rents | -€8,300 / €1,400 / €18,700, 22% | -€8,800 / €0 / €0, 23% | -€8,300 / €3,200 / €23,400, 21% | -€8,300 / €4,800 / €37,500, 20% | -€8,300 / €6,500 / €45,900, 20% |
| Office worker of 29, rents alone | €120 / €8,100 / €23,700, 6% | €0 / €3,700 / €3,700, 8% | €1,600 / €11,500 / €30,400, 5% | €3,000 / €14,500 / €50,700, 5% | €4,400 / €19,300 / €74,400, 5% |
| IT couple of 33, rents | €4,500 / €24,000 / €82,800, 0% | €0 / €9,300 / €18,600, 1% | €11,800 / €44,800 / €100,700, 0% | €19,400 / €71,300 / €183,200, 0% | €27,700 / €100,700 / €270,900, 0% |
| Nurse of 38, two children, home loan | €2,800 / €15,900 / €52,000, 1% | €0 / €2,800 / €2,800, 2% | €5,100 / €31,600 / €60,900, 1% | €8,000 / €49,300 / €99,200, 1% | €10,200 / €61,400 / €144,200, 1% |
| Driver of 41, one child, owns | €2,800 / €18,800 / €67,600, 1% | €0 / €2,800 / €2,800, 1% | €9,200 / €37,400 / €75,000, 0% | €12,000 / €59,100 / €122,300, 0% | €13,500 / €74,900 / €176,300, 0% |
| Lone mother of 36, shop work, rents | -€25,000 / -€10,100 / €14,400, 63% | -€25,000 / -€10,200 / €0, 64% | -€25,000 / -€10,100 / €20,500, 63% | -€25,000 / -€10,100 / €26,200, 62% | -€25,000 / -€10,100 / €32,200, 62% |
| Teacher of 47, owns | €5,600 / €26,200 / €71,500, 0% | €5,500 / €5,600 / €5,600, 0% | €14,900 / €49,800 / €83,800, 0% | €19,900 / €71,400 / €137,200, 0% | €24,700 / €86,800 / €202,100, 0% |
| Out of work at 44, owns | €1,900 / €17,200 / €56,900, 1% | €0 / €1,900 / €1,900, 1% | €7,900 / €31,800 / €75,200, 1% | €13,400 / €46,900 / €117,600, 1% | €15,700 / €64,900 / €172,500, 1% |
| Civil servant of 58, owns | €10,300 / €23,600 / €51,800, 0% | €9,300 / €9,300 / €9,300, 0% | €16,500 / €35,300 / €57,900, 0% | €21,600 / €51,600 / €84,600, 0% | €21,500 / €61,300 / €120,300, 0% |
| Retired couple of 69, own | €3,700 / €11,900 / €34,400, 0% | €3,700 / €3,700 / €19,500, 0% | €6,500 / €17,000 / €34,000, 0% | €7,200 / €23,500 / €51,000, 0% | €7,300 / €31,300 / €68,500, 0% |
| Widow of 77, owns, one pension | €980 / €1,900 / €5,500, 0% | €930 / €930 / €930, 0% | €1,500 / €3,300 / €5,900, 0% | €1,700 / €4,200 / €9,400, 0% | €1,800 / €5,400 / €13,600, 0% |
| Office worker of 52, a child of 20 at home, owns | €5,600 / €24,200 / €71,100, 1% | €5,600 / €5,600 / €5,600, 1% | €13,500 / €43,400 / €75,500, 1% | €18,500 / €65,300 / €123,200, 1% | €25,300 / €78,200 / €177,600, 1% |
| Lone mother of 45, a child of 17, rents | -€20,700 / €0 / €9,900, 47% | -€20,700 / €0 / €0, 48% | -€20,700 / €110 / €12,600, 47% | -€20,700 / €200 / €20,200, 46% | -€20,700 / €670 / €25,500, 46% |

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

|  | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: |
| Have earned a pension abroad | 9.2% | 9.2% | 9.4% |
| Are retired and are paid one | 0.6% | 0.6% | 0.6% |
| Their partner of 2040 has earned one | 4.7% | 4.7% | 4.8% |
| A month from abroad, those paid, middle | €330 | €330 | €330 |
| Lives that reach 2040 | 7,140 | 7,136 | 7,140 |

## The six neighbourhoods

The same 300 people, all of them put in one neighbourhood after another, with the same luck: what differs comes from the neighbourhood alone. Owners have the flat and the loan of that place whether or not a bank would lend it to them. Managed future; 2040 from 10 lives each, without those abroad then.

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
| A tenant pays for the flat a month, average | €1,200 | €740 | €780 | €710 | €680 | €660 |
| Someone with a loan pays a month, average | €640 | €470 | €460 | €430 | €420 | €440 |
| A two-room flat costs | €242,800 | €146,700 | €136,600 | €123,900 | €118,900 | €127,700 |
| Trip to work each way, minutes | 24 | 25 | 32 | 34 | 35 | 33 |
| Free hours a week of those who work, average | 26.4 | 26.2 | 25.0 | 24.7 | 24.5 | 24.9 |
| Left a month after basic costs, middle | €1,000 | €1,200 | €1,200 | €1,200 | €1,200 | €1,200 |
| Left a month after basic costs, average | €1,500 | €1,600 | €1,600 | €1,600 | €1,700 | €1,700 |
| Short of money each month | 14.8% | 10.3% | 10.8% | 10.1% | 9.7% | 9.6% |

## Moving to another neighbourhood

Managed future, tried in 2026 as above. Each cell: helped / little / hurt of 100 lives, and in brackets for how many of the people the move is possible.

By where they start:

| Move | From Aviației | From Obor | From Titan | From Berceni | From Rahova | From Drumul Taberei |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Move to Aviației | · | 0 / 56 / 44 (18 of 45) | 0 / 41 / 59 (22 of 57) | 0 / 37 / 63 (11 of 44) | 0 / 12 / 88 (9 of 38) | 0 / 75 / 25 (20 of 52) |
| Move to Obor | 20 / 75 / 5 (34 of 34) | · | 0 / 62 / 38 (45 of 57) | 0 / 61 / 39 (28 of 44) | 0 / 45 / 55 (23 of 38) | 0 / 67 / 33 (32 of 52) |
| Move to Berceni | 21 / 74 / 5 (34 of 34) | 2 / 96 / 2 (44 of 45) | 2 / 94 / 4 (56 of 57) | · | 0 / 81 / 19 (27 of 38) | 0 / 98 / 2 (39 of 52) |
| Move to Rahova | 21 / 74 / 5 (34 of 34) | 2 / 96 / 2 (44 of 45) | 7 / 91 / 2 (56 of 57) | 0 / 96 / 4 (37 of 44) | · | 0 / 96 / 4 (49 of 52) |
| Move to Drumul Taberei | 21 / 74 / 5 (34 of 34) | 2 / 96 / 2 (44 of 45) | 6 / 89 / 5 (56 of 57) | 0 / 79 / 21 (34 of 44) | 0 / 67 / 33 (29 of 38) | · |
| Move to Titan | 20 / 75 / 5 (34 of 34) | 0 / 98 / 2 (44 of 45) | · | 0 / 65 / 35 (28 of 44) | 0 / 42 / 58 (27 of 38) | 0 / 68 / 32 (35 of 52) |

By renting or owning (nobody who lives with their parents can move):

| Move | Rents | Owns without a loan | Pays a loan |
| --- | ---: | ---: | ---: |
| Move to Aviației | 0 / 60 / 40 (22 of 44) | 0 / 42 / 58 (47 of 169) | 0 / 55 / 45 (11 of 23) |
| Move to Obor | 11 / 85 / 4 (29 of 41) | 1 / 56 / 43 (112 of 158) | 14 / 67 / 19 (21 of 26) |
| Move to Berceni | 11 / 89 / 0 (30 of 38) | 0 / 93 / 7 (148 of 166) | 22 / 73 / 5 (22 of 22) |
| Move to Rahova | 14 / 86 / 0 (38 of 44) | 1 / 95 / 4 (156 of 162) | 23 / 73 / 4 (26 of 26) |
| Move to Drumul Taberei | 17 / 83 / 0 (33 of 37) | 1 / 86 / 13 (142 of 159) | 22 / 60 / 18 (22 of 22) |
| Move to Titan | 11 / 80 / 9 (29 of 41) | 1 / 70 / 29 (121 of 151) | 17 / 72 / 11 (18 of 21) |

## Money

|  | 2026 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: |
| Income of the household a month, middle | €1,500 | €2,400 | €1,700 | €2,200 |
| Left each month after basic costs, middle | €600 | €1,400 | €710 | €1,200 |
| Savings, middle | €800 | €11,200 | €6,900 | €10,200 |
| Savings, average | €3,900 | €23,000 | €15,500 | €20,900 |
| Owe money (home loans not counted) | 0% | 6% | 12% | 7% |
| Average pay, change since 2026 |  | +80% | +21% | +57% |
| Output per person in the city, change |  | +62% | +15% | +44% |
| Pension of people already retired, change |  | +34% | +2% | +21% |
| Died before the end of 2040 |  | 21% | 21% | 21% |

**Short of money each month**: what comes in is less than housing, energy and basic costs. In brackets: how many of the 300 are in the group.
Known (Eurostat 2025), none of it the same measure: 23% of people in Romania live in a household that makes ends meet with difficulty or great difficulty, 37% of people over 65 who live alone and 37% of single parents; in the region of Bucharest 22% cannot pay an unexpected bill and 3% are at risk of poverty by the national line.

|  | 2026 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: |
| Everyone | 16% (300) | 10% (238) | 18% (238) | 10% (238) |
| Working | 11% (191) | 4% (153) | 8% (152) | 4% (155) |
| Out of work | 50% (6) | 55% (7) | 64% (7) | 55% (5) |
| Studying | 33% (18) | – | – | – |
| Retired, alone | 37% (46) | 26% (47) | 45% (47) | 29% (47) |
| Retired, with a partner | 0% (39) | 4% (32) | 16% (32) | 6% (32) |
| Rents | 31% (49) | 18% (55) | 30% (54) | 19% (54) |
| Pays a home loan | 13% (28) | 2% (33) | 8% (33) | 2% (34) |
| Owns without a loan | 15% (193) | 7% (126) | 16% (126) | 9% (126) |
| With parents, or in the home that was theirs | 0% (30) | 2% (6) | 3% (7) | 2% (6) |
| Alone with children under 19 | 58% (12) | 16% (5) | 31% (4) | 19% (5) |
| With a child who studies | 18% (6) | 7% (11) | 11% (11) | 7% (11) |
| Alone, with a child who studies | 62% (1) | 12% (3) | 25% (3) | 16% (3) |
| Abroad | – | 15% (18) | 19% (18) | 15% (18) |

Live on less than the basic costs in 2040: AI boom 7%, Fractured 14%, Managed 7%. In at least one year: 22%, 29%, 22%.

## Actions

Each action is tried in 2026 by everyone for whom it is possible, over 100 lives, with and without it and with the same luck. "Helped / little / hurt" counts the three things each person picked, as the app shows it. Every pick of three things is equally common. Coming back is tried in 2029 by those who moved abroad in 2026.

| Action | People | AI boom | Fractured | Managed | More lives helped than hurt for |
| --- | ---: | ---: | ---: | ---: | ---: |
| Evening for family | 300 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 30% |
| Club | 300 | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 32% |
| Exercise | 300 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 6% |
| Health check | 281 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0% |
| Budget | 300 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 11% |
| Hobby course | 274 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 20% |
| Side business | 190 | 8 / 78 / 14 | 8 / 78 / 14 | 8 / 78 / 14 | 29% |
| Evening course | 178 | 3 / 96 / 1 | 2 / 97 / 1 | 3 / 96 / 1 | 39% |
| Safer kind of work | 189 | 2 / 96 / 2 | 1 / 97 / 2 | 1 / 97 / 2 | 28% |
| Better-paid job | 191 | 2 / 97 / 1 | 2 / 97 / 1 | 2 / 97 / 1 | 29% |
| Four-day week | 191 | 9 / 83 / 8 | 9 / 83 / 8 | 9 / 83 / 8 | 28% |
| Work from home | 83 | 3 / 97 / 0 | 5 / 95 / 0 | 3 / 97 / 0 | 21% |
| Cheaper flat | 45 | 26 / 74 / 0 | 25 / 75 / 0 | 25 / 75 / 0 | 37% |
| Move abroad | 226 | 9 / 62 / 29 | 12 / 62 / 26 | 10 / 62 / 28 | 19% |
| Move to Aviației | 80 | 0 / 49 / 51 | 0 / 49 / 51 | 0 / 49 / 51 | 5% |
| Move to Obor | 162 | 4 / 63 / 33 | 4 / 63 / 33 | 4 / 63 / 33 | 9% |
| Move to Berceni | 200 | 5 / 90 / 5 | 4 / 89 / 7 | 5 / 90 / 5 | 10% |
| Move to Rahova | 220 | 6 / 91 / 3 | 5 / 91 / 4 | 5 / 92 / 3 | 12% |
| Move to Drumul Taberei | 197 | 6 / 83 / 11 | 5 / 82 / 13 | 6 / 82 / 12 | 10% |
| Try for a child | 74 | 0 / 84 / 16 | 0 / 83 / 17 | 0 / 84 / 16 | 0% |
| Move to Titan | 168 | 4 / 73 / 23 | 4 / 72 / 24 | 4 / 72 / 24 | 7% |
| Sell and rent | 221 | 0 / 42 / 58 | 0 / 42 / 58 | 0 / 42 / 58 | 0% |
| Insulate the flat | 184 | 0 / 99 / 1 | 0 / 99 / 1 | 0 / 99 / 1 | 0% |
| Move out of the parents' home | 13 | 0 / 77 / 23 | 0 / 77 / 23 | 0 / 78 / 22 | 0% |
| Buy a flat | 2 | 38 / 62 / 0 | 25 / 75 / 0 | 35 / 65 / 0 | 100% |
| Come back | 226 | 20 / 62 / 18 | 15 / 63 / 22 | 18 / 63 / 19 | 27% |

For how many of the 300 people does the best action help more lives than it hurts, managed future: by at least 1 in 100 for 86%, by at least 5 in 100 for 64%, by at least 10 in 100 for 43%, by at least 20 in 100 for 33%.

What drives it, in the managed future: of 100 lives, how many come closer (+) to each of the nine things and how many end further away (-), whoever picked it. Savings and home: average difference in 2040 in savings and what the home is worth together, less what is owed on it.

| Action | What moves | Savings and home |
| --- | --- | --- |
| Evening for family | family +4 | €0 |
| Club | friends +7 | €0 |
| Exercise | nothing in 1 life of 100 | €0 |
| Health check | nothing in 1 life of 100 | -€30 |
| Budget | nothing in 1 life of 100 | €110 |
| Hobby course | learning +2 | -€60 |
| Side business | free time -52, money +29 -1 | €1,500 |
| Evening course | money +7 -3, free time -1 | €130 |
| Safer kind of work | money +3 -4 | -€180 |
| Better-paid job | money +5 -2, free time +1 -2 | €110 |
| Four-day week | free time +36, money -34 | -€1,900 |
| Work from home | free time +11 | €0 |
| Cheaper flat | money +82, a home of my own +1 | €3,400 |
| Move abroad | money +31 -58, work +2 -37, a home of my own -4, free time +2 | -€8,600 |
| Move to Aviației | money -98, a home of my own -75 | €41,900 |
| Move to Obor | money +8 -62, a home of my own +5 -48 | -€3,500 |
| Move to Berceni | money +8 -16, a home of my own +4 -5 | -€14,200 |
| Move to Rahova | money +11 -8, a home of my own +5 -3 | -€15,600 |
| Move to Drumul Taberei | money +11 -21, a home of my own +5 -10 | -€12,500 |
| Try for a child | money -41, free time -20 | -€2,300 |
| Move to Titan | money +7 -49, a home of my own +5 -28 | -€8,800 |
| Sell and rent | a home of my own -98, money -97 | -€79,000 |
| Insulate the flat | money -3 | -€170 |
| Move out of the parents' home | money -71, a home of my own -8 | -€6,900 |
| Buy a flat | a home of my own +49, money +23 -1 | €5,700 |
| Come back | money +48 -38, work +10 -37, a home of my own +3, free time -2 | €1,700 |

By age, managed future:

| Action | 18 to 39 | 40 to 64 | 65 and over |
| --- | ---: | ---: | ---: |
| Evening for family | 1 / 99 / 0 | 1 / 99 / 0 | 2 / 98 / 0 |
| Club | 2 / 98 / 0 | 2 / 98 / 0 | 4 / 96 / 0 |
| Exercise | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Health check | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Budget | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Hobby course | 0 / 100 / 0 | 0 / 100 / 0 | 3 / 97 / 0 |
| Side business | 9 / 77 / 14 | 6 / 80 / 14 | – |
| Evening course | 4 / 95 / 1 | 2 / 97 / 1 | – |
| Safer kind of work | 2 / 96 / 2 | 1 / 98 / 1 | – |
| Better-paid job | 2 / 97 / 1 | 1 / 98 / 1 | – |
| Four-day week | 8 / 81 / 11 | 9 / 85 / 6 | – |
| Work from home | 3 / 97 / 0 | 2 / 98 / 0 | – |
| Cheaper flat | 21 / 79 / 0 | 42 / 58 / 0 | 23 / 77 / 0 |
| Move abroad | 15 / 54 / 31 | 11 / 64 / 25 | 0 / 71 / 29 |
| Move to Aviației | 0 / 59 / 41 | 0 / 42 / 58 | 0 / 81 / 19 |
| Move to Obor | 7 / 66 / 27 | 3 / 59 / 38 | 6 / 77 / 17 |
| Move to Berceni | 7 / 90 / 3 | 4 / 90 / 6 | 2 / 90 / 8 |
| Move to Rahova | 8 / 91 / 1 | 5 / 92 / 3 | 2 / 91 / 7 |
| Move to Drumul Taberei | 11 / 86 / 3 | 4 / 79 / 17 | 2 / 89 / 9 |
| Try for a child | 0 / 83 / 17 | 0 / 85 / 15 | – |
| Move to Titan | 7 / 78 / 15 | 3 / 68 / 29 | 4 / 76 / 20 |
| Sell and rent | 0 / 34 / 66 | 0 / 42 / 58 | 0 / 48 / 52 |
| Insulate the flat | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 97 / 3 |
| Move out of the parents' home | 0 / 68 / 32 | 0 / 99 / 1 | – |
| Buy a flat | 27 / 73 / 0 | 42 / 58 / 0 | – |
| Come back | 19 / 53 / 28 | 15 / 65 / 20 | 26 / 73 / 1 |

## Care for a parent

Helping a parent every week, or paying for daily help, tried in 2026 by 102 people whose parent already needs help every day: the 300 people, taken again and again with other luck until enough of them have one. Over 100 lives, against the same lives in which nothing is chosen for this parent.

| Choice | Possible for | AI boom | Fractured | Managed | What moves, managed future | Savings and home |
| --- | --- | --- | --- | --- | --- | --- |
| Help a parent | 102 | 0 / 79 / 21 | 0 / 79 / 21 | 0 / 79 / 21 | free time -56, work -3, money -3 | -€310 |
| Pay for a parent's help | 87 | 0 / 88 / 12 | 0 / 89 / 11 | 0 / 89 / 11 | money +1 -41 | -€3,000 |

## Typical people

Of 100 lives: how many reach 2040, and what is left each month then (one in ten has less than the first amount, half less than the second, nine in ten less than the third).

|  | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: |
| Student of 20, with parents | 100: €0 / €1,400 / €3,300 | 100: -€60 / €960 / €2,200 | 100: €110 / €1,300 / €2,900 |
| Shop worker of 24, rents | 99: -€270 / €750 / €2,800 | 99: -€400 / €310 / €1,800 | 99: -€70 / €690 / €2,200 |
| Office worker of 29, rents alone | 99: -€90 / €1,100 / €3,400 | 99: -€250 / €640 / €2,100 | 99: €50 / €1,000 / €2,800 |
| IT couple of 33, rents | 98: €1,200 / €3,900 / €5,600 | 98: €620 / €2,200 / €3,300 | 98: €1,400 / €3,300 / €4,600 |
| Nurse of 38, two children, home loan | 99: €230 / €2,400 / €3,300 | 99: -€280 / €1,100 / €1,800 | 99: €170 / €1,900 / €2,700 |
| Driver of 41, one child, owns | 93: €830 / €2,700 / €3,500 | 93: €310 / €1,500 / €2,100 | 93: €660 / €2,300 / €3,000 |
| Lone mother of 36, shop work, rents | 99: -€510 / €310 / €2,300 | 99: -€670 / -€40 / €1,200 | 99: -€440 / €240 / €2,000 |
| Teacher of 47, owns | 96: €920 / €3,000 / €3,700 | 96: €340 / €1,600 / €2,200 | 96: €770 / €2,400 / €3,200 |
| Out of work at 44, owns | 89: €590 / €2,400 / €4,100 | 89: €180 / €1,300 / €2,500 | 89: €420 / €2,000 / €3,400 |
| Civil servant of 58, owns | 71: €90 / €770 / €1,100 | 71: -€230 / €290 / €440 | 71: €10 / €620 / €860 |
| Retired couple of 69, own | 43: -€270 / €600 / €1,200 | 43: -€320 / €250 / €600 | 43: -€240 / €490 / €970 |
| Widow of 77, owns, one pension | 32: €150 / €200 / €430 | 32: -€30 / €10 / €100 | 32: €100 / €140 / €320 |
| Office worker of 52, a child of 20 at home, owns | 91: €70 / €1,100 / €1,500 | 91: -€170 / €520 / €760 | 91: €20 / €930 / €1,300 |
| Lone mother of 45, a child of 17, rents | 96: -€540 / €350 / €1,800 | 96: -€670 / €20 / €880 | 96: -€370 / €290 / €1,500 |

Their actions in the managed future (helped / little / hurt), where at least 5 lives in 100 change:

|  | Actions |
| --- | --- |
| Student of 20, with parents | Club 4 / 94 / 2 |
| Shop worker of 24, rents | Better-paid job 6 / 92 / 2; Four-day week 0 / 74 / 26; Cheaper flat 89 / 11 / 0; Club 4 / 94 / 2; Move to Rahova 34 / 66 / 0; Move to Drumul Taberei 86 / 14 / 0 |
| Office worker of 29, rents alone | Evening course 10 / 89 / 1; Better-paid job 7 / 89 / 4; Four-day week 0 / 71 / 29; Cheaper flat 89 / 11 / 0; Side business 25 / 74 / 1; Move abroad 55 / 23 / 22; Move to Rahova 27 / 73 / 0; Move to Drumul Taberei 83 / 17 / 0 |
| IT couple of 33, rents | Better-paid job 0 / 95 / 5; Four-day week 30 / 70 / 0; Work from home 12 / 88 / 0; Buy a flat 33 / 67 / 0; Try for a child 0 / 85 / 15; Evening for family 4 / 95 / 1; Side business 1 / 51 / 48; Move abroad 0 / 25 / 75; Move to Aviației 0 / 19 / 81; Move to Obor 0 / 56 / 44; Move to Berceni 13 / 87 / 0; Move to Rahova 14 / 86 / 0; Move to Drumul Taberei 9 / 91 / 0 |
| Nurse of 38, two children, home loan | Four-day week 33 / 67 / 0; Try for a child 0 / 55 / 45; Evening for family 4 / 95 / 1; Side business 0 / 53 / 47 |
| Driver of 41, one child, owns | Evening course 9 / 89 / 2; Safer kind of work 1 / 95 / 4; Better-paid job 7 / 89 / 4; Four-day week 0 / 69 / 31; Sell and rent 0 / 1 / 99; Try for a child 0 / 60 / 40; Evening for family 4 / 95 / 1; Side business 27 / 72 / 1; Move abroad 45 / 23 / 32; Move to Aviației 0 / 1 / 99; Move to Obor 0 / 1 / 99 |
| Lone mother of 36, shop work, rents | Better-paid job 7 / 91 / 2; Four-day week 0 / 73 / 27; Cheaper flat 93 / 7 / 0; Evening for family 4 / 95 / 1; Move to Rahova 87 / 13 / 0; Move to Drumul Taberei 91 / 9 / 0 |
| Teacher of 47, owns | Four-day week 31 / 69 / 0; Work from home 16 / 84 / 0; Side business 0 / 52 / 48; Move abroad 6 / 93 / 1 |
| Out of work at 44, owns | Sell and rent 0 / 5 / 95; Try for a child 0 / 74 / 26; Side business 28 / 71 / 1; Move to Obor 0 / 7 / 93; Move to Berceni 0 / 94 / 6; Move to Rahova 1 / 93 / 6; Move to Drumul Taberei 0 / 95 / 5 |
| Civil servant of 58, owns | Evening course 6 / 89 / 5; Safer kind of work 1 / 95 / 4; Better-paid job 6 / 90 / 4; Sell and rent 0 / 4 / 96; Side business 3 / 70 / 27; Move abroad 58 / 14 / 28; Move to Obor 0 / 77 / 23; Move to Berceni 3 / 85 / 12; Move to Rahova 3 / 85 / 12; Move to Drumul Taberei 1 / 87 / 12 |
| Retired couple of 69, own | Evening for family 7 / 92 / 1; Club 9 / 89 / 2 |
| Widow of 77, owns, one pension | Sell and rent 0 / 3 / 97; Move to Berceni 0 / 73 / 27; Move to Rahova 0 / 73 / 27; Move to Drumul Taberei 0 / 73 / 27 |
| Office worker of 52, a child of 20 at home, owns | Evening course 7 / 90 / 3; Better-paid job 5 / 91 / 4; Work from home 17 / 83 / 0; Sell and rent 0 / 3 / 97; Evening for family 4 / 95 / 1; Side business 4 / 72 / 24; Move abroad 51 / 15 / 34; Move to Aviației 0 / 1 / 99; Move to Obor 0 / 2 / 98; Move to Rahova 2 / 95 / 3 |
| Lone mother of 45, a child of 17, rents | Better-paid job 7 / 91 / 2; Four-day week 0 / 71 / 29; Cheaper flat 92 / 8 / 0; Evening for family 4 / 95 / 1; Side business 28 / 71 / 1; Move to Rahova 73 / 27 / 0; Move to Drumul Taberei 89 / 11 / 0 |

## What the results lean on

One number at a time at its low and its high value, all others in the middle, managed future. These are the numbers worth checking first. Fewer lives are played here than above, so only the differences count.

Short of money in 2040 (10.1% with every number in the middle of its range):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | 13.8% | 6.0% |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | 7.1% | 13.1% |
| First state pension as a share of the last net pay (`pay.pensionShare`) | 11.1% | 7.9% |
| Share of the growth in real pay that reaches pensions already being paid, in a year in which they are raised (`pay.pensionGrowthPass`) | 11.4% | 9.8% |
| Change in pay when changing employer by choice (`act.raise.pay`) | 11.0% | 9.4% |
| Employees in Bucharest or Romania who lose their job (not by choice) (`jobLoss.base`) | 9.7% | 11.0% |
| Building costs, repairs, tax and insurance of a flat you own (`cost.ownHome`) | 9.7% | 11.0% |
| Pay in the new job after losing one, compared with the old one (`jobFind.payChange`) | 10.7% | 9.5% |

Middle savings in 2040 (€10,200):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the money left after basic costs that people really save (`cost.savedShare`) | €2,300 | €33,900 |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | €8,600 | €12,000 |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | €11,100 | €8,400 |
| Return on savings after inflation (`savings.realReturn`) | €9,400 | €11,500 |
| Own money needed for a home loan, as a share of the price (`loan.deposit`) | €9,600 | €10,700 |
| First state pension as a share of the last net pay (`pay.pensionShare`) | €9,700 | €10,700 |
| Change in pay when changing employer by choice (`act.raise.pay`) | €9,600 | €10,600 |
| How one person's pay in western Europe differs from the typical pay there, moved by their own pay at home (`act.abroad.paySpread`) | €9,500 | €10,400 |
