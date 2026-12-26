# Almanac restyle: design

Date: 8 December 2026. Updated 26 December 2026 after the builder check. Status: approved by the user on 26 December 2026.
Mock-ups: `docs/mockups/2-almanac.html` and `docs/mockups/3-lamplight.html` (boards in `docs/mockups/shots/`).

## Intent

Give Mankind 2040 a look of its own, in place of the plain grey-and-cobalt v1 style. The user picked a mix from three mock-ups:

- **Almanac** (the base): likelihood drawn as size, a huge year as the headline, one colour for each future, the map tinted in the selected future's colour, and condensed display numerals over a plain, legible text face.
- **Lamplight's lit-up sentence**: while read aloud is on, the sentence being spoken is highlighted in the story caption.

Why it matters: the app's core message is "three futures, none certain". Drawing each future as big as it is likely gets that across before anyone reads a word. A distinct look also makes it feel finished.

## Goals

1. Restyle the whole app (home page, entry, story mode, Explore, Compare, Reality check, Your 2040, How this works, the not-found and load-error screens) with the new colours, fonts and confidence chips, in light and dark mode, at phone and desktop sizes.
2. Add the new signature pieces where the mock-ups put them:
   - entry screen: **likelihood bands**, one per future, each as tall as its likelihood; tapping a band starts that future's story;
   - story mode: the **big year** as the scene headline, overlapping the bottom of the map;
   - Explore: the **big year** above the existing slider, and the **future switcher as one bar split by likelihood**;
   - everywhere: **confidence chips** that show how sure a number is by their fill (filled = projection, half = estimate, outline = speculative), always with the word;
   - the map **tinted in the selected future's colour** (background, water, roads, labels; not the crowd dots), changing when the future changes.
3. **Lit-up sentence:** when read aloud is on and speaking, the sentence being spoken in the story caption is highlighted. Earlier sentences in the scene are dimmed, later ones shown normally.

## Non-goals

