// Adegan pembuka Lindu: gempa diputar ulang di peta, lalu peta dimiringkan dan diselami saat halaman digulir.
// Semuanya digambar ke satu kanvas dengan proyeksi buatan sendiri, tanpa pustaka 3D.

const panggung = el('panggung');
const kanvas = el('kanvasPanggung');
const kuas = kanvas.getContext('2d');
const KM_PER_DERAJAT = 111;
const KREM = '255,244,220';

const batasi = (n, bawah = 0, atas = 1) => Math.min(atas, Math.max(bawah, n));
const campur = (a, b, t) => a + (b - a) * t;
const halus = (n, dari, sampai) => { const t = batasi((n - dari) / (sampai - dari)); return t * t * (3 - 2 * t); };
// Mencari nilai di antara titik-titik [kunci, nilai] yang berurutan.
function sisipkan(titik, kunci, dari = 0, ke = 1) {
  let i = 1;
  while (i < titik.length - 1 && titik[i][dari] < kunci) i++;
  const [a, b] = [titik[i - 1], titik[i]];
  return campur(a[ke], b[ke], batasi((kunci - a[dari]) / (b[dari] - a[dari] || 1)));
}

// ---------- Jalannya waktu ----------
// Normalnya 90 hari per detik. Setelah gempa M7,0 ke atas, waktu melambat supaya gelombangnya terlihat.
const HARI = 864e5;
const AWAL = Date.parse('2016-01-01T00:00+07:00');
const AKHIR = Date.parse('2026-01-01T00:00+07:00');
data.forEach(g => { g.ms = Date.parse(g.waktu.replace(' ', 'T') + '+07:00'); });
const RAKSASA = data.filter(g => g.mag >= 7);

const peganganWaktu = [[AWAL, 0]]; // pasangan [tanggal, detik pemutaran]
{
  const tambah = (ms, hariPerDetik) => {
    const [msLalu, detikLalu] = peganganWaktu.at(-1);
    if (ms > msLalu) peganganWaktu.push([ms, detikLalu + (ms - msLalu) / HARI / hariPerDetik]);
  };
  for (const g of RAKSASA) {
    tambah(g.ms, 90);
    tambah(g.ms + 10 * HARI, 4);
  }
  tambah(AKHIR, 90);
}
const LAMA = peganganWaktu.at(-1)[1] + 4; // 4 detik tambahan supaya gelombang terakhir sempat hilang
const keDetik = ms => sisipkan(peganganWaktu, ms, 0, 1);
const keTanggal = detik => sisipkan(peganganWaktu, detik, 1, 0);
data.forEach(g => { g.detik = keDetik(g.ms); });

let detik = diamkan ? LAMA : 0;
let berputar = !diamkan;

// ---------- Kamera ----------
let lebar = 0, tinggi = 0, dpr = 1, sempit = false;
function ukur() {
  dpr = Math.min(2, devicePixelRatio || 1);
  lebar = kanvas.clientWidth;
  tinggi = kanvas.clientHeight;
  sempit = lebar < 821;
  for (const k of [kanvas, el('garisWaktu')]) {
    k.width = k.clientWidth * dpr;
    k.height = k.clientHeight * dpr;
  }
}

const kam = {}; // posisi kamera pada bingkai ini
let putaran = 0; // sudut tambahan saat pengguna menggeser ke samping
function aturKamera(p) {
  const miring = halus(p, 0.07, 0.2);
  const irisan = halus(p, 0.75, 0.86);
  const jelajah = halus(p, 0.2, 0.74);
  // arah: putaran mendatar. angkat: 90 berarti dilihat dari atas, 0 dari samping.
  const arah = campur(campur(0, -20, miring) + 42 * jelajah, 90, irisan) + putaran * miring;
  const angkat = campur(campur(90, sempit ? 36 : 27, miring), 0, irisan);
  const pembuka = sempit ? tinggi * 0.45 / 18.5 : Math.min(lebar / 50, tinggi * 0.56 / 18.5);
  const tengah = sempit ? lebar / 19 : Math.min(lebar / 55, tinggi / 32);
  const akhir = Math.min(lebar / (sempit ? 10.2 : 16), tinggi / (sempit ? 14 : 8.6));
  kam.skala = campur(campur(pembuka, tengah, miring), akhir, irisan);
  kam.jatuh = halus(p, 0.1, 0.21); // 0 semua gempa di permukaan, 1 di kedalaman aslinya
  kam.bujur = campur(sempit ? campur(geserPonsel(), campur(104, 131, jelajah), miring) : 118, 115, irisan);
  kam.lintang = campur(-2.8, -8.1, irisan);
  kam.dalam = campur(campur(0, 2.6, miring), 2.9, irisan);
  kam.tx = lebar * campur(0.5, sempit ? 0.5 : 0.67, irisan);
  kam.ty = tinggi * campur(campur(sempit ? 0.545 : 0.56, sempit ? (tinggi < 700 ? 0.44 : 0.52) : 0.65, miring), sempit ? 0.56 : 0.53, irisan);
  const r = Math.PI / 180;
  kam.cosA = Math.cos(arah * r); kam.sinA = Math.sin(arah * r);
  kam.cosN = Math.cos(angkat * r); kam.sinN = Math.sin(angkat * r);
  Object.assign(kam, { miring, irisan });
}

