/* ==========================================================================
   Lumina Grant — js/ajukan.js
   Halaman formulir pengajuan:
   - memuat profil, program, dan persyaratan berkas dari service.js
   - dropzone dinamis dengan validasi format & ukuran di sisi klien
   - pratinjau berkas (gambar / PDF) di dialog
   - panel ringkasan live + stepper live
   - submit: validasi ulang → POST via service.js → redirect ke tiket.html
   ========================================================================== */

import {
  getMahasiswa, getProgram, getPersyaratan, submitPengajuan, cekAturanBisnis, ServiceError, BR,
} from './service.js';
import {
  escapeHtml, formatTanggal, formatRupiah, formatUkuran, ikon, initIcons, toast,
} from './components.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --------------------------------------------------------------------------
   STATE
   -------------------------------------------------------------------------- */

const state = {
  mahasiswa: null,
  program: null,
  persyaratan: [],     // sudah dinormalisasi
  berkas: {},          // kode → { file, url }   (hanya berkas valid)
  galat: {},           // kode → pesan galat
  terkunci: null,      // { judul, pesan, tipe } bila program tidak dapat diajukan
  mengirim: false,
  terkirim: false,
};

/* --------------------------------------------------------------------------
   NORMALISASI & VALIDASI
   -------------------------------------------------------------------------- */

/**
 * Menyeragamkan nama field persyaratan.
 * Mendukung `formatIzin` / `maksUkuranMb` (kontrak API) maupun `format` / `maksMB` (mock).
 */
function normalisasiSyarat(s) {
  const format = (s.formatIzin ?? s.format ?? []).map((f) => String(f).toUpperCase());
  return {
    ...s,
    format,
    formatIzin: format,
    maksMB: s.maksUkuranMb ?? s.maksMB ?? 2,
    maksUkuranMb: s.maksUkuranMb ?? s.maksMB ?? 2,
  };
}

const ekstensiDari = (nama) => (nama.includes('.') ? nama.split('.').pop() : '').toUpperCase().replace('JPEG', 'JPG');
const formatTeks = (s) => s.format.join('/');

/** @returns {string|null} pesan galat, atau null bila valid */
function validasiFile(file, s) {
  const ekstensi = ekstensiDari(file.name);
  if (!s.format.includes(ekstensi)) return `Format file tidak didukung (Hanya ${formatTeks(s)})`;
  if (file.size > s.maksMB * 1024 * 1024) return `Ukuran file melebihi batas ${s.maksMB} MB`;
  if (file.size === 0) return 'Berkas kosong. Pilih berkas lain';
  return null;
}

const pesanBelumAda = (s) => `Dokumen wajib "${s.nama}" belum dilampirkan`;
const cariSyarat = (kode) => state.persyaratan.find((s) => s.kode === kode);
const elItem = (kode) => $$('.upload-item').find((el) => el.dataset.kode === kode);

const hitung = () => {
  const wajib = state.persyaratan.filter((s) => s.wajib);
  const siap = wajib.filter((s) => state.berkas[s.kode]).length;
  return { total: wajib.length, siap, lengkap: wajib.length > 0 && siap === wajib.length };
};

/* --------------------------------------------------------------------------
   ATURAN BISNIS (penjagaan sebelum form dipakai)
   -------------------------------------------------------------------------- */

function evaluasiProgram(program, mhs) {
  const batas = new Date(`${program.tanggalTutup}T23:59:59+07:00`);
  if (program.status === 'Ditutup' || Date.now() > batas.getTime()) {
    return { kode: BR.PROGRAM_DITUTUP, tipe: 'error', judul: 'Pendaftaran program ini telah berakhir', pesan: `Tenggat pendaftaran ${formatTanggal(program.tanggalTutup)} sudah terlewat.` };
  }
  if (program.sudahMengajukan) {
    return { kode: BR.SUDAH_MENGAJUKAN, tipe: 'warn', judul: 'Anda sudah terdaftar pada program ini', pesan: 'Setiap mahasiswa hanya dapat mengajukan satu kali per program.' };
  }
  const cek = cekAturanBisnis({ ...program, status: 'Dibuka', sudahMengajukan: false }, mhs);
  if (!cek.boleh) return { kode: cek.kode, tipe: 'warn', judul: 'Syarat belum terpenuhi', pesan: cek.pesan };
  return null;
}

