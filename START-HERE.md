# Simulations / Mankind 2040: start here

Everything Claude Code needs is already in this folder:

```
docs/superpowers/specs/2026-12-01-mankind-2040-design.md   the approved design
docs/superpowers/plans/2026-12-01-mankind-2040-plan.md     the 14-task build plan
docs/superpowers/specs/2026-12-08-almanac-restyle-design.md the look of the app (Almanac restyle; where it differs from the first design, this one counts)
docs/superpowers/plans/2026-12-26-almanac-restyle-plan.md   the plan that built that look
setup/agents/                                               futurist, storyteller, implementer, code-reviewer, content-reviewer (Prompt A moves them to .claude/agents/)
START-HERE.md                                               this file: all prompts, in order
CLAUDE.md                                                   isolation rules: personal project, never touches Coral Travel
setup/settings.json                                         project permissions (Prompt A moves it to .claude/settings.json)
```

Run the prompts below in Claude Code, in order. Wait for each one to finish and report before you start the next.

## Which model where

| Prompt | Work | Main session model | Agents used (model set in their file) |
|---|---|---|---|
| A | Setup, repo, Pages | Opus 5.5 | none |
| B | Shell + data validator (Tasks 1–2) | Opus 5.5 | none |
| C | World bible (Task 3) | Opus 5.5 | futurist (Opus) |
| D | Three futures (Task 4) | Opus 5.5 | 3 × futurist (Opus) |
| E | Characters (Task 5) | Opus 5.5 | 3 × storyteller (Opus) |
| F | Content review | Opus 5.5 | content-reviewer (Opus) |
| G | Timeline, panel, charts (Tasks 6–7) | Opus 5.5 | implementer (Sonnet), code-reviewer (Opus) |
| H | Living map (Task 8) | Opus 5.5, high effort | none |
| I | Story mode (Task 9) | Opus 5.5 | 3 × storyteller (Opus) |
| J | Entry, Your 2040, Compare, Reality check (Tasks 10–13) | Opus 5.5 | storyteller, implementer, code-reviewer |
| K | Mobile, deploy, final review (Task 14) | Opus 5.5 | code-reviewer, content-reviewer |

Switch the main session's model with `/model`. Agents use their own model automatically.

Before anything goes to `main`, run the quick gate: `npm run check` (about 6 to 7 minutes in a cloud session). The `tester` agent (Opus, added 4 Dec 2026) is the slow, full test: run it only when asked or when the app is called finished (see CLAUDE.md, Finishing work).

---

## Prompt A: Setup and isolation

```
We're starting the "Simulations" project (first simulation: "Mankind 2040").
This is a PERSONAL project and must stay fully separate from my Coral Travel work. Read CLAUDE.md first and follow it.
The design, the plan, the agent files and the settings are already in this folder: read START-HERE.md, CLAUDE.md, docs/superpowers/ and setup/.

1. git init (default branch main) and add a sensible .gitignore for a Vite + React + TypeScript project.
2. Move setup/agents/*.md into .claude/agents/ and setup/settings.json to .claude/settings.json (both unchanged), then remove the empty setup/ folder.
3. Copy the simulation-content skill into .claude/skills/simulation-content/SKILL.md so it travels with the repo.
4. Isolation check. Run /mcp and /plugin and list for me every MCP server, connector and plugin this session can see.
   - For every Coral or work-related one (coral-marketing-team, Windsor.ai, Insider One, SEO Monitor, GTM, Adspirer, Gmail, Google Drive, Google Ads/Meta/TikTok/GA4, and any other account connector), add a deny rule to .claude/settings.json (format "mcp__<server-name>") and disable it for this project in /mcp.
   - Disable the coral-marketing-team plugin (and adspirer-ads-agent) for this project only, not globally.
   - Keep only: Context7, Playwright, superpowers, frontend-design, typescript-lsp, code-review, and the simulation-content skill.
   - Show me the final .claude/settings.json and the remaining list of servers and plugins.
5. Commit "chore: project setup, docs, agents, skill, isolation settings".
6. Create a public GitHub repo named "simulations" on my PERSONAL GitHub account with gh (confirm which account gh is logged into first), push main, and enable GitHub Pages with "GitHub Actions" as the source.
7. Don't start any plan task yet. Report: the repo URL, the files committed, the isolation check result, and that the 5 agents are recognised (/agents).
```

## Prompt B: Code foundation (Tasks 1–2)

```
Execute Task 1 and Task 2 from docs/superpowers/plans/2026-12-01-mankind-2040-plan.md using the superpowers:executing-plans skill. Follow each step exactly: tests first, then commit.
Use the frontend-design skill for all UI work, Context7 for MapLibre/React/Vite docs, and Playwright to check each screen at 390×844 and 1280×800 before committing.
When done, show me the test output and the validator output on the fixture, then push.
```