// Di ponsel peta diperbesar, jadi pandangan bergeser pelan dan menengok ke gempa besar yang sedang terjadi.
let pandangPonsel = 118;
function geserPonsel() {
  const besar = RAKSASA.findLast(g => g.detik <= detik && detik - g.detik < 3);
  const tujuan = besar ? batasi(besar.x, 101, 135) : 118 + 15 * Math.sin(detik / 5);
  pandangPonsel += (tujuan - pandangPonsel) * 0.035;
  return pandangPonsel;
}

// Mengubah bujur, lintang, dan kedalaman menjadi posisi di layar.
function proyeksi(bujur, lintang, km) {
  const x = bujur - kam.bujur, u = lintang - kam.lintang, d = (km / KM_PER_DERAJAT) * kam.jatuh - kam.dalam;
  const kanan = x * kam.cosA + u * kam.sinA;
  const jauh = -x * kam.sinA + u * kam.cosA;
  return [kam.tx + kanan * kam.skala, kam.ty + (d * kam.cosN - jauh * kam.sinN) * kam.skala];
}

// ---------- Menggambar ----------
function gambarDaratan() {
  for (const [kelompok, warna] of [['tetangga', '#1b29bd'], ['indonesia', '#131d8f']]) {
    kuas.globalAlpha = campur(1, 0.62, kam.miring) * (kelompok === 'tetangga' ? 1 - 0.75 * kam.miring : 1) * (1 - kam.irisan);
    kuas.fillStyle = kam.miring > 0.5 && kelompok === 'indonesia' ? '#3a4be0' : warna;
    kuas.beginPath();
    for (const pulau of PETA[kelompok]) {
      pulau.forEach(([b, l], i) => {
        const [x, y] = proyeksi(b, l, 0);
        if (i) kuas.lineTo(x, y); else kuas.moveTo(x, y);
      });
    }
    kuas.fill();
  }
  kuas.globalAlpha = 1;
}

function bidang(km) { // jalur persegi yang membatasi peta pada kedalaman tertentu
  kuas.beginPath();
  [[94, -12.4], [142, -12.4], [142, 7], [94, 7]].forEach(([b, l]) => kuas.lineTo(...proyeksi(b, l, km)));
  kuas.closePath();
}

