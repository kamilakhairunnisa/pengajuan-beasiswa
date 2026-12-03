/* ==========================================================================
   Lumina Grant — js/service.js
   Lapisan data. USE_MOCK = true → seluruh data berasal dari mock di browser
   (localStorage menyimpan pengajuan yang dikirim). Ubah ke false untuk memakai
   API sungguhan di bawah API_BASE.

   Fungsi yang diekspor (dipakai halaman):
     getMahasiswa()            profil mahasiswa
     listProgram()             semua program (katalog / beranda)
     getProgram(id)            satu program
     getPersyaratan(id)        daftar berkas persyaratan program
     cekAturanBisnis(p, mhs)   { boleh, kode, pesan }  (sinkron)
     submitPengajuan({...})    kirim pengajuan → { idPendaftaran }
     getPengajuan(id)          GET /api/v1/pengajuan/{id}
     ServiceError, BR, USE_MOCK
   ========================================================================== */

export const USE_MOCK = true;
const API_BASE = '/api/v1';
const KUNCI_PENGAJUAN = 'lumina-grant.pengajuan.v1';

/* --------------------------------------------------------------------------
   KODE ATURAN BISNIS & GALAT
   -------------------------------------------------------------------------- */

export const BR = Object.freeze({
  PROGRAM_DITUTUP: 'BR-01',
  SUDAH_MENGAJUKAN: 'BR-02',
  IPK_KURANG: 'BR-03',
  BERKAS_TIDAK_LENGKAP: 'BR-04',
  BERKAS_TIDAK_VALID: 'BR-05',
});

export class ServiceError extends Error {
  /** @param {string} message  @param {string} kode  kode BR-xx atau status HTTP ("404")  @param {object} [detail] */
  constructor(message, kode = '500', detail = null) {
    super(message);
    this.name = 'ServiceError';
    this.kode = String(kode);
    this.status = /^\d{3}$/.test(String(kode)) ? Number(kode) : 0;
    this.detail = detail;
  }
}

const tunggu = (ms = 350) => new Promise((resolve) => { setTimeout(resolve, ms); });
const salin = (obj) => JSON.parse(JSON.stringify(obj));

/** Tanggal (YYYY-MM-DD) n hari dari sekarang; dihitung dinamis agar mock tidak pernah "kedaluwarsa". */
const tanggalDariSekarang = (hari) => new Date(Date.now() + hari * 86400000).toISOString().slice(0, 10);

/* --------------------------------------------------------------------------
   DATA MOCK
   -------------------------------------------------------------------------- */

const MAHASISWA = {
  nim: '2441720034',
  nama: 'Aulia Rahmadani',
  email: 'aulia.rahmadani@student.polinema.ac.id',
  programStudi: 'D4 Sistem Informasi Bisnis',
  semester: 5,
  ipk: 3.78,
};

const buatProgram = () => ([
  { id: 1, nama: 'Beasiswa Prestasi Akademik', penyelenggara: 'Direktorat Kemahasiswaan', kategori: 'Prestasi',
    deskripsi: 'Dukungan biaya studi bagi mahasiswa dengan capaian akademik unggul.',
    nominal: 6000000, periodeNominal: 'per semester', minIpk: 3.5, tanggalTutup: tanggalDariSekarang(30) },
  { id: 2, nama: 'Beasiswa Inovasi Digital', penyelenggara: 'Lumina Foundation', kategori: 'Inovasi',
    deskripsi: 'Untuk mahasiswa yang aktif membangun produk atau riset di bidang teknologi digital.',
    nominal: 4500000, periodeNominal: 'per semester', minIpk: 3.25, tanggalTutup: tanggalDariSekarang(21) },
  { id: 3, nama: 'Beasiswa Bantuan UKT', penyelenggara: 'Pemerintah Daerah', kategori: 'Bantuan Biaya',
    deskripsi: 'Meringankan Uang Kuliah Tunggal bagi mahasiswa dari keluarga kurang mampu.',
    nominal: 3000000, periodeNominal: 'sekali cair', minIpk: 3.0, tanggalTutup: tanggalDariSekarang(14) },
  { id: 4, nama: 'Beasiswa Riset & Kompetisi', penyelenggara: 'Pusat Penelitian Polinema', kategori: 'Prestasi',
    deskripsi: 'Pendanaan riset dan keikutsertaan kompetisi tingkat nasional maupun internasional.',
    nominal: 8000000, periodeNominal: 'per tahun', minIpk: 3.6, tanggalTutup: tanggalDariSekarang(45) },
  { id: 5, nama: 'Beasiswa Kepemimpinan Muda', penyelenggara: 'Yayasan Cendekia Nusantara', kategori: 'Kepemimpinan',
    deskripsi: 'Pembinaan dan dukungan studi bagi calon pemimpin organisasi kemahasiswaan.',
    nominal: 5000000, periodeNominal: 'per semester', minIpk: 3.8, tanggalTutup: tanggalDariSekarang(25) },
  { id: 6, nama: 'Beasiswa Prestasi Olahraga', penyelenggara: 'Direktorat Kemahasiswaan', kategori: 'Prestasi',
    deskripsi: 'Apresiasi bagi atlet mahasiswa berprestasi tingkat provinsi ke atas.',
    nominal: 3500000, periodeNominal: 'per semester', minIpk: 2.75, tanggalTutup: tanggalDariSekarang(-10) },
]);

