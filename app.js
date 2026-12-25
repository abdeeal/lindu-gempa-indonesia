// Bagian "Jelajahi sendiri datanya": filter dan grafik Chart.js, ditambah fungsi bantu yang dipakai semua adegan.
// Data: GEMPA dan WILAYAH (data.js), garis pantai: PETA (peta.js).

const el = id => document.getElementById(id);
const angka = (n, desimal = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
const persen = (a, b) => (b ? angka(100 * a / b, 1) : '0') + '%';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TAHUN = Array.from({ length: 10 }, (_, i) => 2016 + i);
const KEDALAMAN = [
  { nama: 'Dangkal', warna: '#ff7a59' },
  { nama: 'Menengah', warna: '#ffd84a' },
  { nama: 'Dalam', warna: '#6ff0d6' },
];
const diamkan = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Ubah setiap baris array menjadi objek supaya mudah dibaca.
const data = GEMPA.map(([waktu, mag, km, wilayah, lintang, bujur, lokasi]) => ({
  waktu, mag, km, wilayah, lokasi,
  tahun: Number(waktu.slice(0, 4)),
  bulan: Number(waktu.slice(5, 7)) - 1,
  kelas: km < 70 ? 0 : km <= 300 ? 1 : 2, // batas kelas kedalaman menurut USGS
  x: bujur, y: lintang,
}));
const tanggal = g => `${Number(g.waktu.slice(8, 10))} ${BULAN[g.bulan]} ${g.tahun}`;
const KREM_PENUH = '#fff4dc';

// Menaruh label data di dekat titik (x, y) tanpa keluar dari lebar wadahnya.
function letakkanTip(tip, x, y, g, lebarWadah) {
  tip.hidden = false;
  tip.innerHTML = `<b>Magnitudo ${angka(g.mag, 1)}</b>${g.lokasi}<br>${tanggal(g)}, ${g.waktu.slice(11)} WIB<br>Kedalaman ${angka(g.km, 1)} km`;
  const kiri = Math.min(Math.max(4, x + 16), lebarWadah - tip.offsetWidth - 4);
  const atas = y - tip.offsetHeight - 14 < 0 ? y + 18 : y - tip.offsetHeight - 14;
  tip.style.transform = `translate(${kiri}px, ${atas}px)`;
}

// ---------- Pengaturan umum Chart.js ----------
Chart.defaults.font.family = '"Schibsted Grotesk", "Segoe UI", Arial, sans-serif';
Chart.defaults.font.size = 14;
Chart.defaults.color = '#b9bff2';
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.animation.duration = diamkan ? 0 : 900;
Chart.defaults.plugins.legend.display = false;
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.displayColors = false;
Object.assign(Chart.defaults.plugins.tooltip, { backgroundColor: KREM_PENUH, titleColor: '#0b0d38', bodyColor: '#0b0d38', cornerRadius: 0 });

// ---------- Animasi masuk: diputar sekali, saat grafik pertama kali terlihat ----------
const sudahTerlihat = new Set();
const menunggu = new Map(); // id bagian -> fungsi gambar terakhir yang belum dijalankan
// gambar(pertama) langsung dijalankan jika bagiannya sudah pernah terlihat. Kalau belum, disimpan dulu.
function tampilkan(id, gambar) {
  if (sudahTerlihat.has(id)) gambar(false);
  else menunggu.set(id, gambar);
}
const pengamatGrafik = new IntersectionObserver(daftar => daftar.forEach(d => {
  // Mulai jika 40% grafik terlihat, atau grafiknya sudah mengisi hampir separuh layar.
  if (!d.isIntersecting || (d.intersectionRatio < 0.4 && d.intersectionRect.height < innerHeight * 0.45)) return;
  const id = d.target.id;
  pengamatGrafik.unobserve(d.target);
  sudahTerlihat.add(id);
  menunggu.get(id)?.(!diamkan);
  menunggu.delete(id);
}), { threshold: [0, 0.1, 0.2, 0.3, 0.4] });

// Menaikkan grafik.masuk dari 0 ke 1 selama beberapa milidetik, lalu menggambar ulang di setiap bingkai.
function putarMasuk(grafik, lama) {
  const mulai = performance.now();
  const langkah = kini => {
    grafik.masuk = Math.min(1, Math.max(0, (kini - mulai) / lama));
    grafik.draw();
    if (grafik.masuk < 1) requestAnimationFrame(langkah);
  };
  langkah(mulai);
}
// Mengembalikan batang atau irisan ke ukuran nol, lalu menumbuhkannya. Ukuran akhirnya dihitung lebih dulu.
function tumbuhkan(grafik) {
  grafik.update('none');
  grafik.reset();
  grafik.update();
}
const sedangMasuk = grafik => grafik.masuk !== undefined && grafik.masuk < 1;
const pelanCepatPelan = t => t * t * (3 - 2 * t); // pelan di awal dan akhir
const memantul = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // sedikit melewati ukuran akhir, lalu kembali

// ---------- 1. Peta episentrum (scatter plot bujur dan lintang) ----------
// Garis pantai digambar sekali ke kanvas cadangan, lalu ditempel ulang di setiap bingkai animasi.
const dasarPeta = document.createElement('canvas');
function gambarDasar(chart) {
  const { canvas, scales: { x, y } } = chart;
  if (dasarPeta.width === canvas.width && dasarPeta.height === canvas.height) return;
  dasarPeta.width = canvas.width;
  dasarPeta.height = canvas.height;
  const ctx = dasarPeta.getContext('2d');
  ctx.scale(chart.currentDevicePixelRatio, chart.currentDevicePixelRatio);
  for (const [kelompok, warna] of [['tetangga', '#121548'], ['indonesia', '#2b36b8']]) {
    ctx.fillStyle = warna;
    for (const garis of PETA[kelompok]) {
      ctx.beginPath();
      garis.forEach(([bujur, lintang]) => ctx.lineTo(x.getPixelForValue(bujur), y.getPixelForValue(lintang)));
      ctx.fill();
    }
  }
}
const garisPantai = {
  id: 'garisPantai',
  beforeDatasetsDraw(chart) {
    gambarDasar(chart);
    chart.ctx.drawImage(dasarPeta, 0, 0, chart.width, chart.height);
  },
};
// Animasi masuk peta: titik bermunculan dari barat ke timur, masing-masing dengan satu riak.
const sapuanPeta = {
  id: 'sapuanPeta',
  beforeDatasetsDraw(chart) {
    if (!sedangMasuk(chart)) return true;
    const { ctx, chartArea } = chart;
    ctx.save();
    chart.data.datasets.forEach((d, k) => chart.getDatasetMeta(k).data.forEach(titik => {
      const giliran = 0.72 * (titik.x - chartArea.left) / chartArea.width;
      const t = Math.min(1, (chart.masuk - giliran) / 0.28);
      if (t <= 0) return;
      const jari = titik.options.radius;
      ctx.fillStyle = d.backgroundColor;
      ctx.beginPath();
      ctx.arc(titik.x, titik.y, jari * memantul(t), 0, 7);
      ctx.fill();
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = '#0b0d38';
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.7 * (1 - t);
      ctx.strokeStyle = KEDALAMAN[k].warna;
      ctx.beginPath();
      ctx.arc(titik.x, titik.y, jari * (1 + 3.5 * t), 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }));
    ctx.restore();
    return false; // Chart.js tidak perlu menggambar titiknya dulu
  },
};
const skalaPeta = c => Math.max(0.55, Math.min(1, c.chart.width / 1100));
const grafikPeta = new Chart(el('grafikPeta'), {
  type: 'scatter',
  data: {
    datasets: KEDALAMAN.map(k => ({
      label: k.nama, data: [], backgroundColor: k.warna + 'a6', borderColor: '#0b0d38', borderWidth: 0.6,
      pointRadius: c => (c.raw ? (2 + (c.raw.mag - 5) * 5) * skalaPeta(c) : 0),
      pointHoverRadius: c => (c.raw ? (5 + (c.raw.mag - 5) * 5) * skalaPeta(c) : 0),
    })),
  },
  options: {
    layout: { autoPadding: false },
    scales: { x: { display: false, min: 93.5, max: 142.5 }, y: { display: false, min: -12, max: 6.5 } },
    plugins: {
      tooltip: {
        callbacks: {
          title: c => `Magnitudo ${angka(c[0].raw.mag, 1)}`,
          label: c => [c.raw.lokasi, `${tanggal(c.raw)}, ${c.raw.waktu.slice(11)} WIB`, `Kedalaman ${angka(c.raw.km, 1)} km`],
        },
      },
    },
  },
  plugins: [garisPantai, sapuanPeta],
});

// ---------- 2. Tren (line chart) ----------
const sumbuJumlah = { beginAtZero: true, border: { display: false }, grid: { color: '#23286f' }, ticks: { precision: 0, maxTicksLimit: 6 } };
const sumbuNama = { border: { display: false }, grid: { display: false }, ticks: { color: KREM_PENUH } };
// Animasi masuk garis: garis dibuka dari kiri ke kanan, dipimpin satu titik yang menyebut jumlah gempanya.
const tarikGaris = {
  id: 'tarikGaris',
  beforeDatasetsDraw(chart) {
    if (!sedangMasuk(chart)) return;
    const { ctx, chartArea: a } = chart;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, a.left + a.width * pelanCepatPelan(chart.masuk), chart.height);
    ctx.clip();
  },
  afterDatasetsDraw(chart) {
    if (!sedangMasuk(chart)) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    ctx.restore();
    const x = a.left + a.width * pelanCepatPelan(chart.masuk);
    const ujung = chart.getDatasetMeta(0).dataset.interpolate({ x }, 'x');
    if (!ujung || Array.isArray(ujung)) return;
    ctx.save();
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath();
    ctx.arc(x, ujung.y, 9, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(x, ujung.y, 15 + 4 * Math.sin(chart.masuk * 50), 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = '800 20px Anybody, Arial, sans-serif';
    ctx.fillStyle = KREM_PENUH;
    // Angka ada di kanan titik. Di dekat tepi layar angkanya ditahan dan dinaikkan.
    const xAngka = Math.min(x + 20, chart.width - 42);
    ctx.textAlign = 'left';
    ctx.fillText(angka(Math.round(y.getValueForPixel(ujung.y))), xAngka, ujung.y - (xAngka < x + 20 ? 26 : 14));
    ctx.restore();
  },
};
const grafikTren = new Chart(el('grafikTren'), {
  type: 'line',
  data: {
    labels: [],
    datasets: [{
      data: [], borderColor: KREM_PENUH, borderWidth: 3, tension: 0.35, cubicInterpolationMode: 'monotone',
      pointBackgroundColor: KREM_PENUH, pointRadius: 5, pointHoverRadius: 9, fill: true,
      backgroundColor: c => { // warna memudar ke bawah
        const { ctx, chartArea } = c.chart;
        if (!chartArea) return 'transparent';
        const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        g.addColorStop(0, '#4a5cff99');
        g.addColorStop(1, '#4a5cff00');
        return g;
      },
    }],
  },
  options: {
    interaction: { mode: 'index', intersect: false },
    scales: { x: sumbuNama, y: sumbuJumlah },
    plugins: { tooltip: { callbacks: { label: c => `${angka(c.raw)} gempa` } } },
    onHover: (e, item) => { e.native.target.style.cursor = item.length && !el('tahun').value ? 'pointer' : ''; },
    // Klik satu tahun untuk melihat bulannya.
    onClick: (_, item) => {
      if (!item.length || el('tahun').value) return;
      berhenti();
      el('tahun').value = TAHUN[item[0].index];
      perbarui();
    },
  },
  plugins: [tarikGaris],
});

// ---------- 3. Sebaran jam (polar area chart, seperti jam 24 angka) ----------
// Animasi masuk: jarum berputar 24 jam, dan irisan setiap jam mekar saat jarum melewatinya.
const LAMA_PUTARAN = 2000;
let jamMekar = false;
const grafikJam = new Chart(el('grafikJam'), {
  type: 'polarArea',
  data: {
    labels: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}.00–${String(i).padStart(2, '0')}.59 WIB`),
    datasets: [{ data: Array(24).fill(0), backgroundColor: [], borderColor: '#0b0d38', borderWidth: 2, hoverBackgroundColor: KREM_PENUH }],
  },
  options: {
    layout: { padding: 26 },
    animation: {
      animateRotate: false,
      delay: c => (jamMekar && c.type === 'data' ? c.dataIndex * LAMA_PUTARAN / 24 : 0),
      easing: () => (jamMekar ? 'easeOutBack' : 'easeOutQuart'),
    },
    animations: { colors: { type: 'color', properties: ['backgroundColor', 'borderColor'], duration: 0 } }, // warna tidak ikut memantul
    scales: { r: { beginAtZero: true, ticks: { display: false, maxTicksLimit: 5 }, grid: { color: '#23286f' } } },
    plugins: { tooltip: { callbacks: { label: c => `${angka(c.raw)} gempa` } } },
  },
  plugins: [{
    id: 'angkaJam', // angka 00, 06, 12, 18 di tepi lingkaran
    afterDraw({ ctx, scales: { r } }) {
      ctx.save();
      ctx.font = '600 15px "Schibsted Grotesk", Arial';
      ctx.fillStyle = KREM_PENUH;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const j = r.drawingArea + 16;
      [['00', 0, -1], ['06', 1, 0], ['12', 0, 1], ['18', -1, 0]].forEach(([t, x, y]) => ctx.fillText(t, r.xCenter + x * j, r.yCenter + y * j));
      if (sedangMasuk(r.chart)) { // jarum jam
        const sudut = r.chart.masuk * 2 * Math.PI;
        ctx.strokeStyle = '#ff7a59';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r.xCenter, r.yCenter);
        ctx.lineTo(r.xCenter + Math.sin(sudut) * r.drawingArea, r.yCenter - Math.cos(sudut) * r.drawingArea);
        ctx.stroke();
      }
      ctx.restore();
    },
  }],
});

// ---------- 4. Wilayah dan kedalaman (stacked bar chart) ----------
const angkaBatang = {
  id: 'angkaBatang', // jumlah total di ujung batang, ikut menghitung selama batangnya memanjang
  afterDatasetsDraw(chart) {
    const { ctx, scales: { x, y } } = chart;
    if (!chart.data.labels.length) return; // belum pernah terlihat
    ctx.save();
    ctx.font = '800 18px Anybody, Arial, sans-serif';
    ctx.fillStyle = KREM_PENUH;
    ctx.textBaseline = 'middle';
    urutanWilayah.forEach((w, i) => {
      const ujung = Math.max(x.left, ...chart.data.datasets.map((_, k) => chart.getDatasetMeta(k).data[i]?.x || 0));
      ctx.fillText(angka(w.n ? Math.min(w.n, Math.round(x.getValueForPixel(ujung))) : 0), ujung + 10, y.getPixelForValue(i));
    });
    ctx.restore();
  },
};
let urutanWilayah = [];
const grafikWilayah = new Chart(el('grafikWilayah'), {
  type: 'bar',
  plugins: [angkaBatang],
  data: { labels: [], datasets: KEDALAMAN.map(k => ({ label: k.nama, data: [], backgroundColor: [], borderColor: '#0b0d38', borderWidth: { right: 2 }, barPercentage: 0.72 })) },
  options: {
    indexAxis: 'y',
    interaction: { mode: 'index', axis: 'y', intersect: false },
    layout: { padding: { right: 56 } },
    animation: { delay: c => (c.type === 'data' && c.mode === 'default' && !diamkan ? c.dataIndex * 110 : 0) },
    scales: { x: { display: false, stacked: true, beginAtZero: true }, y: { ...sumbuNama, stacked: true, ticks: { color: KREM_PENUH, font: { size: 15 } } } },
    plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${angka(c.raw)} gempa` } } },
    onHover: (e, item) => { e.native.target.style.cursor = item.length ? 'pointer' : ''; },
    // Klik batang untuk memilih wilayah, klik lagi untuk membatalkan.
    onClick: (_, item) => {
      if (!item.length) return;
      const w = String(urutanWilayah[item[0].index].i);
      el('wilayah').value = el('wilayah').value === w ? '' : w;
      perbarui();
    },
  },
});

