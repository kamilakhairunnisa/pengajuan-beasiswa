/* ==========================================================================
   Lumina Grant — js/components.js
   Fungsi bantu tampilan yang dipakai bersama oleh semua halaman:
   escapeHtml, format tanggal/rupiah/ukuran, ikon Lucide, dan toast.
   ========================================================================== */

const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Mengamankan teks yang disisipkan ke innerHTML. */
export const escapeHtml = (nilai) => String(nilai ?? '').replace(/[&<>"']/g, (c) => HTML_ESC[c]);

/** "2026-12-04" → "4 Desember 2026" (tanggal murni, tanpa pergeseran zona waktu). */
export function formatTanggal(iso) {
  if (!iso) return '-';
  const tanggalSaja = /^\d{4}-\d{2}-\d{2}$/.test(String(iso));
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: tanggalSaja ? 'UTC' : 'Asia/Jakarta',
  }).format(d);
}

/** 6000000 → "Rp 6.000.000". */
export const formatRupiah = (angka) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(angka) || 0)}`;

/** 2457600 → "2,3 MB". */
export function formatUkuran(byte) {
  const n = Number(byte) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n / 1024)} KB`;
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n / 1024 / 1024)} MB`;
}

/** Sisa hari sampai akhir hari tenggat (WIB). Negatif/nol bila sudah lewat. */
export function sisaHari(tanggalTutup) {
  const batas = new Date(`${tanggalTutup}T23:59:59+07:00`).getTime();
  return Math.ceil((batas - Date.now()) / 86400000);
}

/* ---------- Ikon (Lucide dimuat lewat <script defer> di tiap halaman) ---------- */

/** Menghasilkan penanda ikon; initIcons() mengubahnya menjadi SVG. */
export const ikon = (nama) => `<i data-lucide="${escapeHtml(nama)}" aria-hidden="true"></i>`;

/** Mengganti semua <i data-lucide> menjadi SVG. Aman dipanggil walau Lucide belum/tidak termuat (mis. offline). */
export function initIcons() {
  try { window.lucide?.createIcons(); } catch { /* ikon hanya hiasan */ }
}

/* ---------- Toast ---------- */

function wadahToast() {
  let el = document.getElementById('toast-stack');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast-stack';
    el.className = 'toast-stack';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Notifikasi');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  return el;
}

const IKON_TOAST = { sukses: 'circle-check', error: 'circle-x', peringatan: 'triangle-alert', info: 'info' };

function tampilToast(tipe, pesan, { judul = '', durasi = 4200 } = {}) {
  const item = document.createElement('div');
  item.className = `toast toast--${tipe}`;
  item.setAttribute('role', tipe === 'error' ? 'alert' : 'status');
  item.innerHTML = `
    ${ikon(IKON_TOAST[tipe] ?? 'info')}
    <div class="toast__isi">
      ${judul ? `<strong class="toast__judul">${escapeHtml(judul)}</strong>` : ''}
      <span>${escapeHtml(pesan)}</span>
    </div>
    <button class="toast__tutup" type="button" aria-label="Tutup notifikasi">${ikon('x')}</button>`;

  const tutup = () => item.remove();
  item.querySelector('.toast__tutup').addEventListener('click', tutup);
  wadahToast().appendChild(item);
  initIcons();
  if (durasi > 0) setTimeout(tutup, durasi);
  return tutup;
}

export const toast = {
  sukses: (pesan, opsi) => tampilToast('sukses', pesan, opsi),
  error: (pesan, opsi) => tampilToast('error', pesan, opsi),
  peringatan: (pesan, opsi) => tampilToast('peringatan', pesan, opsi),
  info: (pesan, opsi) => tampilToast('info', pesan, opsi),
};

/* ---------- Kartu program (katalog & beranda) ---------- */

/** HTML satu kartu program. `p` = objek dari service.js (listProgram / getProgram). */
export function kartuProgram(p) {
  const tutup = p.status === 'Ditutup';
  const sisa = sisaHari(p.tanggalTutup);
  const teksSisa = tutup || sisa <= 0 ? 'Pendaftaran berakhir' : `${sisa} hari lagi`;
  const ipk = Number(p.minIpk).toFixed(2).replace('.', ',');
  return `
    <article class="card program-card${tutup ? ' is-tutup' : ''}" data-id="${escapeHtml(p.id)}">
      <div class="program-card__top">
        <span class="badge badge--info">${escapeHtml(p.kategori)}</span>
        <span>
          ${p.sudahMengajukan ? '<span class="badge badge--warn">Sudah diajukan</span> ' : ''}
          <span class="badge ${tutup ? 'badge--tutup' : 'badge--buka'}">${tutup ? 'Ditutup' : 'Dibuka'}</span>
        </span>
      </div>
      <div>
        <h3 class="program-card__nama">${escapeHtml(p.nama)}</h3>
        <p class="program-card__penyelenggara">${escapeHtml(p.penyelenggara)}</p>
      </div>
      <p class="program-card__deskripsi">${escapeHtml(p.deskripsi)}</p>
      <p class="program-card__nominal">${escapeHtml(formatRupiah(p.nominal))} <small>${escapeHtml(p.periodeNominal)}</small></p>
      <ul class="program-card__meta">
        <li>${ikon('calendar-clock')}<span>Tutup ${escapeHtml(formatTanggal(p.tanggalTutup))} • ${escapeHtml(teksSisa)}</span></li>
        <li>${ikon('graduation-cap')}<span>IPK minimal ${escapeHtml(ipk)}</span></li>
      </ul>
      <a class="btn ${tutup ? 'btn--soft' : 'btn--primary'} btn--block" href="ajukan.html?id=${encodeURIComponent(p.id)}">
        ${tutup ? 'Lihat Detail' : 'Periksa Syarat &amp; Ajukan'}
      </a>
    </article>`;
}