function gambarKerangka(iris) {
  const kuat = kam.miring * (1 - kam.irisan);
  if (kuat > 0.01) {
    kuas.lineWidth = 1;
    kuas.font = '600 13px "Schibsted Grotesk", Arial';
    for (const km of [0, 70, 300, 650]) {
      bidang(km);
      kuas.strokeStyle = `rgba(${KREM},${0.28 * kuat})`;
      kuas.stroke();
      if (kam.jatuh > 0.8 && km) {
        const [x, y] = proyeksi(sempit ? kam.bujur : 142, -12.4, km);
        kuas.fillStyle = `rgba(${KREM},${0.85 * kuat})`;
        kuas.fillText(`${km} km`, Math.min(x + 6, lebar - 54), y + 16);
      }
    }
    if (iris > 0) { // bidang yang turun bersama gulir
      bidang(iris);
      kuas.fillStyle = `rgba(${KREM},${0.09 * kuat})`;
      kuas.fill();
      kuas.lineWidth = 2;
      kuas.strokeStyle = `rgba(${KREM},${0.9 * kuat})`;
      kuas.stroke();
    }
  }
  if (kam.irisan > 0.4) { // skala pada tampak samping
    const a = halus(kam.irisan, 0.6, 1);
    const besar = sempit ? 13 : 15;
    kuas.font = `600 ${besar}px "Schibsted Grotesk", Arial`;
    kuas.lineWidth = 1;
    const kiri = proyeksi(115, -12.6, 0)[0], kanan = proyeksi(115, -3.9, 0)[0];
    for (const km of [0, 200, 400, 600]) {
      const y = proyeksi(115, -8.1, km)[1];
      kuas.strokeStyle = `rgba(${KREM},${(km ? 0.2 : 0.8) * a})`;
      kuas.beginPath(); kuas.moveTo(kiri, y); kuas.lineTo(kanan, y); kuas.stroke();
      kuas.fillStyle = `rgba(${KREM},${0.8 * a})`;
      kuas.textAlign = 'left';
      kuas.fillText(km ? `${km} km` : 'Permukaan', kiri, y - 7);
    }
    kuas.fillStyle = `rgba(${KREM},${a})`;
    // Letak daratan Jawa sampai Flores di garis permukaan
    const [jx, jy] = proyeksi(115, -9, 0), jx2 = proyeksi(115, -6, 0)[0];
    kuas.fillRect(jx, jy - 5, jx2 - jx, 5);
    kuas.textAlign = 'center';
    kuas.fillText('Jawa sampai Flores', (jx + jx2) / 2, jy - 14);
    kuas.textAlign = 'left';
    const dasar = proyeksi(115, -8.1, 660)[1] + 26;
    kuas.fillText('← Selatan', kiri, dasar);
    kuas.textAlign = 'right';
    kuas.fillText('Utara →', kanan, dasar);
    kuas.textAlign = 'left';
  }
}

const terlihat = []; // posisi titik pada bingkai terakhir, dipakai label kursor
function gambarGempa(p, iris) {
  const semua = halus(p, 0.02, 0.07); // sebelum turun, sisa gempa yang belum diputar ikut dimunculkan
  const menyelam = halus(p, 0.2, 0.235) * (1 - kam.irisan);
  const ukuran = sempit ? 0.8 : batasi(lebar / 1280, 0.85, 1.4);
  terlihat.length = 0;
  for (const k of [2, 1, 0]) {
    kuas.fillStyle = KEDALAMAN[k].warna;
    kuas.strokeStyle = KEDALAMAN[k].warna;
    for (const g of data) {
      if (g.kelas !== k) continue;
      let a = g.detik <= detik ? 0.8 : 0.8 * semua;
      if (!a) continue;
      let r = (1.5 + (g.mag - 5) * 3) * ukuran;
      if (menyelam) {
        const kelasIris = iris < 71 ? 0 : iris < 301 ? 1 : 2;
        const nyala = g.km > iris ? 0.13 : k === kelasIris ? 1 : 0.3;
        a = campur(a, nyala, menyelam);
        if (Math.abs(g.km - iris) < 9 && iris < 652) r *= 1 + 0.9 * menyelam; // membesar saat dilewati bidang
      }
      if (kam.irisan) {
        const dalamIrisan = g.x > 106 && g.x < 125 && g.y < -4 && g.y > -12.5;
        a = campur(a, dalamIrisan ? 0.9 : 0, kam.irisan);
        r *= 1 + 0.45 * kam.irisan;
      }
      if (a < 0.02) continue;
      const [x, y] = proyeksi(g.x, g.y, g.km);
      if (x < -20 || x > lebar + 20) continue;
      if (kam.jatuh > 0.05 && g.mag >= 6.5 && a > 0.2) { // benang ke permukaan untuk gempa besar
        const [x0, y0] = proyeksi(g.x, g.y, 0);
        kuas.globalAlpha = 0.45 * a;
        kuas.lineWidth = 1;
        kuas.beginPath(); kuas.moveTo(x0, y0); kuas.lineTo(x, y); kuas.stroke();
      }
      kuas.globalAlpha = a;
      kuas.beginPath();
      kuas.arc(x, y, r, 0, 6.2832);
      kuas.fill();
      if (a > 0.25) terlihat.push([x, y, g]);
    }
  }
  kuas.globalAlpha = 1;
}

