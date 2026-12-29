# Your 2040, version 1: fixes after the review of the life model

An independent review of the numbers and the life model (29 Dec 2026) found the points below. Decisions here count over the plan where they differ. Only causes are corrected, never results. Tables of the review: ask the controller.

New or changed numbers keep the rules of section 7a of the simulation-content skill. "avg" = spread 'average', "people" = spread 'people'.

## Critical
| # | Finding | Decision | Numbers (who researches) | Model |
|---|---|---|---|---|
| C1 | One yearly chance of finding work (35%) is used for everyone, though it describes all unemployed people together | Three chances | money: `jobFind.firstJob` (avg %, new graduates, within a year; Eurostat edat_lfse_24), `jobFind.year` (avg %, within a year of losing a job), `jobFind.later` (avg %, a year, for people already out for a year or more; may include leaving the labour market). Fit them to Eurostat's shares out 12+ and 24+ months, and set `jobLoss.base` again so that job loss and finding give the city's unemployment | use them; unemployment and age effects as now |
| C2 | Frozen pensions counted twice | Keep the freezes as chance; the pass is for raised years only, so that both together give the 2009 to 2025 record | money: `pay.pensionGrowthPass` again (about 100 in raised years, with arithmetic), `pay.pensionFrozen` | no freeze can be drawn for 2027: that rise is already law |
| C3 | Moving abroad: pay drawn without regard to own pay, everyone arrives without work, lives alone in a two-room flat, own flat stays empty | Pay abroad follows a typical pay there and part of one's own position; many go to a job already found; housing people really take; owners can let their flat | levels: drop `act.abroad.pay`; add `act.abroad.typicalPay` (avg, € net a month in 2026 euros for a Romanian working full time there), `act.abroad.payPass` (avg %, how much of being above or below Bucharest's average pay carries over), `act.abroad.paySpread` (people %, difference from that), `act.abroad.job` again (avg %, has work within the first months), `act.abroad.rent` again for the housing migrants really take (shared or smaller), `act.abroad.letFlat` (avg %, share of a Titan rent an owner receives net on average, counting those who leave the flat empty) | pay = typicalPay × (own pay / city average pay)^(payPass/100) × (1 + paySpread); with a job (chance `job`) paid from arrival, others look with `jobFind.year` |

## Important
1. Everyone starts healthy: the questions ask about a long-lasting illness, with "I'd rather not say" (then none is assumed, and How this works says so). `Character.ill?: boolean`.
2. `pay.growthPass`: money sets it again from Romania's own record at Eurostat, with a range that contains it.
3. Rent and today's loan payment are asked, as a range (`Character.homePay?: number`, euros a month). Without an answer: as now. A tenant's rent then follows the city's rent; no family extra on top of an entered rent. 
4. Living with parents: money sets `cost.withParents` as everything such a person pays towards basic costs (food, bills, own spending, contribution); the model charges that and not the full basket.
5. Costs that cannot be paid: the event says how much is missing, never more than the basic costs, and the state stays visible ("short each month"); no invented consequence; How this works says so.
6. The free-time score does not count hours from being out of work, or stopped by illness, as a gain (the same rule as for friends).
7. A habit is a habit: `together` goes on like club and sport. levels adds `act.together.keepsUp` (avg %, still doing it after a year) and `act.habit.keepsLater` (avg %, a year, after the first year, for together, club and sport). The average over all years left to 2040 stays; the explanation on the card says that something short-lived counts less when many years are left.
8. `ordinary.buy` becomes: tenants who could pay for it and buy in a year (money: about the yearly share of tenants who buy, divided by the share who could; with arithmetic).
9. Today's loan: payment and what is left must fit. money sets `loan.yearsLeft` (avg, years left on a typical loan today). The model: what is left = the loan that the payment pays off in those years (never more than the price allows); without an entered payment, `loan.leftToday` of the price over those years.
10. `illness.payLoss`: people sets it again for those who go on working (high about 8), without counting people who stop.
11. A new partner: pay drawn over the range of a kind of work, and money or people adds `ordinary.partnerWorks` (avg %, adults of working age in Bucharest who have work).

