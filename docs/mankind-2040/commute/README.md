# Trip to work from six neighbourhoods

How the six `commute.*` numbers in `../life-numbers/places.json` were calculated: minutes one way, compared with the city average. No survey by neighbourhood was found, so this is an estimate. Run on 29 December 2026.

## Data
| What | Where | Date | Licence |
|---|---|---|---|
| Timetable of all public transport, metro included | TPBI, `https://gtfs.tpbi.ro/regional/BUCHAREST-REGION.zip`. Read from Mobility Database's copy, feed mdb-2098: `https://storage.googleapis.com/storage/v1/b/mdb-latest/o/ro-bucuresti-asociatia-de-dezvoltare-intercomunitara-pentru-transport-public-bucuresti-ilfov-tpbi-gtfs-2098.zip?alt=media` | valid 17 May to 15 August 2026 | No licence found in the feed or its catalogue entry, so no timetable data is stored here |
| Buildings, land use, shops, schools, clinics, offices, sector borders | OpenFreeMap tiles, `https://tiles.openfreemap.org/planet` | map version 20261227_080001 | OpenStreetMap data, ODbL: © OpenStreetMap contributors |
| People by sector (2021), staff of firms by sector (accounts 2025), office districts (first half of 2025), trip shares (2015), speeds (2025, 2026), the 37 minutes (2026) | sources named in `../life-numbers/places.json`; read in search extracts | as given | figures only |

The timetable copy had SHA-256 `3b8c91feebc32b38b2774eec6da4db243f2893c6ba233db2fef486d2e2ea0dc8`. Both addresses serve the newest version, so a later run will differ a little.

## Repeat it
From the top of the repository, after `npm install`. Needs Node, g++, and Python with numpy and pandas. `W` is an empty folder outside the repository (about 50 MB). About two minutes.
```sh
curl -L -o "$W/tpbi.zip" "<address of the copy above>"
node docs/mankind-2040/commute/1-map.mjs "$W"
python3 docs/mankind-2040/commute/2-prepare.py "$W"
g++ -O2 -o "$W/trips" docs/mankind-2040/commute/3-trips.cpp
"$W/trips" "$W" 1.0 90 trips-10.bin
"$W/trips" "$W" 1.2 90 trips-12.bin
"$W/trips" "$W" 1.35 150 trips-135.bin
python3 docs/mankind-2040/commute/4-compare.py "$W"
```
The last step prints the tables below and stops with an error if `places.json` says something else.

## Steps
1. Homes: floor area of flats and houses in 500 m squares, scaled to the people in each sector. A neighbourhood is the homes within 1.2 km of OpenStreetMap's point for its name (Berceni: two points, Berceni and Apărătorii Patriei).
2. Jobs: the average of three views, each adding up to 100%.
3. Minutes from every home square to every job square, by public transport or on foot, and by car.
4. The two are mixed by their share of trips. Near jobs count more: weight × exp(−b × minutes), with b set so that the city comes to 37 minutes.
5. Neighbourhood minus city.

## Assumptions
| What | Value | Basis |
|---|---|---|
| Jobs, view 1: staff of firms by sector | 32.1, 23.0, 13.3, 8.9, 7.8, 15.0% (Sectors 1 to 6); inside a sector half by view 3, half by floor area on business land (industry × 0.4) | published totals, too high in 1 and 2 because of head offices; the spread inside a sector is a guess |
| Jobs, view 2: office districts, thousand m² | Center-West 638 (637 used), Floreasca 589, Center 452; the remaining 1,752 split evenly over Pipera, Victoriei, Expoziției, Băneasa and Timpuri Noi; each spread over about 500 m | first three published, the rest a guess |
| Jobs, view 3: places on the map | town hall 6, college 5, office 4, hospital or clinic 4, school 3, hotel 2, bank 2, food shop 2, other shops and services 1 | guess |
| Weight of the three views | one third each | guess |
| Trip shares | 60% public transport, foot or bicycle; 40% car or taxi | 2015 |
| Leaving home | every 5 minutes from 7:30 to 8:25; waiting is whatever the timetable gives, none added | choice |
| Walking | 4.5 km/h, 25% longer than the straight line; up to 1.2 km to or from a stop, 400 m between stops; the whole way when quicker | guess |
| Metro platform | 90 seconds in, 90 out; 30 seconds to change vehicle | guess |
| Rides on the street | 20% longer than the timetable | measured 12.3 km/h at rush hour, against about 14 in a straight line in the timetable |
| Car | 4.28 minutes per km (10 km in 43 minutes), the same everywhere | TomTom, rush hour |
| Road detour, parking | 1.35 × the straight line; 5 minutes | guess |
| Homes | houses: 0.8 of the ground area; blocks (10 m or higher): ground area × height / 3.66 m | guess |

