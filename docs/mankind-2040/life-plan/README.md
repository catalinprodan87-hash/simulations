# Character life plan (Mankind 2040)

How the 30 characters' lives 2027–2040 were derived, before any prose was written.

1. `simulate.mjs` draws life events (death, serious illness, separation, new partner, job loss, emigration, unemployment in 2040) by Monte Carlo (4,000 runs per future) from base rates — life tables by country, age and sex; divorce and illness rates — and each future's labour-market data (job-loss hazard = unemployment trend + AI exposure of the job family × task-automation growth). The same random numbers are used in every future, so differences between futures come only from the data. One realisation is then picked so that group counts match the expected totals. Output: `draws.json`.
2. A planner turned the draws into `life-plans.json`: what follows each event in each future, how AI changes each person's work, and the 2040 status of every character, with mood and poverty counts per future and level matched to the population mix (±1). Every turning point names its evidence: a drawn event, a headline or an indicator value.
3. Storytellers rendered the plan as the yearly updates in `public/simulations/mankind-2040/futures/*/characters.json`.

Inputs: `roster.json` (who the characters are in 2026) and `canonical-family.json` (relatives who exist in 2026). The script's paths point at the working scratchpad; adjust them to this folder to rerun.
Rules: `.claude/skills/simulation-content/SKILL.md` §1a and §5.
