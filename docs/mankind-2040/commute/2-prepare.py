"""Step 2. Turns the map and the timetable into homes, jobs, stops and rides.
  python3 docs/mankind-2040/commute/2-prepare.py <work folder>     (needs numpy and pandas)
Reads osm.json (step 1) and tpbi.zip (the timetable) in the work folder; writes the small text files steps 3 and 4 read."""
import json, math, sys, zipfile
from collections import defaultdict, deque
import numpy as np
import pandas as pd

W = sys.argv[1]
LAT0, LON0 = 44.43, 26.10                                  # origin of the metres used everywhere
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111132
xy = lambda lon, lat: ((lon - LON0) * KX, (lat - LAT0) * KY)
osm = json.load(open(f'{W}/osm.json'))

# --- figures and choices (see README.md) ---
PEOPLE = {1: 217367, 2: 291557, 3: 374737, 4: 268018, 5: 240288, 6: 324994}   # census 2021
STAFF = {1: 314743, 2: 225425, 3: 130143, 4: 87435, 5: 76349, 6: 147036}      # firms, accounts for 2025
CENTRES = {'aviatiei': [(26.09712, 44.48267)], 'obor': [(26.12904, 44.44995)], 'titan': [(26.16292, 44.42463)],
           'berceni': [(26.118, 44.3887), (26.13684, 44.37682)], 'rahova': [(26.06324, 44.40647)],
           'drumul-taberei': [(26.02838, 44.41981)]}       # OpenStreetMap's points for these names
RADIUS = 1200                                              # metres: homes that count as the neighbourhood
CELL, FINE = 500, 250                                      # metres: squares for the city, for the neighbourhoods
JOB_PLACES = set('office town_hall hospital college school bank shop grocery clothing_store restaurant cafe fast_food pharmacy '
                 'post car lodging dentist doctors museum theatre library bakery hairdresser fire_station police fuel'.split())
WEIGHT = {'office': 4, 'town_hall': 6, 'hospital': 4, 'college': 5, 'school': 3, 'lodging': 2, 'bank': 2, 'grocery': 2}  # others 1