function kunciForm(info) {
  state.terkunci = info;
  $('#banner-kunci').innerHTML = `
    <div class="notice ${info.tipe === 'error' ? 'notice--error' : 'notice--warn'}" role="alert">
      ${ikon(info.tipe === 'error' ? 'lock' : 'circle-alert')}
      <div><strong>${escapeHtml(info.judul)}</strong><br>${escapeHtml(info.pesan)}
        <div style="margin-top:10px"><a class="btn btn--sm btn--soft" href="katalog.html">${ikon('arrow-left')}Kembali ke Katalog</a></div>
      </div>
    </div>`;
  $('#btn-kirim').disabled = true;
  $('#btn-kirim').setAttribute('aria-disabled', 'true');
  renderUnggah();
  renderPanel();
  initIcons($('#banner-kunci'));
}

/* --------------------------------------------------------------------------
   RENDER: HEADER & PROFIL
   -------------------------------------------------------------------------- */

function renderHeader(program) {
  document.title = `Ajukan ${program.nama} — Lumina Grant`;
  $('#judul-program').textContent = program.nama;
  $('#sub-program').innerHTML = `
    <span>${ikon('building-2')}${escapeHtml(program.penyelenggara)}</span>
    <span>${ikon('calendar-clock')}Tutup ${escapeHtml(formatTanggal(program.tanggalTutup))}</span>
    <span>${ikon('wallet')}${formatRupiah(program.nominal)} ${escapeHtml(program.periodeNominal)}</span>`;
  $('#panel-program').textContent = `${program.nama} • ${program.penyelenggara}`;
  initIcons($('#sub-program'));
}

function renderProfil(mhs) {
  const nilai = {
    nim: mhs.nim, nama: mhs.nama, email: mhs.email, programStudi: mhs.programStudi,
    semester: `Semester ${mhs.semester}`, ipk: mhs.ipk.toFixed(2),
  };
  Object.entries(nilai).forEach(([kunci, isi]) => {
    const el = $(`[data-profil="${kunci}"]`);
    if (el) el.textContent = isi;
  });
}

/* --------------------------------------------------------------------------
   RENDER: STEPPER LIVE
   -------------------------------------------------------------------------- */

function renderStepper() {
  const { lengkap } = hitung();
  const profilOk = Boolean(state.mahasiswa);
  const status = [
    profilOk ? 'done' : 'active',
    !profilOk ? '' : (lengkap || state.terkirim ? 'done' : 'active'),
    state.terkirim ? 'done' : (lengkap ? 'active' : ''),
  ];

  status.forEach((st, i) => {
    const li = $(`#step-${i + 1}`);
    li.classList.toggle('is-done', st === 'done');
    li.classList.toggle('is-active', st === 'active');
    if (st === 'active') li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    const dot = $('.step__dot', li);
    dot.innerHTML = st === 'done' ? ikon('check') : String(i + 1);
    const label = $('.step__label', li);
    label.setAttribute('aria-label', `${label.textContent}${st === 'done' ? ', selesai' : st === 'active' ? ', sedang berlangsung' : ''}`);
  });
  initIcons($('#stepper'));
}

/* --------------------------------------------------------------------------
   RENDER: ITEM UNGGAH
   -------------------------------------------------------------------------- */

const accept = (s) => s.format.flatMap((f) => (f === 'JPG' ? ['.jpg', '.jpeg'] : [`.${f.toLowerCase()}`])).join(',');

function ikonBerkas(file) {
  return ekstensiDari(file.name) === 'PDF' ? 'file-text' : 'image';
}

