# Simulations: Mankind 2040

**What could life look like in 2040? Pick a future, create a character and live it year by year in 3D Bucharest.**

**[Open the app](https://catalinprodan87-hash.github.io/simulations/)** · runs in the browser, on phone and desktop · no account

![Your 2040: the year 2031 of a life in the Titan neighbourhood of Bucharest, with this year's choices on the left and the 3D map on the right](docs/screenshots/your-2040.png)

## What it does

Mankind 2040 plays out three possible futures from 2026 to 2040, for the world, Romania and Bucharest: a fast **AI Boom**, a **Fractured World** and a **Managed Transition**. All three start from the same 2026 figures and drift apart year by year.

| Mode | What you do |
| --- | --- |
| **Your 2040** | Create a character, choose a future and live 14 years in Titan, Bucharest. Each year brings events, chance and up to three suggestions, each shown with its cost and how it turned out in 100 simulated lives like yours |
| **Story mode** | Watch a narrated run through one future |
| **Explore** | Move through the years on a live map, with headlines, indicators and people you can follow |
| **Compare** | Put the three futures side by side for the same year |
| **Reality check** | Compare the simulated numbers with published figures as each real year passes. It starts with 2027, because 2026 is the shared starting point |

## The rule behind it: say how sure each value is

It is a picture, not a prediction, and the app says so. Every indicator value is marked as one of three kinds:

- **Projection**: taken from a published forecast, or filled in between the years it gives
- **Estimate**: worked out from real data with a stated method
- **Speculative**: a reasoned assumption, with the reasoning one tap away

About 99% of the values after 2026 are speculative, because nobody has measured the future. The data draws on 391 listed sources and 132 written assumptions, and a check stops the build if the data breaks the rules. The project's rule is that results follow from the data and the assumptions, and are not adjusted to look hopeful or gloomy.

![Compare view: the three futures side by side in 2040](docs/screenshots/compare.png)

## How it was built

I set the goal and the rules, chose between options and approved the designs. AI agents in Claude Code did most of the research, writing and coding. Each role has its own instructions, and the work of one is checked by another:

- `futurist` and `storyteller` write the data, the people and the stories
- `implementer` writes code
- `code-reviewer`, `content-reviewer` and `tester` look for what is wrong

Their instructions are in [`.claude/agents`](.claude/agents), and the designs and plans are in [`docs/superpowers`](docs/superpowers).

## Tech

React, TypeScript and Vite · three.js for the 3D neighbourhood · MapLibre GL for the world map · Zod for data validation · Vitest and Playwright for tests · GitHub Actions and GitHub Pages. There is no backend: a life is calculated in your browser and is gone when you close the page.

## Run it locally

Needs Node.js 22.

```bash
npm install
npm run dev      # http://localhost:5173/simulations/
npm test         # unit tests
npm run build    # data checks, type-check and production build
```

## Licence

The code, the written content and the documents are under the [MIT licence](LICENSE), © 2026 Catalin Prodan.

Not covered by it:

- **Map data** (`public/simulations/mankind-2040/places/`): © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the Open Database License, from [OpenFreeMap](https://openfreemap.org) tiles, which use the [OpenMapTiles](https://openmaptiles.org) schema.
- **Published figures** belong to the publishers named in [`sources.json`](public/simulations/mankind-2040/sources.json).
- **Test fonts** (`e2e/fonts/`): SIL Open Font License, included next to the files.

This is a personal project. Nothing in it is financial, medical or legal advice.
