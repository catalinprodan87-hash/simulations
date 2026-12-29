# Your 2040: what the model gives

Made by `npm run life:report`. The tables are counted anew each time; the findings are written by a person and kept.
Nothing here is a target. A share that looks odd is a reason to look at a number or a rule, never at the result itself.

## Findings

<!-- findings: written by a person, kept by the script -->
Read on 29 December 2026, after the model and the numbers were corrected following the first independent review.

**What fits.** Every event happens as often as the numbers say. Births, the spread of long illness by age, couples, first jobs after studies and average pay are close to the published figures. The chances of illness and of a first job were set to give those shares; the others are a check.

**Corrected while reading this report**

- An adult with their parents paid the costs of a whole household, and nobody ever left the parents' home except by buying one. They now pay one amount, and leave for a rented flat when they meet a partner.
- Today's home loans had the payment of a new loan. Now the payment and what is left fit each other.
- A student living with their parents went into debt. The parents now pay what is missing: the Civil Code (article 499) has them support a child who studies.
- Pay in western Europe grew as fast as in Bucharest. From 2015 to 2025 it moved by -3% to +10% after inflation in Germany, Spain and Italy, and by +92% in Romania. Pay, energy and rent there now stay as they are in 2026.
- Rent abroad was counted from a flat in Titan. The number compares it with the average flat in Bucharest.

**What still looks odd, and why**

