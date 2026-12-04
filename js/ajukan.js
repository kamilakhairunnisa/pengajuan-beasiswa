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
const kolom = ['nim', 'nama', 'email', 'telepon', 'programStudi', 'semester', 'ipk'];
const disentuh = new Set();

const dataDiri = () => Object.fromEntries(kolom.map((id) => [id, form.elements[id].value.trim()]));

const NAMA_KOLOM = { nim: 'NIM', nama: 'Nama lengkap', email: 'Email', telepon: 'Nomor telepon / WhatsApp', programStudi: 'Program studi', semester: 'Semester', ipk: 'IPK' };

const saringan = {
  nim: (v) => v.replace(/\D/g, '').slice(0, 12),
  telepon: (v) => v.replace(/\D/g, '').slice(0, 14),
  semester: (v) => v.replace(/[^1-8]/g, '').slice(0, 1),
  ipk: (v) => {
    const s = v.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const i = s.indexOf('.');
    return (i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '')).slice(0, 4);
  }
};

function cekKolom(id) {
  const nilai = form.elements[id].value.trim();
  if (!nilai) return id === 'programStudi' ? 'Pilih program studi.' : `${NAMA_KOLOM[id]} wajib diisi.`;
  if (id === 'nim' && !/^\d{10,12}$/.test(nilai)) return 'NIM harus 10–12 digit angka.';
  if (id === 'nama' && !/^\p{L}[\p{L} .'-]{2,}$/u.test(nilai)) return 'Nama hanya boleh huruf (minimal 3 karakter), sesuai KTM.';
  if (id === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nilai)) return 'Format email tidak valid, contoh: nama@email.com.';
  if (id === 'telepon' && !/^08\d{8,12}$/.test(nilai)) return 'Nomor harus diawali 08 dan terdiri dari 10–14 digit angka.';
  if (id === 'semester') {
    if (!/^[1-8]$/.test(nilai)) return 'Semester harus bilangan bulat 1 sampai 8.';
    if (Number(nilai) < program.minSemester) return `Program ini minimal semester ${program.minSemester}.`;
  }
  if (id === 'ipk') {
    if (!/^\d(\.\d{1,2})?$/.test(nilai) || Number(nilai) > 4) return 'IPK harus 0.00 sampai 4.00 (contoh: 3.85).';
    if (Number(nilai) < program.minIpk) return `IPK minimal program ini ${program.minIpk.toFixed(2)}.`;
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

const label = (s) => `<span class="badge ${s.wajib ? 'rose' : 'gray'}">${s.wajib ? 'Wajib' : 'Opsional'}</span>`;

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
  const saring = saringan[e.target.name];
  if (saring && e.target.value !== saring(e.target.value)) e.target.value = saring(e.target.value);
  if (disentuh.has(e.target.name)) tandai(e.target.name);
  ringkasan();
});
form.addEventListener('focusout', (e) => {
  if (!e.target.value.trim()) return;
  disentuh.add(e.target.name);
  tandai(e.target.name);
});
form.addEventListener('keydown', (e) => {
  const saring = saringan[e.target.name];
  if (!saring || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  if (e.target.name === 'ipk' && e.key === ',') return;
  if (saring(e.key) !== e.key) e.preventDefault();
});
form.addEventListener('paste', (e) => {
  const saring = saringan[e.target.name];
  if (!saring) return;
  e.preventDefault();
  e.target.setRangeText(saring(e.clipboardData.getData('text')), e.target.selectionStart, e.target.selectionEnd, 'end');
  e.target.dispatchEvent(new Event('input', { bubbles: true }));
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
