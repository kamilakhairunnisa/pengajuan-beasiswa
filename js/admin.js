import { wajibMasuk, keluar, getSemuaProgram, simpanProgram, hapusProgram, ubahStatus, getSemuaPengajuan, isTutup } from './service.js';
import { $, esc, ikon, tanggal, kodeRegistrasi } from './components.js';

const SYARAT_AWAL = 'Transkrip Nilai\nKartu Tanda Mahasiswa\nSurat Motivasi\nKartu Tanda Penduduk\nSertifikat Prestasi (opsional)';
const f = (id) => $(`#f-${id}`);
let programs = [];
let diedit = null;
let hapusId = null;

const pesan = (teks) => { $('#alert').textContent = teks; $('#alert').hidden = !teks; };
const lencana = (p) => `<span class="badge ${isTutup(p) ? 'gray' : 'sky'}">${isTutup(p) ? 'Ditutup' : 'Dibuka'}</span>`;

const barisProgram = (p) => `
  <tr>
    <td><b>${esc(p.nama)}</b><br><small>${esc(p.deskripsi)}</small></td>
    <td>${esc(p.penyedia)}</td>
    <td>IPK ≥ ${Number(p.minIpk).toFixed(2)}<br>Semester ≥ ${p.minSemester}</td>
    <td>${p.kuota}</td>
    <td>${tanggal(p.periodeTutup)}</td>
    <td>${lencana(p)}</td>
    <td><div class="row-actions">
      <button class="btn ghost small" data-aksi="toggle" data-id="${p.id}"><i data-lucide="${isTutup(p) ? 'lock-open' : 'lock'}"></i> ${isTutup(p) ? 'Buka' : 'Tutup'}</button>
      <button class="btn ghost small" data-aksi="edit" data-id="${p.id}"><i data-lucide="pencil"></i> Edit</button>
      <button class="btn small" data-aksi="hapus" data-id="${p.id}"><i data-lucide="trash-2"></i> Hapus</button>
    </div></td>
  </tr>`;

const barisAjuan = (x) => `
  <tr>
    <td><b>${kodeRegistrasi(x.id)}</b></td>
    <td>${esc(x.mahasiswa.nama)}</td>
    <td>${esc(x.mahasiswa.nim)}</td>
    <td>${esc(x.mahasiswa.programStudi)}</td>
    <td>${Number(x.mahasiswa.ipk).toFixed(2)}</td>
    <td>${esc(x.namaProgram)}</td>
    <td>${esc(x.berkasGabungan ?? '—')}</td>
    <td><span class="badge mint">${esc(x.status)}</span></td>
  </tr>`;

async function muat() {
  const [daftar, pengajuan] = await Promise.all([getSemuaProgram(), getSemuaPengajuan()]);
  programs = daftar;
  $('#stat-total').textContent = daftar.length;
  $('#stat-buka').textContent = daftar.filter((p) => !isTutup(p)).length;
  $('#stat-ajuan').textContent = pengajuan.length;
  $('#isi-program').innerHTML = daftar.map(barisProgram).join('') || '<tr><td colspan="7">Belum ada program beasiswa.</td></tr>';
  $('#isi-pengajuan').innerHTML = pengajuan.map(barisAjuan).join('') || '<tr><td colspan="8">Belum ada pengajuan masuk.</td></tr>';
  ikon();
}