# --- sectors: the areas between the sector borders, on a 25 m grid ---
R, X0, Y0, NX, NY = 25, -12000, -13000, 960, 1040
at = lambda x, y: (int((y - Y0) / R), int((x - X0) / R))
ok = lambda j, i: 0 <= j < NY and 0 <= i < NX
wall = np.zeros((NY, NX), bool)
for level, line in osm['bound']:
    if str(level) not in ('4', '8', '9'):
        continue
    p = [xy(*q) for q in line]
    for a, b in zip(p, p[1:]):
        n = int(math.hypot(b[0] - a[0], b[1] - a[1]) / 8) + 1
        for k in range(n + 1):
            j, i = at(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
            if ok(j, i):
                wall[j, i] = True
sector_of = np.zeros((NY, NX), int)
for s, p in {1: (26.075, 44.470), 2: (26.135, 44.460), 3: (26.16292, 44.42463), 4: (26.118, 44.3887), 5: (26.06324, 44.40647), 6: (26.02838, 44.41981)}.items():
    q = deque([at(*xy(*p))])                               # a point surely inside the sector, then everything up to the borders
    sector_of[q[0]] = s
    while q:
        j, i = q.popleft()
        for c in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
            if ok(*c) and not wall[c] and not sector_of[c]:
                sector_of[c] = s
                q.append(c)
print('km2 by sector', {s: round(float((sector_of == s).sum() * R * R / 1e6), 1) for s in PEOPLE})


def sector(x, y):
    j, i = at(x, y)
    if not ok(j, i):
        return 0
    if wall[j, i]:                                         # on a border: the nearest sector
        for d in range(1, 4):
            for a in range(-d, d + 1):
                for b in range(-d, d + 1):
                    if ok(j + a, i + b) and sector_of[j + a, i + b]:
                        return sector_of[j + a, i + b]
    return sector_of[j, i]


# --- land use on the same grid: business land holds jobs, homes stand on the rest ---
LAND = {'industrial': 1, 'commercial': 2, 'retail': 2, 'hospital': 2, 'school': 3, 'university': 3, 'college': 3, 'kindergarten': 3, 'railway': 3, 'military': 3}
land = np.zeros((NY, NX), int)
for kind, ring in osm['land']:
    if kind not in LAND or len(ring) < 4:
        continue
    p = np.array([xy(*q) for q in ring])
    for j in range(max(0, int((p[:, 1].min() - Y0) / R)), min(NY, int((p[:, 1].max() - Y0) / R) + 1)):
        y = Y0 + (j + .5) * R
        cut = sorted(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in zip(p, np.roll(p, -1, 0)) if (a[1] > y) != (b[1] > y))
        for s, e in zip(cut[::2], cut[1::2]):
            land[j, max(0, int((s - X0) / R + .5)):max(0, min(NX, int((e - X0) / R + .5)))] = LAND[kind]

# --- homes and jobs per square ---
square = lambda x, y: (int((x - X0) // CELL), int((y - Y0) // CELL))
homes, floors, places, dwellings = defaultdict(float), defaultdict(float), defaultdict(float), []
for lon, lat, area, height in osm['b']:
    x, y = xy(lon, lat)
    s, area = sector(x, y), abs(area)
    if not s or area < 30:
        continue
    floor, use = area * max(1, height / 3.66), land[at(x, y)]
    if use in (1, 2):
        floors[(s,) + square(x, y)] += floor * (0.4 if use == 1 else 1)       # industry: fewer people per square metre
    elif use == 0 and (height >= 10 or area < 400):                           # blocks of flats, and houses
        f = floor if height >= 10 else area * 0.8
        homes[(s,) + square(x, y)] += f
        dwellings.append((x, y, f))
for lon, lat, kind in osm['poi']:
    x, y = xy(lon, lat)
    if kind in JOB_PLACES and sector(x, y):
        places[(sector(x, y),) + square(x, y)] += WEIGHT.get(kind, 1)


def scaled(d, total):                                      # keeps the pattern inside a sector, sets the sector's total
    whole = {s: sum(v for k, v in d.items() if k[0] == s) for s in total}
    return {k: v / whole[k[0]] * total[k[0]] for k, v in d.items()}


H, P, F, A = scaled(homes, PEOPLE), scaled(places, STAFF), scaled(floors, STAFF), sum(places.values())
rows = [(X0 + (k[1] + .5) * CELL, Y0 + (k[2] + .5) * CELL, H.get(k, 0), P.get(k, 0) + F.get(k, 0), places.get(k, 0) / A) for k in sorted(set(H) | set(P) | set(F))]
Z = pd.DataFrame(rows, columns=['x', 'y', 'people', 'staff', 'places']).groupby(['x', 'y'], as_index=False).sum()
Z.to_csv(f'{W}/zones.csv', index=False)
rows = []
for name, centres in CENTRES.items():
    d = defaultdict(float)
    for x, y, f in dwellings:
        if any(math.hypot(x - xy(*c)[0], y - xy(*c)[1]) <= RADIUS for c in centres):
            d[(x // FINE, y // FINE)] += f
    rows += [(name, (i + .5) * FINE, (j + .5) * FINE, v / sum(d.values())) for (i, j), v in d.items()]
B = pd.DataFrame(rows, columns=['name', 'x', 'y', 'share'])
B.to_csv(f'{W}/neighbourhoods.csv', index=False)
pd.concat([Z[Z.people > 0][['x', 'y']], B[['x', 'y']]]).to_csv(f'{W}/from.txt', sep=' ', header=False, index=False)
Z[['x', 'y']].to_csv(f'{W}/to.txt', sep=' ', header=False, index=False)

# --- timetable: every ride between two stops on a weekday, 6:00 to 12:00 ---
feed = zipfile.ZipFile(f'{W}/tpbi.zip')
table = lambda name: pd.read_csv(feed.open(name), dtype=str, encoding='utf-8-sig')
days = table('calendar.txt')
weekday = set(days[(days[['monday', 'tuesday', 'wednesday', 'thursday', 'friday']] == '1').all(axis=1)].service_id)
trips = table('trips.txt')
trips = trips[trips.service_id.isin(weekday)].merge(table('routes.txt')[['route_id', 'agency_id']], on='route_id')
metro = set(trips[trips.agency_id == '2'].trip_id)         # agency 2 is Metrorex
t = table('stop_times.txt')
t = t[t.trip_id.isin(set(trips.trip_id))].copy()
seconds = lambda v: np.nan if not isinstance(v, str) else sum(int(q) * m for q, m in zip(v.split(':'), (3600, 60, 1)))
t['arr'], t['dep'], t['n'] = t.arrival_time.map(seconds), t.departure_time.map(seconds), t.stop_sequence.astype(int)
t = t.sort_values(['trip_id', 'n']).reset_index(drop=True)
stops = table('stops.txt')
X, Y = map(np.array, zip(*[xy(float(a), float(b)) for a, b in zip(stops.stop_lon, stops.stop_lat)]))
t['s'] = t.stop_id.map({s: i for i, s in enumerate(stops.stop_id)})
# some stops have no time: it is set in proportion to the distance between the timed stops around them
step = np.hypot(np.diff(X[t.s], prepend=0), np.diff(Y[t.s], prepend=0))
step[(t.trip_id != t.trip_id.shift()).values] = 0
way = np.cumsum(step) + np.arange(len(t)) * 1e-3
for col in ('arr', 'dep'):
    v = t[col].values.astype(float)
    t[col] = np.round(np.interp(way, way[~np.isnan(v)], v[~np.isnan(v)])).astype(int)
t['metro'], t['trip'] = t.trip_id.isin(metro).astype(int), pd.factorize(t.trip_id)[0]
nxt = t.shift(-1)
same = nxt.trip_id == t.trip_id
rides = pd.DataFrame(dict(trip=t.trip, metro=t.metro, a=t.s, b=nxt.s, dep=t.dep, arr=nxt.arr))[same].astype(int)
rides[(rides.dep >= 6 * 3600) & (rides.dep < 12 * 3600)].to_csv(f'{W}/rides.txt', index=False, header=False, sep=' ')
flag = lambda ids: np.isin(np.arange(len(stops)), ids).astype(int)
pd.DataFrame(dict(x=X, y=Y, metro=flag(t[t.metro == 1].s.unique()), used=flag(t.s.unique()))).to_csv(f'{W}/stops.txt', index=False, header=False, sep=' ')
print(len(Z), 'squares,', len(B), 'neighbourhood squares,', len(rides), 'rides a weekday')
