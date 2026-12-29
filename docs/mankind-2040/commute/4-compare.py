"""Step 4. The six neighbourhoods against the city, the 72 versions behind the ranges, and a check against places.json.
  python3 docs/mankind-2040/commute/4-compare.py <work folder>     (needs numpy and pandas)"""
import itertools, json, math, sys
from pathlib import Path
import numpy as np
import pandas as pd

W = sys.argv[1]
pd.set_option('display.width', 200, 'display.max_columns', None)
SURVEY = 37                                                # minutes one way, the city average in the app's data
CAR_SHARE, CAR_MIN_PER_KM, DETOUR, PARKING = .4, 4.28, 1.35, 5
# large office districts: thousand m2, lon, lat. The first three are published; the rest of 3,430 is split evenly over five others.
OFFICES = [(637, 26.052, 44.443), (589, 26.105, 44.474), (452, 26.100, 44.436)] + [((3430 - 637 - 589 - 452) / 5, *p) for p in
           [(26.118, 44.4835), (26.0865, 44.452), (26.070, 44.474), (26.080, 44.503), (26.115, 44.420)]]
OFFICE_SPREAD = 500                                        # metres
NAMES = ['aviatiei', 'obor', 'titan', 'berceni', 'rahova', 'drumul-taberei']

Z, B = pd.read_csv(f'{W}/zones.csv'), pd.read_csv(f'{W}/neighbourhoods.csv')
H = Z[Z.people > 0]
city, n = H.people.values / H.people.sum(), len(H)
to, start = Z[['x', 'y']].values, np.vstack([H[['x', 'y']], B[['x', 'y']]])
km = np.hypot(start[:, None, 0] - to[None, :, 0], start[:, None, 1] - to[None, :, 1]) / 1000
load = lambda f: np.fromfile(f'{W}/{f}', dtype=np.float32).reshape(len(start), len(to)).astype(float)
share = lambda v: v / v.sum()

offices = np.zeros(len(to))
for size, lon, lat in OFFICES:
    x, y = (lon - 26.10) * 111320 * math.cos(math.radians(44.43)), (lat - 44.43) * 111132
    offices += size * share(np.exp(-(np.hypot(to[:, 0] - x, to[:, 1] - y) / OFFICE_SPREAD) ** 2))
JOBS = {'staff': share(Z.staff.values), 'offices': share(offices), 'places': share(Z.places.values)}
JOBS['all three'] = share(sum(JOBS.values()))


def run(public, jobs, car_share=CAR_SHARE, survey=True):
    """Rows: city and the six. Columns: minutes together, public transport or on foot, by car, km in a straight line."""
    car = km * DETOUR * CAR_MIN_PER_KM + PARKING
    both = (1 - car_share) * public + car_share * car

    def mean(b, v):                                        # near jobs count more: weight x exp(-b x minutes)
        w = jobs * np.exp(-b * both)
        return (w * v).sum(1) / w.sum(1)

    lo, hi = 0, .5
    for _ in range(50 if survey else 0):                   # b is set so that the city comes to the survey's 37 minutes
        b = (lo + hi) / 2
        lo, hi = (b, hi) if city @ mean(b, both)[:n] > SURVEY else (lo, b)
    cols = [mean(lo, v) for v in (both, public, car, km)]
    rows = {'city': [city @ c[:n] for c in cols]}
    for p in NAMES:
        i = np.where(B.name == p)[0]
        rows[p] = [B.share.values[i] @ c[n + i] for c in cols]
    return pd.DataFrame(rows, index=['together', 'public or foot', 'car', 'km']).T


gap = lambda r: (r.together - r.together['city'])[NAMES]
PUBLIC = {'timetable': load('trips-10.bin'), '20% longer': load('trips-12.bin'), '35% longer': load('trips-135.bin')}
base = run(PUBLIC['20% longer'], JOBS['all three'])
base['against city'] = base.together - base.together['city']
print('Middle values\n', base.round(1), '\n')
one = {f'jobs: {j}': gap(run(PUBLIC['20% longer'], w)) for j, w in JOBS.items()}
one |= {f'rides: {k}': gap(run(p, JOBS['all three'])) for k, p in PUBLIC.items() if k != '20% longer'}
one |= {f'by car: {c:.0%}': gap(run(PUBLIC['20% longer'], JOBS['all three'], c)) for c in (.2, .6)}
one['every job equally likely'] = gap(run(PUBLIC['20% longer'], JOBS['all three'], survey=False))
print('One thing changed\n', pd.DataFrame(one).T.round(1), '\n')
every = pd.DataFrame([gap(run(p, j, c, s)) for p, j, c, s in itertools.product(PUBLIC.values(), JOBS.values(), (.2, .4, .6), (True, False))])
q = every.quantile([0, .1, .5, .9, 1])
print(len(every), 'versions, share of versions below\n', q.round(1), '\n')

numbers = {x['id']: x for x in json.loads((Path(__file__).parent.parent / 'life-numbers' / 'places.json').read_text())['numbers']}
wrong = 0
for p in NAMES:
    x = numbers[f'commute.{p}']
    good = x['mid'] == round(gap(base)[p]) and x['low'] <= round(q.loc[.1, p]) and x['high'] >= round(q.loc[.9, p]) and f"= {base.together[p]:.1f}, against" in x['note']
    wrong += not good
    print(f"{p:15} places.json {x['low']:+} {x['mid']:+} {x['high']:+}   {'as calculated' if good else 'DIFFERENT'}")
sys.exit(1 if wrong else 0)
