# Mankind 2040: Design (v1)

Status: **approved**, 1 Dec 2026
Part of: the **Simulations** shell (a home for several social simulations; this is the first one)
Language: **English only**

---

## 1. Intent: what it is and why

A simulator that shows **what the world could look like in 2040**. The years play out from 2026 to 2040, and you can watch them at three zoom levels: **World → Romania → Bucharest**. It is not a prediction. It is a *plausible, joined-up picture*, grounded in published forecasts where they exist and in labelled, reasoned assumptions where they don't.

You open it, pick one of three futures, press play, and watch the years go by on a living map. Headlines appear, indicators move, and people on the map live their lives. You can zoom in and tap them. **Story mode** is the headline experience: a narrated auto-play of each future.

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- Three distinct futures, each playing year by year from 2026 to 2040.
- A zoomable living map: World, then Romania, then Bucharest, with people you can tap.
- The themes we agreed (section 4), at all three levels.
- Every number traceable to a source or a stated assumption, with a confidence label.
- **Story mode** (main focus), **Your 2040**, **Compare view** and **Reality check** (section 12).
- Runs smoothly on a phone.
- A Simulations shell homepage, with Mankind 2040 as the first tile.

**Non-goals (v1, planned for later)**
- Stepping in (pausing and adding events or flipping switches). Planned for v2 with a rules engine.
- Live AI generation while the app runs.
- A 3D, game-style world.
- Other languages (Romanian dropped).
- User accounts, saving or sharing.

**Anti-goals (this would be a failure even if it works)**
- Presenting guesses as facts, or showing numbers with no source or label.
- Three futures that differ only by a few percent. They must feel clearly different.
- Characters that read like stereotypes or a statistics table instead of people.
- Something slow or confusing on a phone.

## 3. The three futures

They are built around the two biggest unknowns: **how fast AI moves** and **how stable the world stays**.

| # | Future | AI speed | World stability | Likelihood | In a line |
|---|---|---|---|---|---|
| 1 | **AI Boom, Uneven Gains** | Fast | Medium | 40% | Strong growth, but jobs and wealth concentrate; birth rates fall further; loneliness rises. |
| 2 | **Fractured World** | Medium/slow | Low | 35% | Wars, energy shocks, rival blocs; slow growth, high migration pressure; Romania on a tense border. |
| 3 | **Managed Transition** | Steady | High | 25% | AI gains shared better, faster green energy, social safety nets adapt; happiness holds up. |

All three start from the **same 2026 baseline** (real data) and split apart over time.

**Likelihood** (added 3 Dec 2026, user request): each future has a rough chance (%) of being the closest match to what actually happens; the three sum to 100. It is a labelled judgement (`speculative`, assumption `a-future-likelihood`), stored in `manifest.json` as `futures[].likelihood = {percent, confidence: "speculative", assumption}`. Wherever a person picks or switches a future (entry screen, Explore switcher, Compare), show the percentage with its label, and on tap the assumption's plain-English reasoning. Never present it as a forecast.

## 4. Themes (what the world model tracks)

**Main themes (user-chosen):** AI · jobs · wealth and inequality · natality · disease and health · way of living · social and psychological life · happiness · politics · wars and conflict · energy.

**Added (proposed and accepted):** climate · migration · cities and housing · education · technology beyond AI (biotech, robotics, longevity).

### Indicators per level (draft, about 25)
- **Population:** population, births per woman, median age, life expectancy, share aged 65+.
- **Health:** healthy life expectancy, chronic-disease burden index, mental-health prevalence index.
- **Economy and jobs:** GDP per person, unemployment, share of work tasks automated, share of jobs AI-assisted, top-10% wealth share, poverty rate.
- **Living:** housing cost to income, urban share, remote/hybrid work share, single-person households.
- **Social and psychological:** loneliness index, trust in institutions, happiness (0–10, World Happiness Report scale).
- **Politics and conflict:** democracy index, conflict intensity (World/region), defence spending (% GDP).
- **Energy and climate:** renewables share of electricity, energy price index, warming vs pre-industrial (°C), extreme-weather events index.
- **Migration:** net migration (Romania: emigration and returns).