function bukaForm(p) {
  diedit = p ?? null;
  $('#form-judul').textContent = p ? 'Edit Program Beasiswa' : 'Tambah Program Beasiswa';
  $('#form-galat').hidden = true;
  f('nama').value = p?.nama ?? '';
  f('penyedia').value = p?.penyedia ?? '';
  f('deskripsi').value = p?.deskripsi ?? '';
  f('buka').value = p?.periodeBuka ?? '';
  f('tutup').value = p?.periodeTutup ?? '';
  f('ipk').value = p ? Number(p.minIpk).toFixed(2) : '';
  f('semester').value = p?.minSemester ?? 3;
  f('kuota').value = p?.kuota ?? '';
  f('syarat').value = p ? p.persyaratan.map((s) => s.nama + (s.wajib ? '' : ' (opsional)')).join('\n') : SYARAT_AWAL;
  $('#form-program').showModal();
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ipkTeks = f('ipk').value.trim().replace(',', '.');
  const data = {
    nama: f('nama').value.trim(), penyedia: f('penyedia').value.trim(), deskripsi: f('deskripsi').value.trim(),
    periodeBuka: f('buka').value, periodeTutup: f('tutup').value,
    minIpk: Number(ipkTeks), minSemester: Number(f('semester').value), kuota: Number(f('kuota').value.trim())
  };
  const persyaratan = f('syarat').value.split('\n').map((b) => b.trim()).filter(Boolean).map((baris, i) => ({
    id: `dok${i + 1}`, nama: baris.replace(/\s*\(opsional\)$/i, '').trim(), wajib: !/\(opsional\)$/i.test(baris)
  }));
  const salah = [];
  if (!data.nama) salah.push('Nama program wajib diisi.');
  if (!data.penyedia) salah.push('Penyedia wajib diisi.');
  if (!data.deskripsi) salah.push('Deskripsi wajib diisi.');
  if (!data.periodeBuka || !data.periodeTutup) salah.push('Tanggal buka dan tutup wajib diisi.');
  else if (data.periodeTutup < data.periodeBuka) salah.push('Tanggal tutup tidak boleh sebelum tanggal buka.');
  if (!/^\d(\.\d{1,2})?$/.test(ipkTeks) || data.minIpk > 4) salah.push('IPK minimal harus 0.00 sampai 4.00.');
  if (!Number.isInteger(data.kuota) || data.kuota < 1) salah.push('Kuota harus bilangan bulat minimal 1.');
  if (!persyaratan.length) salah.push('Isi minimal satu dokumen persyaratan.');
  $('#form-galat').innerHTML = salah.map(esc).join('<br>');
  $('#form-galat').hidden = !salah.length;
  if (salah.length) return;
  try {
    await simpanProgram({ ...data, persyaratan, id: diedit?.id });
    $('#form-program').close();
    await muat();
  } catch (error) {
    $('#form-galat').textContent = error.message;
    $('#form-galat').hidden = false;
  }
});

$('#isi-program').addEventListener('click', async (e) => {
  const tombol = e.target.closest('[data-aksi]');
  if (!tombol) return;
  const p = programs.find((x) => x.id === Number(tombol.dataset.id));
  pesan('');
  if (tombol.dataset.aksi === 'edit') bukaForm(p);
  else if (tombol.dataset.aksi === 'hapus') {
    hapusId = p.id;
    $('#nama-hapus').textContent = p.nama;
    $('#konfirmasi').showModal();
  } else {
    try { await ubahStatus(p.id); await muat(); } catch (error) { pesan(error.message); }
  }
});

$('#ya-hapus').addEventListener('click', async () => {
  await hapusProgram(hapusId);
  $('#konfirmasi').close();
  await muat();
});
$('#batal-hapus').addEventListener('click', () => $('#konfirmasi').close());
$('#batal-form').addEventListener('click', () => $('#form-program').close());
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => e.target === d && d.close());
$('#tambah').addEventListener('click', () => bukaForm());

$('#tabs').addEventListener('click', (e) => {
  const tombol = e.target.closest('[data-tab]');
  if (!tombol) return;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b === tombol));
  $('#panel-program').hidden = tombol.dataset.tab !== 'program';
  $('#panel-pengajuan').hidden = tombol.dataset.tab !== 'pengajuan';
});

$('#keluar').addEventListener('click', () => {
  keluar();
  location.replace('login.html');
});
window.addEventListener('storage', (e) => e.key === 'lumina.program' && muat());

if (wajibMasuk('admin')) {
  try { await muat(); } catch (error) { pesan(error.message); }
  ikon();
}
