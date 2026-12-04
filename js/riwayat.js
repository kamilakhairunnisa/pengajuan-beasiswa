import { getMahasiswa, getDaftarPengajuan, keluar, wajibMasuk } from './service.js';
import { $, esc, ikon, pillMahasiswa, kodeRegistrasi, waktuWib, badgePengajuan } from './components.js';

const kartu = (x, i) => `
  <article class="card program ${i % 2 ? 'tone-sky' : 'tone-lilac'}">
    <div class="card-head"><span class="badge mint">${esc(x.status)}</span></div>
    <div class="card-body">
      <h3>${esc(x.namaProgram)}</h3>
      <b>${kodeRegistrasi(x.id)}</b>
      <p><i data-lucide="calendar"></i> ${waktuWib(x.waktu)}</p>
      <p><i data-lucide="user"></i> ${esc(x.mahasiswa.nama)} • ${esc(x.mahasiswa.nim)}</p>
      <p><i data-lucide="mail"></i> ${esc(x.mahasiswa.email)}</p>
      <p><i data-lucide="graduation-cap"></i> ${esc(x.mahasiswa.programStudi)}</p>
      <a class="btn" href="tiket.html?id=${encodeURIComponent(x.id)}">Lihat Tiket Bukti</a>
    </div>
  </article>`;

const kosong = `
  <div class="card empty">
    <h3>Belum ada pengajuan</h3>
    <p>Beasiswa yang kamu ajukan akan tampil di sini.</p>
    <a class="btn" href="katalog.html">Jelajahi Katalog Beasiswa</a>
  </div>`;

$('#keluar').addEventListener('click', () => {
  keluar();
  location.replace('login.html');
});

if (wajibMasuk()) {
  try {
    const [mhs, daftar] = await Promise.all([getMahasiswa(), getDaftarPengajuan()]);
    pillMahasiswa(mhs);
    badgePengajuan(daftar);
    $('#daftar').innerHTML = daftar.map(kartu).join('') || kosong;
  } catch (error) {
    $('#daftar').textContent = error.message;
  }
  ikon();
}