Bucharest uses the subset that makes sense for a city, plus city items (rent, commute time, metro network, air quality).

## 5. The experience

### Shell homepage
A grid of simulation tiles. v1 has one live tile, "Mankind 2040"; others are shown as "coming soon".

### Simulation entry
Three big buttons: **▶ Watch a future (Story mode)** · **Explore freely** · **Your 2040**.

### Simulation screen (Explore)
```
[ Future: ▸AI Boom | Fractured | Managed ]   [Compare]
[ World | Romania | ▸Bucharest ]       2026 ━━━━━━●━━━━━ 2040   ▶ ⏸  1x
┌─────────────── living map ───────────────┐
│  zoomable; people as small moving dots;  │
│  named characters highlighted            │
└──────────────────────────────────────────┘
2032: Bucharest
• Headline 1  • Headline 2  • Headline 3
Births ↓  Rent ↑  Jobs automated 31%  Happiness 6.1 →
👤 Ana, 41, nurse: back from Germany, earns more than she did abroad
```
- **Play/pause, speed and scrub** the timeline; each year lasts about 6 seconds at 1x.
- **Switch future** at any time; the map and numbers jump to the same year in that future.
- **Zoom** continuously; the panel follows the level in view (World, Romania or Bucharest).
- **Tap a named character** to see their card: who they are and their life year by year in this future.
- **Tap a background figure** to see a short generated profile (age, job, mood) built from that year's statistics.
- **Tap an indicator** to see its chart from 2026 to 2040, all three futures overlaid, the source and the confidence label.
- **Mobile-first layout:** the map on top, a swipe-up panel for headlines, indicators and people.

## 6. Approaches considered

1. **Pre-written futures as data (chosen).** The three futures are generated before launch as structured data; the app plays them. *Why:* free to host, fast, works offline-ish on a phone, every number is traceable, no AI cost while running. *Trade-off:* new futures mean regenerating the data, which is fine without stepping in.
2. **Live AI generation:** the app asks a model what happens each year. *Rejected for v1:* paid API key, slow, and the numbers drift between runs.
3. **Coded rules engine:** formulas link the themes. *Deferred to v2:* it is the right base for stepping in, but it is the most work and still needs written life stories.

## 7. How it gets made (decided)
- **Content approach:** pre-written futures as data (approach 1), produced by Claude from published sources plus labelled assumptions.
- **App:** React + Vite, static site on **GitHub Pages**.
- **Scope:** three futures, no stepping in, zoomable living map, three levels, English only, improvements 1–4 in v1 with story mode as the focus.

## 8. Data model (builder guidance)

```
/simulations/mankind-2040/
  manifest.json          name, years, levels, futures, themes
  baseline-2026.json     real starting values + source per value
  futures/<id>/
    indicators.json      {level, indicator, year → value, confidence, source|assumption}
    headlines.json       {year, level, theme, title, blurb}
    characters.json      {id, level, home coords, profile, archetype, diedYear?, years: {year → update}}
    population-mix.json  {level, year → distributions used to generate background figures}
    story.json           story-mode script: scenes → {year, level, camera, narration, focus}
  archetypes.json        "Your 2040" archetypes: {age band, job family, place} → per-future life path
  reality-check.json     {year, indicator, level, simulated, actual, confidence, source, note}
  sources.json           id → title, publisher, year, url
  assumptions.json       id → plain-language assumption, which futures, reasoning
```
- Every indicator value has `confidence: "projection" | "estimate" | "speculative"`: *projection* means a published forecast was used, *estimate* means derived from data, *speculative* means reasoned assumption.
- The shell reads `/simulations/registry.json` (a list of `{id, title, tagline, status}`, validated by `npm run validate:data`) to build the homepage, so a future simulation is a new folder plus one registry entry.

### Main sources for the baseline and the projections
UN World Population Prospects · IMF World Economic Outlook · World Bank · OECD · Eurostat · INS Romania · IEA World Energy Outlook · IPCC / Copernicus · WHO / IHME Global Burden of Disease · World Happiness Report · ILO and IMF studies on AI and jobs · V-Dem / EIU democracy indices · UCDP / ACLED conflict data. Bucharest: INS, Eurostat city statistics, the city's mobility and metro plans (mostly *estimate* or *speculative*).

