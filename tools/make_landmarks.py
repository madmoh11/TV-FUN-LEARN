"""Builds app/src/main/assets/fly/landmarks.json: simple models of Jordan's landmarks for the flight simulator.

Each landmark is a list of prisms (an outline raised between two heights, in one colour), in metres east and north of its own
point, standing on the ground height read from the terrain tiles the simulator draws. Outlines and places come from Overpass
exports of OpenStreetMap (ODbL): any number of files with `out tags geom`.

  python3 tools/make_landmarks.py export1.json [export2.json ...]
"""
import io, json, math, sys, urllib.request
from PIL import Image

Z = 13; tiles = {}
def ground(lat, lon):
    n = 2 ** Z; fx = (lon + 180) / 360 * n; fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n; k = (int(fx), int(fy))
    if k not in tiles:
        req = urllib.request.Request('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % (Z, k[0], k[1]), headers={'User-Agent': 'map-data-fetch/1.0'})
        tiles[k] = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert('RGB')
    r, g, b = tiles[k].getpixel((min(255, int((fx - k[0]) * 256)), min(255, int((fy - k[1]) * 256)))); return r * 256 + g + b / 256 - 32768

ways = {}
for f in sys.argv[1:]:
    for e in json.load(open(f))['elements']:
        t = e.get('tags', {}); nm = t.get('name:en') or t.get('name')
        if e['type'] == 'way' and e.get('geometry'): ways.setdefault(nm, []).append([(p['lat'], p['lon']) for p in e['geometry']]); ways[e['id']] = [(p['lat'], p['lon']) for p in e['geometry']]
        if e['type'] == 'node' and t.get('man_made') == 'flagpole': ways.setdefault('flagpoles', []).append((e['lat'], e['lon']))

STONE, PINK, PALE, DARK, STEEL = [0.74, 0.68, 0.55], [0.80, 0.52, 0.38], [0.84, 0.80, 0.70], [0.42, 0.40, 0.36], [0.78, 0.79, 0.80]
out = []
class Mark:
    def __init__(self, name, lat, lon):
        self.n, self.lat, self.lon, self.pr, self.g = name, lat, lon, [], [ground(lat, lon)]
    def xy(self, la, lo): self.g.append(ground(la, lo)); return ((lo - self.lon) * 111320 * math.cos(math.radians(self.lat)), (la - self.lat) * 110574)
    def ll(self, pts): return [self.xy(a, b) for a, b in pts]
    def prism(self, col, z0, z1, pts):
        if len(pts) > 1 and pts[0] == pts[-1]: pts = pts[:-1]
        self.pr.append([col[0], col[1], col[2], round(z0, 1), round(z1, 1), [round(v, 1) for p in pts for v in p]])
    def box(self, col, cx, cy, w, d, z0, z1, rot=0.0):
        c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        self.prism(col, z0, z1, [(cx + x * c - y * s, cy + x * s + y * c) for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
    def round(self, col, cx, cy, r, z0, z1, seg=10): self.prism(col, z0, z1, [(cx + r * math.cos(2 * math.pi * k / seg), cy + r * math.sin(2 * math.pi * k / seg)) for k in range(seg)])
    def column(self, col, cx, cy, h, r=0.75, z0=0.0): self.box(col, cx, cy, r * 2, r * 2, z0, z0 + h)
    def sector(self, col, r0, r1, a0, a1, z0, z1, cx=0.0, cy=0.0, seg=14):
        arc = lambda r, rev: [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / seg)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / seg))) for k in (range(seg, -1, -1) if rev else range(seg + 1))]
        self.prism(col, z0, z1, arc(r1, False) + arc(r0, True))
    def dome(self, col, cx, cy, r, z0, squash=1.0, n=5):
        for k in range(n): a0, a1 = math.pi / 2 * k / n, math.pi / 2 * (k + 1) / n; self.round(col, cx, cy, r * math.cos((a0 + a1) / 2), z0 + r * squash * math.sin(a0), z0 + r * squash * math.sin(a1), 12)
    def done(self, sink=1.5, flag=None):
        d = {'n': self.n, 'lat': round(self.lat, 6), 'lon': round(self.lon, 6), 'e': round(min(self.g) - sink, 1), 'pr': self.pr}
        if flag: d['flag'] = flag
        out.append(d); return d
