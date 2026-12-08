# Design mock-ups (8 Dec 2026)

Three directions for the whole app's look. Each one shows the same three phone screens (entry, story mode, Explore) at 390×844, with real Mankind 2040 content: AI Boom, Raluca in Bucharest in 2026, and Romania in 2034. Nothing in the app has changed yet.

| Direction | The idea | Board |
|---|---|---|
| 1. Atlas | The map is the page. The interface looks like an atlas: a title cartouche, a legend, a scale bar for time. Solid, dashed and dotted lines show how sure each number is. Fonts: Alegreya and Alegreya Sans. | [shots/1-atlas.png](shots/1-atlas.png) |
| 2. Almanac | The year is the headline, and how big each future is drawn shows how likely it is (bands, split bar). Each future has its own colour, and the map is tinted in it. Fonts: Big Shoulders Display and Public Sans. | [shots/2-almanac.png](shots/2-almanac.png) |
| 3. Lamplight | People come first, and it's made for reading aloud. A dusk palette, large serif story text, and the sentence being read is lit up. The map is a round window. Figures are written as plain sentences. Fonts: Literata and Instrument Sans. | [shots/3-lamplight.png](shots/3-lamplight.png) |

The maps are real OpenFreeMap tiles, recoloured for each direction. The crowd dots and names are placed for illustration only.

To re-shoot: serve the repo root (`python3 -m http.server 8765`), open `http://localhost:8765/docs/mockups/1-atlas.html`, wait for the maps to draw, then screenshot `.board`.
