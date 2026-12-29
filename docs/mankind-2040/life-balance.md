# Your 2040: what the model gives

Made by `npm run life:report`. The tables are counted anew each time; the findings are written by a person and kept.
Nothing here is a target. A share that looks odd is a reason to look at a number or a rule, never at the result itself.

## Findings

<!-- findings: written by a person, kept by the script -->
Read on 29 December 2026, after the model and the numbers were corrected following two independent reviews.

**What fits.** Every event happens as often as the numbers say. The spread of long illness by age, couples, first jobs after studies and average pay are close to the published figures. The chances of illness and of a first job were set to give those shares; the others are a check.

**Corrected while reading this report**

- An adult with their parents paid the costs of a whole household, and nobody ever left the parents' home except by buying one. They now pay one amount, and leave for a rented flat when they meet a partner.
- Today's home loans had the payment of a new loan. Now the payment and what is left fit each other.
- A student living with their parents went into debt. The parents now pay what is missing: the Civil Code (article 499) has them support a child who studies.
- Pay in western Europe grew as fast as in Bucharest. It now grows by its own number (0.2% a year). Costs, energy and rent there stay as they are in 2026, because no number says how they move.
- Rent abroad was counted from a flat in Titan. The number compares it with the average flat in Bucharest.
- Pay abroad was found by comparing own pay with the average in Bucharest, while the typical pay there is that of Romanians from the whole country. It is now compared with the median pay of the whole country (€850), so most people from Bucharest get more there than before.
- The people played had too few lone mothers. They now have as many as in the census (33% of women of 30 to 49 without a partner live with a child under 19; the census has 27 to 45% by age, with children of any age).

**What still looks odd, and why**