function gambarGelombang(pudar) {
  if (pudar <= 0) return;
  const ukuran = sempit ? 0.75 : lebar / 1280;
  for (const g of data) {
    const umur = detik - g.detik;
    const lama = 1 + (g.mag - 5) * 0.75;
    if (umur < 0 || umur > lama) continue;
    const [x, y] = proyeksi(g.x, g.y, 0);
    const jauh = (15 + (g.mag - 5) ** 1.7 * 78) * ukuran;
    const cincin = g.mag >= 7 ? 4 : g.mag >= 6 ? 2 : 1;
    kuas.strokeStyle = KEDALAMAN[g.kelas].warna;
    for (let i = 0; i < cincin; i++) {
      const t = (umur - i * 0.2) / (lama - i * 0.2);
      if (t <= 0 || t >= 1) continue;
      kuas.globalAlpha = (1 - t) ** 1.7 * pudar;
      kuas.lineWidth = (1.4 + (g.mag - 5) * 2.2) * (1 - t) + 0.5;
      kuas.beginPath();
      kuas.arc(x, y, jauh * (1 - (1 - t) ** 2.4), 0, 6.2832);
      kuas.stroke();
    }
    if (umur < 0.2) { // kilat di pusat gempa
      kuas.globalAlpha = (1 - umur / 0.2) * pudar;
      kuas.fillStyle = `rgb(${KREM})`;
      kuas.beginPath();
      kuas.arc(x, y, (3 + (g.mag - 5) * 9) * ukuran, 0, 6.2832);
      kuas.fill();
    }
  }
  kuas.globalAlpha = 1;
}

// ---------- Huruf LINDU ikut bergoyang ketika gelombang gempa M6,0 ke atas melewatinya ----------
const huruf = [...el('judul').children];
let pusatHuruf = [];
function ukurHuruf() {
  const atas = panggung.getBoundingClientRect().top;
  huruf.forEach(h => { h.style.transform = ''; });
  pusatHuruf = huruf.map(h => { const k = h.getBoundingClientRect(); return [k.left + k.width / 2, k.top + k.height / 2 - Math.min(0, atas)]; });
}
function goyangkanHuruf(sejakBuka) {
  const pemicu = data.filter(g => g.mag >= 6 && detik >= g.detik && detik - g.detik < 3.2);
  huruf.forEach((h, i) => {
    let dorong = 0;
    for (const g of pemicu) {
      const [x, y] = proyeksi(g.x, g.y, 0);
      const jarak = Math.hypot(pusatHuruf[i][0] - x, pusatHuruf[i][1] - y);
      const beda = (jarak - (detik - g.detik) * 480) / 110;
      dorong += Math.exp(-beda * beda) * Math.cos(beda * 2.4) * batasi((g.mag - 5.6) / 1.7) ** 1.2;
    }
    const masuk = diamkan ? 1 : batasi((sejakBuka - i * 0.09) / 0.9);
    const lenting = 1 - Math.exp(-6 * masuk) * Math.cos(9 * masuk); // huruf melar lalu memantul saat halaman dibuka
    const melar = batasi(50 + (sempit ? 56 : 82) * lenting - 60 * Math.abs(dorong), 50, 150);
    h.style.fontVariationSettings = `"wdth" ${melar.toFixed(1)}, "wght" ${batasi(800 - 420 * Math.abs(dorong), 200, 900).toFixed(0)}`;
    h.style.transform = `translateY(${((sempit ? 9 : 24) * Math.abs(dorong)).toFixed(1)}px)`;
  });
}

// ---------- Garis waktu 120 bulan ----------
const perBulan = Array(120).fill(0);
data.forEach(g => perBulan[(g.tahun - 2016) * 12 + g.bulan]++);
function gambarGarisWaktu(kini) {
  const k = el('garisWaktu'), c = k.getContext('2d');
  const w = k.width / dpr, t = k.height / dpr - 18, lebarBulan = w / 120;
  const maks = Math.max(...perBulan);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, t + 18);
  const posisi = (kini - AWAL) / (AKHIR - AWAL) * 120;
  perBulan.forEach((n, i) => {
    const h = Math.max(2, n / maks * (t - 4));
    c.fillStyle = `rgba(${KREM},${i < posisi ? 1 : 0.32})`;
    c.fillRect(i * lebarBulan, t - h, Math.max(1.5, lebarBulan - 2), h);
  });
  c.fillStyle = `rgba(${KREM},.9)`;
  c.font = '600 12px "Schibsted Grotesk", Arial';
  TAHUN.forEach((th, i) => c.fillText(sempit ? `’${th % 100}` : th, i * 12 * lebarBulan, t + 15));
  c.fillStyle = KEDALAMAN[0].warna;
  c.fillRect(posisi * lebarBulan - 1.5, 0, 3, t);
}

