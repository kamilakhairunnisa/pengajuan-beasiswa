import { masuk, akunDemo, akunAdmin, sudahMasuk, peranSaya } from './service.js';
import { $, ikon } from './components.js';

const tujuan = (peran) => (peran === 'admin' ? 'admin.html' : 'katalog.html');
if (sudahMasuk()) location.replace(tujuan(peranSaya()));

$('#lihat').addEventListener('click', () => {
  const tampil = $('#sandi').type === 'password';
  $('#sandi').type = tampil ? 'text' : 'password';
  $('#lihat').setAttribute('aria-pressed', String(tampil));
  $('#lihat').setAttribute('aria-label', tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  $('#lihat').innerHTML = `<i data-lucide="${tampil ? 'eye-off' : 'eye'}"></i>`;
  ikon();
});

const isi = (nim, sandi) => {
  $('#nim').value = nim;
  $('#sandi').value = sandi;
  $('#alert').hidden = true;
};
$('#demo-mhs').addEventListener('click', () => isi(akunDemo.nim, akunDemo.sandi));
$('#demo-admin').addEventListener('click', () => isi(akunAdmin.username, akunAdmin.sandi));

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    location.href = tujuan(await masuk($('#nim').value, $('#sandi').value));
  } catch (error) {
    $('#alert').textContent = error.message;
    $('#alert').hidden = false;
  }
});

ikon();