- *Savings.* The middle life goes from €800 to about €31,000, and all together save 14% of their income in the first year. Eurostat has -0.4% for Romania in 2025. The cause is `cost.savedShare` (middle 20%): it fits the middle worker, but money left at the top is saved too, and nothing large (a car, repairs, a wedding) is ever bought. It is by far the strongest lever on savings: about €1,200 at its low value, about €101,000 at its high one.
- *Homes.* `ordinary.buy` (19%) was set for 20 to 23% of tenants able to pay. Here it is 15%, because those who buy leave the group (26% if nobody bought). So 3.0% buy in a year, not 4%. It would take about 40% to reach 4%: in real life some buyers are helped by family or sell another home, which the model does not have.
- *Pay.* `pay.growthPass` (120%) lifts average pay by 59% in the managed future while output per person rises by 44%. It is the strongest lever on who is short of money. The number lies between a steady share (100%) and the last ten years (184%).
- *Out of work.* 2.5% on average in the managed future, against 3.1% in the city's own figures. These 300 people get older together and no new graduates join them; `jobLoss.base` was set on a population in which nearly half of those out of work come from studies.
- *Moving abroad.* It hurts money for 75 lives of 100 and helps 15. Pay there is about €1,850 on average, own pay here counts for less than a third of its difference from the average, two adults pay 1.4 times the basic costs and a rent that owners do not have here, and pay here catches up. It helps renters most often (35 of 100), and retired people never. Pay there was read in search extracts, so it is worth checking first.
- *Living with parents.* 30% still do so 14 years later; about 10% of people of 35 to 44 do. No number says how often people move out alone.
- *Small changes.* A family evening, a club, exercise, a budget, a hobby and a health check change 0 to 2 lives of 100. Most people give a weekly habit up within a few years (35 to 62 of 100 keep one for a year, then three in four each year), and the result is the average over 14 years. "More helped than hurt" is then often 1 against 0.
- *A child and selling the home* never help more lives than they hurt. A child adds 1 point of closeness, and a change counts from 6 points; the money from a sale shows in savings, not in the money left each month.
- *The futures* change how much people have, but hardly which changes help: most of what a change does (hours, one's own pay, rent) is alike in all three.
<!-- end of findings -->

## Who was played

300 people who together resemble the adults of Bucharest and Ilfov aged 18 to 90, 30 lives each in every future, making ordinary decisions as often as people do; and 12 typical people. The same people and the same luck come back in every run.

| Trait | Share | After |
| --- | --- | --- |
| Women | 53% | Eurostat, 1 January 2025 |
| 18 to 29 / 30 to 44 / 45 to 59 / 60 and over | 15% / 29% / 27% / 29% | Eurostat, 1 January 2025 |
| With a job / looking / studying / retired | 64% / 2% / 6% / 28% | Eurostat labour survey, 2025 |
| Living with a partner | 53% | Census 2021 |
| Own / pay a loan / rent / with parents | 64% / 10% / 17% / 10% | Census 2021; loans are an own estimate |
| Couples with a child under 19 | 39% | own estimate; census 42% with one under 25 |
| Average pay of those who work | €1,400 | the app's pay numbers; INS has €1,398 |
| Savings: middle / average | €800 / €3,900 | survey of 2026, whole country |

Left out: about 5% of adults, aged 25 to 54, who neither work, look for work, study nor are retired. The questions of the app have no answer for them. 23% start with a long-lasting illness, by age as in Romania. Nobody told what they pay for their home, so the usual rent and loan count.

## Does what happens match what goes in?

A year of a life, per 100. "Goes in" is the chance the numbers give these people beforehand; the ages, the city and the habits are in it.

| Event | Goes in | Happened | Years counted |
| --- | ---: | ---: | ---: |
| Loses the job (people with a job) | 1.5 | 1.4 | 231,014 |
| Falls ill for long (people who are not) | 1.9 | 1.9 | 246,442 |
| Dies | 1.6 | 1.6 | 344,016 |
| Separates (couples) | 0.8 | 0.8 | 190,221 |
| Starts living with a partner (single people) | 2.5 | 2.4 | 153,795 |
| Has a child (couples under 45) | 6.7 | 6.9 | 63,651 |

Against figures the model was not given in this form:

|  | AI boom | Fractured | Managed | Known |
| --- | ---: | ---: | ---: | ---: |
| Births a year per 1,000 women of 20 to 44, first five years | 43 | 40 | 44 | 44 (Eurostat 2024) |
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
| Own their home in 2040 (2026: 73%) | 78% | 77% | 78% |  |
| Years in which tenants and people with parents could pay for a home | 14.2% | 14.0% | 15.0% | 20 to 23% is what `ordinary.buy` was set with |
| Tenants and people with parents who buy, a year | 2.8% | 2.7% | 3.0% | about 4% (sales of 2025) |
| Lived with parents in 2026 and still do in 2040 | 30% | 30% | 29% | about 10% live with parents at 35 to 44 |
| Move abroad a year, not retired | 0.9% | 0.9% | 0.9% | 1.5% under 40, 0.8% at 40 to 59 |
| Move abroad a year, retired | 0.2% | 0.2% | 0.2% | about 0.2% |
| Saved in the first year, middle worker, of income | 9% | 8% | 9% | 9% (Romania 2020) |
| Saved in the first year, all together, of income | 15% | 13% | 14% | -0.4% (Romania 2025) |

## Money

|  | 2026 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: |
| Income of the household a month, middle | €1,500 | €2,500 | €1,800 | €2,300 |
| Left each month after basic costs, middle | €630 | €1,500 | €790 | €1,300 |
| Savings, middle | €800 | €34,700 | €21,600 | €31,500 |
| Savings, average | €3,900 | €66,300 | €44,900 | €60,100 |
| Owe money (home loans not counted) | 0% | 5% | 9% | 6% |
| Average pay, change since 2026 |  | +82% | +22% | +59% |
| Output per person in the city, change |  | +62% | +15% | +44% |
| Pension of people already retired, change |  | +34% | +2% | +21% |
| Died before the end of 2040 |  | 21% | 21% | 21% |

**Short of money each month**: what comes in is less than housing, energy and basic costs. In brackets: how many of the 300 are in the group.
Known (Eurostat 2025), none of it the same measure: 23% of people in Romania live in a household that makes ends meet with difficulty or great difficulty, 37% of people over 65 who live alone and 37% of single parents; in the region of Bucharest 22% cannot pay an unexpected bill and 3% are at risk of poverty by the national line.

|  | 2026 | AI boom, 2040 | Fractured, 2040 | Managed, 2040 |
| --- | ---: | ---: | ---: | ---: |
| Everyone | 14% (300) | 8% (238) | 17% (238) | 9% (238) |
| Working | 8% (191) | 3% (153) | 6% (153) | 3% (155) |
| Out of work | 50% (6) | 48% (6) | 58% (7) | 46% (5) |
| Studying | 33% (18) | – | – | – |
| Retired, alone | 37% (46) | 25% (47) | 44% (47) | 28% (47) |
| Retired, with a partner | 0% (39) | 2% (32) | 18% (32) | 5% (32) |
| Rents | 26% (50) | 18% (40) | 30% (41) | 20% (39) |
| Pays a home loan | 7% (29) | 2% (45) | 8% (43) | 2% (46) |
| Owns without a loan | 14% (191) | 7% (126) | 15% (127) | 8% (127) |
| With parents | 3% (30) | 1% (9) | 2% (9) | 0% (8) |
| Alone with children | 14% (7) | 17% (3) | 32% (3) | 22% (3) |
| Abroad | – | 17% (18) | 22% (18) | 17% (18) |

Live on less than the basic costs in 2040: AI boom 6%, Fractured 10%, Managed 6%. In at least one year: 18%, 23%, 18%.

## Actions

Each action is tried in 2026 by everyone for whom it is possible, over 100 lives, with and without it and with the same luck. "Helped / little / hurt" counts the three things each person picked, as the app shows it. Every pick of three things is equally common. Coming back is tried in 2029 by those who moved abroad in 2026.

| Action | People | AI boom | Fractured | Managed | More lives helped than hurt for |
| --- | ---: | ---: | ---: | ---: | ---: |
| Evening for family | 300 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 30% |
| Club | 300 | 2 / 98 / 0 | 2 / 98 / 0 | 2 / 98 / 0 | 32% |
| Exercise | 300 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 6% |
| Health check | 284 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 0% |
| Budget | 300 | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 | 9% |
| Hobby course | 277 | 1 / 99 / 0 | 1 / 99 / 0 | 1 / 99 / 0 | 20% |
| Side business | 268 | 8 / 76 / 16 | 8 / 76 / 16 | 8 / 76 / 16 | 28% |
| Evening course | 182 | 3 / 96 / 1 | 2 / 97 / 1 | 3 / 96 / 1 | 40% |
| Safer kind of work | 189 | 1 / 97 / 2 | 1 / 97 / 2 | 1 / 97 / 2 | 26% |
| Better-paid job | 191 | 1 / 98 / 1 | 1 / 98 / 1 | 1 / 98 / 1 | 36% |
| Four-day week | 191 | 9 / 83 / 8 | 9 / 83 / 8 | 9 / 83 / 8 | 28% |
| Work from home | 83 | 4 / 96 / 0 | 5 / 95 / 0 | 4 / 96 / 0 | 25% |
| Cheaper flat | 45 | 26 / 74 / 0 | 24 / 76 / 0 | 25 / 75 / 0 | 47% |
| Move abroad | 225 | 4 / 62 / 34 | 6 / 63 / 31 | 4 / 63 / 33 | 5% |
| Try for a child | 67 | 0 / 81 / 19 | 0 / 81 / 19 | 0 / 81 / 19 | 0% |
| Sell and rent | 220 | 0 / 43 / 57 | 0 / 43 / 57 | 0 / 43 / 57 | 0% |
| Insulate the flat | 188 | 0 / 99 / 1 | 0 / 99 / 1 | 0 / 99 / 1 | 0% |
| Buy a flat | 2 | 51 / 47 / 2 | 39 / 56 / 5 | 50 / 47 / 3 | 100% |
| Come back | 228 | 24 / 63 / 13 | 20 / 63 / 17 | 23 / 64 / 13 | 39% |

For how many of the 300 people does the best action help more lives than it hurts, managed future: by at least 1 in 100 for 88%, by at least 5 in 100 for 67%, by at least 10 in 100 for 47%, by at least 20 in 100 for 38%.

What drives it, in the managed future: of 100 lives, how many come closer (+) to each of the nine things and how many end further away (-), whoever picked it. Savings: average difference in 2040.

| Action | What moves | Savings |
| --- | --- | --- |
| Evening for family | family +4 | €0 |
| Club | friends +7 | €0 |
| Exercise | nothing in 1 life of 100 | €0 |
| Health check | nothing in 1 life of 100 | -€70 |
| Budget | nothing in 1 life of 100 | €240 |
| Hobby course | learning +2 | -€130 |
| Side business | free time -55, money +31 -1 | €3,400 |
| Evening course | money +7 -3, free time -1 | €260 |
| Safer kind of work | money +3 -4 | -€530 |
| Better-paid job | money +4, free time +1 -2 | €350 |
| Four-day week | free time +36, money -34, a home of my own -1 | -€4,300 |
| Work from home | free time +16 | €0 |
| Cheaper flat | money +75, a home of my own +4 | €3,900 |
| Move abroad | money +15 -75, work +2 -34, a home of my own -8 | -€23,400 |
| Try for a child | money -46, free time -22, a home of my own -2 | -€5,800 |
| Sell and rent | a home of my own -97, money -95 | €28,200 |
| Insulate the flat | money -3 | -€380 |
| Buy a flat | a home of my own +62, money +39 -5 | €6,200 |
| Come back | money +63 -23, work +10 -38, a home of my own +5 | €11,300 |

By age, managed future:

| Action | 18 to 39 | 40 to 64 | 65 and over |
| --- | ---: | ---: | ---: |
| Evening for family | 1 / 99 / 0 | 1 / 99 / 0 | 2 / 98 / 0 |
| Club | 2 / 98 / 0 | 2 / 98 / 0 | 4 / 96 / 0 |
| Exercise | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Health check | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Budget | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 100 / 0 |
| Hobby course | 0 / 100 / 0 | 0 / 100 / 0 | 3 / 97 / 0 |
| Side business | 10 / 76 / 14 | 7 / 79 / 14 | 8 / 70 / 22 |
| Evening course | 4 / 95 / 1 | 2 / 97 / 1 | – |
| Safer kind of work | 2 / 96 / 2 | 1 / 98 / 1 | – |
| Better-paid job | 2 / 97 / 1 | 1 / 98 / 1 | – |
| Four-day week | 8 / 81 / 11 | 9 / 85 / 6 | – |
| Work from home | 5 / 95 / 0 | 3 / 97 / 0 | – |
| Cheaper flat | 24 / 76 / 0 | 33 / 66 / 1 | 23 / 77 / 0 |
| Move abroad | 7 / 55 / 38 | 5 / 65 / 30 | 0 / 69 / 31 |
| Try for a child | 0 / 79 / 21 | 0 / 85 / 15 | – |
| Sell and rent | 0 / 37 / 63 | 0 / 43 / 57 | 0 / 48 / 52 |
| Insulate the flat | 0 / 100 / 0 | 0 / 100 / 0 | 0 / 97 / 3 |
| Buy a flat | 41 / 54 / 5 | 58 / 42 / 0 | – |
| Come back | 26 / 55 / 19 | 20 / 66 / 14 | 28 / 72 / 0 |

## Typical people

Of 100 lives: how many reach 2040, and what is left each month then (one in ten has less than the first amount, half less than the second, nine in ten less than the third).

|  | AI boom | Fractured | Managed |
| --- | ---: | ---: | ---: |
| Student of 20, with parents | 100: -€240 / €1,400 / €3,900 | 100: -€310 / €850 / €2,300 | 100: -€30 / €1,300 / €3,300 |
| Shop worker of 24, rents | 99: -€310 / €660 / €3,200 | 99: -€410 / €290 / €1,900 | 99: -€200 / €570 / €2,600 |
| Office worker of 29, rents alone | 99: -€30 / €1,000 / €3,500 | 99: -€190 / €590 / €2,100 | 99: €160 / €970 / €2,900 |
| IT couple of 33, rents | 98: €960 / €4,000 / €5,600 | 98: €560 / €2,400 / €3,400 | 98: €1,100 / €3,500 / €4,800 |
| Nurse of 38, two children, home loan | 99: €530 / €2,600 / €3,500 | 99: €20 / €1,300 / €1,900 | 99: €430 / €2,200 / €2,800 |
| Driver of 41, one child, owns | 93: €720 / €2,800 / €3,500 | 93: €270 / €1,600 / €2,100 | 93: €600 / €2,300 / €2,900 |
| Lone mother of 36, shop work, rents | 99: -€160 / €550 / €2,600 | 99: -€310 / €200 / €1,600 | 99: -€20 / €480 / €2,300 |
| Teacher of 47, owns | 96: €1,000 / €3,000 / €3,700 | 96: €380 / €1,700 / €2,200 | 96: €790 / €2,500 / €3,100 |
| Out of work at 44, owns | 89: €640 / €2,400 / €4,100 | 89: €150 / €1,300 / €2,500 | 89: €460 / €2,000 / €3,400 |
| Civil servant of 58, owns | 71: €160 / €720 / €1,000 | 71: -€280 / €250 / €420 | 71: -€30 / €580 / €820 |
| Retired couple of 69, own | 43: -€200 / €410 / €1,100 | 43: -€290 / €160 / €550 | 43: -€180 / €330 / €870 |
| Widow of 77, owns, one pension | 32: €150 / €200 / €430 | 32: -€30 / €10 / €100 | 32: €100 / €140 / €320 |

Their actions in the managed future (helped / little / hurt), where at least 5 lives in 100 change:

|  | Actions |
| --- | --- |
| Student of 20, with parents | Club 4 / 94 / 2 |
| Shop worker of 24, rents | Better-paid job 5 / 94 / 1; Four-day week 0 / 74 / 26; Cheaper flat 88 / 12 / 0; Club 4 / 94 / 2 |
| Office worker of 29, rents alone | Evening course 12 / 87 / 1; Better-paid job 6 / 94 / 0; Four-day week 0 / 71 / 29; Cheaper flat 86 / 14 / 0; Side business 27 / 71 / 2; Move abroad 34 / 25 / 41 |
| IT couple of 33, rents | Four-day week 31 / 69 / 0; Work from home 12 / 88 / 0; Buy a flat 53 / 44 / 3; Try for a child 0 / 62 / 38; Evening for family 4 / 95 / 1; Side business 0 / 54 / 46; Move abroad 0 / 22 / 78 |
| Nurse of 38, two children, home loan | Four-day week 33 / 67 / 0; Try for a child 0 / 60 / 40; Evening for family 4 / 95 / 1; Side business 0 / 53 / 47 |
| Driver of 41, one child, owns | Evening course 10 / 88 / 2; Safer kind of work 1 / 95 / 4; Better-paid job 6 / 94 / 0; Four-day week 0 / 69 / 31; Sell and rent 3 / 2 / 95; Try for a child 0 / 73 / 27; Evening for family 4 / 95 / 1; Side business 27 / 72 / 1; Move abroad 22 / 25 / 53 |
| Lone mother of 36, shop work, rents | Better-paid job 6 / 94 / 0; Four-day week 0 / 72 / 28; Cheaper flat 92 / 8 / 0; Evening for family 4 / 95 / 1 |
| Teacher of 47, owns | Four-day week 32 / 68 / 0; Work from home 15 / 85 / 0; Side business 0 / 52 / 48 |
| Out of work at 44, owns | Sell and rent 3 / 2 / 95; Try for a child 0 / 73 / 27; Side business 28 / 71 / 1; Move abroad 44 / 37 / 19 |
| Civil servant of 58, owns | Evening course 5 / 90 / 5; Safer kind of work 1 / 95 / 4; Better-paid job 5 / 94 / 1; Sell and rent 1 / 27 / 72; Side business 3 / 70 / 27; Move abroad 21 / 12 / 67 |
| Retired couple of 69, own | Evening for family 7 / 92 / 1; Club 9 / 89 / 2 |
| Widow of 77, owns, one pension | Sell and rent 0 / 3 / 97; Side business 35 / 62 / 3 |

## What the results lean on

One number at a time at its low and its high value, all others in the middle, managed future. These are the numbers worth checking first. Fewer lives are played here than above, so only the differences count.

Short of money in 2040 (8.7% with every number in the middle of its range):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | 11.8% | 5.4% |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | 6.6% | 11.6% |
| First state pension as a share of the last net pay (`pay.pensionShare`) | 9.8% | 6.4% |
| Share of the growth in real pay that reaches pensions already being paid, in a year in which they are raised (`pay.pensionGrowthPass`) | 9.7% | 8.1% |
| Building costs, repairs, tax and insurance of a flat you own (`cost.ownHome`) | 8.0% | 9.5% |
| A second adult's basic costs, as a share of the first's (`cost.secondAdult`) | 8.1% | 9.4% |
| How one person's pay there differs from what those two give (`act.abroad.paySpread`) | 9.5% | 8.2% |
| The same, 30 to 44 as `pay.growthUnder30` (`pay.growth30to44`) | 9.2% | 8.0% |

Middle savings in 2040 (€31,400):

| Number | Low value | High value |
| --- | ---: | ---: |
| Share of the money left after basic costs that people really save (`cost.savedShare`) | €1,200 | €101,400 |
| Share of the growth in GDP per person that reaches real pay (`pay.growthPass`) | €26,700 | €38,700 |
| Basic living costs of the first adult, without rent, loan and energy (`cost.adult`) | €35,100 | €27,100 |
| Return on savings after inflation (`savings.realReturn`) | €28,600 | €35,800 |
| Employees in Bucharest or Romania who lose their job (not by choice) (`jobLoss.base`) | €32,200 | €29,300 |
| How one person's pay there differs from what those two give (`act.abroad.paySpread`) | €29,900 | €32,300 |
| Building costs, repairs, tax and insurance of a flat you own (`cost.ownHome`) | €32,200 | €29,900 |
| Energy bill of a two-room flat in 2026 (`cost.energy`) | €32,100 | €29,900 |