function templateFileCard(s, entri) {
  const { file } = entri;
  return `
    <div class="file-card">
      <div class="file-card__top">
        <span class="req-item__icon" style="background:var(--mint-100);color:var(--mint-700)">${ikon(ikonBerkas(file))}</span>
        <div class="file-card__info">
          <p class="file-card__name">${escapeHtml(file.name)}</p>
          <p class="small muted">${formatUkuran(file.size)} • ${escapeHtml(ekstensiDari(file.name))}</p>
        </div>
        <div class="file-card__actions">
          <button class="btn btn--sm btn--soft" type="button" data-aksi="pratinjau" data-kode="${escapeHtml(s.kode)}">${ikon('eye')}Pratinjau</button>
          <button class="btn btn--sm" type="button" data-aksi="hapus" data-kode="${escapeHtml(s.kode)}" aria-label="Hapus berkas ${escapeHtml(s.nama)}" ${state.mengirim || state.terkunci ? 'disabled' : ''}>${ikon('trash-2')}Hapus</button>
        </div>
      </div>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" aria-label="Kesiapan berkas ${escapeHtml(s.nama)}"><div class="progress__bar" style="width:100%"></div></div>
      <div class="file-card__status"><span>${ikon('circle-check')} Siap dikirim</span><span>100%</span></div>
    </div>`;
}

function templateDropzone(s, galat) {
  const deskripsiId = `err-${s.kode}`;
  return `
    <label class="dropzone dropzone--compact ${galat ? 'is-invalid' : ''}">
      <span class="dropzone__icon">${ikon('cloud-upload')}</span>
      <span>
        <span class="dropzone__title">Tarik berkas ke sini atau <u>pilih dari perangkat</u></span>
        <span class="dropzone__hint">${escapeHtml(formatTeks(s))} • maks. ${s.maksMB} MB</span>
      </span>
      <input type="file" data-kode="${escapeHtml(s.kode)}" accept="${escapeHtml(accept(s))}"
             aria-label="Unggah ${escapeHtml(s.nama)}" ${galat ? `aria-invalid="true" aria-describedby="${escapeHtml(deskripsiId)}"` : ''}
             ${state.terkunci || state.mengirim ? 'disabled' : ''}>
    </label>`;
}

function isiItem(s) {
  const entri = state.berkas[s.kode];
  const galat = state.galat[s.kode];
  return `
    <div class="upload-head">
      <span class="req-item__icon">${ikon(s.ikon || 'file')}</span>
      <div class="grow">
        <h3 class="upload-title">${escapeHtml(s.nama)}
          <span class="req-item__tag ${s.wajib ? '' : 'req-item__tag--opsional'}">${s.wajib ? 'Wajib' : 'Opsional'}</span>
        </h3>
        ${s.deskripsi ? `<p class="small muted">${escapeHtml(s.deskripsi)}</p>` : ''}
      </div>
    </div>
    ${entri ? templateFileCard(s, entri) : templateDropzone(s, galat)}
    ${galat ? `<p class="field-error" id="err-${escapeHtml(s.kode)}" role="alert">${ikon('circle-alert')}<span>${escapeHtml(galat)}</span></p>` : ''}`;
}

const kelasItem = (s) => ['upload-item', state.berkas[s.kode] ? 'is-ready' : '', state.galat[s.kode] ? 'is-invalid' : ''].filter(Boolean).join(' ');

function renderUnggah() {
  const daftar = $('#daftar-unggah');
  daftar.setAttribute('aria-busy', 'false');
  daftar.innerHTML = state.persyaratan
    .map((s) => `<article class="${kelasItem(s)}" data-kode="${escapeHtml(s.kode)}">${isiItem(s)}</article>`)
    .join('');
  initIcons(daftar);
}

function renderItem(kode, { animasi = false } = {}) {
  const s = cariSyarat(kode);
  const el = elItem(kode);
  if (!s || !el) return;
  el.className = kelasItem(s);
  el.innerHTML = isiItem(s);
  initIcons(el);
  if (animasi) {
    const bar = $('.progress__bar', el);
    if (bar) { // bar mengisi dari 0 ke 100% agar terasa responsif
      bar.style.width = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '100%'; }));
    }
  }
}

/* --------------------------------------------------------------------------
   RENDER: PANEL KANAN
   -------------------------------------------------------------------------- */