- No new features or routes, and no change to the numbers, sources, headlines, characters or stories. The only new content is a short name and a one-line description for each future (see Data), plus labels the new layout needs (e.g. the band's "40%").
- No tear-off year tabs. The user chose to keep the slider (option A), with the big year shown above it.
- Atlas and Lamplight are not built. From Lamplight only the lit-up sentence is taken.
- No word-by-word highlighting. Sentence level only.
- No custom illustrations, photos or avatars.

## Anti-goals (a failure even if it looks right)

- Anything that works today stops working: keyboard use, screen-reader labels and announcements, 44px tap targets, reduced motion, the phone bottom sheet, deep links, read aloud and its voice picker.
- Text contrast below WCAG AA (4.5:1 for body text, 3:1 for text 24px and up), in light or dark mode, including white text on the future colours.
- Colour as the only signal. Futures always carry their name, and chips always carry their word.
- The honesty labels (Projection, Estimate, Speculative and the likelihood's confidence) get harder to find than they are today.
- The highlight runs ahead of or behind the voice, or stays lit when speech stops.

## Constraints

- Stack as it is: React 18 with plain CSS files (one per component, plus `src/styles.css` for the shared custom properties). No CSS framework, no CSS-in-JS.
- Fonts: Big Shoulders Display (numerals, titles, band labels) and Public Sans (everything else), loaded from Google Fonts the same way Schibsted Grotesk is loaded today (`index.html`, non-blocking). Fallbacks must keep the layout usable if the fonts don't load.
- The map stays MapLibre with OpenFreeMap's `positron` style. The tint is applied in code after the style loads (see below).
- `npm run check` must pass, and the e2e checks at 390×844 and 1280×800 stay green. Tests may be updated where they assert on looks (class names, colours, text such as "40% likely" if it changes). Tests that guard behaviour must not be weakened.

## Approaches considered

- **A. Restyle in place (chosen by the user).** Change the shared tokens first, then update each component's existing CSS. Add the new pieces (bands, big year, chips, split bar, tint, lit-up sentence) as small changes to existing components. Changes stay small and reviewable, and the behaviour tests keep guarding as it goes.
- **B. Rewrite the styles from the mock-ups.** Replace the CSS files wholesale. The result is tidier, but it's one large change, with more risk of breaking targets, focus states and layouts. Not chosen.

The map tint:

- **Recolour at runtime (chosen, the builder's recommendation, accepted with A).** After the style loads, and on every change of future, set paint properties on the positron layers from a palette for that future. No new files, and the switch is instant.
- **Three stored style JSON files.** Rejected: more files to maintain, and a full style reload on every switch.

## Design decisions

### Data: a short name and a tagline for each future

The user chose this over hiding descriptions on phones or accepting very tall bands. The full summaries (about 120 characters) don't fit in bands sized by likelihood on a phone, and the full titles don't fit in the split bar.

Each future in `manifest.json` gets two required fields, checked by the schema and so by `validate:data`:

| Future | `shortTitle` (12 characters at most) | `tagline` (60 characters at most) |
|---|---|---|
| AI Boom, Uneven Gains | AI Boom | Fast AI and strong growth, but jobs and wealth concentrate. |
| Fractured World | Fractured | Wars, energy shocks and rival blocs slow growth and AI. |
| Managed Transition | Managed | Steady AI, better-shared gains, fast-growing clean energy. |

- Each tagline only restates that future's existing `summary`. It adds no new claim.
- The full `summary` stays in the data. No screen shows it today. On wide screens, where the bands have room, the band shows the summary instead of the tagline.
- The limits go into the simulation-content skill, and the test data and fixtures get the new fields.

### Colours

Light mode (from the Almanac mock-up):

| Token | Value | Use |
|---|---|---|
| paper | `#f7f7fb` | page background |
| ink | `#1a1844` | text, primary buttons, dark chips |
| mute | `#57597f` | secondary text (6.3:1 on paper) |
| soft | `#dedfec` | rules, unfilled progress, quiet fills |
| future 1 | `#4246d8` | first future (AI Boom), indigo |
| future 2 | `#c7401f` | second future (Fractured World), signal orange |
| future 3 | `#0d7f69` | third future (Managed Transition), green |

White text on each future colour is at least 4.9:1.

**Future colours by position:** colours go to futures by their order in the manifest (first, second, third), not by id. The shell stays generic for other simulations. A simulation with more than three futures cycles the colours; none exists today.

**Dark mode:** the same roles on a deep indigo ground. The builder picks the exact values, within these limits: background near `#14132e` (not near-black grey), text near `#ecebf7`, and lighter future colours that keep AA against the background. White or ink text on the bands must also keep AA. Every pair is checked.

**The map stays light in dark mode**, as it does today, and is only tinted. That means three map palettes, not six. In story mode the big year then sits half on a light map and half on a dark page, so its dark-mode colour needs at least 3:1 against both.

**Mood dots on the map** look the same in every future and in both modes: feeling good = ink, feeling ok = a mid lavender grey, feeling low = a raspberry red (about `#b0245e`). Raspberry, not future 2's orange, so low mood stays visible on the orange-tinted map. Each dot gets a thin light ring so it stands out on any tint. The map key shows the same colours. This replaces today's cobalt, grey and red.

### Type

- Big Shoulders Display, weights 700–900: the app title, the big year, band titles and percentages, the numbers in figure tiles and charts' headline values.
- Public Sans, 400/600/700: all running text, buttons, labels.
- The numeric type sizes follow the mock-up: the big year about 150px in story mode on a phone, about 64px in the Explore year box. Desktop sizes are the builder's call, keeping the same hierarchy.

### Confidence chips

One shared chip replaces today's `.badge`: a small pill with a dot and the word. Projection has a filled dot, estimate a half-filled dot, speculative an empty ring. It is used everywhere a badge is today (`LikelihoodOdds`, `IndicatorChart`, the story's focus figures, Compare, Reality check, How this works). On a future-coloured band it is drawn in white.

### Entry screen

As in the mock-up:

- the title "Mankind 2040" large, then the description from the manifest;
- "Watch a future" with a chip for the likelihoods' confidence;
- three bands in future colours. Heights are proportional to likelihood, with a minimum height so the smallest band still holds its title and percentage. Each shows the title, the tagline (the full summary on wide screens) and the percentage. **Each band is a link that starts that future's story**, replacing today's two steps ("Watch a future" opens a list, then you pick);
- under the bands: "Explore freely" and "Your 2040", then the links (Compare futures, Reality check, How this works);
- "Why these likelihoods?" stays (today's shared-reasoning disclosure), placed under the bands.

The bands' order is the manifest's order.

### Story mode

- The map sits at the top, tinted in the story's future colour.
- The big year overlaps the map's lower edge in the future colour. The place ("Bucharest") is set beside or below it in text type. Screen readers still get "2026, Bucharest" once per scene, as today.
- The scene progress is a row of segments (done segments in the future colour).
- The caption, focus figures (big numeral, label, chip), read aloud switch with voice choice, and Previous / Play–Pause / Next all keep today's behaviour, in the mock-up's style.
- The end-of-story screen and its choices get the same styling.

### Lit-up sentence

- Read aloud already speaks one utterance per chunk: `sceneSpeech(scene)` returns the "2026, Bucharest." intro, then the narration split by `splitSentences`.
- The player tracks which chunk is speaking (from each utterance's start event), and the caption renders the narration as one element per sentence:
  - the speaking sentence is highlighted (a soft future-colour underlay, as in the Lamplight mock-up, adapted to the light Almanac page);
  - earlier sentences are dimmed (still AA contrast);
  - later ones look normal.
- While the intro chunk is speaking, nothing in the narration is lit. Optionally the year could pulse; that's the builder's call, and only without reduced motion.
- The highlight clears when speech ends, is paused, the scene changes, read aloud is turned off, or speech fails (the existing error and timeout paths).
- With read aloud off, the caption looks as it does today, with no dimming.
- Screen readers: the highlight is visual only. The live region and the text it announces stay as they are today.

### Explore

- The map is tinted in the selected future's colour. The level switch (World / Romania / Bucharest) stays where it is today, in the controls and not on the map, restyled.
- The **big year** is shown in a box above or beside the slider (Big Shoulders, about 64px on a phone, white on the future colour). **The slider stays** as the control: same input, keyboard and screen-reader behaviour. Play and the speeds stay.
- The **future switcher becomes one bar split by likelihood**: three segments with widths proportional to likelihood, each in its future colour, with the `shortTitle` and "40% likely". The selected one is marked by more than colour (e.g. a thick ink bar and its pressed state). It keeps today's semantics (a group of toggle buttons) and 44px targets. Very narrow segments may drop "likely" but keep the percentage.
- **Every indicator in the panel becomes a tile:** big numeral with its unit, label, confidence chip, today's rising/falling/steady arrow, and a plain comparison line with the starting value ("2026: 6.5%"), left out when the year is 2026. The chip is new here: today the list shows no confidence until you open the chart. Tapping a tile still opens its chart.
- Charts still show all three futures. Each line takes its own future's colour and keeps its dash pattern and marker shape, so colour is never the only cue.
- **Phone bottom sheet:** the first view (peek) holds Play, the big year box and the slider. Pulling the sheet up shows the split bar first, then the level switch, the speeds and the panel. The sheet keeps its peek/half/full behaviour, and the peek must leave most of the map visible.

### Compare, Reality check, Your 2040, How this works, home, errors

These get the new tokens, type and chips. Where Compare shows the three futures side by side, each future uses its colour. No layout changes beyond what the new type needs.

## Left to the builder

- Exact dark-mode values (within the limits above), desktop sizes and layouts, and spacing.
- How the tint palette maps onto each positron layer (the mock-up helper `docs/mockups/shared/map.js` has a working `recolour` to start from).
- Whether the band minimum height or the narrow split-bar segments need a different treatment at 320px wide.
- Order of work and how to split it into tasks, provided each step leaves the app working and `npm run check` green.

## Done when

- Every screen above is restyled in light and dark mode, at phone and desktop sizes, and matches the mock-up's character on the three mocked screens.
- The three futures have a short name and a tagline in the data, inside the limits.
- Bands start stories, the big year shows in story mode and Explore, the split bar switches futures, the map tint follows the future, and the lit-up sentence follows the voice.
- All contrast pairs pass AA. The e2e checks pass at both sizes, with new checks for: a band starting its story, the split bar switching the future (and the tint changing), and the lit-up sentence following speech (with a mocked speechSynthesis, as the existing read-aloud tests do).
- `npm run check` passes.
