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

export const akunDemo = { nim: mahasiswa.nim, sandi: 'polinema2026' };
export const sudahMasuk = () => sessionStorage.getItem(SESI) === 'aktif';
export const keluar = () => sessionStorage.removeItem(SESI);

export async function masuk(nim, sandi) {
  if (!USE_MOCK) {
    await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nim, sandi }) });
  } else if (nim !== akunDemo.nim || sandi !== akunDemo.sandi) {
    throw new Error('NIM atau kata sandi salah.');
  }
  sessionStorage.setItem(SESI, 'aktif');
}

export function wajibMasuk() {
  if (sudahMasuk()) return true;
  location.replace('login.html');
  return false;
}

const hari = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const buat = (id, nama, deskripsi, minIpk, minSemester, selisih, status) =>
  ({ id, nama, deskripsi, minIpk, minSemester, periodeTutup: hari(selisih), status });

const program = [
  buat(1, 'Beasiswa Prestasi Akademik Polinema', 'Dukungan biaya studi bagi mahasiswa berprestasi akademik.', 3.5, 3, 30, 'Dibuka'),
  buat(2, 'Beasiswa Inovasi Digital JTI', 'Untuk mahasiswa yang aktif membangun produk digital.', 3.25, 3, 21, 'Dibuka'),
  buat(3, 'Beasiswa Bantuan UKT Polinema', 'Meringankan Uang Kuliah Tunggal mahasiswa.', 3.0, 2, 14, 'Dibuka'),
  buat(4, 'Beasiswa Riset Unggulan Polinema', 'Pendanaan riset bagi mahasiswa dengan capaian sangat tinggi.', 3.9, 5, 45, 'Dibuka'),
  buat(5, 'Beasiswa Kepemimpinan Mahasiswa Polinema', 'Pembinaan bagi pengurus organisasi mahasiswa.', 3.2, 3, -5, 'Ditutup'),
  buat(6, 'Beasiswa Prestasi Olahraga Polinema', 'Apresiasi bagi atlet mahasiswa.', 2.75, 1, -20, 'Ditutup')
];

const syarat = [
  { id: 'transkrip', nama: 'Transkrip Nilai', wajib: true },
  { id: 'ktm', nama: 'Kartu Tanda Mahasiswa', wajib: true },
  { id: 'motivasi', nama: 'Surat Motivasi', wajib: true },
  { id: 'ktp', nama: 'Kartu Tanda Penduduk', wajib: true },
  { id: 'sertifikat', nama: 'Sertifikat Prestasi', wajib: false }
];

const pengajuanAwal = [
  { id: 1, programId: 3, namaProgram: program[2].nama, waktu: '2026-11-20T09:15:00+07:00', status: 'Diajukan', mahasiswa }
];

const baca = () => JSON.parse(sessionStorage.getItem(KEY) || '[]');
const semuaPengajuan = () => [...pengajuanAwal, ...baca()];
const denganStatus = (p) => ({ ...p, sudahMengajukan: semuaPengajuan().some((x) => x.programId === p.id) });

function cari(id) {
  const hasil = program.find((p) => p.id === Number(id));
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
export const getProgramList = async () => USE_MOCK ? program.map(denganStatus) : request('/program');
export const getProgram = async (id) => USE_MOCK ? cari(id) : request(`/program/${encodeURIComponent(id)}`);
export const getPersyaratan = async (id) => USE_MOCK ? syarat : request(`/program/${encodeURIComponent(id)}/persyaratan`);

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
  if (dataDiri.ipk < p.minIpk || dataDiri.semester < p.minSemester) throw new Error('IPK atau semester belum memenuhi syarat program');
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
