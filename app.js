// Dashboard Lindu. Data: GEMPA dan WILAYAH (data.js), garis pantai: PETA (peta.js).

const el = id => document.getElementById(id);
const angka = (n, desimal = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
const persen = (a, b) => (b ? angka(100 * a / b, 1) : '0') + '%';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const TAHUN = Array.from({ length: 10 }, (_, i) => 2016 + i);
const KEDALAMAN = [
  { nama: 'Dangkal', warna: '#f0653f' },
  { nama: 'Menengah', warna: '#e3ab2f' },
  { nama: 'Dalam', warna: '#4a97d6' },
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

// ---------- Pengaturan umum Chart.js ----------
Chart.defaults.font.family = 'Archivo, "Segoe UI", Arial, sans-serif';
Chart.defaults.font.size = 13;
Chart.defaults.color = '#566874';
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.animation.duration = diamkan ? 0 : 900;
Chart.defaults.plugins.legend.display = false;
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.displayColors = false;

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
  for (const [kelompok, warna] of [['tetangga', '#182c39'], ['indonesia', '#34505f']]) {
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
const skalaPeta = c => Math.max(0.55, Math.min(1, c.chart.width / 1100));
const grafikPeta = new Chart(el('grafikPeta'), {
  type: 'scatter',
  data: {
    datasets: KEDALAMAN.map(k => ({
      label: k.nama, data: [], backgroundColor: k.warna + '99', borderColor: k.warna, borderWidth: 0.5,
      pointRadius: c => (c.raw ? (2 + (c.raw.mag - 5) * 5) * skalaPeta(c) : 0),
      pointHoverRadius: c => (c.raw ? (5 + (c.raw.mag - 5) * 5) * skalaPeta(c) : 0),
    })),
  },
  options: {
    animation: { duration: diamkan ? 0 : 600 },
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
  plugins: [garisPantai],
});

// ---------- 2. Tren (line chart) ----------
const sumbuJumlah = { beginAtZero: true, border: { display: false }, grid: { color: '#e6ebee' }, ticks: { precision: 0 } };
const sumbuNama = { border: { display: false }, grid: { display: false } };
const grafikTren = new Chart(el('grafikTren'), {
  type: 'line',
  data: { labels: [], datasets: [{ data: [], borderColor: '#16242e', backgroundColor: '#16242e', borderWidth: 2.5, pointRadius: 4, pointHoverRadius: 7 }] },
  options: {
    interaction: { mode: 'index', intersect: false },
    scales: { x: sumbuNama, y: sumbuJumlah },
    plugins: { tooltip: { callbacks: { label: c => `${angka(c.raw)} gempa` } } },
  },
});

// ---------- 3. Perbandingan wilayah (bar chart) ----------
const angkaBatang = {
  id: 'angkaBatang',
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.font = '600 14px Archivo, Arial, sans-serif';
    ctx.fillStyle = '#16242e';
    ctx.textBaseline = 'middle';
    const { x, y } = chart.scales;
    chart.getDatasetMeta(0).data.forEach((batang, i) => {
      const ujung = Math.max(x.left, batang.x || 0); // saat animasi baru mulai, ujung batang belum terbentuk
      ctx.fillText(angka(chart.data.datasets[0].data[i]), ujung + 8, y.getPixelForValue(i));
    });
    ctx.restore();
  },
};
const grafikWilayah = new Chart(el('grafikWilayah'), {
  type: 'bar',
  plugins: [angkaBatang],
  data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderRadius: 3, barPercentage: 0.75 }] },
  options: {
    indexAxis: 'y',
    layout: { padding: { right: 44 } },
    scales: { x: { display: false, beginAtZero: true }, y: sumbuNama },
    plugins: { tooltip: { callbacks: { label: c => `${angka(c.raw)} gempa` } } },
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
let urutanWilayah = [];

// ---------- 4. Proporsi kedalaman (doughnut chart) ----------
const grafikKedalaman = new Chart(el('grafikKedalaman'), {
  type: 'doughnut',
  data: { labels: KEDALAMAN.map(k => k.nama), datasets: [{ data: [], backgroundColor: KEDALAMAN.map(k => k.warna), borderWidth: 2 }] },
  options: {
    cutout: '58%',
    plugins: {
      legend: { display: true, position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxHeight: 8, padding: 18, font: { size: 14 } } },
      tooltip: { callbacks: { label: c => `${angka(c.raw)} gempa (${persen(c.raw, c.dataset.data.reduce((a, b) => a + b, 0))})` } },
    },
  },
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
let sudahMuncul = false;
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
  grafikPeta.data.datasets.forEach((d, i) => { d.data = terpilih.filter(g => g.kelas === i); });
  grafikPeta.update(sudahMuncul ? 'none' : undefined); // animasi masuk hanya saat halaman dibuka
  sudahMuncul = true;

  // Angka ringkasan
  const besar = terpilih.filter(g => g.mag >= 6).length;
  const perKelas = KEDALAMAN.map((_, i) => terpilih.filter(g => g.kelas === i).length);
  const terkuat = [...terpilih].sort((a, b) => b.mag - a.mag || b.waktu.localeCompare(a.waktu));
  hitungNaik('kpiJumlah', n, v => angka(Math.round(v)));
  hitungNaik('kpiBesar', besar, v => angka(Math.round(v)));
  hitungNaik('kpiDangkal', n ? 100 * perKelas[0] / n : 0, v => angka(v, 1) + '%');
  hitungNaik('kpiKuat', n ? terkuat[0].mag : 0, v => (n ? 'M ' + angka(v, 1) : 'Tidak ada'));
  el('ketJumlah').textContent = tahun ? `rata-rata ${angka(n / 12, 1)} per bulan` : `rata-rata ${angka(n / 10, 1)} per tahun`;
  el('ketBesar').textContent = `${persen(besar, n)} dari gempa terpilih`;
  el('ketDangkal').textContent = `${angka(perKelas[0])} gempa di bawah 70 km`;
  el('ketKuat').textContent = n ? `${terkuat[0].lokasi}, ${tanggal(terkuat[0])}` : 'Longgarkan filter';

  // Tren: per tahun, atau per bulan jika satu tahun dipilih
  const label = tahun ? BULAN : TAHUN;
  const deret = label.map((t, i) => (tahun
    ? terpilih.filter(g => g.bulan === i).length
    : terpilih.filter(g => g.tahun === t).length));
  grafikTren.data.labels = label;
  grafikTren.data.datasets[0].data = deret;
  grafikTren.update();
  const puncak = Math.max(...deret);
  const saatPuncak = label.filter((_, i) => deret[i] === puncak);
  el('judulTren').textContent = tahun ? `Jumlah gempa per bulan, ${tahun}` : 'Jumlah gempa per tahun';
  el('ketTren').textContent = n
    ? `Terbanyak pada ${saatPuncak.join(', ')}: ${angka(puncak)} gempa.`
    : 'Tidak ada gempa yang cocok dengan filter ini.';

  // Wilayah: selalu menampilkan semua, wilayah terpilih diberi warna
  urutanWilayah = WILAYAH.map((nama, i) => ({ nama, i, n: dasar.filter(g => g.wilayah === i && cocokTahun(g)).length }))
    .sort((a, b) => b.n - a.n);
  const total = urutanWilayah.reduce((a, w) => a + w.n, 0);
  grafikWilayah.data.labels = urutanWilayah.map(w => w.nama);
  grafikWilayah.data.datasets[0].data = urutanWilayah.map(w => w.n);
  grafikWilayah.data.datasets[0].backgroundColor = urutanWilayah.map(w => (wilayah === '' || w.i === Number(wilayah) ? '#2f5566' : '#c6d1d7'));
  grafikWilayah.update();
  const sorot = urutanWilayah.find(w => String(w.i) === wilayah) ?? urutanWilayah[0];
  el('ketWilayah').textContent = total
    ? `${sorot.nama} mencatat ${angka(sorot.n)} dari ${angka(total)} gempa (${persen(sorot.n, total)}). Klik batang untuk memilih wilayah.`
    : 'Tidak ada gempa yang cocok dengan filter ini.';

  // Kedalaman
  grafikKedalaman.data.datasets[0].data = perKelas;
  grafikKedalaman.update();
  el('ketKedalaman').textContent = n
    ? KEDALAMAN.map((k, i) => `${k.nama} ${persen(perKelas[i], n)}`).join(', ') + '.'
    : 'Tidak ada gempa yang cocok dengan filter ini.';

  // Tabel
  el('tabel').innerHTML = terkuat.slice(0, 10).map(g => `<tr><td>${tanggal(g)}, ${g.waktu.slice(11)}</td><td>${g.lokasi}</td>
    <td>${WILAYAH[g.wilayah]}</td><td class="n">${angka(g.mag, 1)}</td><td class="n">${angka(g.km, 1)} km</td></tr>`).join('');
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

document.fonts.ready.then(perbarui);