## Results
| | public transport or foot | car | together | against city | in `places.json` (low, middle, high) |
|---|---|---|---|---|---|
| City | 38.4 | 34.9 | 37.0 | | |
| Aviației | 33.0 | 28.5 | 31.2 | −5.8 | −13, −6, +1 |
| Obor | 34.1 | 28.4 | 31.8 | −5.2 | −9, −5, −3 |
| Titan | 39.4 | 37.7 | 38.7 | +1.7 | −1, +2, +6 |
| Berceni | 38.9 | 43.1 | 40.6 | +3.6 | +1, +4, +8 |
| Rahova | 46.6 | 34.1 | 41.6 | +4.6 | +1, +5, +8 |
| Drumul Taberei | 41.4 | 37.9 | 40.0 | +3.0 | +1, +3, +6 |

Variants, minutes against the city:

| | Aviației | Obor | Titan | Berceni | Rahova | Drumul Taberei |
|---|---|---|---|---|---|---|
| jobs: view 1, staff | −4.8 | −5.0 | +0.3 | +3.3 | +3.8 | +2.3 |
| jobs: view 2, offices | −12.1 | −4.9 | +5.6 | +6.2 | +6.4 | +3.6 |
| jobs: view 3, places | +1.0 | −5.5 | −0.1 | +1.7 | +3.5 | +2.9 |
| **as used** | −5.8 | −5.2 | +1.7 | +3.6 | +4.6 | +3.0 |
| rides on the street: as in the timetable | −5.6 | −5.5 | +2.1 | +3.9 | +3.7 | +3.0 |
| rides: 35% longer, 150 seconds to the platform | −6.2 | −4.9 | +1.6 | +3.5 | +4.9 | +2.9 |
| by car: 20% | −5.6 | −4.7 | +1.4 | +2.3 | +6.0 | +2.9 |
| by car: 60% | −6.0 | −5.8 | +2.1 | +5.0 | +3.1 | +3.2 |
| every job equally likely | −5.5 | −6.8 | +2.5 | +4.4 | +5.0 | +4.0 |
| 72 versions: lowest | −13.9 | −8.8 | −0.5 | +0.6 | +0.8 | +1.8 |
| 72 versions: 10% are below | −12.6 | −7.5 | +0.2 | +1.7 | +2.3 | +2.4 |
| 72 versions: middle | −5.1 | −5.9 | +1.6 | +3.8 | +4.3 | +3.8 |
| 72 versions: 90% are below | +1.0 | −4.8 | +6.0 | +6.7 | +7.3 | +4.1 |
| 72 versions: highest | +1.2 | −3.0 | +6.5 | +9.8 | +10.0 | +4.7 |

Low and high start from the middle 80% of 72 versions: three speeds (timetable; 20% longer; 35% longer with 150 seconds to the platform) × four job views × 20, 40 or 60% by car × near jobs preferred or every job equally likely. They are then widened by hand, by up to two minutes, for what no version covers.

## Weak points
- Where the jobs are matters most, above all for Aviației.
- One car speed for the whole city is too simple, and the trip shares are eleven years old.
- The survey's 37 minutes covers Ilfov too; the calculation covers Bucharest only.