// ---------- Bunyi: makin besar gempa makin keras, makin dalam makin rendah ----------
let alat = null;
function bunyikan(g) {
  const o = alat.createOscillator(), v = alat.createGain(), kini = alat.currentTime;
  const besar = g.mag - 5;
  const nada = 190 - Math.min(110, g.km / 5) - besar * 32;
  o.frequency.setValueAtTime(nada * 1.8, kini);
  o.frequency.exponentialRampToValueAtTime(Math.max(32, nada * 0.6), kini + 0.12);
  v.gain.setValueAtTime(0.07 + besar * 0.25, kini);
  v.gain.exponentialRampToValueAtTime(0.0001, kini + 0.18 + besar * 0.8);
  o.connect(v).connect(alat.destination);
  o.start(kini);
  o.stop(kini + 0.2 + besar * 0.8);
}
el('suara').onclick = () => {
  if (alat) { alat.close(); alat = null; } else { alat = new AudioContext(); }
  el('suara').textContent = alat ? 'Matikan suara' : 'Nyalakan suara';
  el('suara').setAttribute('aria-pressed', Boolean(alat));
};

// ---------- Tombol dan penggeser ----------
function aturPutar(nyala) {
  berputar = nyala;
  el('mainkan').textContent = nyala ? 'Jeda' : detik >= LAMA ? 'Putar lagi' : 'Putar';
}
el('mainkan').onclick = () => {
  if (!berputar && detik >= LAMA) detik = 0;
  aturPutar(!berputar);
};
el('geser').oninput = e => {
  detik = keDetik(AWAL + Number(e.target.value) * HARI);
  aturPutar(false);
};

// Geser ke samping memutar peta setelah peta miring. Gulir ke atas dan ke bawah tetap berjalan biasa.
let tarikan = null;
kanvas.onpointerdown = e => { tarikan = { x: e.clientX, awal: putaran }; kanvas.setPointerCapture(e.pointerId); };
kanvas.onpointerup = kanvas.onpointercancel = () => { tarikan = null; };
kanvas.onpointermove = e => {
  if (tarikan) putaran = batasi(tarikan.awal - (e.clientX - tarikan.x) * 0.25, -75, 75);
  const tip = el('tipPanggung');
  let dekat = null, jarak = 13;
  for (const [x, y, g] of terlihat) {
    const j = Math.hypot(x - e.offsetX, y - e.offsetY);
    if (j < jarak) { jarak = j; dekat = [x, y, g]; }
  }
  tip.hidden = !dekat || Boolean(tarikan);
  if (dekat) letakkanTip(tip, dekat[0], dekat[1], dekat[2], lebar);
};
kanvas.onpointerleave = () => { el('tipPanggung').hidden = true; };

// ---------- Teks yang mengikuti gulir ----------
const babak = [...document.querySelectorAll('.babak')];
// Kedalaman bidang iris pada setiap posisi gulir. Berhenti sebentar di 70 dan 300 km.
const JALUR_IRIS = [[0.22, 0], [0.35, 70], [0.4, 70], [0.51, 300], [0.56, 300], [0.69, 652.5]];
let urutLokasi = [...data].sort((a, b) => a.km - b.km).map(g => g.km);

function tulisLayar(p, iris) {
  const pembuka = 1 - halus(p, 0.012, 0.05);
  el('pembuka').style.opacity = pembuka;
  el('pembuka').style.visibility = pembuka ? 'visible' : 'hidden';
  babak.forEach(b => b.classList.toggle('aktif', p >= Number(b.dataset.dari) && p < Number(b.dataset.sampai)));
  el('selam').classList.toggle('aktif', p > 0.225 && p < 0.75);
  el('petunjuk').classList.toggle('aktif', p > 0.12 && p < 0.72);
  el('kmKini').textContent = angka(iris);
  const lewat = urutLokasi.findIndex(km => km > iris);
  el('lewatKini').textContent = `${angka(lewat < 0 ? data.length : lewat)} dari ${angka(data.length)} gempa terlewati`;

  // Keterangan gempa M7,0 ke atas selama waktu melambat
  const cap = el('cap');
  const g = RAKSASA.findLast(r => r.detik <= detik && detik - r.detik < 2.4);
  const kuat = g ? (1 - halus(detik - g.detik, 1.9, 2.4)) * pembuka : 0;
  cap.style.opacity = kuat;
  if (kuat) {
    const [x, y] = proyeksi(g.x, g.y, 0);
    const teks = `<b>M ${angka(g.mag, 1)}</b>${g.lokasi}<br>${tanggal(g)}, ${g.waktu.slice(11)} WIB`;
    if (cap.dataset.teks !== teks) { cap.innerHTML = teks; cap.dataset.teks = teks; }
    const kiri = x > lebar * 0.62;
    cap.style.textAlign = kiri ? 'right' : 'left';
    cap.style.transform = `translate(${batasi(kiri ? x - cap.offsetWidth - 24 : x + 24, 14, lebar - cap.offsetWidth - 14)}px, ${y - 30}px)`;
  }
}

