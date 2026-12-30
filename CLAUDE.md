# Simulations: personal project

This is a **personal project**, completely separate from Coral Travel (work).

## Core principle (always apply)
In the user's words: "the outcome it's not positive and not negative, it's based on actual data and the best assumptions. The life it's not fair, it's just life."
- Never tilt an outcome, a text, a number or a suggestion towards hope or towards gloom. It follows from real data and the best stated assumptions, and nothing else.
- Good choices can end badly and bad ones can end well, as often as the data says. No reward for "right" choices, no lessons, no happy or tragic endings by design.
- If a result looks too good, too bad or too tidy, check the data and the assumption behind it. Never adjust the result itself.

## Isolation rules (always apply)
- Work only inside this repository folder. Never read, write, move or delete files outside it.
- Never touch anything related to Coral Travel: no Coral files or folders, no Coral data, no Coral agents or skills (coral-*), no Coral plugins.
- Never use work connectors or MCP servers: Windsor.ai, Google Ads, Meta, TikTok, GA4, GTM, Insider One, SEO Monitor, Adspirer, Gmail/Drive or any other account connector. This project needs none of them.
- Allowed tools: this repo's files, git, gh (personal GitHub repo `simulations` only), npm, web search/fetch for public data, Context7 docs, Playwright on the local dev server or the GitHub Pages site.
- If a task would need anything outside these rules, stop and ask.

## Project
- Goal since 29 Dec 2026: **Your 2040 is the main feature**, a game-like life you live year by year in 3D Bucharest. Story mode, Explore, Compare, Reality check and How this works stay. Design (where it differs from the older ones, this one counts): docs/superpowers/specs/2026-12-29-your-2040-game-design.md and docs/superpowers/plans/2026-12-29-your-2040-v1-plan.md
- Design: docs/superpowers/specs/2026-12-01-mankind-2040-design.md
- Plan: docs/superpowers/plans/2026-12-01-mankind-2040-plan.md
- Look of the app (Almanac restyle; where it differs from the first design, this one counts): docs/superpowers/specs/2026-12-08-almanac-restyle-design.md and docs/superpowers/plans/2026-12-26-almanac-restyle-plan.md
- Two lives, the second simulation, with data, rules and screens of its own: docs/superpowers/specs/2026-12-30-two-lives-design.md and docs/superpowers/plans/2026-12-30-two-lives-plan.md
- Prompts and models: START-HERE.md
- Content rules: the simulation-content skill (.claude/skills/simulation-content/).

## Git: push after every commit (always apply)
- Push right after every commit (`git push`). GitHub is the only place every device and cloud session can see, so work must never stay on one computer.
- Before starting work, pull the latest (`git pull`) so you begin from what other devices pushed.
- If a push fails, say so plainly. Never end a session or a turn with unpushed commits without telling the user.

## Finishing work (always apply)
- Fix every review finding (Critical, Important and Minor) before proposing or starting the next task. If a finding cannot or should not be fixed, say why and ask the user.
- Before anything is pushed or merged to `main`, run the quick gate yourself: `npm run check` (unit tests, then the build, which also runs the data checks and the type-check, then the browser checks at both sizes; about 6 to 7 minutes in a cloud session). Push to `main` only when it passes. If it fails, fix the cause and run it again; never weaken a test to pass.
- After every version of Your 2040 is built (1 to 4 in the game design), do the full review and testing yourself, so the user doesn't have to: an independent review of the whole version, the full `tester` agent, playing complete lives in the browser at phone and desktop size, and every finding fixed. Only then hand it over, saying what was tested and what could not be.
- The full `tester` agent (.claude/agents/tester.md) is slow (it hunts for missing tests and smoke-tests every route). Run it only when the user asks for a full test, or before a release (the app is called finished, or a big milestone such as the end of the plan).

## Commands
- `npm run dev`: dev server at http://localhost:5180/simulations/ (also `.claude/launch.json`). Vite allows one dev server per project.
- `npm run check`: the quick gate before `main` (unit tests, build, browser checks).
- `npm test`: unit tests (Vitest). `npm run validate:data`: data checks (also run before every build). `npm run build`: production build.
- `npm run test:e2e`: browser checks with Playwright at phone 390×844 and desktop 1280×800; screenshots land in `test-results/`. Use this for every UI check (the Playwright MCP plugin needs a system Chrome, which this machine doesn't have). Chromium lives inside `node_modules` (`PLAYWRIGHT_BROWSERS_PATH=0`); after a clean install run `npm run e2e:install` once.
- Cloud sessions: run browser checks with the preinstalled Chromium: `PW_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e` (no `e2e:install` there).
