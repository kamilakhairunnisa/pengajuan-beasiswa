import { getProgram, getPersyaratan, kirimPengajuan, isTutup, getMahasiswa, wajibMasuk } from './service.js';
import { $, esc, ikon, ukuran, idDariUrl, pillMahasiswa } from './components.js';

const MAKS_MB = 5;
let berkas = null;
let galat = '';
let syarat = [];
let program;
let terkunci = true;
let urlPratinjau;

const form = $('#profil');
const kolom = ['nim', 'nama', 'email', 'programStudi', 'semester', 'ipk'];
const disentuh = new Set();

const dataDiri = () => Object.fromEntries(kolom.map((id) => [id, form.elements[id].value.trim()]));

function cekKolom(id) {
  const el = form.elements[id];
  const nilai = el.value.trim();
  const angka = Number(nilai);
  if (el.validity.badInput) return 'Masukkan angka yang valid.';
  if (!nilai) return 'Kolom ini wajib diisi.';
  if (id === 'nim' && !/^\d{8,15}$/.test(nilai)) return 'NIM berupa 8 sampai 15 digit angka.';
  if (id === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nilai)) return 'Format email tidak valid.';
  if (id === 'semester') {
    if (!Number.isInteger(angka) || angka < 1 || angka > 8) return 'Semester harus 1 sampai 8.';
    if (angka < program.minSemester) return `Program ini minimal semester ${program.minSemester}.`;
  }
  if (id === 'ipk') {
    if (!(angka >= 0 && angka <= 4)) return 'IPK harus 0.00 sampai 4.00.';
    if (angka < program.minIpk) return `IPK minimal program ini ${program.minIpk.toFixed(2)}.`;
  }
  return '';
}

function tandai(id) {
  const pesan = cekKolom(id);
  const el = form.elements[id];
  el.setAttribute('aria-invalid', String(Boolean(pesan)));
  $(`#err-${id}`).textContent = pesan;
  $(`#err-${id}`).hidden = !pesan;
  return pesan;
}

const profilValid = () => Boolean(program) && kolom.every((id) => !cekKolom(id));

const label = (s) => `<span class="badge ${s.wajib ? 'lilac' : 'gray'}">${s.wajib ? 'Wajib' : 'Opsional'}</span>`;

function ringkasan() {
  const profil = profilValid();
  const siap = Boolean(berkas);
  $('#status').textContent = `Berkas PDF Gabungan: ${siap ? 'Siap Dikirim' : 'Belum Diunggah'}`;
  $('#status').classList.toggle('ready', siap);
  $('#s1').className = profil ? 'done' : 'active';
  $('#s2').className = !profil ? '' : siap ? 'done' : 'active';
  $('#s3').className = profil && siap ? 'active' : '';
}

function daftarDokumen() {
  $('#rincian').innerHTML = syarat.map((s, i) =>
    `<li><span>Urutan ${i + 1}: <b>${esc(s.nama)}</b></span>${label(s)}</li>`).join('');
  $('#ceklis').innerHTML = syarat.map((s) =>
    `<li>• ${esc(s.nama)}${s.wajib ? '' : ' (opsional)'}</li>`).join('');
}

function render() {
  $('#berkas').innerHTML = `
    <div class="doc ${galat ? 'invalid' : ''}">
      <b>Unggah Berkas Persyaratan Gabungan (1 File PDF)</b>
      ${berkas ? `
        <div class="file">
          <p>${esc(berkas.name)} • ${ukuran(berkas.size)}</p>
          <div class="bar" role="progressbar" aria-valuenow="100" aria-label="Berkas siap"></div>
          <div class="actions">
            <button class="btn ghost" data-aksi="pratinjau">Pratinjau PDF</button>
            <button class="btn ghost" data-aksi="hapus" ${terkunci ? 'disabled' : ''}>Hapus</button>
          </div>
        </div>` : `
        <label class="drop">
          <i data-lucide="upload-cloud"></i> Tarik file PDF ke sini atau pilih file<br>
          <small>Hanya PDF • Maks. ${MAKS_MB} MB</small>
          <input type="file" accept=".pdf,application/pdf" aria-label="Unggah Berkas Persyaratan Gabungan (1 File PDF)" ${terkunci ? 'disabled' : ''}>
        </label>`}
      ${galat ? `<p class="error" role="alert">${esc(galat)}</p>` : ''}
    </div>`;
  ringkasan();
  ikon();
}