const BERKAS = {
  transkrip: { kode: 'transkrip', nama: 'Transkrip Nilai', deskripsi: 'Transkrip nilai terbaru dari sistem akademik.', wajib: true, ikon: 'file-text', formatIzin: ['PDF'], maksUkuranMb: 2 },
  ktm: { kode: 'ktm', nama: 'Kartu Tanda Mahasiswa', deskripsi: 'Foto atau pindaian KTM yang masih berlaku.', wajib: true, ikon: 'image', formatIzin: ['JPG', 'PNG', 'PDF'], maksUkuranMb: 2 },
  motivasi: { kode: 'motivasi', nama: 'Surat Motivasi', deskripsi: 'Maksimal dua halaman, ditandatangani.', wajib: true, ikon: 'pen-line', formatIzin: ['PDF'], maksUkuranMb: 2 },
  rekomendasi: { kode: 'rekomendasi', nama: 'Surat Rekomendasi Dosen', deskripsi: 'Dari dosen wali atau dosen pembimbing.', wajib: false, ikon: 'users', formatIzin: ['PDF'], maksUkuranMb: 2 },
  sktm: { kode: 'sktm', nama: 'Surat Keterangan Tidak Mampu', deskripsi: 'Diterbitkan kelurahan atau desa setempat.', wajib: true, ikon: 'file-text', formatIzin: ['PDF', 'JPG'], maksUkuranMb: 3 },
  portofolio: { kode: 'portofolio', nama: 'Portofolio Karya / Riset', deskripsi: 'Ringkasan karya, publikasi, atau tautan repositori.', wajib: true, ikon: 'award', formatIzin: ['PDF'], maksUkuranMb: 5 },
};

const KODE_BERKAS_PROGRAM = {
  1: ['transkrip', 'ktm', 'motivasi', 'rekomendasi'],
  2: ['transkrip', 'ktm', 'motivasi', 'portofolio'],
  3: ['transkrip', 'ktm', 'sktm', 'motivasi'],
  4: ['transkrip', 'ktm', 'portofolio', 'rekomendasi'],
  5: ['transkrip', 'ktm', 'motivasi', 'rekomendasi'],
  6: ['transkrip', 'ktm', 'motivasi'],
};

/* --------------------------------------------------------------------------
   PENYIMPANAN PENGAJUAN (mock)
   -------------------------------------------------------------------------- */

function bacaPengajuan() {
  try {
    const mentah = localStorage.getItem(KUNCI_PENGAJUAN);
    if (mentah) return JSON.parse(mentah);
  } catch { /* localStorage tidak tersedia → pakai data awal */ }
  // Data awal: pengajuan #1 sudah ada agar tiket.html dapat diuji langsung tanpa mengirim apa pun.
  const awal = [{
    id: 1, programId: 3, namaProgram: 'Beasiswa Bantuan UKT',
    namaMahasiswa: MAHASISWA.nama, nim: MAHASISWA.nim,
    diajukanPada: new Date(Date.now() - 3600000).toISOString(), status: 'Diajukan',
  }];
  simpanPengajuan(awal);
  return awal;
}

function simpanPengajuan(daftar) {
  try { localStorage.setItem(KUNCI_PENGAJUAN, JSON.stringify(daftar)); } catch { /* abaikan */ }
}

/* --------------------------------------------------------------------------
   ATURAN BISNIS
   -------------------------------------------------------------------------- */

/** @returns {{boleh: boolean, kode?: string, pesan?: string}} */
export function cekAturanBisnis(program, mhs) {
  const batas = new Date(`${program.tanggalTutup}T23:59:59+07:00`).getTime();
  if (program.status === 'Ditutup' || Date.now() > batas) {
    return { boleh: false, kode: BR.PROGRAM_DITUTUP, pesan: 'Pendaftaran program ini sudah ditutup.' };
  }
  if (program.sudahMengajukan) {
    return { boleh: false, kode: BR.SUDAH_MENGAJUKAN, pesan: 'Anda sudah mengajukan program ini. Setiap mahasiswa hanya dapat mengajukan satu kali.' };
  }
  if (mhs.ipk < program.minIpk) {
    return { boleh: false, kode: BR.IPK_KURANG, pesan: `IPK minimal program ini ${program.minIpk.toFixed(2)}, sedangkan IPK Anda ${mhs.ipk.toFixed(2)}.` };
  }
  return { boleh: true };
}

const ekstensi = (nama) => (String(nama).includes('.') ? String(nama).split('.').pop() : '').toUpperCase().replace('JPEG', 'JPG');

/* --------------------------------------------------------------------------
   MOCK: IMPLEMENTASI
   -------------------------------------------------------------------------- */

