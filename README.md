# Lindu: Gempa Indonesia 2016–2025

> Dashboard interaktif 1.747 gempa bumi bermagnitudo 5,0 ke atas di Indonesia selama 2016–2025, dengan data dari USGS Earthquake Catalog.

Demo: https://lindu-gempa-indonesia.vercel.app

## Isi Dashboard

- Peta episentrum (scatter): lokasi, magnitudo, dan kedalaman setiap gempa
- Chart 1: grafik garis, jumlah gempa per tahun atau per bulan jika satu tahun dipilih
- Chart 2: grafik batang, jumlah gempa di tujuh wilayah
- Chart 3: diagram donat, proporsi gempa dangkal, menengah, dan dalam
- Tabel: sepuluh gempa terkuat sesuai filter
- Fitur interaktif: filter wilayah, tahun, dan magnitudo; klik batang untuk memilih wilayah; tombol Putar per tahun; tooltip
- Animasi: grafik muncul bertahap, angka ringkasan menghitung naik (count-up), dan bagian halaman muncul perlahan (fade-in)

## Sumber Data

- Nama dataset: USGS Earthquake Catalog (ANSS Comprehensive Earthquake Catalog)
- URL sumber: https://earthquake.usgs.gov/earthquakes/search/
- Garis pantai: Natural Earth 1:50m, https://www.naturalearthdata.com/

Data diunduh pada 25 Desember 2026. Berkas asli ada di `data/usgs_gempa_mentah.csv` (2.071 baris). Skrip `src/olah.py` memilih gempa di Indonesia, mengubah waktu ke WIB, menentukan wilayah, lalu menulis `data.js`.

## Cara Jalankan di Lokal

1. Unduh atau clone repo ini.
2. Buka `index.html` langsung di browser, atau gunakan Live Server di VS Code. Koneksi internet diperlukan untuk memuat Chart.js.

## Teknologi

- Chart.js (visualisasi)
- HTML + CSS + JavaScript
- Python (pengolahan data)
- Vercel (deployment)

## Anggota

- Annaysa Maulafidatu Zahra (2311102246)
- Abdee Alamsyah Noer Siyam (2311102247)
- Maulisa Elvita Sari (2311102259)
- Aji Noto Sutrisno (2311102262)
- Retha Anggreani (2311102265)