## Minor
- money: `pay.benefit` base again (75% of the reference value); `pay.yearLuck` without job changers; `act.raise.pay` middle as a median; job-loss risk of public and private work so that the average equals the base.
- people: `ordinary.partnerOver60` (avg %, a year); `death.man90plus`, `death.woman90plus` (avg, per 1,000 a year; matters for parents).
- levels: `ordinary.abroadOver60` (avg %, a year).
- Model: pay of a full-time job never below the net minimum wage (money adds `pay.minimum`, avg, € net a month in 2026; it grows with average pay); someone already past retirement age is not told they reach it; abroad keeps the change in safety that comes from the border; a man of 45 or over cannot try for a child because the partner is taken to be the same age: say that in the reason.
- Money question hint: "pay, pension or benefit, and maintenance if you get it", so maintenance for a single parent at the start is not added by the model.
- The balance report (Task H) and rate tests on real numbers.

## Second round: after the balance report

| Finding | Decision | Who |
|---|---|---|
| All together save 14% of income, Eurostat has about 0% for Romania | `cost.savedShare` set again so that the middle worker and the whole population both fit what is known; if one share cannot do both, a second number `cost.savedShareTop` (for money left above the middle household's) | money |
| 3.0% of tenants buy in a year | `ordinary.buy` set again from the measured share who can pay (14 to 15% of tenant-years), counting only sales to people without a home, not all sales | money |
| 30% still live with their parents after 14 years | new `ordinary.leaveParents` (avg %, adults living with parents who move out to live alone in a year, only when they can pay the rent) | people |
| Moving abroad hurts money for 75 of 100 | check `act.abroad.typicalPay` at the source; new `act.abroad.payGrowth` (avg % a year, real pay there), instead of the fixed 2026 level | levels |
| A suggestion can show with 1 life helped against 0 | a change is suggested only when it helps at least 5 more lives of 100 than it hurts; the rest stay under All other changes. When none does: "No change clearly helps more lives than it hurts this year." | suggestions |
| A child never helps, selling never helps | stays: it follows from the evidence and from what the meters count; the cards say what is not counted | none |

## Third round: after playing a life

| Finding | Decision | Who |
|---|---|---|
| 43 of 100 couples of 34 who already have two children have another: births follow age only | new `ordinary.birthFirst`, `ordinary.birthSecond`, `ordinary.birthThird` (avg, times as likely as a woman of that age on average, by children already there: none, one, two or more), so that the average by age stays as published | people, then model |
| The story of 2040 repeats an income line for each quiet year | quiet years in a row become one line, for example "2027 to 2034: quiet years. Left each month: €770, then €830." with the years still reachable | screens |

## Fourth round: after the second independent review (no critical findings)

| Finding | Decision | Who |
|---|---|---|
| Pay abroad compares own pay with Bucharest's average, but the typical pay there is that of Romanians from the whole country | new `pay.countryAverage` (avg, € net a month in 2026, whole country); payThere divides by it | levels, then model |
| `ordinary.buy` was set with buying switched off | set with buying switched on, from the share who can pay then (about 6.2%) | money |
| Births about a tenth below the published rate since they follow family size | the four by-age numbers set again on the mix of couples that the model really has over the first five years, by age | people |
| Which changes help depends on the years left | stays: the result is the average over all years left to 2040, and the card says so. Put to the user at hand-over | none |
| `cost.savedShare` compares a net figure with one before new loans | compare like with like | money |
| Abroad: 82% have work within a year, the note says 76% | make the two agree | levels |
| Parents always cover what a student lacks; deaths lower without a cause given | said on How this works | texts |
| "I'd rather not say" about illness counts as none | stays, because nothing is known then; the question says so, and How this works too | texts |

## Fifth round: independent review of the whole version (no critical findings)

| Finding | Decision | Who |
|---|---|---|
| Start again drops waiting changes without naming them | the question lists every change and note from that year on | screens |
| Some decisions happen to the reader unasked | meeting a partner (and what follows from it, moving in together) stays chance for the reader, as told to the owner; moving out of the parents' home alone becomes the reader's choice: new change `moveOut`, "Move out to a rented flat"; the 100 lives do it by `ordinary.leaveParents`. Spec 4 and 10 and rule 7a say so | model, controller |
| "How is this counted?" does not say what the code does | says it: your life up to this year, then 100 new lucks with and without the change, ordinary decisions included, averaged over the years to 2040 | suggestions |
| "Where does this come from?" missing on the 100-lives counts and the futures table | added | screens |
| Health is only ill or not, the spec says healthy years | the spec follows: no sound number for healthy years of one person; the 100 lives show how many are ill | controller |
| All minor points | fixed | by area |
