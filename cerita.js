// Dua adegan setelah peta: rekaman sepuluh tahun (gaya seismograf) dan perbandingan energi.

// Menjalankan fungsi sekali ketika elemen masuk layar.
function saatTerlihat(elemen, fungsi, ambang = 0.25) {
  new IntersectionObserver((daftar, pengamat) => {
    if (daftar.some(d => d.isIntersecting)) { pengamat.disconnect(); fungsi(); }
  }, { threshold: ambang }).observe(elemen);
}
document.querySelectorAll('.besar').forEach(j => saatTerlihat(j, () => j.classList.add('tampak'), 0.4));

function siapkanKanvas(k) {
  const rasio = Math.min(2, devicePixelRatio || 1);
  k.width = k.clientWidth * rasio;
  k.height = k.clientHeight * rasio;
  const c = k.getContext('2d');
  c.setTransform(rasio, 0, 0, rasio, 0, 0);
  return [c, k.clientWidth, k.clientHeight];
}

// ==================== Rekaman sepuluh tahun ====================
const kertas = el('kanvasRekaman');
const TINTA = '#14207f';
const MERAH = '#c4122f';
// Nama singkat untuk gempa yang diberi label langsung di kertas
const LABEL_REKAMAN = { '2018-09-28': 'Palu', '2019-07-14': 'Halmahera', '2021-12-14': 'Laut Flores', '2023-01-10': 'Tanimbar', '2023-11-08': 'Laut Banda' };

// Jeda terpanjang dan hari tersibuk dihitung langsung dari data
let sepi = { ms: 0 };
data.forEach((g, i) => { if (i && g.ms - data[i - 1].ms > sepi.ms) sepi = { ms: g.ms - data[i - 1].ms, dari: data[i - 1], ke: g }; });
const perHari = {};
data.forEach(g => { (perHari[g.waktu.slice(0, 10)] ??= []).push(g); });
const sibuk = Object.values(perHari).reduce((a, b) => (b.length > a.length ? b : a));
el('jedaTerlama').textContent = `${angka(sepi.ms / HARI, 1)} hari, mulai ${tanggal(sepi.dari)}`;
el('hariTersibuk').textContent = `${sibuk.length} gempa, pada ${tanggal(sibuk[0])}`;

let rekam = {}; // ukuran kertas
const hariKe = g => (g.ms - Date.parse(`${g.tahun}-01-01T00:00+07:00`)) / HARI;
const xRekam = g => rekam.kiri + hariKe(g) / 366 * rekam.panjang;
const yRekam = tahun => rekam.atas + (tahun - 2016) * rekam.jarak;
const ayun = mag => rekam.jarak * 0.075 * 2.75 ** (mag - 5); // tinggi hentakan

function hitungRekaman() {
  const [c, w, h] = siapkanKanvas(kertas);
  const kecil = w < 700;
  rekam = { c, w, h, kecil, kiri: kecil ? 34 : 64, atas: 62 };
  rekam.panjang = w - rekam.kiri - 6;
  rekam.jarak = (h - rekam.atas - 40) / 9.2;
  const langkah = 0.5;
  rekam.baris = TAHUN.map(tahun => {
    const y = new Float32Array(Math.ceil(rekam.panjang / langkah) + 1);
    for (const g of data) {
      if (g.tahun !== tahun) continue;
      const awal = Math.ceil((xRekam(g) - rekam.kiri) / langkah), redam = (1.6 + (g.mag - 5) * 3.2) * (kecil ? 0.5 : 1);
      for (let i = awal; i < y.length && (i - awal) * langkah < redam * 5; i++) {
        const jarak = (i - awal) * langkah;
        y[i] += ayun(g.mag) * Math.exp(-jarak / redam) * Math.cos(jarak * 2.1);
      }
    }
    return y;
  });
}

