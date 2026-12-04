# Character life plan (Mankind 2040)

How the 30 characters' lives 2027–2040 were derived, before any prose was written.

1. `simulate.mjs` draws life events (death, serious illness, separation, new partner, job loss, emigration, unemployment in 2040) by Monte Carlo (4,000 runs per future). Its inputs:
   - **Death rates:** WHO GHO life tables for 2019, the last year before COVID (5q60 by country and sex, indicator LIFE_0000000030), with a Gompertz slope of 0.09 a year of age. The rates fall a little as each future's life expectancy rises.
   - **Illness and separation:** base rates by age and country, the same in every future. No published source ties their incidence to these scenarios, so the futures differ in treatment, care and money, not in luck.
   - **Job loss:** a hazard from each future's unemployment trend, plus the AI exposure of the job family (ILO 2025, IMF 2024) × task-automation growth.
   - **Emigration:** follows each future's own Romania net-migration series. Gross emigration was about 220,000 in 2024 (INS); holding immigration equal across futures, a lower net-migration average means that much more emigration. Multipliers: AI Boom 1.0, Fractured 1.23, Managed 0.86.
   - **Common random numbers:** the same random numbers are used in every future, so differences between futures come only from the data.
2. **Picking one realisation** whose group counts match the expected totals:
   - Life events are ranked by an exponential race on the common random numbers, and the expected count is kept. Events with a probability of 90% or more always happen.
   - "Unemployed in 2040" goes, per level, to the people who lost a job with the highest chance of still being out of work.
   - Each relative's death is drawn on its own (dies if the common random number is below their probability), so a near-certain death is never dropped.
   - Output: `draws.json`.
3. A planner turned the draws into `life-plans.json`: what follows each event in each future, how AI changes each person's work, and the 2040 status of every character. Mood and poverty counts per future and level are matched to the population mix (±1), and each person's mood follows their own chain (job exposure, local poverty and pensions, events), not only the quotas. Every turning point names its evidence: a drawn event, a headline or an indicator value.
   - **Disclosed departures from the draws** (also in `life-plans.json` `_checks`):
     - r04, Fractured: the drawn 2030 job loss is placed in 2031, the year of the Black Sea mines headline that causes it.
     - b10, AI Boom and Fractured: "unemployed in 2040" is reached through a second job loss (2038 and 2039), because staying out of work from 2029 to 2040 has about 1% probability in the simulation.
     - An earlier version moved "unemployed in 2040" from Lucía (w10) to Jessica (w08) by hand; the rule in step 2 replaced that.
4. Storytellers rendered the plan as the yearly updates in `public/simulations/mankind-2040/futures/*/characters.json`. A character who dies has `diedYear` set there.

**Rerun:** `node docs/mankind-2040/life-plan/simulate.mjs` (about 5 seconds; it writes `draws.json` next to the script).
**Inputs:** `roster.json` (who the characters are in 2026) and `canonical-family.json` (relatives who exist in 2026).
**Rules:** `.claude/skills/simulation-content/SKILL.md` §1a and §5.