def centre(pts): return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
def along(pts, step):
    """Points every `step` metres along a line of (x, y), each with the line's direction there."""
    res = []; carry = 0.0
    for a, b in zip(pts, pts[1:]):
        l = math.hypot(b[0] - a[0], b[1] - a[1]); d = carry
        while d < l: t = d / l; res.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l)); d += step
        carry = d - l
    return res

# Amman's Roman theatre: three tiers of seats cut into the hill to the south, and the stage wall across the north
w = ways['Roman Theater'][0]; la, lo = centre(w); m = Mark('theatre', la, lo)
for r0, r1, h in ((16, 28, 6), (28, 40, 13), (40, 52, 21)): m.sector(STONE, r0, r1, 185, 355, 0, h)
m.box(PALE, 0, 9, 70, 7, 0, 10); m.done()
# the Citadel: the Temple of Hercules' standing columns, and the domed Umayyad hall
w = ways['Temple of Hercules'][0]; la, lo = centre(w); m = Mark('hercules', la, lo); m.prism(STONE, 0, 2.5, m.ll(w))
for k in range(6): m.column(PALE, -12 + k * 4.5, -14, 10.5, 0.9, 2.5)
m.box(PALE, -7.5, -14, 12, 2.2, 13, 14.6); m.done()
w = ways['Umayyad Audience Hall and Throne Chamber'][0]; la, lo = centre(w); m = Mark('umayyad', la, lo); m.box(STONE, 0, 0, 25, 25, 0, 10); m.dome(DARK, 0, 0, 8.5, 10, 0.85); m.done()
# Abdoun Bridge: its two decks along the road's own line, and three tall masts
b1, b2 = ways[137902905], ways[137902908]
if math.hypot(b1[0][0] - b2[0][0], b1[0][1] - b2[0][1]) > math.hypot(b1[0][0] - b2[-1][0], b1[0][1] - b2[-1][1]): b2 = b2[::-1]          # the two carriageways are drawn in opposite directions
la, lo = centre(b1 + b2); m = Mark('abdoun', la, lo)
ends = max(ground(*b1[0]), ground(*b1[-1])); base = min(ground(a, b) for a, b in b1 + b2) - 1.5; deck = max(ends - base, 45.0)          # the real deck stands some 45 m over the wadi; coarse terrain data shows less of the valley
for b in (b1, b2):
    p = m.ll(b); left = []; right = []
    for i, (x, y) in enumerate(p):
        a, c = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; dx, dy = c[0] - a[0], c[1] - a[1]; l = math.hypot(dx, dy) or 1; left.append((x - dy / l * 5.5, y + dx / l * 5.5)); right.append((x + dy / l * 5.5, y - dx / l * 5.5))
    m.prism([0.62, 0.63, 0.65], deck - 2.5, deck, left + right[::-1])
mid = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(m.ll(b1), m.ll(b2))]
for x, y, dx, dy in along(mid, 95)[1:4]: m.box(PALE, x, y, 4.5, 4.5, 0, deck + 42); m.box(PALE, x, y, 13, 3, deck + 42, deck + 46)
m.g = [base + 1.5]; d = m.done(); d['deck'] = [round(deck - 2.5, 1), round(deck, 1)]; d['line'] = [[round((a[0] + b[0]) / 2, 6), round((a[1] + b[1]) / 2, 6)] for a, b in zip(b1, b2)]          # where the deck runs and how high, for flying under it
# Jerash: the oval plaza ringed with columns, the long colonnaded street, Hadrian's arch, and two temples
w = ways['Oval Forum'][0]; la, lo = centre(w); m = Mark('jerash', la, lo); ring = m.ll(w)
for x, y, dx, dy in along(ring + ring[:1], 4.6): m.column(PALE, x, y, 7.6, 0.55)
for cw in [x for x in ways['The Cardo'] if len(x) >= 3]:
    for x, y, dx, dy in along(m.ll(cw), 8.5): m.column(PALE, x - dy * 6.5, y + dx * 6.5, 7.2, 0.5); m.column(PALE, x + dy * 6.5, y - dx * 6.5, 7.2, 0.5)
