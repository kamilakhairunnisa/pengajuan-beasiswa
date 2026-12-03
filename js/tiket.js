import { getPengajuan, getMahasiswa } from './service.js';
import { $, esc, ikon, idDariUrl } from './components.js';

function qr(teks) {
  let seed = [...teks].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);
  const sudut = [[0, 0], [14, 0], [0, 14]];
  let kotak = '';
  for (let y = 0; y < 21; y++) {
    for (let x = 0; x < 21; x++) {
      seed = (seed * 48271) % 2147483647;
      const s = sudut.find(([sx, sy]) => x >= sx - 1 && x <= sx + 7 && y >= sy - 1 && y <= sy + 7);
      let isi = seed % 2 === 0;
      if (s) {
        const dx = x - s[0];
        const dy = y - s[1];
        const jarak = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        isi = jarak === 3 || jarak <= 1;
      }
      if (isi) kotak += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
  }
  return `<svg class="qr" viewBox="0 0 21 21" fill="#1E1B4B" role="img" aria-label="Ilustrasi kode QR">${kotak}</svg>`;
}

try {
  const id = idDariUrl();
  const tersimpan = sessionStorage.getItem(`lumina.pengajuan.${id}`);
  const data = tersimpan ? JSON.parse(tersimpan) : await getPengajuan(id);
  const mhs = data.mahasiswa || await getMahasiswa();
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
        ${qr(kode)}
        <p>Salinan bukti telah dikirim ke ${esc(mhs.email)}.</p>
      </div>
    </article>
    <div class="ticket-actions">
      <a class="btn" href="katalog.html">Kembali ke Katalog</a>
      <button class="btn ghost" disabled title="Segera hadir">Lacak Progres</button>
    </div>`;
} catch (error) {
  $('#tiket').innerHTML = `<p class="alert">${esc(error.message)}</p><a class="btn" href="katalog.html">Kembali ke Katalog</a>`;
}
ikon();
