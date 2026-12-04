import { checkEligibility } from './validators.js';

const USE_MOCK = true;
const API = '/api/v1';
const KEY = 'lumina.pengajuan';

const SESI = 'lumina.sesi';

const mahasiswa = {
  nim: '254107060028',
  nama: 'Erinazzahra Kamila Khairunnisa',
  email: 'erinazkk@gmail.com',
  jurusan: 'Jurusan Teknologi Informasi',
  programStudi: 'D4 Teknik Informatika',
  semester: 3,
  ipk: 3.88
};

const PERAN = 'lumina.peran';
const KEY_PROGRAM = 'lumina.program';

export const akunDemo = { nim: mahasiswa.nim, sandi: 'polinema2026' };
export const akunAdmin = { username: 'admin', nip: '198501012010121001', sandi: 'admin2026' };
export const peranSaya = () => sessionStorage.getItem(PERAN);
export const sudahMasuk = () => sessionStorage.getItem(SESI) === 'aktif' && Boolean(peranSaya());
export const keluar = () => { sessionStorage.removeItem(SESI); sessionStorage.removeItem(PERAN); };

export async function masuk(idPengguna, sandi) {
  const id = idPengguna.trim();
  let peran = null;
  if (id === akunDemo.nim && sandi === akunDemo.sandi) peran = 'mahasiswa';
  else if ((id.toLowerCase() === akunAdmin.username || id === akunAdmin.nip) && sandi === akunAdmin.sandi) peran = 'admin';
  if (!USE_MOCK) {
    const hasil = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, sandi }) });
    peran = hasil.peran ?? 'mahasiswa';
  } else if (!peran) {
    throw new Error('NIM / username atau kata sandi salah.');
  }
  sessionStorage.setItem(SESI, 'aktif');
  sessionStorage.setItem(PERAN, peran);
  return peran;
}

export function wajibMasuk(peran = 'mahasiswa') {
  if (sudahMasuk() && peranSaya() === peran) return true;
  location.replace(sudahMasuk() && peranSaya() === 'admin' ? 'admin.html' : 'login.html');
  return false;
}

const hari = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const buat = (id, nama, penyedia, deskripsi, minIpk, minSemester, kuota, selisih, status) =>
  ({ id, nama, penyedia, deskripsi, minIpk, minSemester, kuota, periodeBuka: hari(selisih - 60), periodeTutup: hari(selisih), status, persyaratan: syarat });

const awalProgram = () => [
  buat(1, 'Beasiswa Prestasi Akademik Polinema', 'Politeknik Negeri Malang', 'Dukungan biaya studi bagi mahasiswa berprestasi akademik.', 3.5, 3, 25, 30, 'Dibuka'),
  buat(2, 'Beasiswa Inovasi Digital JTI', 'Jurusan Teknologi Informasi', 'Untuk mahasiswa yang aktif membangun produk digital.', 3.25, 3, 15, 21, 'Dibuka'),
  buat(3, 'Beasiswa Bantuan UKT Polinema', 'Bagian Kemahasiswaan', 'Meringankan Uang Kuliah Tunggal mahasiswa.', 3.0, 2, 40, 14, 'Dibuka'),
  buat(4, 'Beasiswa Riset Unggulan Polinema', 'P3M Polinema', 'Pendanaan riset bagi mahasiswa dengan capaian sangat tinggi.', 3.9, 5, 5, 45, 'Dibuka'),
  buat(5, 'Beasiswa Kepemimpinan Mahasiswa Polinema', 'Bagian Kemahasiswaan', 'Pembinaan bagi pengurus organisasi mahasiswa.', 3.2, 3, 10, -5, 'Ditutup'),
  buat(6, 'Beasiswa Prestasi Olahraga Polinema', 'UPT Olahraga Polinema', 'Apresiasi bagi atlet mahasiswa.', 2.75, 1, 10, -20, 'Ditutup')
];

const tulisProgram = (daftar) => { try { localStorage.setItem(KEY_PROGRAM, JSON.stringify(daftar)); } catch { /* penyimpanan dinonaktifkan */ } };
function bacaProgram() {
  try {
    const teks = localStorage.getItem(KEY_PROGRAM);
    if (teks) return JSON.parse(teks);
  } catch { /* data rusak: pakai data awal */ }
  const awal = awalProgram();
  tulisProgram(awal);
  return awal;
}

const syarat = [
  { id: 'transkrip', nama: 'Transkrip Nilai', wajib: true },
  { id: 'ktm', nama: 'Kartu Tanda Mahasiswa', wajib: true },
  { id: 'motivasi', nama: 'Surat Motivasi', wajib: true },
  { id: 'ktp', nama: 'Kartu Tanda Penduduk', wajib: true },
  { id: 'sertifikat', nama: 'Sertifikat Prestasi', wajib: false }
];

const pengajuanAwal = [
  { id: 1, programId: 3, namaProgram: 'Beasiswa Bantuan UKT Polinema', waktu: '2026-11-20T09:15:00+07:00', status: 'Diajukan', mahasiswa, berkasGabungan: 'berkas-gabungan-contoh.pdf' }
];

