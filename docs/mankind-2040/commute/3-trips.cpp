// Step 3. Door-to-door minutes by public transport or on foot, from every home square to every job square.
//   g++ -O2 -o <work folder>/trips docs/mankind-2040/commute/3-trips.cpp
//   <work folder>/trips <work folder> <longer rides on the street, e.g. 1.2> <seconds to or from a metro platform> <file to write>
// Average over leaving home at 7:30, 7:35 ... 8:25, so waiting is in it. Rides are read in order of departure (connection scan).
#include <algorithm>
#include <array>
#include <climits>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>
#include <vector>
using namespace std;
struct Ride { int trip, metro, a, b, dep, arr; };
const double SPEED = 4.5 / 3.6 / 1.25;                                   // metres a second in a straight line: 4.5 km/h, 25% detour
const int TO_STOP = 1200, CHANGE = 400, BOARD = 30, LIMIT = 9000;        // metres, metres, seconds, seconds
int walk(double metres) { return int(metres / SPEED); }

int main(int argc, char** argv) {
  if (argc < 5) return 1;
  const string W = argv[1];
  const double longer = atof(argv[2]), platform = atof(argv[3]);
  vector<double> X, Y; vector<int> M, U;
  { ifstream f(W + "/stops.txt"); double x, y; int m, u; while (f >> x >> y >> m >> u) { X.push_back(x); Y.push_back(y); M.push_back(m); U.push_back(u); } }
  const int n = X.size();
  vector<Ride> R; int trips = 0;
  { ifstream f(W + "/rides.txt"); Ride r; while (f >> r.trip >> r.metro >> r.a >> r.b >> r.dep >> r.arr) { R.push_back(r); trips = max(trips, r.trip + 1); } }
  vector<int> start(trips, INT_MAX);                                     // rides on the street take longer than the timetable says
  for (auto& r : R) start[r.trip] = min(start[r.trip], r.dep);
  for (auto& r : R) if (!r.metro) { r.dep = start[r.trip] + (r.dep - start[r.trip]) * longer; r.arr = start[r.trip] + (r.arr - start[r.trip]) * longer; }
  stable_sort(R.begin(), R.end(), [](const Ride& p, const Ride& q) { return p.dep < q.dep || (p.dep == q.dep && p.arr < q.arr); });
  auto dist = [&](int s, double x, double y) { return hypot(X[s] - x, Y[s] - y); };
  vector<vector<pair<int, int>>> change(n);
  for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) if (U[i] && U[j] && i != j && dist(i, X[j], Y[j]) <= CHANGE) change[i].push_back({j, walk(dist(i, X[j], Y[j]))});
  auto points = [&](string name) { vector<array<double, 2>> p; ifstream f(W + name); double x, y; while (f >> x >> y) p.push_back({x, y}); return p; };
  const auto from = points("/from.txt"), to = points("/to.txt");
  vector<vector<pair<int, double>>> last(to.size());
  for (size_t d = 0; d < to.size(); d++) for (int s = 0; s < n; s++) if (U[s] && dist(s, to[d][0], to[d][1]) <= TO_STOP) last[d].push_back({s, dist(s, to[d][0], to[d][1]) / SPEED + (M[s] ? platform : 0)});
  FILE* out = fopen((W + "/" + argv[4]).c_str(), "wb");
  for (auto& h : from) {
    vector<double> sum(to.size(), 0); int times = 0;
    for (int t = 27000; t < 30600; t += 300, times++) {
      vector<int> ready(n, INT_MAX), arrived(n, INT_MAX); vector<char> on(trips, 0);
      for (int s = 0; s < n; s++) if (U[s] && dist(s, h[0], h[1]) <= TO_STOP) ready[s] = t + dist(s, h[0], h[1]) / SPEED + (M[s] ? platform : 0);
      for (auto& r : R) {
        if (r.dep < t) continue;
        if (r.dep > t + LIMIT) break;
        if (!on[r.trip] && ready[r.a] > r.dep) continue;
        on[r.trip] = 1;
        if (r.arr >= arrived[r.b]) continue;
        arrived[r.b] = r.arr; ready[r.b] = min(ready[r.b], r.arr + BOARD);
        for (auto& c : change[r.b]) ready[c.first] = min(ready[c.first], int(r.arr + c.second + BOARD + (M[c.first] != M[r.b] ? platform : 0)));
      }
      for (size_t d = 0; d < to.size(); d++) {
        double best = hypot(h[0] - to[d][0], h[1] - to[d][1]) / SPEED;     // on foot all the way
        for (auto& l : last[d]) if (arrived[l.first] < INT_MAX) best = min(best, arrived[l.first] - t + l.second);
        sum[d] += min(best, double(LIMIT));
      }
    }
    for (auto& s : sum) { float minutes = s / times / 60; fwrite(&minutes, 4, 1, out); }
  }
  fclose(out);
}
