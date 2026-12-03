/* ==========================================================================
   Lumina Grant — js/tiket.js
   Halaman bukti pengajuan (tiket digital):
   - membaca ?id= (tanpa ?id= dipakai id = 1) lalu memuat data pengajuan dari service.js (GET /api/v1/pengajuan/{id})
   - menampilkan Kode Registrasi LUM-2026-{id 5 digit}, waktu pengajuan (WIB), program,
     mahasiswa, status, dan ilustrasi kode QR verifikasi
   - keadaan memuat, galat, dan "tidak ditemukan"
   ========================================================================== */

import * as service from './service.js';
import { getMahasiswa, getProgram, ServiceError } from './service.js';
import { escapeHtml, ikon, initIcons, toast } from './components.js';

const $ = (selector, root = document) => root.querySelector(selector);

/* --------------------------------------------------------------------------
   NORMALISASI DATA
   Kontrak respons belum dikunci, jadi beberapa nama field yang lazim didukung.
   Bila nama program / data mahasiswa tidak ikut di respons, dilengkapi dari
   getProgram() / getMahasiswa().
   -------------------------------------------------------------------------- */

/** Mengambil nilai pertama yang terisi dari beberapa jalur ("program.nama"). */
function ambil(obj, ...jalur) {
  for (const jalurItem of jalur) {
    const nilai = jalurItem.split('.').reduce((acc, kunci) => acc?.[kunci], obj);
    if (nilai !== undefined && nilai !== null && nilai !== '') return nilai;
  }
  return null;
}

function normalisasi(p) {
  return {
    id: ambil(p, 'idPendaftaran', 'id', 'idPengajuan'),
    waktu: ambil(p, 'diajukanPada', 'tanggalPengajuan', 'tanggalDiajukan', 'waktuPengajuan', 'createdAt', 'tanggal'),
    status: ambil(p, 'status', 'statusPengajuan'),
    programId: ambil(p, 'programId', 'idProgram', 'program.id'),
    programNama: ambil(p, 'namaProgram', 'programNama', 'program.nama') ?? (typeof p?.program === 'string' ? p.program : null),
    nama: ambil(p, 'namaMahasiswa', 'mahasiswa.nama', 'nama'),
    nim: ambil(p, 'nim', 'mahasiswa.nim'),
  };
}

async function lengkapi(t) {
  const tugas = [];
  if (!t.programNama && t.programId) {
    tugas.push(getProgram(t.programId).then((p) => { t.programNama = p?.nama ?? null; }).catch(() => {}));
  }
  if (!t.nama || !t.nim) {
    tugas.push(getMahasiswa().then((m) => { t.nama ??= m?.nama ?? null; t.nim ??= m?.nim ?? null; }).catch(() => {}));
  }
  await Promise.all(tugas);
  return t;
}

/* --------------------------------------------------------------------------
   FORMAT
   -------------------------------------------------------------------------- */

const SEKSI_TANGGAL_SAJA = /^\d{4}-\d{2}-\d{2}$/;