function renderPanel() {
  const { total, siap } = hitung();
  const persen = total ? Math.round((siap / total) * 100) : 0;

  $('#panel-counter').innerHTML = `<strong>${siap} dari ${total}</strong> Dokumen Wajib Siap`;
  $('#panel-progress').setAttribute('aria-valuenow', String(persen));
  $('#panel-bar').style.width = `${persen}%`;

  $('#panel-checklist').innerHTML = state.persyaratan.map((s) => {
    const status = state.berkas[s.kode] ? 'ok' : state.galat[s.kode] ? 'gagal' : 'pending';
    const simbol = status === 'ok' ? 'circle-check' : status === 'gagal' ? 'circle-x' : 'circle';
    const teks = status === 'ok' ? 'siap' : status === 'gagal' ? 'perlu diperbaiki' : s.wajib ? 'belum dilampirkan' : 'opsional';
    return `<li><button class="cek-item ${status}" type="button" data-aksi="ke-item" data-kode="${escapeHtml(s.kode)}">
      ${ikon(simbol)}<span class="grow">${escapeHtml(s.nama)}</span><small>${teks}</small></button></li>`;
  }).join('');
  initIcons($('#panel-checklist'));
  renderStepper();
}

/* --------------------------------------------------------------------------
   INTERAKSI BERKAS
   -------------------------------------------------------------------------- */

function lepasUrl(kode) {
  const entri = state.berkas[kode];
  if (entri?.url) URL.revokeObjectURL(entri.url);
}

function tanganiFile(kode, file) {
  const s = cariSyarat(kode);
  if (!s || !file || state.mengirim || state.terkunci) return;

  const galat = validasiFile(file, s);
  if (galat) {
    lepasUrl(kode);
    delete state.berkas[kode];
    state.galat[kode] = galat;
    renderItem(kode);
    renderPanel();
    return;
  }

  lepasUrl(kode);
  delete state.galat[kode];
  state.berkas[kode] = { file, url: URL.createObjectURL(file) };
  renderItem(kode, { animasi: true });
  renderPanel();
}

function hapusFile(kode) {
  lepasUrl(kode);
  delete state.berkas[kode];
  delete state.galat[kode];
  renderItem(kode);
  renderPanel();
  elItem(kode)?.querySelector('input[type="file"]')?.focus(); // fokus kembali ke dropzone
}

function gulirKe(kode, { sorot = false } = {}) {
  const el = elItem(kode);
  if (!el) return;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  const input = $('input[type="file"]', el);
  input?.focus({ preventScroll: true });
  if (sorot) {
    el.classList.remove('is-highlight');
    void el.offsetWidth; // memulai ulang animasi
    el.classList.add('is-highlight');
    setTimeout(() => el.classList.remove('is-highlight'), 1500);
  }
}

/* --------------------------------------------------------------------------
   PRATINJAU
   -------------------------------------------------------------------------- */

function bukaPratinjau(kode) {
  const entri = state.berkas[kode];
  const s = cariSyarat(kode);
  if (!entri || !s) return;

  const { file, url } = entri;
  const adalahPdf = ekstensiDari(file.name) === 'PDF';
  $('#pratinjau-judul').textContent = s.nama;
  $('#pratinjau-info').textContent = `${file.name} • ${formatUkuran(file.size)}`;
  $('#pratinjau-tab').href = url;
  $('#pratinjau-isi').innerHTML = adalahPdf
    ? `<iframe src="${url}" title="Pratinjau ${escapeHtml(s.nama)}"></iframe>`
    : `<img src="${url}" alt="Pratinjau ${escapeHtml(s.nama)}">`;
  initIcons($('#dialog-pratinjau'));
  $('#dialog-pratinjau').showModal();
}

function tutupPratinjau() {
  const dialog = $('#dialog-pratinjau');
  if (dialog.open) dialog.close();
}

/* --------------------------------------------------------------------------
   SUBMIT
   -------------------------------------------------------------------------- */

/** Menandai semua dokumen wajib yang belum siap. @returns {string[]} kode yang kurang, berurutan sesuai tampilan */
function periksaKelengkapan() {
  const kurang = [];
  state.persyaratan.forEach((s) => {
    if (s.wajib && !state.berkas[s.kode]) {
      if (!state.galat[s.kode]) state.galat[s.kode] = pesanBelumAda(s); // galat format/ukuran tetap dipertahankan
      kurang.push(s.kode);
    }
  });
  return kurang;
}

function setMengirim(aktif) {
  state.mengirim = aktif;
  const tombol = $('#btn-kirim');
  tombol.classList.toggle('is-loading', aktif);
  tombol.disabled = aktif || Boolean(state.terkunci);
  tombol.setAttribute('aria-busy', String(aktif));
  $('#kirim-label').textContent = aktif ? 'Mengirim pengajuan…' : 'Kirim Pengajuan Beasiswa';
  $('#daftar-unggah').inert = aktif;
}

