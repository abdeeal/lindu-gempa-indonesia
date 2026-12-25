"""Mengambil garis pantai Indonesia dan sekitarnya dari Natural Earth 1:50m ke peta.js.

Jalankan dari folder proyek: python3 src/peta.py <berkas ne_50m_admin_0_countries.geojson>
"""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
B, T, S, U = 93, 143, -13, 8  # batas barat, timur, selatan, utara
hasil = {'indonesia': [], 'tetangga': []}
for f in json.load(open(sys.argv[1], encoding='utf-8'))['features']:
    g = f['geometry']
    kunci = 'indonesia' if f['properties']['ADM0_A3'] == 'IDN' else 'tetangga'
    for poli in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
        xs, ys = [p[0] for p in poli[0]], [p[1] for p in poli[0]]
        if max(xs) < B or min(xs) > T or max(ys) < S or min(ys) > U:
            continue
        hasil[kunci].append([[round(x, 2), round(y, 2)] for x, y in poli[0]])
(root / 'peta.js').write_text(
    '// Garis pantai Natural Earth 1:50m (domain publik). Dibuat oleh src/peta.py.\n'
    'const PETA = ' + json.dumps(hasil, separators=(',', ':')) + ';\n', encoding='utf-8')
print({k: (len(v), sum(map(len, v))) for k, v in hasil.items()})
