import { getMahasiswa, getProgram, getPersyaratan, kirimPengajuan, isTutup } from './service.js';
import { $, esc, ikon, ukuran, idDariUrl, pillMahasiswa } from './components.js';

const berkas = {};
const galat = {};
let syarat = [];
let program;
let terkunci = true;
let urlPratinjau;

const wajib = () => syarat.filter((s) => s.wajib);

function ringkasan() {
  const siap = wajib().filter((s) => berkas[s.id]).length;
  const lengkap = siap === wajib().length;
  $('#counter').textContent = `${siap} dari ${wajib().length} Berkas Wajib Siap`;
  $('#ceklis').innerHTML = syarat.map((s) =>
    `<li class="${berkas[s.id] ? 'ok' : ''}">${berkas[s.id] ? '✓' : '○'} ${esc(s.nama)}${s.wajib ? '' : ' (opsional)'}</li>`).join('');
  $('#s1').className = 'done';
  $('#s2').className = lengkap ? 'done' : 'active';
  $('#s3').className = lengkap ? 'active' : '';
}

function render() {
  $('#berkas').innerHTML = syarat.map((s) => {
    const file = berkas[s.id];
    const format = s.formatIzin.join(', ').toUpperCase();
    return `
      <div class="doc ${galat[s.id] ? 'invalid' : ''}" data-doc="${esc(s.id)}">
        <b>${esc(s.nama)}</b> <span class="badge ${s.wajib ? 'lilac' : 'gray'}">${s.wajib ? 'Wajib' : 'Opsional'}</span>
        ${file ? `
          <div class="file">
            <p>${esc(file.name)} • ${ukuran(file.size)}</p>
            <div class="bar" role="progressbar" aria-valuenow="100" aria-label="Berkas siap"></div>
            <div class="actions">
              <button class="btn ghost" data-aksi="pratinjau">Pratinjau</button>
              <button class="btn ghost" data-aksi="hapus" ${terkunci ? 'disabled' : ''}>Hapus</button>
            </div>
          </div>` : `
          <label class="drop">
            <i data-lucide="upload-cloud"></i> Tarik berkas ke sini atau pilih file<br>
            <small>${esc(format)} • maks. ${s.maksUkuranMb} MB</small>
            <input type="file" accept="${s.formatIzin.map((f) => `.${esc(f)}`).join(',')}" ${terkunci ? 'disabled' : ''}>
          </label>`}
        ${galat[s.id] ? `<p class="error" role="alert">${esc(galat[s.id])}</p>` : ''}
      </div>`;
  }).join('');
  ringkasan();
  ikon();
}

function pasang(id, file) {
  if (terkunci || !file) return;
  const s = syarat.find((x) => String(x.id) === id);
  const ext = file.name.split('.').pop().toLowerCase();
  delete berkas[id];
  delete galat[id];
  if (!s.formatIzin.map((f) => f.toLowerCase()).includes(ext)) {
    galat[id] = `${s.nama}: format harus ${s.formatIzin.join(', ').toUpperCase()}.`;
  } else if (file.size === 0) {
    galat[id] = `${s.nama}: file kosong.`;
  } else if (file.size > s.maksUkuranMb * 1048576) {
    galat[id] = `${s.nama}: ukuran melebihi ${s.maksUkuranMb} MB.`;
  } else {
    berkas[id] = file;
  }
  render();
}

const area = $('#berkas');
const idDoc = (el) => el.closest('[data-doc]').dataset.doc;

area.addEventListener('change', (e) => pasang(idDoc(e.target), e.target.files[0]));
area.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.target.closest('.drop')?.classList.add('over');
});
area.addEventListener('dragleave', (e) => e.target.closest('.drop')?.classList.remove('over'));
area.addEventListener('drop', (e) => {
  e.preventDefault();
  if (e.target.closest('[data-doc]')) pasang(idDoc(e.target), e.dataTransfer.files[0]);
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

area.addEventListener('click', (e) => {
  const tombol = e.target.closest('[data-aksi]');
  if (!tombol) return;
  const id = idDoc(tombol);
  if (tombol.dataset.aksi === 'hapus') {
    delete berkas[id];
    render();
    return;
  }
  const file = berkas[id];
  urlPratinjau = URL.createObjectURL(file);
  $('#modal-judul').textContent = file.name;
  $('#modal-isi').innerHTML = file.name.toLowerCase().endsWith('.pdf')
    ? `<iframe src="${urlPratinjau}" title="Pratinjau berkas"></iframe>`
    : `<img src="${urlPratinjau}" alt="Pratinjau berkas">`;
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
  const kurang = wajib().filter((s) => !berkas[s.id]);
  if (kurang.length) {
    kurang.forEach((s) => { galat[s.id] = galat[s.id] || `${s.nama} wajib diunggah.`; });
    render();
    $('.doc.invalid').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  $('#kirim').disabled = true;
  try {
    const hasil = await kirimPengajuan(program.id, berkas);
    location.href = `tiket.html?id=${encodeURIComponent(hasil.id)}`;
  } catch (error) {
    peringatan(error.message);
    $('#kirim').disabled = false;
  }
});

try {
  const id = idDariUrl();
  const [mhs, p, daftar] = await Promise.all([getMahasiswa(), getProgram(id), getPersyaratan(id)]);
  program = p;
  syarat = daftar;
  pillMahasiswa(mhs);
  $('#judul').textContent = p.nama;
  $('#profil').innerHTML = [
    ['NIM', mhs.nim], ['Nama', mhs.nama], ['Email', mhs.email],
    ['Program Studi', mhs.programStudi], ['Semester', mhs.semester], ['IPK', mhs.ipk.toFixed(2)]
  ].map(([label, nilai]) => `<div><dt>${label}</dt><dd>${esc(nilai)}</dd></div>`).join('');
  const larangan = isTutup(p) ? 'Pendaftaran program ini sudah ditutup (BR-03).'
    : p.sudahMengajukan ? 'Anda sudah mengajukan program ini (BR-02).'
      : mhs.ipk < p.minIpk ? `IPK minimal ${p.minIpk.toFixed(2)} belum terpenuhi.` : '';
  terkunci = Boolean(larangan);
  if (larangan) peringatan(larangan);
  $('#kirim').disabled = terkunci;
  render();
} catch (error) {
  $('#judul').textContent = 'Pengajuan Beasiswa';
  peringatan(error.message);
}
ikon();