const baca = () => JSON.parse(sessionStorage.getItem(KEY) || '[]');
const semuaPengajuan = () => [...pengajuanAwal, ...baca()];
const denganStatus = (p) => ({ ...p, sudahMengajukan: semuaPengajuan().some((x) => x.programId === p.id) });

function cari(id) {
  const hasil = bacaProgram().find((p) => p.id === Number(id));
  if (!hasil) throw new Error('Program tidak ditemukan');
  return denganStatus(hasil);
}

async function request(path, options) {
  const res = await fetch(API + path, options);
  if (!res.ok) throw new Error(`Permintaan gagal (${res.status})`);
  return res.json();
}

export function isTutup(p) {
  return p.status === 'Ditutup' || Date.now() > new Date(`${p.periodeTutup}T23:59:59+07:00`).getTime();
}

export const getMahasiswa = async () => USE_MOCK ? mahasiswa : request('/mahasiswa/me');
export const getProgramList = async () => USE_MOCK ? bacaProgram().map(denganStatus) : request('/program');
export const getProgram = async (id) => USE_MOCK ? cari(id) : request(`/program/${encodeURIComponent(id)}`);
export const getPersyaratan = async (id) => USE_MOCK ? (cari(id).persyaratan ?? syarat) : request(`/program/${encodeURIComponent(id)}/persyaratan`);

export async function kirimPengajuan(programId, dataDiri, berkasGabungan) {
  if (!USE_MOCK) {
    const form = new FormData();
    form.append('idProgram', programId);
    Object.entries(dataDiri).forEach(([nama, nilai]) => form.append(nama, nilai));
    form.append('berkasGabungan', berkasGabungan);
    return request('/pengajuan', { method: 'POST', body: form });
  }
  const p = cari(programId);
  if (isTutup(p)) throw new Error('Pendaftaran sudah ditutup (BR-03)');
  if (p.sudahMengajukan) throw new Error('Anda sudah mengajukan program ini (BR-02)');
  if (!checkEligibility(dataDiri, p).eligible) throw new Error('IPK atau semester belum memenuhi syarat program');
  const { nim, nama, email, telepon, programStudi, semester, ipk } = dataDiri;
  if (!/^\d{10,12}$/.test(nim) || !/^08\d{8,12}$/.test(telepon) || !nama || !email || !programStudi) throw new Error('Data diri belum lengkap atau tidak sesuai aturan');
  const daftar = baca();
  const data = { id: daftar.length + 2, programId: p.id, namaProgram: p.nama, waktu: new Date().toISOString(), status: 'Diajukan', mahasiswa: { nim, nama, email, telepon, programStudi, semester, ipk }, berkasGabungan: berkasGabungan.name };
  sessionStorage.setItem(KEY, JSON.stringify([...daftar, data]));
  return data;
}

export async function getDaftarPengajuan() {
  if (!USE_MOCK) return request('/pengajuan');
  return semuaPengajuan().sort((a, b) => new Date(b.waktu) - new Date(a.waktu));
}

export async function getPengajuan(id) {
  if (!USE_MOCK) return request(`/pengajuan/${encodeURIComponent(id)}`);
  const data = semuaPengajuan().find((x) => x.id === Number(id));
  if (!data) throw new Error('Pengajuan tidak ditemukan');
  return data;
}

// ---------- Fitur admin ----------
const butuhAdmin = () => { if (peranSaya() !== 'admin') throw new Error('Akses khusus admin.'); };

export async function getSemuaProgram() { butuhAdmin(); return bacaProgram().map(denganStatus); }
export async function getSemuaPengajuan() { butuhAdmin(); return getDaftarPengajuan(); }

export async function simpanProgram(data) {
  butuhAdmin();
  const daftar = bacaProgram();
  const i = data.id == null ? -1 : daftar.findIndex((p) => p.id === data.id);
  if (i >= 0) daftar[i] = { ...daftar[i], ...data };
  else daftar.push({ ...data, id: Math.max(0, ...daftar.map((p) => p.id)) + 1, status: 'Dibuka' });
  tulisProgram(daftar);
}

export async function hapusProgram(id) {
  butuhAdmin();
  tulisProgram(bacaProgram().filter((p) => p.id !== Number(id)));
}

export async function ubahStatus(id) {
  butuhAdmin();
  const daftar = bacaProgram();
  const p = daftar.find((x) => x.id === Number(id));
  if (!p) throw new Error('Program tidak ditemukan.');
  if (isTutup(p)) {
    if (Date.now() > new Date(`${p.periodeTutup}T23:59:59+07:00`).getTime()) throw new Error('Batas tutup sudah lewat. Ubah tanggal tutup lewat Edit terlebih dahulu.');
    p.status = 'Dibuka';
  } else {
    p.status = 'Ditutup';
  }
  tulisProgram(daftar);
}
