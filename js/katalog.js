import { getMahasiswa, getProgramList, getPersyaratan, isTutup, keluar, wajibMasuk, getDaftarPengajuan } from './service.js';
import { $, esc, ikon, tanggal, pillMahasiswa, badgePengajuan } from './components.js';

let semua = [];
let mhs;
let aktif = 'Semua';
let timer;
let pemicu;

const cocok = (p) => !isTutup(p) && !p.sudahMengajukan && mhs.ipk >= p.minIpk && mhs.semester >= p.minSemester;
const filter = {
  'Semua': () => true,
  'Dibuka': (p) => !isTutup(p),
  'Memenuhi Syarat': cocok,
  'Ditutup': isTutup
};
const nada = (p) => (isTutup(p) ? 'tone-slate' : cocok(p) ? 'tone-lilac' : 'tone-sky');
const badge = (p) => `<span class="badge ${isTutup(p) ? 'gray' : 'sky'}">${isTutup(p) ? 'Ditutup' : 'Dibuka'}</span>${cocok(p) ? '<span class="badge lilac">Cocok 100%</span>' : ''}`;

function render() {
  const kata = $('#cari').value.trim().toLowerCase();
  const dicari = semua.filter((p) => `${p.nama} ${p.deskripsi}`.toLowerCase().includes(kata));
  $('#tabs').innerHTML = Object.keys(filter).map((nama) =>
    `<button class="${nama === aktif ? 'active' : ''}" data-tab="${nama}">${nama} (${dicari.filter(filter[nama]).length})</button>`).join('');
  $('#daftar').innerHTML = dicari.filter(filter[aktif]).map((p) => `
    <article class="card program ${nada(p)}">
      <div class="card-head"><div class="badges">${badge(p)}</div></div>
      <div class="card-body">
        <h3>${esc(p.nama)}</h3>
        <p>${esc(p.deskripsi)}</p>
        <p><i data-lucide="calendar"></i> Tutup ${tanggal(p.periodeTutup)}</p>
        <button class="btn" data-id="${p.id}">Periksa Syarat &amp; Ajukan</button>
      </div>
    </article>`).join('') || '<p>Program tidak ditemukan.</p>';
  ikon();
}

function hitungMundur(p) {
  const sisa = new Date(`${p.periodeTutup}T23:59:59+07:00`).getTime() - Date.now();
  if (isTutup(p) || sisa <= 0) return 'Pendaftaran sudah berakhir';
  const d = Math.floor(sisa / 86400000);
  const j = Math.floor(sisa / 3600000) % 24;
  const m = Math.floor(sisa / 60000) % 60;
  const s = Math.floor(sisa / 1000) % 60;
  return `Sisa waktu: ${d} hari ${j} jam ${m} menit ${s} detik`;
}

function tutupDrawer() {
  clearInterval(timer);
  $('#drawer').classList.remove('open');
  $('#drawer').inert = true;
  $('#overlay').hidden = true;
  pemicu?.focus();
}

async function bukaDrawer(p) {
  const syarat = await getPersyaratan(p.id);
  const pesan = isTutup(p) ? 'Pendaftaran program ini sudah ditutup (BR-03).'
    : p.sudahMengajukan ? 'Anda sudah mengajukan program ini (BR-02).' : '';
  const alasan = pesan;
  $('#drawer').innerHTML = `
    <div class="row"><div class="badges">${badge(p)}</div><button class="btn ghost" id="tutup">Tutup</button></div>
    <h2>${esc(p.nama)}</h2>
    <p>${esc(p.deskripsi)}</p>
    <p>IPK minimal ${p.minIpk.toFixed(2)} • Semester minimal ${p.minSemester} • Tutup ${tanggal(p.periodeTutup)}</p>
    <div class="countdown" id="mundur">${hitungMundur(p)}</div>
    <h3>Persyaratan Berkas</h3>
    <table>
      <thead><tr><th>Urutan</th><th>Berkas</th><th>Sifat</th></tr></thead>
      <tbody>${syarat.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.nama)}</td><td><span class="badge ${s.wajib ? 'rose' : 'gray'}">${s.wajib ? 'Wajib' : 'Opsional'}</span></td></tr>`).join('')}</tbody>
    </table>
    <p>Gabungkan semua dokumen menjadi 1 file PDF, maksimal 5 MB.</p>
    ${alasan ? `<div class="alert" role="alert">${alasan}</div><button class="btn block" disabled>Lanjut ke Pengisian Berkas</button>`
    : `<a class="btn block" href="ajukan.html?id=${p.id}">Lanjut ke Pengisian Berkas</a>`}`;
  $('#drawer').inert = false;
  $('#drawer').classList.add('open');
  $('#overlay').hidden = false;
  $('#tutup').addEventListener('click', tutupDrawer);
  $('#tutup').focus({ preventScroll: true });
  clearInterval(timer);
  timer = setInterval(() => { $('#mundur').textContent = hitungMundur(p); }, 1000);
}

$('#cari').addEventListener('input', () => mhs && render());
$('#tabs').addEventListener('click', (e) => {
  const tombol = e.target.closest('[data-tab]');
  if (!tombol) return;
  aktif = tombol.dataset.tab;
  render();
});
$('#daftar').addEventListener('click', (e) => {
  const tombol = e.target.closest('[data-id]');
  if (!tombol) return;
  pemicu = tombol;
  bukaDrawer(semua.find((p) => p.id === Number(tombol.dataset.id)));
});
$('#overlay').addEventListener('click', tutupDrawer);
document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('#overlay').hidden && tutupDrawer());

$('#keluar').addEventListener('click', () => {
  keluar();
  location.replace('login.html');
});

if (wajibMasuk()) {
  try {
    [mhs, semua] = await Promise.all([getMahasiswa(), getProgramList()]);
    pillMahasiswa(mhs);
    badgePengajuan(await getDaftarPengajuan());
    render();
  } catch (error) {
    $('#daftar').textContent = error.message;
  }
}

window.addEventListener('storage', async (e) => {
  if (e.key !== 'lumina.program' || !mhs) return;
  semua = await getProgramList();
  render();
});
