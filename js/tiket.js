import { getMahasiswa, getPengajuan, wajibMasuk } from './service.js';
import { $, esc, ikon, idDariUrl, kodeRegistrasi, waktuWib, pillMahasiswa } from './components.js';

if (wajibMasuk()) pillMahasiswa(await getMahasiswa());

try {
  const id = idDariUrl();
  const data = await getPengajuan(id);
  const mhs = data.mahasiswa;
  const kode = kodeRegistrasi(data.id);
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
} catch (error) {
  $('#tiket').innerHTML = `<p class="alert">${esc(error.message)}</p><a class="btn" href="katalog.html">Kembali ke Katalog</a>`;
}
ikon();
