# Lindu: Gempa Indonesia 2016–2025

> Cerita data interaktif tentang 1.747 gempa bumi bermagnitudo 5,0 ke atas di Indonesia selama 2016–2025, dengan data dari USGS Earthquake Catalog.

Demo: https://lindu-gempa-indonesia.vercel.app

## Isi Dashboard

Halaman dibaca dari atas ke bawah sebagai satu cerita, lalu ditutup dengan dashboard yang bisa disaring.

Visualisasi Canvas buatan sendiri:

- Peta putar ulang: sepuluh tahun gempa muncul berurutan dalam sekitar satu menit
- Penyelaman 3D: peta dimiringkan, lalu gempa dilihat sampai kedalaman 652,5 km dan dari samping
- Rekaman sepuluh tahun: satu garis per tahun dengan gaya kertas seismograf
- Ladang titik: energi satu gempa dibandingkan dengan gempa magnitudo 5,0

Chart.js:

- Chart 1: peta episentrum (scatter), lokasi, magnitudo, dan kedalaman setiap gempa
- Chart 2: grafik garis, jumlah gempa per tahun atau per bulan jika satu tahun dipilih
- Chart 3: diagram polar, jumlah gempa pada setiap jam
- Chart 4: batang bertumpuk, jumlah gempa per wilayah menurut kedalaman
- Chart 5: batang 100%, porsi jumlah gempa dan porsi energi menurut magnitudo
- Tabel: sepuluh gempa terkuat sesuai filter

Fitur interaktif: filter wilayah, tahun, dan magnitudo; klik tahun atau batang untuk menyaring; penggeser waktu, jeda, dan suara; tarik ke samping untuk memutar peta 3D; penggeser magnitudo; tooltip.

Animasi: gelombang gempa di peta, huruf judul yang ikut bergoyang, kamera yang bergerak mengikuti gulir, pena yang menggambar rekaman, titik energi yang tumbuh, dan angka ringkasan yang menghitung naik. Setiap grafik Chart.js juga punya animasi masuk sendiri yang diputar saat pertama kali terlihat di layar. Animasi dikurangi otomatis jika pengguna mengaktifkan pengaturan kurangi gerakan.

Berkas: `app.js` (dashboard Chart.js), `adegan.js` (peta dan penyelaman), `cerita.js` (rekaman dan energi).

## Sumber Data

- Nama dataset: USGS Earthquake Catalog (ANSS Comprehensive Earthquake Catalog)
- URL sumber: https://earthquake.usgs.gov/earthquakes/search/
- Garis pantai: Natural Earth 1:50m, https://www.naturalearthdata.com/

Data diunduh pada 25 Desember 2026. Berkas asli ada di `data/usgs_gempa_mentah.csv` (2.071 baris). Skrip `src/olah.py` memilih gempa di Indonesia, mengubah waktu ke WIB, menentukan wilayah, lalu menulis `data.js`.

## Cara Jalankan di Lokal

1. Unduh atau clone repo ini.
2. Buka `index.html` langsung di browser, atau gunakan Live Server di VS Code. Koneksi internet diperlukan untuk memuat Chart.js.

## Teknologi

- Chart.js (grafik)
- Canvas API (peta putar ulang, tampilan 3D, rekaman, dan energi)
- Web Audio API (suara gempa)
- HTML + CSS + JavaScript
- Python (pengolahan data)
- Vercel (deployment)

## Anggota

- Annaysa Maulafidatu Zahra (2311102246)
- Abdee Alamsyah Noer Siyam (2311102247)
- Maulisa Elvita Sari (2311102259)
- Aji Noto Sutrisno (2311102262)
- Retha Anggreani (2311102265)