## Prompt C: World bible (Task 3)

```
Use the futurist agent for Task 3 of the plan (2026 baseline, sources, assumptions).
Scope: world, romania and bucharest levels; all indicators in spec §4.
assumptions.json must define the three futures' drivers (AI speed, world stability) and per-theme assumptions in plain English.
When the agent reports, show me the 10 most important assumptions per future in a short table so I can approve them before we write the futures. Commit and push.
```

## Prompt D: Three futures in parallel (Task 4)

```
The world bible is approved. Run three futurist agents in parallel for Task 4, one per future:
- ai-boom: "AI Boom, Uneven Gains": fast AI, medium stability
- fractured: "Fractured World": medium/slow AI, low stability
- managed: "Managed Transition": steady AI, high stability
Each one writes only futures/<id>/indicators.json and futures/<id>/headlines.json. 2026 headlines must be identical across futures (real events).
When all three finish, run npm run validate:data (including "futures too similar"), then show me a 2040 comparison table for the World, Romania and Bucharest key indicators. Commit and push.
```

## Prompt E: Characters (Task 5)

```
Task 5. First you (the main session) write a characters roster: 30 people (10 world, 10 romania, 10 bucharest) with id, name, age in 2026, sex, job, family, home coordinates and an archetype id, all varied per the spec. Show me the roster before continuing.
After I approve it, run three storyteller agents in parallel, one per future, each writing futures/<id>/characters.json (all 30 characters' yearly updates) and futures/<id>/population-mix.json.
Then validate and show me 3 characters' full 2026→2040 lives side by side across the three futures. Commit and push.
```

## Prompt F: Content review

```
Use the content-reviewer agent to check all content so far: plausibility, consistency between indicators, headlines and characters inside each future, clear differences between futures, sources and labels, and no stereotypes.
Show me the findings ranked by severity, then fix the ones I approve. Commit and push.
```

## Prompt G: Core UI (Tasks 6–7)

```
Use the implementer agent to execute Task 6, then Task 7 of the plan, one at a time.
After each task, have the code-reviewer agent review it; fix anything important before moving on. Push when both are done.
```

## Prompt H: Living map (Task 8)

```
Execute Task 8 (living map) yourself with superpowers:executing-plans. Pay special attention to Review Focus items 4 (tiles fail → notice, app still works) and 5 (figure cap on mobile, single animation loop).
Use Context7 for current MapLibre docs and Playwright for screenshots at phone and desktop size.
Then start the dev server and open the preview so I can zoom from the world into Bucharest myself. Commit and push.
```

## Prompt I: Story mode (Task 9)

```
Task 9, Story mode, which is the main feature.
1. Run three storyteller agents in parallel, one per future, to write futures/<id>/story.json: 12–18 scenes, 150–210 s total, arc = shared 2026 opening → turning points → consequences → 2040 epilogue at all 3 levels, at least 3 recurring characters across all futures, captions ≤ 240 characters.
2. Show me the three scripts as a readable list of scenes (year, level, caption) before building the player.
3. After I approve them, you build the story player per Task 9 (tests first). Commit and push.
```

## Prompt J: Entry, Your 2040, Compare, Reality check (Tasks 10–13)

```
1. Use the implementer agent for Task 10 (entry screen).
2. Use the storyteller agent to write archetypes.json for Task 11 (~40 archetypes: 4 age bands × job families × places, a per-future 2040 snapshot and path). Then the implementer builds the Task 11 code.
3. Use the implementer agent for Task 12 (compare) and Task 13 (reality check).
After each task, code-reviewer reviews; fix important findings. Push at the end.
```

## Prompt K: Ship and final review (Task 14)

```
Execute Task 14: mobile polish, the GitHub Pages deploy workflow, and verification.
Then have the code-reviewer agent review the whole repo against the spec and plan, and the content-reviewer re-check the content once more.
Fix important findings, deploy, and give me the live URL plus a short list of known limitations.
```

---

## Publishing
- Merging to `main` publishes the site to https://catalinprodan87-hash.github.io/simulations/ (workflow: `.github/workflows/deploy.yml`; it validates the data, runs the tests and builds first).
- One-time setting: on GitHub go to Settings → Pages → Source and choose "GitHub Actions".
- You can also run the workflow by hand from the Actions tab (it has a "Run workflow" button).

---

## Working from the phone
- Every prompt ends with a push, so GitHub always has the latest work.
- On the phone: Claude app → Code tab → cloud session on the `simulations` repo. Start with "Pull the latest from main first."
- Good phone prompts: C, D, E, F, I (writing and approvals). Keep A, B, H and K on the Mac (setup, map preview, deploy).
- Never run the same prompt on both devices at once.