function pasang(file) {
  if (terkunci || !file) return;
  berkas = null;
  galat = '';
  if (!file.name.toLowerCase().endsWith('.pdf') || (file.type && file.type !== 'application/pdf')) {
    galat = 'Format berkas tidak didukung. Harap gabungkan semua dokumen menjadi 1 file PDF.';
  } else if (file.size > MAKS_MB * 1048576) {
    galat = `Ukuran file PDF gabungan melebihi batas maksimal ${MAKS_MB} MB.`;
  } else if (file.size === 0) {
    galat = 'File PDF kosong.';
  } else {
    berkas = file;
  }
  render();
}

form.addEventListener('input', (e) => {
  if (disentuh.has(e.target.name)) tandai(e.target.name);
  ringkasan();
});
form.addEventListener('focusout', (e) => {
  if (!e.target.value.trim()) return;
  disentuh.add(e.target.name);
  tandai(e.target.name);
});
form.addEventListener('submit', (e) => e.preventDefault());

const area = $('#berkas');

area.addEventListener('change', (e) => pasang(e.target.files[0]));
area.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.target.closest('.drop')?.classList.add('over');
});
area.addEventListener('dragleave', (e) => e.target.closest('.drop')?.classList.remove('over'));
area.addEventListener('drop', (e) => {
  e.preventDefault();
  if (e.dataTransfer.files.length > 1) {
    berkas = null;
    galat = 'Hanya 1 file PDF gabungan yang dapat diunggah.';
    render();
    return;
  }
  pasang(e.dataTransfer.files[0]);
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

area.addEventListener('click', (e) => {
  const tombol = e.target.closest('[data-aksi]');
  if (!tombol) return;
  if (tombol.dataset.aksi === 'hapus') {
    berkas = null;
    render();
    return;
  }
  urlPratinjau = URL.createObjectURL(new Blob([berkas], { type: 'application/pdf' }));
  $('#modal-judul').textContent = berkas.name;
  $('#modal-isi').innerHTML = `<iframe src="${urlPratinjau}" title="Pratinjau PDF"></iframe>`;
  $('#modal').showModal();
});
$('#modal-tutup').addEventListener('click', () => $('#modal').close());
$('#modal').addEventListener('close', () => {
  URL.revokeObjectURL(urlPratinjau);
  $('#modal-isi').innerHTML = '';
});

function peringatan(pesan) {
  $('#alert').textContent = pesan;
  $('#alert').hidden = false;
}

$('#kirim').addEventListener('click', async () => {
  const salah = kolom.filter((id) => {
    disentuh.add(id);
    return tandai(id);
  });
  if (!berkas) galat = galat || 'Berkas PDF gabungan wajib diunggah';
  render();
  if (salah.length) {
    form.elements[salah[0]].scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.elements[salah[0]].focus({ preventScroll: true });
    return;
  }
  if (!berkas) {
    $('.doc.invalid').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  $('#kirim').disabled = true;
  try {
    const hasil = await kirimPengajuan(program.id, {
      ...dataDiri(),
      semester: Number(dataDiri().semester),
      ipk: Number(dataDiri().ipk)
    }, berkas);
    location.href = `tiket.html?id=${encodeURIComponent(hasil.id)}`;
  } catch (error) {
    peringatan(error.message);
    $('#kirim').disabled = false;
  }
});

try {
  if (!wajibMasuk()) throw new Error('Silakan masuk terlebih dahulu.');
  const mhs = await getMahasiswa();
  pillMahasiswa(mhs);
  const id = idDariUrl();
  const [p, daftar] = await Promise.all([getProgram(id), getPersyaratan(id)]);
  program = p;
  syarat = daftar;
  daftarDokumen();
  form.reset();
  ['nim', 'nama', 'email'].forEach((nama) => { form.elements[nama].value = mhs[nama]; });
  $('#judul').textContent = p.nama;
  $('#syarat-program').textContent = `Syarat program: IPK minimal ${p.minIpk.toFixed(2)}, semester minimal ${p.minSemester}.`;
  const larangan = isTutup(p) ? 'Pendaftaran program ini sudah ditutup (BR-03).'
    : p.sudahMengajukan ? 'Anda sudah mengajukan program ini (BR-02).' : '';
  terkunci = Boolean(larangan);
  if (larangan) peringatan(larangan);
  kolom.forEach((nama) => { form.elements[nama].disabled = terkunci; });
  $('#kirim').disabled = terkunci;
  render();
} catch (error) {
  $('#judul').textContent = 'Pengajuan Beasiswa';
  peringatan(error.message);
}
ikon();