function tampilkanKurang(kurang) {
  kurang.forEach((kode) => renderItem(kode));
  renderPanel();
  gulirKe(kurang[0], { sorot: true });
}

async function kirim() {
  if (state.mengirim || state.terkunci) return;
  $('#panel-notice').innerHTML = '';

  // Validasi ulang: tanpa memanggil API bila ada dokumen wajib yang belum siap.
  const kurang = periksaKelengkapan();
  if (kurang.length) {
    tampilkanKurang(kurang);
    toast.error(`Lengkapi ${kurang.length} dokumen wajib sebelum mengirim.`, { judul: 'Dokumen belum lengkap' });
    return;
  }

  setMengirim(true);
  try {
    const berkas = Object.fromEntries(Object.entries(state.berkas).map(([kode, entri]) => [kode, entri.file]));
    const hasil = await submitPengajuan({ programId: state.program.id, berkas });

    state.terkirim = true;
    renderStepper();
    $('#kirim-label').textContent = 'Pengajuan terkirim';
    toast.sukses('Pengajuan Anda berhasil dikirim. Membuka tiket…', { judul: 'Berhasil dikirim', durasi: 2500 });
    setTimeout(() => location.assign(`tiket.html?id=${encodeURIComponent(hasil.idPendaftaran)}`), 700);
  } catch (err) {
    setMengirim(false);
    tanganiGalatKirim(err);
  }
}

function tanganiGalatKirim(err) {
  if (!(err instanceof ServiceError)) {
    toast.error('Terjadi kesalahan tak terduga. Coba lagi sebentar lagi.', { judul: 'Gagal mengirim' });
    return;
  }

  if (err.kode === BR.BERKAS_TIDAK_LENGKAP) {
    const kurang = (err.detail?.kurang ?? []).filter((k) => cariSyarat(k));
    kurang.forEach((kode) => { state.galat[kode] = pesanBelumAda(cariSyarat(kode)); });
    if (kurang.length) tampilkanKurang(kurang);
    toast.error(err.message, { judul: 'Dokumen belum lengkap' });
    return;
  }

  if (err.kode === BR.BERKAS_TIDAK_VALID) {
    const peta = err.detail?.tidakValid ?? {};
    const kode = Object.keys(peta).filter((k) => cariSyarat(k));
    kode.forEach((k) => {
      lepasUrl(k);
      delete state.berkas[k];
      state.galat[k] = peta[k];
    });
    if (kode.length) tampilkanKurang(kode);
    toast.error(err.message, { judul: 'Berkas tidak valid' });
    return;
  }

  if (err.kode === BR.PROGRAM_DITUTUP || err.kode === BR.SUDAH_MENGAJUKAN || err.kode === BR.IPK_KURANG) {
    const ditutup = err.kode === BR.PROGRAM_DITUTUP;
    kunciForm({
      kode: err.kode,
      tipe: ditutup ? 'error' : 'warn',
      judul: ditutup ? 'Pendaftaran program ini telah berakhir' : err.kode === BR.SUDAH_MENGAJUKAN ? 'Anda sudah terdaftar pada program ini' : 'Syarat belum terpenuhi',
      pesan: err.message,
    });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    return;
  }

  $('#panel-notice').innerHTML = `<div class="notice notice--error" role="alert">${ikon('circle-alert')}<div>${escapeHtml(err.message)}</div></div>`;
  initIcons($('#panel-notice'));
  toast.error(err.message, { judul: 'Gagal mengirim' });
}

/* --------------------------------------------------------------------------
   KEADAAN GALAT HALAMAN
   -------------------------------------------------------------------------- */

function tampilkanGalatHalaman(judul, pesan) {
  $('#area-form').hidden = true;
  $('#stepper').closest('nav').hidden = true;
  $('#judul-program').textContent = 'Pengajuan Beasiswa';
  const area = $('#area-galat');
  area.hidden = false;
  area.innerHTML = `
    <div class="card empty">
      <span class="empty__icon">${ikon('circle-alert')}</span>
      <h2>${escapeHtml(judul)}</h2>
      <p class="muted">${escapeHtml(pesan)}</p>
      <a class="btn btn--primary" href="katalog.html">${ikon('arrow-left')}Kembali ke Katalog</a>
    </div>`;
  initIcons(area);
}