function programDenganStatus() {
  const sudah = new Set(bacaPengajuan().map((p) => String(p.programId)));
  return buatProgram().map((p) => {
    const lewat = Date.now() > new Date(`${p.tanggalTutup}T23:59:59+07:00`).getTime();
    return { ...p, status: lewat ? 'Ditutup' : 'Dibuka', sudahMengajukan: sudah.has(String(p.id)) };
  });
}

const cariProgram = (id) => {
  const program = programDenganStatus().find((p) => String(p.id) === String(id));
  if (!program) throw new ServiceError('Program beasiswa tidak ditemukan.', '404');
  return program;
};

const mock = {
  async getMahasiswa() { await tunggu(); return salin(MAHASISWA); },

  async listProgram() { await tunggu(); return salin(programDenganStatus()); },

  async getProgram(id) { await tunggu(); return salin(cariProgram(id)); },

  async getPersyaratan(id) {
    await tunggu();
    cariProgram(id);
    return salin((KODE_BERKAS_PROGRAM[id] ?? KODE_BERKAS_PROGRAM[1]).map((kode) => BERKAS[kode]));
  },

  async submitPengajuan({ programId, berkas = {} }) {
    await tunggu(900);
    const program = cariProgram(programId);
    const cek = cekAturanBisnis(program, MAHASISWA);
    if (!cek.boleh) throw new ServiceError(cek.pesan, cek.kode);

    const syarat = KODE_BERKAS_PROGRAM[program.id].map((kode) => BERKAS[kode]);
    const kurang = syarat.filter((s) => s.wajib && !berkas[s.kode]).map((s) => s.kode);
    if (kurang.length) throw new ServiceError('Masih ada dokumen wajib yang belum dilampirkan.', BR.BERKAS_TIDAK_LENGKAP, { kurang });

    const tidakValid = {};
    syarat.forEach((s) => {
      const file = berkas[s.kode];
      if (!file) return;
      if (!s.formatIzin.includes(ekstensi(file.name))) tidakValid[s.kode] = `Format file tidak didukung (Hanya ${s.formatIzin.join('/')})`;
      else if (file.size > s.maksUkuranMb * 1024 * 1024) tidakValid[s.kode] = `Ukuran file melebihi batas ${s.maksUkuranMb} MB`;
    });
    if (Object.keys(tidakValid).length) throw new ServiceError('Ada berkas yang tidak memenuhi ketentuan.', BR.BERKAS_TIDAK_VALID, { tidakValid });

    const daftar = bacaPengajuan();
    const id = daftar.reduce((maks, p) => Math.max(maks, Number(p.id) || 0), 0) + 1;
    daftar.push({
      id, programId: program.id, namaProgram: program.nama,
      namaMahasiswa: MAHASISWA.nama, nim: MAHASISWA.nim,
      diajukanPada: new Date().toISOString(), status: 'Diajukan',
    });
    simpanPengajuan(daftar);
    return { idPendaftaran: id };
  },

  async getPengajuan(id) {
    await tunggu();
    const data = bacaPengajuan().find((p) => String(p.id) === String(id));
    if (!data) throw new ServiceError('Pengajuan tidak ditemukan.', '404');
    return { idPendaftaran: data.id, ...salin(data) };
  },
};

/* --------------------------------------------------------------------------
   API SUNGGUHAN (USE_MOCK = false) — endpoint mengikuti kontrak /api/v1
   -------------------------------------------------------------------------- */

async function request(path, opsi = {}) {
  let respons;
  try {
    respons = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' }, ...opsi });
  } catch {
    throw new ServiceError('Tidak dapat terhubung ke server. Periksa koneksi Anda.', '0');
  }
  let isi = null;
  try { isi = await respons.json(); } catch { /* respons tanpa badan */ }
  if (!respons.ok) {
    throw new ServiceError(isi?.pesan ?? isi?.message ?? `Permintaan gagal (${respons.status}).`, isi?.kode ?? respons.status, isi?.detail ?? null);
  }
  return isi?.data ?? isi;
}

const api = {
  getMahasiswa: () => request('/mahasiswa/saya'),
  listProgram: () => request('/program'),
  getProgram: (id) => request(`/program/${encodeURIComponent(id)}`),
  getPersyaratan: (id) => request(`/program/${encodeURIComponent(id)}/persyaratan`),
  submitPengajuan({ programId, berkas = {} }) {
    const form = new FormData();
    form.append('programId', programId);
    Object.entries(berkas).forEach(([kode, file]) => form.append(kode, file));
    return request('/pengajuan', { method: 'POST', body: form });
  },
  getPengajuan: (id) => request(`/pengajuan/${encodeURIComponent(id)}`),
};

/* --------------------------------------------------------------------------
   EKSPOR
   -------------------------------------------------------------------------- */

const sumber = USE_MOCK ? mock : api;

export const getMahasiswa = (...args) => sumber.getMahasiswa(...args);
export const listProgram = (...args) => sumber.listProgram(...args);
export const getProgram = (...args) => sumber.getProgram(...args);
export const getPersyaratan = (...args) => sumber.getPersyaratan(...args);
export const submitPengajuan = (...args) => sumber.submitPengajuan(...args);
export const getPengajuan = (...args) => sumber.getPengajuan(...args);