// ---------- 5. Porsi jumlah dan porsi energi (100% stacked bar chart), tidak ikut filter ----------
const energi = mag => 10 ** (4.8 + 1.5 * mag); // joule, rumus Gutenberg-Richter
const KELAS_MAG = [
  { nama: 'M 5,0–5,9', dari: 5, sampai: 6, warna: '#fff4dc', teks: '#0b0d38' },
  { nama: 'M 6,0–6,9', dari: 6, sampai: 7, warna: '#8f2a6b', teks: '#fff4dc' },
  { nama: 'M 7,0 ke atas', dari: 7, sampai: 10, warna: '#0b0d38', teks: '#fff4dc' },
];
const totalEnergi = data.reduce((a, g) => a + energi(g.mag), 0);
// Animasi masuk: kedua batang mulai dengan pembagian yang sama, lalu batang energi berubah ke porsi sebenarnya.
const PORSI = KELAS_MAG.map(k => {
  const isi = data.filter(g => g.mag >= k.dari && g.mag < k.sampai);
  return { jumlah: 100 * isi.length / data.length, energi: 100 * isi.reduce((a, g) => a + energi(g.mag), 0) / totalEnergi };
});
let energiTerbuka = false; // angka pada batang energi baru ditulis setelah pembagiannya benar
const grafikEnergi = new Chart(el('grafikEnergi'), {
  type: 'bar',
  data: {
    labels: ['Jumlah gempa', 'Energi'],
    datasets: KELAS_MAG.map(k => ({
      label: k.nama, backgroundColor: k.warna, borderColor: '#ff7a59', borderWidth: { right: 2 }, barPercentage: 0.86, categoryPercentage: 0.92, data: [],
    })),
  },
  options: {
    indexAxis: 'y',
    animation: { duration: diamkan ? 0 : 1400 },
    scales: {
      x: { display: false, stacked: true, max: 100 },
      y: { stacked: true, border: { display: false }, grid: { display: false }, ticks: { color: '#0b0d38', font: { size: 16, weight: 600 } } },
    },
    plugins: {
      legend: { display: true, position: 'bottom', align: 'start', labels: { color: '#0b0d38', boxWidth: 14, boxHeight: 14, padding: 18, font: { size: 15 } } },
      tooltip: { callbacks: { label: c => `${c.dataset.label}: ${angka(c.raw, 1)}%` } },
    },
  },
  plugins: [{
    id: 'angkaPorsi', // persentase ditulis di dalam potongan yang cukup lebar
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.font = `800 ${chart.width < 500 ? 17 : 26}px Anybody, Arial, sans-serif`;
      ctx.textBaseline = 'middle';
      chart.data.datasets.forEach((d, k) => chart.getDatasetMeta(k).data.forEach((b, i) => {
        if (i === 1 && !energiTerbuka) return;
        if (b.x - b.base < ctx.measureText('00,0%').width + 16) return;
        ctx.fillStyle = KELAS_MAG[k].teks;
        ctx.fillText(angka((b.x - b.base) / chart.scales.x.width * 100, 1) + '%', b.base + 9, b.y);
      }));
      ctx.restore();
    },
  }],
});

