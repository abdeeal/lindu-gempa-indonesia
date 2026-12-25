"""Menyaring katalog gempa USGS dan menulis data.js untuk dashboard.

Jalankan dari folder proyek: python3 src/olah.py
"""
import csv
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

root = Path(__file__).resolve().parents[1]
WIB = timezone(timedelta(hours=7))

# Kota atau laut acuan pada kolom "place" USGS -> wilayah.
WILAYAH = {
    'Sumatra': '''Banda Aceh;Sabang;northern Sumatra;Meulaboh;Sigli;Reuleuet;Sinabang;Simeulue;
        Gunungsitoli;Lhokseumawe;Blangpidie;Singkil;Langsa;Teluk Dalam;Kepulauan Batu;Berastagi;Sibolga;
        Padangsidempuan;Pariaman;Tomok Bolon;Parapat;Kepulauan Mentawai region;Tuapejat;Bandar;Padang;
        Bukittinggi;Sungai Penuh;Solok;Sijunjung;southwest of Sumatra;Bengkulu;southern Sumatra;Curup;
        Lubuklinggau;Pagar Alam;Bandar Lampung;Kotabumi''',
    'Jawa': '''Labuan;Pelabuhanratu;Rangkasbitung;Kresek;Cicurug;Sukabumi;Ciranjang-hilir;Banjar;
        Singaparna;Kawalu;Pamanukan;Sidareja;Indramayu;Kroya;Srandakan;south of Java;Bambanglipuro;Batang;
        Java;Pundong;Java Sea;Wonosari;Jatiroto;Trenggalek;Boyolangu;Lasem;Tuban;Paciran;Sumberpucung;
        Gongdanglegi Kulon;Dampit;Bangkalan;Kencong;Gambiran Satu;Sumenep;Kalianget;Muncar;Panji;Wongsorejo''',
    'Bali & Nusa Tenggara': '''Jimbaran;Seririt;Nusa Dua;Ubud;Singaraja;Amlapura city;Bali region;
        Gili Trawangan;Lembar;Gili Air;Pemenang;Labuan Lombok;Taliwang;Praya;Pototano;Sumbawa Besar;Dompu;
        Bima;Tambolaka;Komodo;Waingapu;Labuan Bajo;Flores region;Ruteng;Flores Sea;Ende;Savu Sea;Maumere;
        Naisano Dua;Timor region;Kupang;Soe;Kefamenanu;Atambua''',
    'Kalimantan': 'Bontang',
    'Sulawesi': '''Mamuju;Rantepao;Palu;Poso;Masamba;Minahasa, Sulawesi;Kendari;Luwuk;Gorontalo;Sulawesi;
        Katabu;Manado;Tomohon;Baubau;Modisi;Pulau-Pulau Sangihe;Tondano;Laikit, Laikit II (Dimembe);Bitung;
        Pulau-Pulau Talaud''',
    'Maluku': '''Pulau-Pulau Sula;Sanana;Ternate;Molucca Sea;Labuha;Tobelo;Kepulauan Barat Daya;Ambon;
        Sofifi;Maba;Halmahera;Banda Sea;Masohi;Kepulauan Babar;Pulau Pulau Tanimbar;Amahai;Seram;Ceram Sea;
        Tual;Kepulauan Kai''',
    'Papua': '''Fakfak;Sorong;Near the north coast of Papua;Fef;Bintuni;Manokwari;Ransiki;Arafura Sea;
        Insrom;Nabire;Biak;Papua;Agats;Abepura;near the north coast of Papua;Jayapura''',
}
peta = {k.strip(): w for w, teks in WILAYAH.items() for k in teks.split(';')}
nama = list(WILAYAH)


def acuan(place):
    """Ambil nama kota/laut acuan; None bila acuannya di luar Indonesia."""
    if place.endswith('Indonesia'):
        return re.sub(r'^\d+ km [NSEW]+ of ', '', place).replace(', Indonesia', '')
    return place if place.endswith('Sea') else None


ARAH = dict(N='utara', NNE='utara-timur laut', NE='timur laut', ENE='timur-timur laut', E='timur',
            ESE='timur-tenggara', SE='tenggara', SSE='selatan-tenggara', S='selatan', SSW='selatan-barat daya',
            SW='barat daya', WSW='barat-barat daya', W='barat', WNW='barat-barat laut', NW='barat laut',
            NNW='utara-barat laut')
ISTILAH = {
    'Banda Sea': 'Laut Banda', 'Flores Sea': 'Laut Flores', 'Java Sea': 'Laut Jawa', 'Savu Sea': 'Laut Sawu',
    'Molucca Sea': 'Laut Maluku', 'Ceram Sea': 'Laut Seram', 'Arafura Sea': 'Laut Arafura',
    'northern Sumatra': 'Sumatra bagian utara', 'southern Sumatra': 'Sumatra bagian selatan',
    'southwest of Sumatra': 'barat daya Sumatra', 'south of Java': 'selatan Jawa', 'Java': 'Jawa',
    'near the north coast of Papua': 'dekat pantai utara Papua', 'Bali region': 'sekitar Bali',
    'Flores region': 'sekitar Flores', 'Timor region': 'sekitar Timor',
    'Kepulauan Mentawai region': 'sekitar Kepulauan Mentawai', 'Minahasa, Sulawesi': 'Minahasa',
    'Amlapura city': 'Amlapura',
}


def lokasi(place):
    """Terjemahkan keterangan lokasi, misalnya '72 km N of Palu' -> '72 km utara Palu'."""
    teks = re.sub(r'Pulau[- ]Pulau', 'Kepulauan', place.replace(', Indonesia', ''))
    m = re.match(r'(\d+) km ([NSEW]+) of (.+)', teks)
    if m:
        return f'{m[1]} km {ARAH[m[2]]} {ISTILAH.get(m[3], m[3])}'
    return ISTILAH.get(teks, ISTILAH.get(teks[0].lower() + teks[1:], teks))


gempa, semua = [], 0
with (root / 'data/usgs_gempa_mentah.csv').open(encoding='utf-8') as f:
    for r in csv.DictReader(f):
        semua += 1
        kota = acuan(r['place'])
        if kota is None:
            continue
        utc = datetime.fromisoformat(r['time'].replace('Z', '+00:00'))
        gempa.append([
            utc.astimezone(WIB).strftime('%Y-%m-%d %H:%M'),
            round(float(r['mag']), 1),
            round(float(r['depth']), 1),
            nama.index(peta[kota]),
            round(float(r['latitude']), 2),
            round(float(r['longitude']), 2),
            lokasi(r['place']),
        ])

# Unduhan dipotong tepat pada 1 Januari 2016 dan 2026 pukul 00.00 WIB.
assert gempa[0][0] >= '2016' and gempa[-1][0] < '2026'
baris = ',\n'.join(json.dumps(g, ensure_ascii=False, separators=(',', ':')) for g in gempa)
(root / 'data.js').write_text(
    '// Katalog gempa USGS, M5,0 ke atas, 2016-2025. Dibuat oleh src/olah.py.\n'
    '// Kolom: waktu (WIB), magnitudo, kedalaman (km), indeks wilayah, lintang, bujur, lokasi acuan\n'
    f'const WILAYAH = {json.dumps(nama, ensure_ascii=False)};\n'
    f'const GEMPA = [\n{baris}\n];\n', encoding='utf-8')
print(f'{semua} baris mentah, {len(gempa)} dipakai')
