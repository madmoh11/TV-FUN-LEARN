"""Builds app/src/main/assets/fly/towers.json: the outlines and heights of Amman's tall buildings.

Input: an Overpass API export of buildings with a height or a count of floors (OpenStreetMap, ODbL), e.g.
  way["building"]["height"](31.85,35.78,32.05,36.02); ... out tags geom;
The ground under each one is read from the same terrain tiles the simulator draws, so the towers stand on its land.

  python3 tools/make_towers.py amman.json [airport.json [landmarks.json [roads.json]]]

The optional second export holds the airport's own buildings (aeroway=terminal|hangar|tower, storage tanks), which
rarely carry a height: each kind is given a plausible one.
"""
import io, json, math, re, sys, urllib.request
from PIL import Image

MIN_H, FLOOR, Z = 30.0, 3.4, 13
tiles = {}

def num(s):
    m = re.match(r'\s*(\d+(?:\.\d+)?)', s or '')
    return float(m.group(1)) if m else None

def height(t):
    h, lv = num(t.get('height')), num(t.get('building:levels'))
    if h and lv and h > lv * 5 + 10: h = None          # a height that its own floor count contradicts
    if not h and lv: h = lv * FLOOR
    if t.get('building') in ('house', 'detached'): return 0
    return h or 0

def ground(lat, lon):
    n = 2 ** Z; fx = (lon + 180) / 360 * n
    fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    k = (int(fx), int(fy))
    if k not in tiles:
        url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % (Z, k[0], k[1])
        req = urllib.request.Request(url, headers={'User-Agent': 'map-data-fetch/1.0'})
        tiles[k] = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert('RGB')
    r, g, b = tiles[k].getpixel((min(255, int((fx - k[0]) * 256)), min(255, int((fy - k[1]) * 256))))
    return r * 256 + g + b / 256 - 32768

def rings(e):
    if e['type'] == 'way': return [e.get('geometry', [])]
    return [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]

AIRPORT = {'terminal': 22.0, 'hangar': 14.0, 'tower': 48.0}

def airport(t):
    if t.get('building') == 'roof': return 0
    if t.get('man_made') == 'storage_tank': return 12.0
    return AIRPORT.get(t.get('aeroway'), 0)

out = []
todo = [(e, height(e.get('tags', {}))) for e in json.load(open(sys.argv[1]))['elements']]
if len(sys.argv) > 2: todo += [(e, airport(e.get('tags', {}))) for e in json.load(open(sys.argv[2]))['elements']]
for e, h in todo:
    t = e.get('tags', {})
    if h < (MIN_H if not t.get('aeroway') and t.get('man_made') != 'storage_tank' else 1): continue
    for ring in rings(e):
        p = [[round(q['lat'], 6), round(q['lon'], 6)] for q in ring]
        if len(p) > 1 and p[0] == p[-1]: p.pop()
        if len(p) < 3: continue
        base = min(ground(a, b) for a, b in p)
        out.append({'n': t.get('name:en') or t.get('name') or '', 'h': round(h, 1), 'e': round(base - 2, 1), 'p': p})
out.sort(key=lambda b: -b['h'])

# landmarks: a few named places given a height, a colour, and for some a dome or a flag. Outlines from a third export (historic=*, the mosque, the flagpole).
MARKS = {'Ajlun Castle': {'h': 20, 'c': [0.66, 0.60, 0.46]}, 'Karak Castle': {'h': 17, 'c': [0.68, 0.61, 0.47]},
         'Monastery (Ad Deir)': {'h': 46, 'c': [0.78, 0.50, 0.36], 'dome': [5, 0.8, 0.78, 0.50, 0.36]},
         'King Abdullah I Mosque': {'h': 13, 'c': [0.86, 0.85, 0.80], 'dome': [17, 0.62, 0.22, 0.52, 0.74], 'towers': 2}}
if len(sys.argv) > 3:
    for e in json.load(open(sys.argv[3]))['elements']:
        t = e.get('tags', {}); m = MARKS.get(t.get('name:en'))
        if t.get('man_made') == 'flagpole' and e['type'] == 'node':
            out.append({'n': 'flag', 'h': 126, 'e': round(ground(e['lat'], e['lon']), 1), 'p': [[round(e['lat'], 6), round(e['lon'], 6)]], 'flag': 1}); continue
        if not m: continue
        for ring in rings(e):
            p = [[round(q['lat'], 6), round(q['lon'], 6)] for q in ring]
            if len(p) > 1 and p[0] == p[-1]: p.pop()
            if len(p) < 3: continue
            b = {'n': t.get('name:en'), 'h': m['h'], 'e': round(min(ground(a, b2) for a, b2 in p) - 2, 1), 'p': p, 'c': m['c']}
            if 'dome' in m: b['dome'] = m['dome']
            if 'towers' in m: b['mins'] = m['towers']
            out.append(b)
# the main roads, as points a street lamp apart, for the lights of the city at night
if len(sys.argv) > 4:
    seen = set(); pts = []
    for w in json.load(open(sys.argv[4]))['elements']:
        g = w.get('geometry') or []
        for a, b in zip(g, g[1:]):
            d = math.hypot((b['lat'] - a['lat']) * 111200, (b['lon'] - a['lon']) * 94400); n = max(1, int(d / 75))
            for k in range(n):
                la, lo = a['lat'] + (b['lat'] - a['lat']) * k / n, a['lon'] + (b['lon'] - a['lon']) * k / n; key = (round(la * 2000), round(lo * 2000))
                if key not in seen: seen.add(key); pts += [round(la * 1e5), round(lo * 1e5)]
    json.dump({'src': 'OpenStreetMap contributors, ODbL', 'p': pts}, open('app/src/main/assets/fly/roads.json', 'w'), separators=(',', ':')); print(len(pts) // 2, 'road lamps')
json.dump({'src': 'OpenStreetMap contributors, ODbL', 'b': out}, open('app/src/main/assets/fly/towers.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'buildings;', ', '.join('%s %d m' % (b['n'], b['h']) for b in out[:8]))
