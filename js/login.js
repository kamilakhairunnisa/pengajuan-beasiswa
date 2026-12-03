import { masuk, akunDemo, sudahMasuk } from './service.js';
import { $, ikon } from './components.js';

if (sudahMasuk()) location.replace('katalog.html');

$('#lihat').addEventListener('click', () => {
  const tampil = $('#sandi').type === 'password';
  $('#sandi').type = tampil ? 'text' : 'password';
  $('#lihat').setAttribute('aria-pressed', String(tampil));
  $('#lihat').setAttribute('aria-label', tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  $('#lihat').innerHTML = `<i data-lucide="${tampil ? 'eye-off' : 'eye'}"></i>`;
  ikon();
});

$('#demo').addEventListener('click', () => {
  $('#nim').value = akunDemo.nim;
  $('#sandi').value = akunDemo.sandi;
  $('#alert').hidden = true;
});

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await masuk($('#nim').value.trim(), $('#sandi').value);
    location.href = 'katalog.html';
  } catch (error) {
    $('#alert').textContent = error.message;
    $('#alert').hidden = false;
  }
});

ikon();
