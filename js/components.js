const peta = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => peta[c]);
export const $ = (selector) => document.querySelector(selector);
export const ikon = () => window.lucide?.createIcons();
export const idDariUrl = () => new URLSearchParams(location.search).get('id') || '1';
export const tanggal = (iso) => new Date(`${iso}T12:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
export const ukuran = (byte) => byte < 1048576 ? `${(byte / 1024).toFixed(1)} KB` : `${(byte / 1048576).toFixed(2)} MB`;

export function pillMahasiswa(m) {
  $('#pill-mahasiswa').textContent = `${m.nama} • ${m.nim}`;
}

export const kodeRegistrasi = (id) => `LUM-2026-${String(id).padStart(5, '0')}`;
export const waktuWib = (iso) => `${new Date(iso).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB`;

export function badgePengajuan(daftar) {
  const jumlah = daftar.filter((x) => x.status === 'Diajukan').length;
  $('#jumlah').textContent = jumlah || '';
}