tampilkan('grafikEnergi', pertama => {
  const isi = energiBenar => {
    grafikEnergi.data.datasets.forEach((d, k) => { d.data = [PORSI[k].jumlah, energiBenar ? PORSI[k].energi : PORSI[k].jumlah]; });
    energiTerbuka = energiBenar;
    if (energiBenar) grafikEnergi.update(); else tumbuhkan(grafikEnergi);
  };
  isi(!pertama);
  if (pertama) setTimeout(isi, 1700, true);
});

// ---------- Angka ringkasan dengan animasi count-up ----------
const nilaiKini = {};
const hitungan = {};
function hitungNaik(id, tujuan, tulis) {
  cancelAnimationFrame(hitungan[id]);
  const awal = nilaiKini[id] ?? 0;
  const mulai = performance.now();
  const lama = diamkan ? 0 : 900;
  const langkah = kini => {
    const t = lama ? Math.min(1, Math.max(0, (kini - mulai) / lama)) : 1;
    nilaiKini[id] = awal + (tujuan - awal) * (1 - (1 - t) ** 3);
    el(id).textContent = tulis(nilaiKini[id]);
    if (t < 1) hitungan[id] = requestAnimationFrame(langkah);
  };
  langkah(mulai);
}

// ---------- Membaca filter lalu memperbarui semua tampilan ----------
function perbarui() {
  const wilayah = el('wilayah').value;
  const tahun = Number(el('tahun').value);
  const batas = Number(el('magnitudo').value);
  const cocokWilayah = g => wilayah === '' || g.wilayah === Number(wilayah);
  const cocokTahun = g => !tahun || g.tahun === tahun;
  const dasar = data.filter(g => g.mag >= batas);
  const terpilih = dasar.filter(g => cocokWilayah(g) && cocokTahun(g));
  const n = terpilih.length;

  // Peta
  tampilkan('grafikPeta', pertama => {
    grafikPeta.data.datasets.forEach((d, i) => { d.data = terpilih.filter(g => g.kelas === i); });
    grafikPeta.update('none');
    if (pertama) putarMasuk(grafikPeta, 2800);
  });

  // Angka ringkasan
  const besar = terpilih.filter(g => g.mag >= 6).length;
  const perKelas = KEDALAMAN.map((_, i) => terpilih.filter(g => g.kelas === i).length);
  const terkuat = [...terpilih].sort((a, b) => b.mag - a.mag || b.waktu.localeCompare(a.waktu));
  tampilkan('ringkasan', () => {
    hitungNaik('kpiJumlah', n, v => angka(Math.round(v)));
    hitungNaik('kpiBesar', besar, v => angka(Math.round(v)));
    hitungNaik('kpiDangkal', n ? 100 * perKelas[0] / n : 0, v => angka(v, 1) + '%');
    hitungNaik('kpiKuat', n ? terkuat[0].mag : 0, v => (n ? 'M ' + angka(v, 1) : 'Tidak ada'));
  });
  el('ketJumlah').textContent = tahun ? `rata-rata ${angka(n / 12, 1)} per bulan` : `rata-rata ${angka(n / 10, 1)} per tahun`;
  el('ketBesar').textContent = `${persen(besar, n)} dari gempa terpilih`;
  el('ketDangkal').textContent = `${angka(perKelas[0])} gempa di bawah 70 km`;
  el('ketKuat').textContent = n ? `${terkuat[0].lokasi}, ${tanggal(terkuat[0])}` : 'Longgarkan filter';

  // Tren: per tahun, atau per bulan jika satu tahun dipilih
  const label = tahun ? BULAN : TAHUN;
  const deret = label.map((t, i) => (tahun
    ? terpilih.filter(g => g.bulan === i).length
    : terpilih.filter(g => g.tahun === t).length));
  tampilkan('grafikTren', pertama => {
    grafikTren.data.labels = label;
    grafikTren.data.datasets[0].data = deret;
    grafikTren.update(pertama ? 'none' : undefined);
    if (pertama) putarMasuk(grafikTren, 2400);
  });
  const puncak = Math.max(...deret);
  const saatPuncak = label.filter((_, i) => deret[i] === puncak);
  el('judulTren').textContent = tahun ? `Jumlah gempa per bulan, ${tahun}` : 'Jumlah gempa per tahun';
  el('ketTren').textContent = n
    ? `Terbanyak pada ${saatPuncak.join(', ')}: ${angka(puncak)} gempa.${tahun ? '' : ' Klik satu tahun untuk melihat bulannya.'}`
    : 'Tidak ada gempa yang cocok dengan filter ini.';

  // Jam kejadian
  const perJam = Array(24).fill(0);
  terpilih.forEach(g => perJam[Number(g.waktu.slice(11, 13))]++);
  tampilkan('grafikJam', pertama => {
    grafikJam.data.datasets[0].data = perJam;
    grafikJam.data.datasets[0].backgroundColor = perJam.map((_, i) => (i >= 6 && i < 18 ? '#8f9bff' : '#4a5cff'));
    jamMekar = pertama;
    if (pertama) tumbuhkan(grafikJam); else grafikJam.update();
    jamMekar = false;
    if (pertama) putarMasuk(grafikJam, LAMA_PUTARAN);
  });
  const siang = perJam.slice(6, 18).reduce((a, b) => a + b, 0);
  el('ketJam').textContent = n
    ? `Pukul 06.00–17.59 ada ${angka(siang)} gempa (biru muda), sisanya ${angka(n - siang)} pada malam sampai dini hari.`
    : 'Tidak ada gempa yang cocok dengan filter ini.';

  // Wilayah: selalu menampilkan semua, wilayah yang tidak dipilih dibuat redup
  urutanWilayah = WILAYAH.map((nama, i) => {
    const isi = dasar.filter(g => g.wilayah === i && cocokTahun(g));
    return { nama, i, n: isi.length, kelas: KEDALAMAN.map((_, k) => isi.filter(g => g.kelas === k).length) };
  }).sort((a, b) => b.n - a.n);
  const total = urutanWilayah.reduce((a, w) => a + w.n, 0);
  tampilkan('grafikWilayah', pertama => {
    grafikWilayah.data.labels = urutanWilayah.map(w => (innerWidth < 821 && w.nama.includes('&') ? ['Bali & Nusa', 'Tenggara'] : w.nama));
    grafikWilayah.data.datasets.forEach((d, k) => {
      d.data = urutanWilayah.map(w => w.kelas[k]);
      d.backgroundColor = urutanWilayah.map(w => KEDALAMAN[k].warna + (wilayah === '' || w.i === Number(wilayah) ? '' : '40'));
    });
    if (pertama) tumbuhkan(grafikWilayah); else grafikWilayah.update();
  });
  const sorot = urutanWilayah.find(w => String(w.i) === wilayah) ?? urutanWilayah[0];
  el('ketWilayah').textContent = total
    ? `${sorot.nama} mencatat ${angka(sorot.n)} dari ${angka(total)} gempa (${persen(sorot.n, total)}). Klik batang untuk memilih wilayah.`
    : 'Tidak ada gempa yang cocok dengan filter ini.';

  // Tabel
  el('tabel').innerHTML = terkuat.slice(0, 10).map((g, i) => `<tr style="--i:${i}">
    <td><span class="mag"><b>${angka(g.mag, 1)}</b><i class="${KEDALAMAN[g.kelas].nama.toLowerCase()}" style="--p:${(g.mag - 4.5) * 32}"></i></span></td>
    <td>${g.lokasi}<span class="tgl"><br>${tanggal(g)}</span></td><td>${tanggal(g)}, ${g.waktu.slice(11)}</td><td class="n">${angka(g.km, 1)} km</td></tr>`).join('');
  tampilkan('tabel', pertama => {
    el('tabel').className = pertama ? 'masuk' : ''; // baris masuk bergantian, lihat style.css
  });
}