ax, ay = m.xy(*centre(ways['Arch of Hadrian'][0]))
for dx, h in ((-13, 8), (-5.5, 11.5), (5.5, 11.5), (13, 8)): m.box(STONE, ax + dx, ay, 4, 5, 0, h)
m.box(STONE, ax, ay, 15, 5, 9, 13); m.box(STONE, ax - 11, ay, 8, 5, 6, 8.5); m.box(STONE, ax + 11, ay, 8, 5, 6, 8.5)
tw = ways['The Temple of Artemis'][0]; tx, ty = m.xy(*centre(tw)); m.prism(STONE, 0, 4, m.ll(tw))
for k in range(6): m.column(PALE, tx - 11 + k * 4.4, ty - 20, 13, 0.85, 4)
m.prism(STONE, 0, 5, m.ll(ways['Temple of Zeus'][0])); m.done()
# Petra's Treasury: the carved front, its columns, and the round urn-house on top
w = ways['The Treasury (Al-Khazneh)'][0]; la, lo = centre(w); m = Mark('treasury', la, lo); m.prism(PINK, 0, 39, m.ll(w)); m.round(PINK, 0, 0, 3.4, 39, 45); m.dome(PINK, 0, 0, 3.4, 45, 0.9, 3); m.done()
# Shobak: the castle's wall round its hilltop, with towers
w = ways['Shoubak'][0]; la, lo = centre(w); m = Mark('shobak', la, lo); p = m.ll(w); m.prism(STONE, 0, 12, p)
for x, y in p[::6]: m.round(STONE, x, y, 7, 0, 18)
m.box(STONE, 0, 0, 30, 22, 12, 17); m.done(sink=3)
# Aqaba: the fort with its corner towers, and the flagpole of the Great Arab Revolt beside it
w = ways['Aqaba Castle'][0]; la, lo = centre(w); m = Mark('aqabafort', la, lo); p = m.ll(w); m.prism(STONE, 0, 9, p)
xs, ys = [q[0] for q in p], [q[1] for q in p]
for x in (min(xs), max(xs)):
    for y in (min(ys), max(ys)): m.round(STONE, x, y, 6, 0, 12.5)
m.done()
fl = ways['flagpoles'][0]; m = Mark('aqabaflag', fl[0], fl[1]); m.box([0.9, 0.9, 0.9], 0, 0, 1.9, 1.9, 0, 130); d = m.done(sink=0, flag=2); d['h'] = 130
# Qasr Kharana, alone on the desert: a square of stone with a round tower at each corner and a half tower on each wall (placed from its known position)
m = Mark('kharana', 31.7289, 36.4628); m.box(STONE, 0, 0, 36, 36, 0, 14)
for x, y in ((-18, -18), (18, -18), (18, 18), (-18, 18)): m.round(STONE, x, y, 4.2, 0, 15.5)
for x, y in ((0, -18), (0, 18), (-18, 0), (18, 0)): m.round(STONE, x, y, 3, 0, 14.5)
m.done()
json.dump({'src': 'OpenStreetMap contributors, ODbL', 's': out}, open('app/src/main/assets/fly/landmarks.json', 'w'), separators=(',', ':'))
print(len(out), 'landmarks,', sum(len(d['pr']) for d in out), 'prisms;', ', '.join('%s %.4f,%.4f e%d' % (d['n'], d['lat'], d['lon'], d['e']) for d in out))