## 9. People on the map
- **Named characters:** v1 ships **30** (10 world, 10 Romania, 10 Bucharest), each with a 1–2 sentence update per year per future (about 1,350 short updates). A mix of age, job, income, family situation and region. Grows to 60 in a later release.
- **Background figures:** about 2,000–4,000 dots generated in the browser from the population-mix data for the current year and future, so the crowd itself changes (older, more remote workers, more emigrants returning, and so on).
- The same named character exists in all three futures, so you can compare how their life differs.

## 10. Map
- **MapLibre GL** with free OpenStreetMap-based vector tiles (OpenFreeMap), styled in a muted look so the dots and the data stand out.
- Zoom bands: world (zoom 1–4) · Romania (5–8) · Bucharest (9+). The info panel switches level automatically.
- Optional layer colours regions by the selected indicator (for example, happiness by country at the world level).

## 11. Left to the builder
- Exact visual style, colours, icons and animation.
- Exact indicator list within the themes (section 4 is the target).
- Dot movement behaviour (light, gentle drift to show life, not a traffic model).
- Character names and stories, within the diversity rules above.

## 12. Features beyond the core (in v1)

### 12.1 Story mode (main focus)
- One narrated auto-play per future, **about 3 minutes**, 2026 → 2040.
- Built as **scenes** (about 12–18 per future): each sets the year, flies the map camera (World → Romania → Bucharest and back), shows a short narration caption, highlights 1–3 indicators and follows one or two named characters (never one who has died by that year).
- An arc per future: opening (2026, shared start) → turning point(s) → consequences → **2040 epilogue** comparing where the 3 levels ended up.
- Controls: play/pause, next/previous scene, "jump into Explore here" (opens Explore at the same year, level and future).
- Narration is text captions in v1 (no audio). Audio voice-over is a later option.
- The same named characters recur across the futures' stories so viewers feel the difference.

### 12.2 Your 2040
- Enter **age band (your age today, in 2026), job family, place** (World region / Romania / Bucharest). The 2040 snapshot describes you 14 years older.
- Matches to the closest **archetype** (about 40 archetypes covering age × job family × place) and shows "someone like you" in each of the 3 futures: job, income band, home, family, health, happiness in 2040, with a short year-by-year path.
- Nothing is stored; everything runs in the browser.

### 12.3 Compare view
- The same year in all 3 futures side by side (stacked on phone): headline, key indicators and one shared character.
- The biggest differences are highlighted automatically (the largest spread across futures for that level and year): spread = (max − min) / largest absolute value across the futures; the 3 largest are highlighted.

### 12.4 Reality check
- For years that have happened (2026 at launch, then each new year), shows **simulated vs actual** for a set of tracked indicators, with the source.
- Each published figure carries its confidence label (a 2026 'actual' may itself be a projection or estimate).
- Badge: relative error ≤ 5% close, ≤ 15% off, else way off; when the actual is 0, absolute error 0.05 / 0.15.
- A "how close was it" badge per indicator. Updated by Claude once a year from new published data.
- At launch it covers the 2026 baseline only; it becomes meaningful from 2027.

### Later (v2)
- **Stepping in** with a rules engine (pause, add an event, flip a switch, compare with the original).
- Audio narration for story mode.
- 60 characters.

## 13. Builder check
Questions a builder would ask, and how they were settled:
- *Map provider and cost?* Claude's call: MapLibre + OpenFreeMap (free, no key).
- *How many characters?* Claude's call: 30 in v1 to keep story quality high; 60 later.
- *Futures side by side or switch?* A switcher in Explore, plus the Compare view.
- *Where does the data come from at build time?* Claude researches sources and writes the JSON; a validation script checks consistency (population totals, shares summing to 100%, all values with confidence and source/assumption, no year gaps).
- *App language?* User: English only.
- *Improvements in v1?* User: all of them, focused on story mode, without Romanian. Read as improvements 1–4; stepping in stays v2 (the user earlier set v1 as "without my intervention").
- *Story-mode audio?* Claude's call: captions only in v1.
