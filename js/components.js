import { formatTicketCode } from './validators.js';

const peta = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => peta[c]);
export const $ = (selector) => document.querySelector(selector);
export const ikon = () => window.lucide?.createIcons();
export const idDariUrl = () => new URLSearchParams(location.search).get('id') || '1';
export const tanggal = (iso) => new Date(`${iso}T12:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
export const ukuran = (byte) => byte < 1048576 ? `${(byte / 1024).toFixed(1)} KB` : `${(byte / 1048576).toFixed(2)} MB`;

let modalProfil = null;
let pemicuProfil = null;

function tutupProfil() {
  if (!modalProfil) return;
  modalProfil.remove();
  modalProfil = null;
  document.body.classList.remove('modal-open');
  pemicuProfil?.focus();
}

const info = (ikonNama, label, nilai, kelas) =>
  `<div class="info ${kelas}"><dt><i data-lucide="${ikonNama}"></i> ${label}</dt><dd>${esc(nilai)}</dd></div>`;

function bukaProfil(m, pemicu) {
  tutupProfil();
  pemicuProfil = pemicu;
  modalProfil = document.createElement('div');
  modalProfil.className = 'modal-backdrop';
  modalProfil.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="profil-judul">
      <header class="modal-head">
        <div>
          <span class="badge badge-on-dark">Mahasiswa Aktif Polinema</span>
          <h2 id="profil-judul">Profil Mahasiswa</h2>
        </div>
        <button type="button" class="modal-x" data-tutup aria-label="Tutup profil"><i data-lucide="x"></i></button>
      </header>
      <dl class="info-grid">
        ${info('user', 'Nama Lengkap', m.nama, 'lilac-box span2')}
        ${info('hash', 'NIM', m.nim, 'sky-box')}
        ${info('mail', 'Email', m.email, 'lilac-box')}
        ${info('graduation-cap', 'Jurusan / Program Studi', `${m.jurusan} — ${m.programStudi}`, 'sky-box span2')}
        ${info('book-open', 'Semester &amp; IPK', `Semester ${m.semester} • IPK ${Number(m.ipk).toFixed(2)}`, 'lilac-box span2')}
      </dl>
      <footer class="modal-foot">
        <a class="btn" href="riwayat.html">Lihat Pengajuan Saya</a>
        <button type="button" class="btn ghost" data-tutup>Tutup</button>
      </footer>
    </div>`;
  modalProfil.addEventListener('click', (e) => {
    if (e.target === modalProfil || e.target.closest('[data-tutup]')) tutupProfil();
  });
  document.body.append(modalProfil);
  document.body.classList.add('modal-open');
  ikon();
  modalProfil.querySelector('.modal-x').focus();
}

document.addEventListener('keydown', (e) => {
  if (!modalProfil) return;
  if (e.key === 'Escape') {
    e.stopImmediatePropagation();
    tutupProfil();
  } else if (e.key === 'Tab') {
    const fokus = [...modalProfil.querySelectorAll('button, a[href]')];
    const awal = fokus[0];
    const akhir = fokus[fokus.length - 1];
    if (e.shiftKey && document.activeElement === awal) { e.preventDefault(); akhir.focus(); }
    else if (!e.shiftKey && document.activeElement === akhir) { e.preventDefault(); awal.focus(); }
  }
});

export function pillMahasiswa(m) {
  const pill = $('#pill-mahasiswa');
  if (!pill) return;
  pill.type = 'button';
  pill.setAttribute('aria-haspopup', 'dialog');
  pill.innerHTML = `<i data-lucide="user"></i><span>${esc(m.nama)} • ${esc(m.nim)}</span><i data-lucide="chevron-down"></i>`;
  pill.onclick = () => bukaProfil(m, pill);
  ikon();
}

export const kodeRegistrasi = (id) => formatTicketCode(id);
export const waktuWib = (iso) => `${new Date(iso).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB`;

export function badgePengajuan(daftar) {
  const jumlah = daftar.filter((x) => x.status === 'Diajukan').length;
  $('#jumlah').textContent = jumlah || '';
}

export function htmlTiket(data) {
  const mhs = data.mahasiswa;
  return `
    <article>
      <header class="ticket-head">
        <p>Bukti Pengajuan Digital</p>
        <h1>${esc(kodeRegistrasi(data.id))}</h1>
      </header>
      <div class="cut"><span></span></div>
      <div class="ticket-body">
        <dl>
          <dt>Program</dt><dd>${esc(data.namaProgram)}</dd>
          <dt>Waktu Pengajuan</dt><dd>${waktuWib(data.waktu)}</dd>
          <dt>Nama</dt><dd>${esc(mhs.nama)}</dd>
          <dt>NIM</dt><dd>${esc(mhs.nim)}</dd>
          <dt>Program Studi</dt><dd>${esc(mhs.programStudi)}</dd>
        </dl>
        <span class="badge mint">${esc(data.status)}</span>
        <p>Salinan bukti telah dikirim ke ${esc(mhs.email)}.</p>
      </div>
    </article>
    <div class="ticket-actions">
      <a class="btn" href="riwayat.html">Lihat Semua Pengajuan</a>
      <a class="btn ghost" href="katalog.html">Kembali ke Katalog</a>
    </div>`;
}