/* --------------------------------------------------------------------------
   EVENT
   -------------------------------------------------------------------------- */

function setupEvent() {
  const daftar = $('#daftar-unggah');

  daftar.addEventListener('change', (e) => {
    const input = e.target.closest('input[type="file"]');
    if (!input) return;
    const file = input.files?.[0];
    input.value = ''; // agar berkas yang sama dapat dipilih lagi setelah dihapus
    if (file) tanganiFile(input.dataset.kode, file);
  });

  // Seret & lepas
  const zona = (e) => e.target.closest?.('.dropzone');
  ['dragenter', 'dragover'].forEach((nama) => daftar.addEventListener(nama, (e) => {
    const z = zona(e);
    if (!z || state.terkunci) return;
    e.preventDefault();
    z.classList.add('is-dragover');
  }));
  daftar.addEventListener('dragleave', (e) => {
    const z = zona(e);
    if (z && !z.contains(e.relatedTarget)) z.classList.remove('is-dragover');
  });
  daftar.addEventListener('drop', (e) => {
    const z = zona(e);
    if (!z) return;
    e.preventDefault();
    z.classList.remove('is-dragover');
    const kode = $('input[type="file"]', z)?.dataset.kode;
    const files = [...(e.dataTransfer?.files ?? [])];
    if (!kode || !files.length) return;
    if (files.length > 1) toast.peringatan('Hanya satu berkas per kotak. Berkas pertama yang dipakai.', { durasi: 3500 });
    tanganiFile(kode, files[0]);
  });
  // Mencegah browser membuka berkas yang dilepas di luar dropzone.
  ['dragover', 'drop'].forEach((nama) => window.addEventListener(nama, (e) => {
    if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
  }));

  // Aksi tombol pada daftar & panel (delegasi)
  document.addEventListener('click', (e) => {
    const tombol = e.target.closest('[data-aksi]');
    if (!tombol) return;
    const { aksi, kode } = tombol.dataset;
    if (aksi === 'pratinjau') bukaPratinjau(kode);
    if (aksi === 'hapus') hapusFile(kode);
    if (aksi === 'ke-item') gulirKe(kode);
  });

  $('#btn-kirim').addEventListener('click', kirim);

  // Dialog pratinjau
  const dialog = $('#dialog-pratinjau');
  $('#pratinjau-tutup').addEventListener('click', tutupPratinjau);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) tutupPratinjau(); }); // klik latar
  dialog.addEventListener('close', () => { $('#pratinjau-isi').innerHTML = ''; });

  window.addEventListener('pagehide', () => Object.keys(state.berkas).forEach(lepasUrl));
}

/* --------------------------------------------------------------------------
   INISIALISASI
   -------------------------------------------------------------------------- */

async function init() {
  initIcons();
  setupEvent();
  renderStepper();

  // Dibuka langsung tanpa ?id= → pakai program pertama (id = 1) dari mock agar halaman tetap tampil dan bisa diuji.
  let id = new URLSearchParams(location.search).get('id')?.trim();
  if (!id) {
    id = '1';
    try { history.replaceState(null, '', `${location.pathname}?id=${id}${location.hash}`); } catch { /* abaikan */ }
  }

  try {
    const [mhs, program, persyaratan] = await Promise.all([getMahasiswa(), getProgram(id), getPersyaratan(id)]);
    state.mahasiswa = mhs;
    state.program = program;
    state.persyaratan = persyaratan.map(normalisasiSyarat);

    renderHeader(program);
    renderProfil(mhs);
    renderUnggah();
    renderPanel();

    const larangan = evaluasiProgram(program, mhs);
    if (larangan) kunciForm(larangan);
  } catch (err) {
    const tidakDitemukan = err instanceof ServiceError && err.kode === '404';
    tampilkanGalatHalaman(
      tidakDitemukan ? 'Program tidak ditemukan' : 'Halaman belum dapat dimuat',
      err?.message ?? 'Terjadi kesalahan saat memuat data. Coba muat ulang halaman.',
    );
    if (!tidakDitemukan) toast.error(err?.message ?? 'Terjadi kesalahan saat memuat data.', { judul: 'Gagal memuat data' });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