/** "4 Desember 2026, 10:15 WIB". Bila API hanya memberi tanggal, jam tidak ditampilkan. */
function formatWaktu(nilai) {
  if (!nilai) return null;
  const tanggalSaja = typeof nilai === 'string' && SEKSI_TANGGAL_SAJA.test(nilai);
  const d = new Date(nilai);
  if (Number.isNaN(d.getTime())) return null;

  const opsi = tanggalSaja
    ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
    : { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' };
  const bagian = new Intl.DateTimeFormat('id-ID', opsi).formatToParts(d);
  const nilaiBagian = (jenis) => bagian.find((b) => b.type === jenis)?.value ?? '';

  const tanggal = `${nilaiBagian('day')} ${nilaiBagian('month')} ${nilaiBagian('year')}`;
  return tanggalSaja ? tanggal : `${tanggal}, ${nilaiBagian('hour')}:${nilaiBagian('minute')} WIB`;
}

function tahunDari(nilai) {
  if (!nilai) return null;
  const d = new Date(nilai);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
}

/** "LUM-2026-00001": 5 digit terakhir dari angka pada id, diisi nol di depan. */
function kodeRegistrasi(id, waktu) {
  const digit = String(id ?? '').replace(/\D/g, '');
  const angka = (digit || '0').slice(-5).padStart(5, '0');
  return `LUM-${tahunDari(waktu) ?? '2026'}-${angka}`;
}

/* --------------------------------------------------------------------------
   ILUSTRASI KODE QR
   Pola deterministik dari kode registrasi (kode yang sama selalu menghasilkan gambar
   yang sama). Ini ilustrasi visual, bukan kode QR yang dapat dipindai.
   -------------------------------------------------------------------------- */

function benih(teks) {
  let h = 1779033703 ^ teks.length;
  for (let i = 0; i < teks.length; i += 1) {
    h = Math.imul(h ^ teks.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function pembangkitAcak(nilaiAwal) {
  let a = nilaiAwal;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buatQr(teks) {
  const N = 25;
  const acak = pembangkitAcak(benih(teks));
  const grid = Array.from({ length: N }, () => Array(N).fill(false));
  const dikunci = Array.from({ length: N }, () => Array(N).fill(false));

  // Tiga penanda sudut 7×7 beserta ruang kosong di sekelilingnya
  const penandaSudut = (r0, c0) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
        dikunci[rr][cc] = true;
        const dalam = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        if (!dalam) continue;
        const tepi = r === 0 || r === 6 || c === 0 || c === 6;
        const inti = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rr][cc] = tepi || inti;
      }
    }
  };
  penandaSudut(0, 0);
  penandaSudut(0, N - 7);
  penandaSudut(N - 7, 0);

  // Garis penanda waktu dan pola penyelaras kecil
  for (let i = 8; i <= N - 9; i += 1) {
    dikunci[6][i] = true; dikunci[i][6] = true;
    grid[6][i] = i % 2 === 0; grid[i][6] = i % 2 === 0;
  }
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const r = 18 + dr;
      const c = 18 + dc;
      dikunci[r][c] = true;
      grid[r][c] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
    }
  }

  // Modul data
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      if (!dikunci[r][c]) grid[r][c] = acak() < 0.5;
    }
  }

  // Satu path: deretan modul gelap per baris digabung agar ringkas
  let path = '';
  for (let r = 0; r < N; r += 1) {
    let c = 0;
    while (c < N) {
      if (!grid[r][c]) { c += 1; continue; }
      let panjang = 0;
      while (c + panjang < N && grid[r][c + panjang]) panjang += 1;
      path += `M${c} ${r}h${panjang}v1h-${panjang}z`;
      c += panjang;
    }
  }

  return `<svg viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges" role="img" aria-label="Ilustrasi kode QR verifikasi digital ${escapeHtml(teks)}">
    <path d="${path}" fill="#1E1B4B"/></svg>`;
}

/* --------------------------------------------------------------------------
   RENDER
   -------------------------------------------------------------------------- */