function gambarRekaman(maju) { // maju: 0 sampai 10, jumlah baris yang sudah tergambar
  const { c, w, h, kiri, panjang, baris, kecil } = rekam;
  c.clearRect(0, 0, w, h);
  c.font = `600 ${kecil ? 11 : 14}px "Schibsted Grotesk", Arial`;
  c.fillStyle = TINTA;
  BULAN.forEach((b, i) => {
    const x = kiri + (Date.UTC(2020, i) - Date.UTC(2020, 0)) / HARI / 366 * panjang;
    c.globalAlpha = 0.16;
    c.fillRect(x, 22, 1, h);
    c.globalAlpha = 1;
    c.fillText(kecil ? b[0] : b, x + 4, 14);
  });
  baris.forEach((nilai, r) => {
    const y0 = yRekam(TAHUN[r]);
    c.fillStyle = TINTA;
    c.font = `800 ${kecil ? 13 : 20}px Anybody, Arial`;
    c.fillText(kecil ? `’${TAHUN[r] % 100}` : TAHUN[r], 0, y0 + (kecil ? 5 : 7));
    const bagian = batasi(maju - r);
    const sampai = Math.floor(nilai.length * bagian);
    if (!sampai) return;
    const jejak = (dari, ke) => {
      c.beginPath();
      for (let i = dari; i < ke; i++) c.lineTo(kiri + i * 0.5, y0 - nilai[i]);
      c.stroke();
    };
    c.strokeStyle = TINTA;
    c.lineWidth = kecil ? 0.9 : 1.2;
    c.lineJoin = 'round';
    jejak(0, sampai);
    for (const g of RAKSASA) { // hentakan M7,0 ke atas ditulis ulang dengan tinta merah
      const i = Math.floor((xRekam(g) - kiri) * 2) - 1;
      if (g.tahun !== TAHUN[r] || i > sampai) continue;
      c.strokeStyle = MERAH;
      c.lineWidth = kecil ? 1.5 : 2.4;
      jejak(i, Math.min(sampai, i + (kecil ? 20 : 50)));
      const nama = LABEL_REKAMAN[g.waktu.slice(0, 10)];
      if (!nama || (kecil && g.mag < 7.3)) continue;
      c.fillStyle = MERAH;
      c.font = `700 ${kecil ? 11 : 15}px "Schibsted Grotesk", Arial`;
      const teks = `${nama} M ${angka(g.mag, 1)}`;
      const x = xRekam(g), muat = x + 12 + c.measureText(teks).width < w;
      c.textAlign = muat ? 'left' : 'right';
      const lebarTeks = c.measureText(teks).width, tx = x + (muat ? 9 : -9), ty = y0 - ayun(g.mag) * 0.72;
      c.fillStyle = '#ffd84a';
      c.fillRect(muat ? tx - 3 : tx - lebarTeks - 3, ty - 13, lebarTeks + 6, 18);
      c.fillStyle = MERAH;
      c.fillText(teks, tx, ty);
      c.textAlign = 'left';
    }
    if (bagian < 1) { // ujung pena
      c.fillStyle = MERAH;
      c.beginPath();
      c.arc(kiri + sampai * 0.5, y0 - nilai[sampai - 1], 5, 0, 6.2832);
      c.fill();
    }
  });
}

let penaBerjalan = 0;
function putarRekaman() {
  cancelAnimationFrame(penaBerjalan);
  if (diamkan) return gambarRekaman(10);
  const awal = performance.now();
  const langkah = kini => {
    const maju = Math.max(0, (kini - awal) / 700); // 0,7 detik per tahun
    gambarRekaman(maju);
    if (maju < 10) penaBerjalan = requestAnimationFrame(langkah); else penaBerjalan = 0;
  };
  penaBerjalan = requestAnimationFrame(langkah);
}
el('ulangRekaman').onclick = putarRekaman;

kertas.onpointermove = e => {
  if (penaBerjalan) return;
  const r = Math.round((e.offsetY - rekam.atas) / rekam.jarak);
  const tip = el('tipRekaman');
  let dekat = null, jarak = 9;
  for (const g of data) {
    if (g.tahun !== TAHUN[r]) continue;
    const j = Math.abs(xRekam(g) - e.offsetX) - (g.mag - 5) * 1.5; // gempa besar lebih mudah ditunjuk
    if (j < jarak) { jarak = j; dekat = g; }
  }
  tip.hidden = !dekat;
  if (dekat) letakkanTip(tip, xRekam(dekat), yRekam(dekat.tahun) - 6, dekat, rekam.w);
};
kertas.onpointerleave = () => { el('tipRekaman').hidden = true; };