- *Savings.* All together save 4% of their income in the first year; households in Romania put 4.3% into savings of all kinds, after new loans. `cost.savedShare` was set to come close to that, so it is not a check. The middle worker saves 3%, less than the 9% that a middle employee does not spend, because that 9% also pays for cars, repairs and weddings, which the model does not have. `cost.savedShare` is still by far the strongest lever: the middle life has about €1,300 saved in 2040 at its low value and €40,000 at its high one.
- *Births.* 43 to 46 a year per 1,000 women in the first five years, against 44 published. The chances by age were set to give the published births on a sample like this one, so this is not a check. By age they differ more, too few at 20 to 24 and too many at 25 to 29, partly because the 300 hold only a few women of each age. Of couples of 34 with two children 19 of 100 have another by 2040, with one child 37, without children 78.
- *Homes.* About 1.9% of people without a home buy one in a year, against about 2.9% who do so without help from their family (4.2% with it). The gap is about who can pay, not about `ordinary.buy`: even if everyone who could pay bought at once, it would be 2.3%. In a year 3.7% can pay, because those who can buy leave the group, and people who move out of their parents' home have rent to pay and few savings. If nobody bought, 13% could pay.
- *Pay.* `pay.growthPass` (120%) lifts average pay by 59% in the managed future while output per person rises by 44%. It is the strongest lever on who is short of money. The number lies between a steady share (100%) and the last ten years (184%).
- *Out of work.* 2.5% on average in the managed future, against 3.1% in the city's own figures. These 300 people get older together and no new graduates join them; `jobLoss.base` was set on a population in which nearly half of those out of work come from studies.
- *Moving abroad.* It leaves less money in 58 lives of 100 and more in 31 (before: 70 and 19). Someone with €1,387 here gets about €2,320 there. That pay hardly grows, while pay here goes up by 59% in this future; basic costs are 1.4 times as high, and people who own their home here pay rent there. Tenants do best: more in 62, less in 28. Retired people nearly always have less. In real life people who move expect to gain from it; the model lets anyone move.
- *Living with parents.* 16% still do so 14 years later: 14% of those who are then 32 to 39 and 6% of those in their forties, close to the census (12% at 35 to 39, 9% at 40 to 44), but 26% of those then over 50, few people with low pay or a pension. In the fractured future it is 20%, because fewer can pay the rent.
- *Small changes.* A family evening, a club, exercise, a budget, a hobby and a health check change 0 to 2 lives of 100. Most people give a weekly habit up within a few years (35 to 62 of 100 keep one for a year, then three in four each year), and the result is the average over 14 years. "More helped than hurt" is then often 1 against 0.
- *A child and selling the home* never help more lives than they hurt. A child adds 1 point of closeness, and a change counts from 6 points; the money from a sale shows in savings, not in the money left each month.
- *Moving out of the parents' home* helps no life and hurts 24 of 100. It costs rent, energy and all basic costs, and what it brings, such as a place of one's own, quiet or freedom, is not among the nine things that can matter: renting counts as 0% of a home that is yours, the same as living with parents.
- *The futures* change how much people have, but hardly which changes help: most of what a change does (hours, one's own pay, rent) is alike in all three.
<!-- end of findings -->

## What the model leaves out

<!-- left out: written by a person, kept by the script -->
Each of these is real. It is left out because no usable number was found, because the app does not ask, or to keep the model simple.

**Money**

- Help from family to buy a home, and gifts of money. About three in ten first-time buyers in England had such help; no figure for Romania was found.
- Inheritance. When parents die, no home and no money comes from them, and someone who lived with them simply stays.
- Large purchases: a car, big repairs, a wedding, a long trip. Money left over is spent or saved, never kept for one of these.
- What happens when costs stay unpaid. People first use their savings, then live on less, then borrow up to a limit. After that bills stay unpaid, and nobody loses their home, their energy or their loan because of it.
- State help other than unemployment benefit, pensions and the child allowance: no minimum income, no help with heating, no pension from a partner who died.
- Changes in taxes, pension rules or benefits after 2026. Pensions follow pay as in the past, with some years without a rise.
- A pension from the countries someone worked in. The first pension is a share of what they would earn in Bucharest, also after years abroad.

**Work**

- Giving up looking for work. Someone out of work keeps looking until they find a job, retire or fall too ill. In the statistics part of the people who leave unemployment stop looking, so the model gives work to somewhat more people than really get it.
- Part-time work, second jobs and working past retirement age. Every job is full time, or four days a week if you ask for that.
- Starting a small business once retired. The figures found on hours, income and closures say nothing about retired people. One that already runs goes on after retirement.
- Going back to full-time studies.

**Home**

- The space, the light and the quarter you lose in a cheaper or smaller flat. The result shows only the money.
- Every home is a flat in one example neighbourhood, Titan. Prices and rents of other parts of the city are not used.
- What living on your own means to you. Moving out of your parents' home shows only as money.
- A sale shows in your savings and in "A home of my own". The money you get is not counted as money left each month.

**Family and health**

- A partner is always as old as you and brings no children. Their health is not followed.
- Care for ageing parents, and its hours and costs.
- Getting better: a long-lasting illness stays. Its treatment costs nothing here, and mental health is not counted apart.
- What a child means to you. The model counts money, hours and a small average change in closeness to family.
- Children stop costing money in the year they turn 19, also when they study.

**The city and the future**

- News in the city, such as a flood, a blackout or a strike, does not strike your own life. Only yearly figures do: work, output, rents, energy prices, machines at work, travel time, air, births, loneliness and conflict near Romania.
- Life abroad is one average for western Europe. Its pay grows slowly, its costs and rents stay as they are in 2026, and the three futures do not change it, apart from the chances of losing and finding work.
- You cannot die in the life you play. In the 100 lives people do, as often as the statistics say.
- Two people with the same answers get the same chances. Education, contacts, discrimination and character are not asked and not counted.

**Chances that are the same for everyone, though in life they differ**

- A long-lasting illness does not change the chance of dying.
- The chance of moving abroad follows age only, not children or a home.
- Finding a partner follows age only, not gender or children at home.
- The chance of separating is the same with and without children.
- How often the 100 lives move out of their parents' home or buy a home does not follow age.
- All private work has the same basic chance of losing the job, apart from how much of it machines may do.
<!-- end of left out -->

## Who was played

300 people who together resemble the adults of Bucharest and Ilfov aged 18 to 90, 30 lives each in every future, making ordinary decisions as often as people do; and 12 typical people. The same people and the same luck come back in every run.

| Trait | Share | After |
| --- | --- | --- |
| Women | 53% | Eurostat, 1 January 2025 |
| 18 to 29 / 30 to 44 / 45 to 59 / 60 and over | 15% / 29% / 27% / 29% | Eurostat, 1 January 2025 |
| With a job / looking / studying / retired | 64% / 2% / 6% / 28% | Eurostat labour survey, 2025 |
| Living with a partner | 53% | Census 2021 |
| Own / pay a loan / rent / with parents | 64% / 10% / 16% / 10% | Census 2021; loans are an own estimate |
| Couples with a child under 19 | 39% | own estimate; census 42% with one under 25 |
| Women of 30 to 49 without a partner who live with a child under 19 | 33% | census 27 to 45%, by age, children of any age |
| Average pay of those who work | €1,400 | the app's pay numbers; INS has €1,398 |
| Savings: middle / average | €800 / €3,900 | survey of 2026, whole country |

Left out: about 5% of adults, aged 25 to 54, who neither work, look for work, study nor are retired. The questions of the app have no answer for them. 23% start with a long-lasting illness, by age as in Romania. Nobody told what they pay for their home, so the usual rent and loan count.

## Does what happens match what goes in?

A year of a life, per 100. "Goes in" is the chance the numbers give these people beforehand; the ages, the city and the habits are in it.

| Event | Goes in | Happened | Years counted |
| --- | ---: | ---: | ---: |
| Loses the job (people with a job) | 1.5 | 1.4 | 230,852 |
| Falls ill for long (people who are not) | 1.9 | 1.9 | 246,442 |
| Dies | 1.6 | 1.6 | 344,016 |
| Separates (couples) | 0.8 | 0.8 | 190,221 |
| Starts living with a partner (single people) | 2.5 | 2.4 | 153,795 |
| Has a child (couples under 45) | 7.3 | 7.3 | 63,651 |

Against figures the model was not given in this form:

|  | AI boom | Fractured | Managed | Known |
| --- | ---: | ---: | ---: | ---: |
| Births a year per 1,000 women of 20 to 44, first five years | 45 | 43 | 46 | 44 (Eurostat 2024) |
| Deaths a year per 1,000 adults, first year | 12.3 | 12.3 | 12.3 | 13.5 (Eurostat 2024) |
| Out of work, average 2027 to 2040 | 3.2% | 3.4% | 2.5% | the city's own: 4.1%, 4.4%, 3.1% |
| The same without today's students | 2.7% | 2.8% | 2.0% | the same |
| Students with work one to three years after they finish | 87% | 86% | 91% | 92% in the region, 86% in Romania (2022 to 2025) |
| With a long illness in 2040, at 55 to 64 | 33% | 33% | 33% | 32% (Romania, between 2023 and 2025); cities 2025: 22% |
| at 65 to 74 | 60% | 60% | 59% | 59%; 48% |
| at 75 to 84 | 71% | 73% | 71% | 77%; 64% |
| at 85 and over | 78% | 79% | 77% | cities 82% |
| With a partner in 2040, at 35 to 44 | 67% | 67% | 67% | 62% (census 2021) |
| at 45 to 64 | 65% | 65% | 65% | 64% |
| at 65 and over | 41% | 41% | 41% | 46% |
| Own their home in 2040 (2026: 74%) | 74% | 74% | 74% |  |
| Years in which tenants and people with parents could pay for a home | 3.3% | 3.5% | 3.7% | about 3.8% where `ordinary.buy` was set |
| Tenants and people with parents who buy, a year | 1.7% | 1.8% | 1.9% | 2.9% without help from family, 4.2% in all (sales of 2025) |
| Lived with parents in 2026 and still do in 2040 | 17% | 20% | 16% | about 10% live with parents at 35 to 44 |
| Move abroad a year, not retired | 0.9% | 0.9% | 0.9% | 1.5% under 40, 0.8% at 40 to 59 |
| Move abroad a year, retired | 0.2% | 0.2% | 0.2% | about 0.2% |
| Saved in the first year, middle worker, of income | 3% | 3% | 3% | 9% not spent (Romania 2020), money later spent on cars and repairs in it |
| Saved in the first year, all together, of income | 4% | 4% | 4% | 4.3% put into savings of all kinds, after new loans (Romania, 2019 to 2025) |

## Money

|  | 2026 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: |
| Income of the household a month, middle | €1,500 | €2,600 | €1,800 | €2,300 |
| Left each month after basic costs, middle | €650 | €1,500 | €790 | €1,300 |
| Savings, middle | €800 | €12,900 | €8,300 | €11,900 |
| Savings, average | €3,900 | €25,300 | €17,500 | €23,100 |
| Owe money (home loans not counted) | 0% | 5% | 10% | 6% |
| Average pay, change since 2026 |  | +82% | +22% | +59% |
| Output per person in the city, change |  | +62% | +15% | +44% |
| Pension of people already retired, change |  | +34% | +2% | +21% |
| Died before the end of 2040 |  | 21% | 21% | 21% |

**Short of money each month**: what comes in is less than housing, energy and basic costs. In brackets: how many of the 300 are in the group.
Known (Eurostat 2025), none of it the same measure: 23% of people in Romania live in a household that makes ends meet with difficulty or great difficulty, 37% of people over 65 who live alone and 37% of single parents; in the region of Bucharest 22% cannot pay an unexpected bill and 3% are at risk of poverty by the national line.

|  | 2026 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: |
| Everyone | 14% (300) | 8% (238) | 16% (238) | 9% (238) |
| Working | 9% (191) | 3% (153) | 6% (153) | 3% (155) |
| Out of work | 50% (6) | 46% (6) | 56% (7) | 47% (5) |
| Studying | 33% (18) | – | – | – |
| Retired, alone | 37% (46) | 25% (47) | 45% (47) | 28% (47) |
| Retired, with a partner | 0% (39) | 2% (32) | 17% (32) | 4% (32) |
| Rents | 24% (49) | 15% (53) | 25% (52) | 16% (52) |
| Pays a home loan | 10% (29) | 1% (36) | 8% (36) | 2% (37) |
| Owns without a loan | 15% (192) | 7% (126) | 15% (126) | 8% (126) |
| With parents | 0% (30) | 1% (5) | 1% (6) | 0% (5) |
| Alone with children | 50% (12) | 10% (5) | 19% (4) | 10% (5) |
| Abroad | – | 13% (18) | 19% (18) | 14% (18) |

Live on less than the basic costs in 2040: AI boom 6%, Fractured 12%, Managed 6%. In at least one year: 20%, 27%, 20%.

## Actions

Each action is tried in 2026 by everyone for whom it is possible, over 100 lives, with and without it and with the same luck. "Helped / little / hurt" counts the three things each person picked, as the app shows it. Every pick of three things is equally common. Coming back is tried in 2029 by those who moved abroad in 2026.

| Action | People | AI boom | Fractured | Managed | More lives helped than hurt for |
| --- | ---: | ---: | ---: | ---: | ---: |
| Evening for family | 300 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 30% |
| Club | 300 | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 32% |
| Exercise | 300 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 6% |
| Health check | 282 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0% |
| Budget | 300 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 9% |
| Hobby course | 275 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 20% |
| Side business | 192 | 8 / 78 / 14 | 8 / 78 / 14 | 8 / 78 / 14 | 28% |
| Evening course | 181 | 3 / 96 / 1 | 2 / 97 / 1 | 3 / 96 / 1 | 38% |
| Safer kind of work | 189 | 1 / 97 / 2 | 1 / 97 / 2 | 1 / 97 / 2 | 25% |
| Better-paid job | 191 | 2 / 97 / 1 | 1 / 98 / 1 | 1 / 98 / 1 | 36% |
| Four-day week | 191 | 9 / 83 / 8 | 9 / 83 / 8 | 9 / 83 / 8 | 28% |
| Work from home | 83 | 4 / 96 / 0 | 5 / 95 / 0 | 4 / 96 / 0 | 25% |
| Cheaper flat | 44 | 26 / 74 / 0 | 24 / 76 / 0 | 26 / 74 / 0 | 39% |
| Move abroad | 226 | 8 / 62 / 30 | 11 / 62 / 27 | 9 / 63 / 28 | 14% |
| Try for a child | 67 | 0 / 84 / 16 | 0 / 84 / 16 | 0 / 84 / 16 | 0% |
| Sell and rent | 221 | 0 / 43 / 57 | 0 / 43 / 57 | 0 / 43 / 57 | 0% |
| Insulate the flat | 188 | 0 / 99 / 1 | 0 / 99 / 1 | 0 / 99 / 1 | 0% |
| Move out of the parents' home | 12 | 0 / 76 / 24 | 0 / 76 / 24 | 0 / 76 / 24 | 0% |
| Buy a flat | 2 | 26 / 71 / 3 | 19 / 78 / 3 | 26 / 71 / 3 | 83% |
| Come back | 229 | 20 / 63 / 17 | 16 / 62 / 22 | 19 / 63 / 18 | 29% |

For how many of the 300 people does the best action help more lives than it hurts, managed future: by at least 1 in 100 for 86%, by at least 5 in 100 for 65%, by at least 10 in 100 for 44%, by at least 20 in 100 for 33%.

What drives it, in the managed future: of 100 lives, how many come closer (+) to each of the nine things and how many end further away (-), whoever picked it. Savings: average difference in 2040.

| Action | What moves | Savings |
| --- | --- | --- |
| Evening for family | family +4 | €0 |
| Club | friends +7 | €0 |
| Exercise | nothing in 1 life of 100 | €0 |
| Health check | nothing in 1 life of 100 | -€30 |
| Budget | nothing in 1 life of 100 | €90 |
| Hobby course | learning +2 | -€60 |
| Side business | free time -52, money +30 -1 | €1,200 |
| Evening course | money +7 -3, free time -1 | €80 |
| Safer kind of work | money +3 -4 | -€180 |
| Better-paid job | money +4, free time +1 -2 | €130 |
| Four-day week | free time +36, money -34 | -€1,500 |
| Work from home | free time +16 | €0 |
| Cheaper flat | money +81, a home of my own +2 | €2,000 |
| Move abroad | money +31 -58, work +2 -37, a home of my own -5 | -€5,700 |
| Try for a child | money -40, free time -17, a home of my own -1 | -€1,800 |
| Sell and rent | a home of my own -97, money -96 | €42,300 |
| Insulate the flat | money -3 | -€170 |
| Move out of the parents' home | money -69, a home of my own -9 | -€3,800 |
| Buy a flat | a home of my own +32, money +21 -4 | €1,000 |
| Come back | money +49 -38, work +10 -37, a home of my own +3 | €330 |

By age, managed future:

| Action | 18 to 39 | 40 to 64 | 65 and over |
| --- | ---: | ---: | ---: |
| Evening for family | 1 / 99 / 0 | 1 / 99 / 0 | 2 / 98 / 0 |
| Club | 2 / 98 / 0 | 2 / 98 / 0 | 4 / 96 / 0 |
| Exercise | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Health check | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Budget | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Hobby course | 0 / 100 / 0 | 0 / 100 / 0 | 3 / 97 / 0 |
| Side business | 9 / 77 / 14 | 7 / 79 / 14 | – |
| Evening course | 4 / 95 / 1 | 2 / 97 / 1 | – |
| Safer kind of work | 2 / 96 / 2 | 1 / 98 / 1 | – |
| Better-paid job | 2 / 97 / 1 | 1 / 98 / 1 | – |
| Four-day week | 8 / 81 / 11 | 9 / 85 / 6 | – |
| Work from home | 5 / 95 / 0 | 3 / 97 / 0 | – |
| Cheaper flat | 22 / 78 / 0 | 39 / 61 / 0 | 23 / 77 / 0 |
| Move abroad | 14 / 56 / 30 | 10 / 64 / 26 | 0 / 69 / 31 |
| Try for a child | 0 / 83 / 17 | 0 / 85 / 15 | – |
| Sell and rent | 0 / 34 / 66 | 0 / 43 / 57 | 0 / 48 / 52 |
| Insulate the flat | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 97 / 3 |
| Move out of the parents' home | 0 / 64 / 36 | 0 / 99 / 1 | – |
| Buy a flat | 17 / 78 / 5 | 35 / 65 / 0 | – |
| Come back | 17 / 55 / 28 | 16 / 65 / 19 | 28 / 72 / 0 |

## Typical people

Of 100 lives: how many reach 2040, and what is left each month then (one in ten has less than the first amount, half less than the second, nine in ten less than the third).

|  | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: |
| Student of 20, with parents | 100: -€80 / €1,300 / €3,500 | 100: -€350 / €860 / €2,400 | 100: €40 / €1,200 / €3,000 |
| Shop worker of 24, rents | 99: -€280 / €730 / €2,800 | 99: -€400 / €310 / €1,800 | 99: -€200 / €660 / €2,300 |
| Office worker of 29, rents alone | 99: -€50 / €1,100 / €3,400 | 99: -€210 / €660 / €2,000 | 99: €70 / €1,000 / €2,900 |
| IT couple of 33, rents | 98: €1,100 / €4,000 / €5,700 | 98: €570 / €2,300 / €3,400 | 98: €1,100 / €3,400 / €4,800 |
| Nurse of 38, two children, home loan | 99: €660 / €2,800 / €3,500 | 99: €70 / €1,400 / €2,000 | 99: €540 / €2,300 / €2,900 |
| Driver of 41, one child, owns | 93: €820 / €2,800 / €3,500 | 93: €310 / €1,600 / €2,200 | 93: €700 / €2,400 / €3,100 |
| Lone mother of 36, shop work, rents | 99: -€150 / €610 / €2,700 | 99: -€310 / €220 / €1,700 | 99: €0 / €520 / €2,500 |
| Teacher of 47, owns | 96: €1,000 / €3,100 / €3,700 | 96: €380 / €1,700 / €2,300 | 96: €850 / €2,600 / €3,200 |
| Out of work at 44, owns | 89: €690 / €2,400 / €4,100 | 89: €150 / €1,300 / €2,700 | 89: €510 / €2,000 / €3,500 |
| Civil servant of 58, owns | 71: €10 / €720 / €1,000 | 71: -€280 / €250 / €420 | 71: -€100 / €580 / €820 |
| Retired couple of 69, own | 43: -€200 / €410 / €1,100 | 43: -€290 / €160 / €550 | 43: -€180 / €330 / €870 |
| Widow of 77, owns, one pension | 32: €150 / €200 / €430 | 32: -€30 / €10 / €100 | 32: €100 / €140 / €320 |

Their actions in the managed future (helped / little / hurt), where at least 5 lives in 100 change:

|  | Actions |
| --- | --- |
| Student of 20, with parents | Club 4 / 94 / 2 |
| Shop worker of 24, rents | Better-paid job 5 / 94 / 1; Four-day week 0 / 74 / 26; Cheaper flat 89 / 11 / 0; Club 4 / 94 / 2 |
| Office worker of 29, rents alone | Evening course 11 / 88 / 1; Better-paid job 6 / 94 / 0; Four-day week 0 / 71 / 29; Cheaper flat 88 / 12 / 0; Side business 25 / 74 / 1; Move abroad 55 / 25 / 20 |
| IT couple of 33, rents | Four-day week 31 / 69 / 0; Work from home 12 / 88 / 0; Buy a flat 32 / 65 / 3; Try for a child 0 / 86 / 14; Evening for family 4 / 95 / 1; Side business 1 / 52 / 47; Move abroad 0 / 17 / 83 |
| Nurse of 38, two children, home loan | Four-day week 33 / 67 / 0; Try for a child 0 / 55 / 45; Evening for family 4 / 95 / 1; Side business 0 / 53 / 47 |
| Driver of 41, one child, owns | Evening course 10 / 88 / 2; Safer kind of work 1 / 95 / 4; Better-paid job 6 / 94 / 0; Four-day week 0 / 69 / 31; Sell and rent 2 / 2 / 96; Try for a child 0 / 73 / 27; Evening for family 4 / 95 / 1; Side business 27 / 72 / 1; Move abroad 47 / 27 / 26 |
| Lone mother of 36, shop work, rents | Better-paid job 6 / 94 / 0; Four-day week 0 / 72 / 28; Cheaper flat 93 / 7 / 0; Evening for family 4 / 95 / 1 |
| Teacher of 47, owns | Four-day week 32 / 68 / 0; Work from home 15 / 85 / 0; Side business 0 / 52 / 48 |
| Out of work at 44, owns | Sell and rent 4 / 1 / 95; Try for a child 0 / 73 / 27; Side business 28 / 71 / 1; Move abroad 58 / 33 / 9 |
| Civil servant of 58, owns | Evening course 5 / 90 / 5; Safer kind of work 1 / 95 / 4; Better-paid job 5 / 94 / 1; Sell and rent 2 / 47 / 51; Side business 3 / 70 / 27; Move abroad 38 / 19 / 43 |
| Retired couple of 69, own | Evening for family 7 / 92 / 1; Club 9 / 89 / 2 |
| Widow of 77, owns, one pension | Sell and rent 0 / 3 / 97 |

## What the results lean on

One number at a time at its low and its high value, all others in the middle, managed future. These are the numbers worth checking first. Fewer lives are played here than above, so only the differences count.

Short of money in 2040 (8.6% with every number in the middle of its range):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | 11.3% | 5.2% |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | 6.2% | 10.9% |
| First state pension as a share of the last net pay (`pay.pensionShare`) | 9.8% | 6.6% |
| Building costs, repairs, tax and insurance of a flat you own (`cost.ownHome`) | 7.9% | 9.4% |
| Share of the growth in real pay that reaches pensions already being paid, in a year in which they are raised (`pay.pensionGrowthPass`) | 9.5% | 8.0% |
| A second adult's basic costs, as a share of the first's (`cost.secondAdult`) | 7.9% | 9.2% |
| Employees in Bucharest or Romania who lose their job (not by choice) (`jobLoss.base`) | 8.1% | 9.3% |
| Real pay growth with experience at 30 to 44, on top of the growth in average pay (minus = slower than the average) (`pay.growth30to44`) | 8.8% | 7.6% |

Middle savings in 2040 (€11,900):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the money left after basic costs that people really save (`cost.savedShare`) | €1,300 | €39,800 |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | €10,000 | €14,600 |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | €13,300 | €10,100 |
| Return on savings after inflation (`savings.realReturn`) | €10,800 | €13,500 |
| A second adult's basic costs, as a share of the first's (`cost.secondAdult`) | €12,600 | €11,200 |
| Own money needed for a home loan, as a share of the price (`loan.deposit`) | €11,100 | €12,400 |
| How one person's pay in western Europe differs from the typical pay there, moved by their own pay at home (`act.abroad.paySpread`) | €11,200 | €12,300 |
| Employees in Bucharest or Romania who lose their job (not by choice) (`jobLoss.base`) | €12,000 | €11,100 |