// ---------- Kontrol ----------
WILAYAH.forEach((nama, i) => el('wilayah').add(new Option(nama, i)));
[...TAHUN].reverse().forEach(t => el('tahun').add(new Option(t, t)));

let jeda = null;
function berhenti() {
  clearInterval(jeda);
  jeda = null;
  el('putar').textContent = 'Putar per tahun';
}
el('putar').onclick = () => {
  if (jeda) return berhenti();
  let i = 0;
  const maju = () => {
    if (i === TAHUN.length) { berhenti(); el('tahun').value = ''; } else { el('tahun').value = TAHUN[i++]; }
    perbarui();
  };
  el('putar').textContent = 'Berhenti';
  maju();
  jeda = setInterval(maju, 1800);
};
el('filter').onchange = () => { berhenti(); perbarui(); };
el('filter').onreset = () => setTimeout(() => { berhenti(); perbarui(); });

// Data disiapkan sekarang, tetapi setiap grafik baru digambar saat pertama kali terlihat di layar.
if (!diamkan) el('tabel').className = 'belum';
document.fonts.ready.then(() => {
  perbarui();
  ['grafikEnergi', 'ringkasan', 'grafikPeta', 'grafikTren', 'grafikJam', 'grafikWilayah', 'tabel'].forEach(id => pengamatGrafik.observe(el(id)));
});