// ==================== Energi ====================
const ladang = el('kanvasEnergi');
const CONTOH = [['Cianjur 2022', 5.6], ['Mamuju 2021', 6.2], ['Lombok 2018', 6.9], ['Palu 2018', 7.5], ['Tanimbar 2023', 7.6]];
const kaliLipat = mag => 10 ** (1.5 * (mag - 5)); // dibandingkan dengan gempa M5,0
const TERBANYAK = Math.round(kaliLipat(7.6));
let kuasEnergi, sisiEnergi, titikTampil = 1, gerakEnergi = 0;

// Titik disusun seperti biji bunga matahari: setiap titik diputar 137,5 derajat dari titik sebelumnya.
function gambarEnergi(jumlah) {
  const pusat = sisiEnergi / 2, jarak = (pusat - 6) / Math.sqrt(TERBANYAK), c = kuasEnergi;
  c.clearRect(0, 0, sisiEnergi, sisiEnergi);
  for (let i = 0; i < Math.ceil(jumlah); i++) {
    const r = jarak * Math.sqrt(i), sudut = i * 2.39996;
    const muda = batasi((jumlah - i) / Math.max(1, jumlah * 0.12)); // titik terluar masih tumbuh
    c.fillStyle = i ? '#0b0d38' : '#fff4dc';
    c.beginPath();
    c.arc(pusat + r * Math.cos(sudut), pusat + r * Math.sin(sudut), i ? jarak * 0.68 * muda : Math.max(5, jarak), 0, 6.2832);
    c.fill();
  }
  c.fillStyle = '#fff4dc'; // titik pertama digambar ulang di atas supaya tidak tertutup
  c.beginPath();
  c.arc(pusat, pusat, Math.max(5, jarak), 0, 6.2832);
  c.fill();
}

function aturEnergi(mag) {
  const tujuan = kaliLipat(mag), awal = titikTampil, mulaiGerak = performance.now(), lama = diamkan ? 1 : 1500;
  el('geserMag').value = mag;
  el('magEnergi').textContent = `M ${angka(mag, 1)}`;
  el('ketEnergi').textContent = mag > 5
    ? `setara sekitar ${angka(tujuan < 100 ? Math.round(tujuan) : Number(tujuan.toPrecision(2)))} gempa M 5,0`
    : 'satu titik di tengah';
  document.querySelectorAll('#pilihanEnergi button').forEach(b => b.setAttribute('aria-pressed', Number(b.value) === Number(mag)));
  cancelAnimationFrame(gerakEnergi);
  const langkah = kini => {
    const t = batasi((kini - mulaiGerak) / lama);
    titikTampil = campur(awal, tujuan, 1 - (1 - t) ** 4);
    gambarEnergi(titikTampil);
    if (t < 1) gerakEnergi = requestAnimationFrame(langkah);
  };
  gerakEnergi = requestAnimationFrame(langkah);
}
let urutanContoh = [];
const hentikanContoh = () => { urutanContoh.forEach(clearTimeout); urutanContoh = []; };
CONTOH.forEach(([nama, mag]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.value = mag;
  b.textContent = nama;
  b.onclick = () => { hentikanContoh(); aturEnergi(mag); };
  el('pilihanEnergi').append(b);
});
el('geserMag').oninput = e => { hentikanContoh(); aturEnergi(Number(e.target.value)); };

// ---------- Mulai ----------
document.fonts.ready.then(() => {
  const siapkan = () => {
    hitungRekaman();
    if (!penaBerjalan) gambarRekaman(sudahDirekam ? 10 : 0);
    [kuasEnergi, sisiEnergi] = siapkanKanvas(ladang);
    gambarEnergi(titikTampil);
  };
  let sudahDirekam = false;
  siapkan();
  new ResizeObserver(siapkan).observe(kertas);
  saatTerlihat(kertas, () => { sudahDirekam = true; putarRekaman(); }, 0.2);
  // Saat pertama terlihat, contoh dimainkan berurutan sampai gempa Palu
  saatTerlihat(ladang, () => {
    urutanContoh = [5.6, 6.2, 6.9, 7.5].map((m, i) => setTimeout(aturEnergi, 700 + i * (diamkan ? 0 : 2300), m));
  }, 0.4);
});
