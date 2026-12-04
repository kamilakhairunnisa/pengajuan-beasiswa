import { getMahasiswa, getPengajuan, wajibMasuk } from './service.js';
import { $, esc, ikon, idDariUrl, htmlTiket, pillMahasiswa } from './components.js';

if (wajibMasuk()) pillMahasiswa(await getMahasiswa());

try {
  const id = idDariUrl();
  const data = await getPengajuan(id);
  $('#tiket').innerHTML = htmlTiket(data);
} catch (error) {
  $('#tiket').innerHTML = `<p class="alert">${esc(error.message)}</p><a class="btn" href="katalog.html">Kembali ke Katalog</a>`;
}
ikon();