// ---------- Satu bingkai ----------
let gulir = 0, terakhir = 0, mulai = 0, tampil = true;
const KOBALT = [31, 47, 208], NILA = [11, 13, 56];
function bingkai(kini) {
  requestAnimationFrame(bingkai);
  const selisih = Math.min(0.05, (kini - terakhir) / 1000 || 0);
  terakhir = kini;
  if (!tampil) return;
  mulai ||= kini;

  const kotak = panggung.getBoundingClientRect();
  const tujuan = batasi(-kotak.top / (kotak.height - innerHeight));
  gulir = diamkan || Math.abs(tujuan - gulir) > 0.2 ? tujuan : gulir + (tujuan - gulir) * (1 - Math.exp(-selisih * 9));
  const p = Math.abs(tujuan - gulir) < 0.0001 ? (gulir = tujuan) : gulir;

  // Waktu berjalan hanya ketika pembuka masih terlihat
  if (berputar && p < 0.03) {
    const lalu = detik;
    detik = Math.min(LAMA, detik + selisih);
    if (alat) data.filter(g => g.detik > lalu && g.detik <= detik).slice(0, 4).forEach(bunyikan);
    if (detik === LAMA) aturPutar(false);
  }
  if (!tarikan) putaran *= Math.exp(-selisih * 0.7); // perlahan kembali ke arah semula

  const iris = sisipkan(JALUR_IRIS, p);
  aturKamera(p);
  const gelap = halus(p, 0.08, 0.5);
  kuas.setTransform(dpr, 0, 0, dpr, 0, 0);
  kuas.fillStyle = `rgb(${KOBALT.map((w, i) => Math.round(campur(w, NILA[i], gelap)))})`;
  kuas.fillRect(0, 0, lebar, tinggi);

  // Layar ikut bergetar sebentar pada gempa M7,0 ke atas
  const besar = RAKSASA.findLast(g => g.detik <= detik && detik - g.detik < 0.7);
  if (besar && !diamkan && p < 0.03) {
    const getar = (1 - (detik - besar.detik) / 0.7) ** 2 * (besar.mag - 6.4) * 9;
    kuas.translate(getar * Math.sin(kini / 13), getar * Math.cos(kini / 17));
  }
  gambarDaratan();
  gambarKerangka(iris);
  gambarGempa(p, iris);
  gambarGelombang(1 - halus(p, 0.01, 0.05));
  tulisLayar(p, iris);

  if (p < 0.06) {
    const tgl = keTanggal(detik);
    goyangkanHuruf((kini - mulai) / 1000);
    gambarGarisWaktu(tgl);
    const hari = new Date(Math.min(tgl, AKHIR - 1) + 7 * 36e5); // WIB
    el('tanggalKini').textContent = `${hari.getUTCDate()} ${BULAN[hari.getUTCMonth()]} ${hari.getUTCFullYear()}`;
    let lewat = 0;
    for (const g of data) if (g.ms <= tgl) lewat++;
    el('jumlahKini').textContent = `${angka(lewat)} gempa`;
    if (document.activeElement !== el('geser') || berputar) el('geser').value = (tgl - AWAL) / HARI;
  }
}

document.fonts.ready.then(() => {
  const siapkan = () => { ukur(); ukurHuruf(); };
  siapkan();
  new ResizeObserver(siapkan).observe(kanvas);
  new IntersectionObserver(([e]) => { tampil = e.isIntersecting; }).observe(panggung);
  aturPutar(berputar);
  requestAnimationFrame(bingkai);
});
