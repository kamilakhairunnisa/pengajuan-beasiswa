import { getPengajuan, wajibMasuk } from './service.js';
import { $, esc, ikon, idDariUrl } from './components.js';

wajibMasuk();

try {
  const id = idDariUrl();
  const tersimpan = sessionStorage.getItem(`lumina.pengajuan.${id}`);
  const data = tersimpan ? JSON.parse(tersimpan) : await getPengajuan(id);
  const mhs = data.mahasiswa;
  const kode = `LUM-2026-${String(data.id).padStart(5, '0')}`;
  const waktu = new Date(data.waktu).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
  $('#tiket').innerHTML = `
    <article>
      <header class="ticket-head">
        <p>Bukti Pengajuan Digital</p>
        <h1>${esc(kode)}</h1>
      </header>
      <div class="cut"><span></span></div>
      <div class="ticket-body">
        <dl>
          <dt>Program</dt><dd>${esc(data.namaProgram)}</dd>
          <dt>Waktu Pengajuan</dt><dd>${esc(waktu)} WIB</dd>
          <dt>Nama</dt><dd>${esc(mhs.nama)}</dd>
          <dt>NIM</dt><dd>${esc(mhs.nim)}</dd>
          <dt>Program Studi</dt><dd>${esc(mhs.programStudi)}</dd>
        </dl>
        <span class="badge lilac">${esc(data.status)}</span>
        <p>Salinan bukti telah dikirim ke ${esc(mhs.email)}.</p>
      </div>
    </article>
    <div class="ticket-actions">
      <a class="btn" href="katalog.html">Kembali ke Katalog</a>
    </div>`;
} catch (error) {
  $('#tiket').innerHTML = `<p class="alert">${esc(error.message)}</p><a class="btn" href="katalog.html">Kembali ke Katalog</a>`;
}
ikon();