const SVG_CENTANG = `
  <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle class="lingkar" cx="18" cy="18" r="15.5" stroke-width="2"/>
    <path class="tanda-centang" d="M11 18.5l5 5 9-10" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

function templateTiket(t, kode) {
  const waktuTeks = formatWaktu(t.waktu);
  const status = t.status ? String(t.status) : 'Diajukan';

  return `
    <article class="tiket is-baru" aria-labelledby="tiket-judul">
      <div class="tiket__atas">
        <div class="tiket__kepala">
          <div class="tiket__merek">
            <span class="nama"><span class="tanda">${ikon('sparkles')}</span>Lumina Grant</span>
            <span>Bukti Pengajuan</span>
          </div>
          <div class="tiket__sukses">
            <span class="centang">${SVG_CENTANG}</span>
            <h1 id="tiket-judul">Pengajuan Berhasil Dikirim</h1>
            <p>Simpan kode registrasi ini sebagai bukti pengajuan beasiswa Anda.</p>
          </div>
        </div>

        <div class="tiket__isi">
          <div class="kode">
            <span class="kode__label" id="kode-label">Kode Registrasi</span>
            <div class="kode__baris">
              <strong class="kode__nilai" aria-labelledby="kode-label">${escapeHtml(kode)}</strong>
              <button class="btn btn--sm btn--soft btn-salin" type="button" data-aksi="salin" data-kode="${escapeHtml(kode)}" aria-label="Salin kode registrasi ${escapeHtml(kode)}">${ikon('copy')}Salin</button>
            </div>
          </div>

          <dl class="rincian">
            <div class="lebar"><dt>Program Beasiswa</dt><dd>${escapeHtml(t.programNama ?? '-')}</dd></div>
            <div><dt>Nama Mahasiswa</dt><dd>${escapeHtml(t.nama ?? '-')}</dd></div>
            <div><dt>NIM</dt><dd>${escapeHtml(t.nim ?? '-')}</dd></div>
            <div class="lebar"><dt>Tanggal &amp; Waktu Pengajuan</dt><dd>${escapeHtml(waktuTeks ?? '-')}</dd></div>
            <div class="lebar"><dt>Status</dt><dd><span class="lencana-status">${escapeHtml(status)}</span></dd></div>
          </dl>
        </div>
      </div>

      <div class="tiket__bawah">
        <div class="tiket__sobekan">
          <div class="verifikasi">
            <div class="qr">${buatQr(kode)}</div>
            <div class="verifikasi__teks">
              <strong>Kode Verifikasi Digital</strong>
              <p>Tiket ini diterbitkan secara digital oleh Lumina Grant.</p>
              <p class="verifikasi__kode">${escapeHtml(kode)}</p>
            </div>
          </div>
          <p class="keterangan">${ikon('mail')}<span>Salinan tiket pengajuan telah dikirim otomatis ke email kampus Anda.</span></p>
        </div>
      </div>
    </article>

    <div class="aksi">
      <a class="btn btn--lg btn--block btn-gradasi" href="katalog.html">${ikon('arrow-left')}Kembali ke Katalog Beasiswa</a>
      <button class="btn btn--lg btn--block btn-garis" type="button" disabled aria-disabled="true" title="Segera hadir">${ikon('route')}Lacak Progres</button>
    </div>`;
}

function tampilkanTiket(t, kode) {
  const area = $('#area-tiket');
  document.title = `Tiket ${kode} — Lumina Grant`;
  area.innerHTML = templateTiket(t, kode);
  area.setAttribute('aria-busy', 'false');
  initIcons(area);
}

function tampilkanGalat(judul, pesan) {
  const area = $('#area-tiket');
  area.classList.add('tiket-galat');
  area.setAttribute('aria-busy', 'false');
  area.innerHTML = `
    <div class="card empty">
      <span class="empty__icon">${ikon('circle-alert')}</span>
      <h1 style="font-size:22px">${escapeHtml(judul)}</h1>
      <p class="muted">${escapeHtml(pesan)}</p>
      <a class="btn btn--primary" href="katalog.html">${ikon('arrow-left')}Kembali ke Katalog</a>
    </div>`;
  initIcons(area);
}

/* --------------------------------------------------------------------------
   INTERAKSI
   -------------------------------------------------------------------------- */

async function salinKode(kode) {
  try {
    await navigator.clipboard.writeText(kode);
    toast.sukses(`Kode ${kode} disalin.`, { judul: 'Tersalin', durasi: 2200 });
  } catch {
    toast.error('Kode tidak dapat disalin otomatis. Salin secara manual.', { judul: 'Gagal menyalin' });
  }
}

function setupEvent() {
  document.addEventListener('click', (e) => {
    const tombol = e.target.closest('[data-aksi="salin"]');
    if (tombol) salinKode(tombol.dataset.kode);
  });
}

/* --------------------------------------------------------------------------
   INISIALISASI
   -------------------------------------------------------------------------- */

async function init() {
  initIcons();
  setupEvent();

  // Dibuka langsung tanpa ?id= → pakai pengajuan pertama (id = 1) dari mock agar halaman tetap tampil dan bisa diuji.
  let id = new URLSearchParams(location.search).get('id')?.trim();
  if (!id) {
    id = '1';
    try { history.replaceState(null, '', `${location.pathname}?id=${id}${location.hash}`); } catch { /* abaikan */ }
  }

  // Diambil lewat namespace agar halaman tetap menampilkan pesan jelas bila nama fungsinya berbeda di service.js.
  const ambilPengajuan = service.getPengajuan ?? service.getPengajuanById;
  if (typeof ambilPengajuan !== 'function') {
    tampilkanGalat('Layanan tiket belum tersedia', 'Fungsi getPengajuan(id) tidak ditemukan di service.js.');
    return;
  }

  try {
    const mentah = await ambilPengajuan(id);
    const tiket = await lengkapi(normalisasi(mentah));
    tampilkanTiket(tiket, kodeRegistrasi(tiket.id ?? id, tiket.waktu));
  } catch (err) {
    const tidakDitemukan = err instanceof ServiceError && (String(err.kode) === '404' || err.status === 404);
    tampilkanGalat(
      tidakDitemukan ? 'Tiket tidak ditemukan' : 'Tiket belum dapat dimuat',
      tidakDitemukan
        ? 'Pengajuan dengan nomor tersebut tidak ada. Periksa kembali tautan tiket Anda.'
        : (err?.message ?? 'Terjadi kesalahan saat memuat data. Coba muat ulang halaman.'),
    );
    if (!tidakDitemukan) toast.error(err?.message ?? 'Terjadi kesalahan saat memuat data.', { judul: 'Gagal memuat tiket' });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
