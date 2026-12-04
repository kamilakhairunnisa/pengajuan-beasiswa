/* ==========================================================================
   Lumina Grant — Dashboard QA & Test Runner (Praktikum RPL Pertemuan 15)
   Zero-dependency assertion runner: dijalankan langsung di browser (ES Module)
   dan juga di Node.js (lihat tests/run-node.mjs) tanpa library apa pun.
   ========================================================================== */
import {
  sanitizeNumericInput, validateIPK, validateSemester, validatePdfFile,
  checkEligibility, formatTicketCode, BYTE_PER_MB
} from './validators.js';
import {
  masuk, keluar, sudahMasuk, peranSaya, akunDemo, akunAdmin, getMahasiswa,
  getProgramList, getProgram, getPersyaratan, getSemuaProgram, getSemuaPengajuan, simpanProgram,
  kirimPengajuan, getDaftarPengajuan, getPengajuan, isTutup, ubahStatus, hapusProgram, wajibMasuk
} from './service.js';
import { htmlTiket } from './components.js';

/* ---------- 1. Data: 10 Test Case Black-Box (A) ---------- */
export const TEST_CASES = [
  {
    id: 'TC-01', judul: 'Pengajuan lengkap & valid (Positif)', teknik: ['EP'],
    prekondisi: 'Login sebagai mahasiswa (NIM 254107060028). Program "Beasiswa Prestasi Akademik Polinema" berstatus Dibuka dan belum pernah diajukan. Tersedia 1 file PDF gabungan 2 MB.',
    langkah: '1. Buka ajukan.html?id=1. 2. Isi NIM 254107060028, Nama, Email, Telepon 081234567890, Prodi D4 Teknik Informatika, Semester 3, IPK 3.88. 3. Unggah 1 file PDF 2 MB. 4. Klik "Kirim Pengajuan".',
    ekspektasi: 'Pengajuan tersimpan berstatus "Diajukan"; halaman berpindah ke tiket.html dengan kode LUM-2026-00002.',
    otomatis: ['IT-02', 'UT-02']
  },
  {
    id: 'TC-02', judul: 'Format file tidak valid (.jpg / .docx)', teknik: ['EP'],
    prekondisi: 'Login mahasiswa; halaman ajukan.html program yang masih dibuka; kotak unggah PDF gabungan aktif.',
    langkah: '1. Unggah foto.jpg (image/jpeg). 2. Unggah berkas.docx. 3. Amati pesan dan status berkas.',
    ekspektasi: 'Kedua file ditolak dengan pesan "Format berkas tidak didukung. Harap gabungkan semua dokumen menjadi 1 file PDF."; berkas tidak tersimpan.',
    otomatis: ['UT-02']
  },
  {
    id: 'TC-03', judul: 'Batas ukuran PDF maksimal 5 MB', teknik: ['BVA'],
    prekondisi: 'Login mahasiswa; halaman ajukan.html terbuka. Siapkan PDF berukuran 4.99 MB, 5.00 MB, 5.01 MB.',
    langkah: '1. Unggah PDF 4.99 MB. 2. Hapus, unggah PDF 5.00 MB. 3. Hapus, unggah PDF 5.01 MB.',
    ekspektasi: '4.99 MB diterima; 5.00 MB diterima; 5.01 MB ditolak dengan pesan "Ukuran file PDF gabungan melebihi batas maksimal 5 MB."',
    otomatis: ['UT-02']
  },
  {
    id: 'TC-04', judul: 'Rentang IPK 0.00–4.00 & minimal program 3.50', teknik: ['BVA'],
    prekondisi: 'Login mahasiswa; buka ajukan.html?id=1 (syarat IPK minimal 3.50).',
    langkah: 'Isi kolom IPK berturut-turut dengan 3.49, 3.50, 4.00, 4.01 lalu pindah fokus (Tab) setiap kali.',
    ekspektasi: '3.49 ditolak ("IPK minimal program ini 3.50."); 3.50 diterima; 4.00 diterima; 4.01 ditolak ("IPK harus 0.00 sampai 4.00").',
    otomatis: ['UT-01', 'UT-04']
  },
  {
    id: 'TC-05', judul: 'Rentang semester valid 1–8', teknik: ['BVA'],
    prekondisi: 'Login mahasiswa; program uji dengan syarat Semester minimal 1 (mis. program data uji / dibuat Admin).',
    langkah: 'Ketik di kolom Semester berturut-turut: 0, 1, 8, 9.',
    ekspektasi: '0 dan 9 ditolak (tidak masuk ke kolom / tidak lolos validasi); 1 dan 8 diterima tanpa pesan error.',
    otomatis: ['UT-04']
  },
  {
    id: 'TC-06', judul: 'Input non-angka pada NIM & No. WhatsApp', teknik: ['EP'],
    prekondisi: 'Login mahasiswa; halaman ajukan.html terbuka.',
    langkah: '1. Ketik "25a4!1070#6x" pada NIM. 2. Ketik "08ab12-34+56" pada Nomor Telepon / WhatsApp.',
    ekspektasi: 'Huruf & simbol otomatis terfilter: NIM menjadi "25410706", telepon menjadi "08123456".',
    otomatis: ['UT-03']
  },
  {
    id: 'TC-07', judul: 'BR-02: cegah pengajuan ganda', teknik: ['Rule'],
    prekondisi: 'Login mahasiswa; program "Beasiswa Bantuan UKT Polinema" sudah berstatus "Diajukan".',
    langkah: '1. Katalog → "Periksa Syarat & Ajukan" pada program tersebut. 2. Coba buka ajukan.html?id=3.',
    ekspektasi: 'Muncul peringatan "Anda sudah mengajukan program ini (BR-02)."; tombol lanjut / kirim dan seluruh kolom form nonaktif.',
    otomatis: ['IT-02']
  },
  {
    id: 'TC-08', judul: 'BR-03: program ditutup (lewat periodeTutup)', teknik: ['Rule'],
    prekondisi: 'Login mahasiswa; ada program berstatus "Dibuka" namun periodeTutup sudah lewat (kemarin).',
    langkah: '1. Katalog → "Periksa Syarat & Ajukan" pada program tersebut. 2. Coba buka halaman ajukan program itu.',
    ekspektasi: 'Pengajuan ditolak: "Pendaftaran program ini sudah ditutup (BR-03)."; tombol kirim nonaktif.',
    otomatis: ['IT-02']
  },
  {
    id: 'TC-09', judul: 'CRUD Admin: tambah & sinkron ke katalog', teknik: ['CRUD'],
    prekondisi: 'Login sebagai admin (admin / admin2026).',
    langkah: '1. admin.html → "Tambah Program Beasiswa". 2. Isi data program valid → Simpan. 3. Keluar, login mahasiswa, buka Katalog.',
    ekspektasi: 'Program baru muncul di tabel admin dan langsung tampil di Katalog Mahasiswa; total program bertambah 1.',
    otomatis: ['IT-01']
  },
  {
    id: 'TC-10', judul: 'Autentikasi & role guard admin.html', teknik: ['Auth'],
    prekondisi: 'Kondisi A: belum login. Kondisi B: login sebagai mahasiswa.',
    langkah: 'Akses langsung URL admin.html pada kondisi A, lalu pada kondisi B.',
    ekspektasi: 'Dialihkan ke login.html dan data admin tidak dimuat (pada sesi mahasiswa, login.html lalu meneruskan ke katalog.html karena sesi aktif).',
    otomatis: ['IT-01']
  }
];

/* Hasil eksekusi E2E Playwright (tests/e2e-playwright.py) pada aplikasi asli — snapshot. */
/*E2E_START*/
export const HASIL_E2E = {
  tanggal: '2026-12-04',
  alat: 'Playwright 1.x + Chromium 158 (python3 tests/e2e-playwright.py)',
  hasil: {
    'TC-01': { status: 'PASSED', detail: 'kode=LUM-2026-00002; status=Diajukan' },
    'TC-02': { status: 'PASSED', detail: 'foto.jpg & berkas.docx ditolak dengan pesan format; file tidak diterima' },
    'TC-03': { status: 'PASSED', detail: '4.99 MB diterima; 5.00 MB diterima; 5.01 MB ditolak (melebihi batas 5 MB)' },
    'TC-04': { status: 'PASSED', detail: '3.49 ditolak; 3.50 diterima; 4.00 diterima; 4.01 ditolak' },
    'TC-05': { status: 'PASSED', detail: '0 ditolak; 1 diterima; 8 diterima; 9 ditolak (lihat BUG-001: karakter 0 dibuang tanpa pesan)' },
    'TC-06': { status: 'PASSED', detail: 'NIM → 25410706; Telepon → 08123456' },
    'TC-07': { status: 'PASSED', detail: 'Peringatan BR-02 tampil; tombol & form nonaktif' },
    'TC-08': { status: 'PASSED', detail: 'Peringatan BR-03 tampil; tombol kirim nonaktif' },
    'TC-09': { status: 'PASSED', detail: 'Total program 6 → 7; tampil di tabel admin dan katalog mahasiswa' },
    'TC-10': { status: 'PASSED', detail: 'Tanpa login: admin.html → login.html; sesi mahasiswa: → login.html → katalog.html' }
  }
};
/*E2E_END*/

/* ---------- 2. Mock / Stub storage (untuk Integration Test) ---------- */
export class MockStorage {
  #data = new Map();
  get length() { return this.#data.size; }
  key(i) { return [...this.#data.keys()][i] ?? null; }
  getItem(k) { return this.#data.has(String(k)) ? this.#data.get(String(k)) : null; }
  setItem(k, v) { this.#data.set(String(k), String(v)); }
  removeItem(k) { this.#data.delete(String(k)); }
  clear() { this.#data.clear(); }
}

/** Mengganti sementara window.sessionStorage & window.localStorage dengan MockStorage. */
function pasangMock() {
  const sesi = new MockStorage();
  const lokal = new MockStorage();
  const asli = {};
  const ganti = (nama, nilai) => {
    asli[nama] = Object.getOwnPropertyDescriptor(globalThis, nama);
    Object.defineProperty(globalThis, nama, { value: nilai, configurable: true, writable: true });
  };
  const lepas = () => {
    for (const nama of ['sessionStorage', 'localStorage']) {
      if (asli[nama]) Object.defineProperty(globalThis, nama, asli[nama]);
      else delete globalThis[nama];
    }
  };
  ganti('sessionStorage', sesi);
  ganti('localStorage', lokal);
  if (globalThis.sessionStorage !== sesi || globalThis.localStorage !== lokal) {
    lepas();
    throw new Error('Browser menolak override storage global; test integrasi tidak dapat dijalankan.');
  }
  return { sesi, lokal, lepas };
}

async function denganMock(fn) {
  const mock = pasangMock();
  try { return await fn(mock); } finally { mock.lepas(); }
}

/** Foto isi storage ASLI browser (untuk membuktikan data aplikasi tidak tersentuh oleh tes). */
function fotoStorageAsli() {
  try {
    const salin = (s) => JSON.stringify(Object.keys(s).sort().map((k) => [k, s.getItem(k)]));
    return salin(globalThis.localStorage) + salin(globalThis.sessionStorage);
  } catch { return 'tidak-tersedia'; }
}

/* ---------- 3. Mini assertion runner ---------- */
class Konteks {
  cek = [];
  rekam(lulus, label, detail = '') { this.cek.push({ lulus: Boolean(lulus), label, detail }); }
  ok(kondisi, label) { this.rekam(kondisi, label); }
  sama(aktual, harapan, label) {
    const lulus = Object.is(aktual, harapan) || JSON.stringify(aktual) === JSON.stringify(harapan);
    this.rekam(lulus, label, lulus ? '' : `aktual=${JSON.stringify(aktual)}, harapan=${JSON.stringify(harapan)}`);
  }
  mengandung(teks, potongan, label) {
    const lulus = String(teks).includes(potongan);
    this.rekam(lulus, label, lulus ? '' : `"${potongan}" tidak ditemukan`);
  }
  async melempar(fn, pola, label) {
    try {
      await fn();
      this.rekam(false, label, 'seharusnya melempar error, tetapi tidak');
    } catch (e) {
      const lulus = pola instanceof RegExp ? pola.test(e.message) : e.message.includes(pola);
      this.rekam(lulus, `${label} → "${e.message}"`, lulus ? '' : `pesan tidak sesuai pola ${pola}`);
    }
  }
}

/* ---------- 4. Helper data uji ---------- */
const mb = (x) => Math.round(x * BYTE_PER_MB);
const berkasPdf = (ukuranMb, nama = 'berkas-gabungan.pdf', type = 'application/pdf') => ({ name: nama, size: mb(ukuranMb), type });
const tanggalWib = (selisihHari) => new Date(Date.now() + selisihHari * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const DATA_DIRI = {
  nim: '254107060028', nama: 'Erinazzahra Kamila Khairunnisa', email: 'erinazkk@gmail.com',
  telepon: '081234567890', programStudi: 'D4 Teknik Informatika', semester: 3, ipk: 3.88
};

/* ---------- 5. 5 Unit Test + 2 Integration Test (B) ---------- */
export const TESTS = [
  {
    id: 'UT-01', jenis: 'Unit', teknik: 'BVA', fungsi: 'validateIPK', tc: ['TC-04'],
    nama: 'Validasi rentang & batas IPK (BVA 3.49 / 3.50 / 4.00 / 4.01)',
    async jalankan(t) {
      const MIN = 3.5;
      const kasus = [
        ['3.49', false, 'DI_BAWAH_MINIMUM'], ['3.50', true, 'OK'],
        ['4.00', true, 'OK'], ['4.01', false, 'DI_LUAR_RENTANG']
      ];
      for (const [nilai, valid, kode] of kasus) {
        const r = validateIPK(nilai, MIN);
        t.sama(r.valid, valid, `IPK ${nilai} (min program 3.50) → ${valid ? 'diterima' : 'ditolak'}`);
        t.sama(r.code, kode, `IPK ${nilai} → kode hasil ${kode}`);
      }
      t.sama(validateIPK(3.5, MIN).valid, true, 'IPK bertipe number 3.5 → diterima');
      t.sama(validateIPK('3,75', MIN).valid, true, 'Koma desimal "3,75" dinormalisasi → diterima');
      t.sama(validateIPK('0.00').valid, true, 'Batas bawah rentang IPK 0.00 → diterima (tanpa minimum program)');
      t.sama(validateIPK('-0.01').code, 'DI_LUAR_RENTANG', 'IPK -0.01 → di luar rentang');
      t.sama(validateIPK('abc').code, 'DI_LUAR_RENTANG', 'IPK non-angka "abc" → di luar rentang');
      t.sama(validateIPK('').code, 'KOSONG', 'IPK kosong → KOSONG');
      t.sama(validateIPK(undefined).code, 'KOSONG', 'IPK undefined → KOSONG');
      t.mengandung(validateIPK('3.49', MIN).message, 'IPK minimal program ini 3.50', 'Pesan error batas minimum program tepat');
    }
  },
  {
    id: 'UT-02', jenis: 'Unit', teknik: 'BVA + EP', fungsi: 'validatePdfFile', tc: ['TC-01', 'TC-02', 'TC-03'],
    nama: 'Validasi ukuran & ekstensi PDF gabungan (5.00 MB vs 5.01 MB; .pdf vs .png)',
    async jalankan(t) {
      const r499 = validatePdfFile(berkasPdf(4.99));
      const r500 = validatePdfFile(berkasPdf(5.0));
      const r501 = validatePdfFile(berkasPdf(5.01));
      t.sama(r499.valid, true, '4.99 MB (.pdf) → diterima');
      t.sama(r500.valid, true, 'Tepat 5.00 MB (.pdf) → diterima (batas inklusif)');
      t.sama(r501.valid, false, '5.01 MB (.pdf) → ditolak');
      t.sama(r501.code, 'UKURAN', '5.01 MB → kode UKURAN');
      t.mengandung(r501.message, 'melebihi batas maksimal 5 MB', 'Pesan error ukuran tepat');
      t.sama(validatePdfFile(berkasPdf(1, 'foto.png', 'image/png')).code, 'FORMAT', 'Ekstensi .png → FORMAT');
      t.sama(validatePdfFile(berkasPdf(1, 'foto.jpg', 'image/jpeg')).code, 'FORMAT', 'Ekstensi .jpg → FORMAT');
      t.sama(validatePdfFile(berkasPdf(1, 'surat.docx', 'application/msword')).code, 'FORMAT', 'Ekstensi .docx → FORMAT');
      t.sama(validatePdfFile(berkasPdf(1, 'palsu.pdf', 'image/png')).code, 'FORMAT', 'Nama .pdf tetapi MIME image/png → FORMAT');
      t.sama(validatePdfFile(berkasPdf(1, 'BERKAS.PDF')).valid, true, 'Ekstensi huruf besar .PDF → diterima');
      t.sama(validatePdfFile({ name: 'kosong.pdf', size: 0, type: 'application/pdf' }).code, 'KOSONG', 'File 0 byte → KOSONG');
      t.sama(validatePdfFile(null).code, 'TIDAK_ADA', 'Tanpa file → TIDAK_ADA');
      t.sama(validatePdfFile(berkasPdf(2), 1).code, 'UKURAN', 'Parameter batas 1 MB: file 2 MB → UKURAN');
    }
  },
  {
    id: 'UT-03', jenis: 'Unit', teknik: 'EP', fungsi: 'sanitizeNumericInput', tc: ['TC-06'],
    nama: 'Sanitasi input khusus angka untuk NIM & Nomor Telepon',
    async jalankan(t) {
      t.sama(sanitizeNumericInput('25a4!1070#6x', 12), '25410706', 'Huruf & simbol dibuang dari NIM');
      t.sama(sanitizeNumericInput('2541-0706 0028', 12), '254107060028', 'Spasi & tanda hubung dibuang → 12 digit');
      t.sama(sanitizeNumericInput('254107060028999', 12), '254107060028', 'NIM dipotong maksimal 12 digit');
      t.sama(sanitizeNumericInput('08ab12-34+56', 14), '08123456', 'Telepon "08ab12-34+56" → "08123456"');
      t.sama(sanitizeNumericInput('08123456789012345', 14), '08123456789012', 'Telepon dipotong maksimal 14 digit');
      t.sama(sanitizeNumericInput('+62 812-3456'), '628123456', 'Tanpa batas panjang: hanya digit tersisa');
      t.sama(sanitizeNumericInput('abc!@#'), '', 'Seluruhnya non-angka → string kosong');
      t.sama(sanitizeNumericInput('<script>1</script>'), '1', 'Tag HTML tidak lolos, hanya digit "1"');
      t.sama(sanitizeNumericInput('٣٤٥'), '', 'Angka non-ASCII (Arab-Indic) ditolak');
      t.sama(sanitizeNumericInput(null), '', 'null → string kosong');
      t.sama(sanitizeNumericInput(1234), '1234', 'Input bertipe number tetap menjadi string digit');
    }
  },
  {
    id: 'UT-04', jenis: 'Unit', teknik: 'BVA', fungsi: 'checkEligibility + validateSemester', tc: ['TC-04', 'TC-05'],
    nama: 'Kelayakan otomatis mahasiswa (IPK & semester vs syarat program) + batas semester 1–8',
    async jalankan(t) {
      const prog = (minIpk, minSemester) => ({ minIpk, minSemester });
      const mhs = (ipk, semester) => ({ ipk, semester });
      const layak = checkEligibility(mhs(3.88, 3), prog(3.5, 3));
      t.sama(layak.eligible, true, 'IPK 3.88 / sem 3 vs syarat 3.50 / 3 → layak');
      const tidak = checkEligibility(mhs(3.88, 3), prog(3.9, 5));
      t.sama(tidak.eligible, false, 'IPK 3.88 / sem 3 vs syarat 3.90 / 5 → tidak layak');
      t.sama([tidak.ipkOk, tidak.semesterOk], [false, false], 'Kedua syarat gagal terdeteksi terpisah');
      t.sama(tidak.alasan.length, 2, 'Dua alasan penolakan dilaporkan');
      t.sama(checkEligibility(mhs(3.5, 3), prog(3.5, 3)).eligible, true, 'Batas pas (IPK = min, sem = min) → layak');
      t.sama(checkEligibility(mhs(3.49, 3), prog(3.5, 3)).ipkOk, false, 'IPK 3.49 < 3.50 → ipkOk=false');
      t.sama(checkEligibility(mhs(3.88, 2), prog(3.5, 3)).semesterOk, false, 'Semester 2 < 3 → semesterOk=false');
      t.sama(checkEligibility(mhs('3.88', '3'), prog(3.5, 3)).eligible, true, 'Nilai string "3.88"/"3" tetap dibandingkan numerik');
      // BVA semester valid 1–8
      const kasus = [
        ['0', false, 'DI_LUAR_RENTANG'], ['1', true, 'OK'], ['8', true, 'OK'], ['9', false, 'DI_LUAR_RENTANG']
      ];
      for (const [nilai, valid, kode] of kasus) {
        const r = validateSemester(nilai);
        t.sama([r.valid, r.code], [valid, kode], `Semester ${nilai} → ${valid ? 'diterima' : 'ditolak'} (${kode})`);
      }
      t.sama(validateSemester('2', 3).code, 'DI_BAWAH_MINIMUM', 'Semester 2 pada program minimal 3 → DI_BAWAH_MINIMUM');
      t.sama(validateSemester('').code, 'KOSONG', 'Semester kosong → KOSONG');
    }
  },
  {
    id: 'UT-05', jenis: 'Unit', teknik: 'EP', fungsi: 'formatTicketCode', tc: ['TC-01'],
    nama: 'Format kode registrasi tiket digital → LUM-2026-00001',
    async jalankan(t) {
      t.sama(formatTicketCode(1), 'LUM-2026-00001', 'ID 1 → LUM-2026-00001');
      t.sama(formatTicketCode(42), 'LUM-2026-00042', 'ID 42 → LUM-2026-00042');
      t.sama(formatTicketCode('7'), 'LUM-2026-00007', 'ID string "7" → LUM-2026-00007');
      t.sama(formatTicketCode(99999), 'LUM-2026-99999', 'ID 99999 (batas 5 digit) → LUM-2026-99999');
      t.sama(formatTicketCode(123456), 'LUM-2026-123456', 'ID 6 digit tidak dipotong');
      t.sama(formatTicketCode(1, 2027), 'LUM-2027-00001', 'Parameter tahun 2027 dihormati');
      t.ok(/^LUM-\d{4}-\d{5,}$/.test(formatTicketCode(3)), 'Pola kode: LUM-<tahun>-<min 5 digit>');
    }
  },
  {
    id: 'IT-01', jenis: 'Integration', teknik: 'Integration', fungsi: 'service.js (admin → storage → katalog, termasuk siklus CRUD admin)', tc: ['TC-09', 'TC-10'],
    nama: 'Admin tambah beasiswa → tersimpan di localStorage → terbaca di service katalog mahasiswa',
    async jalankan(t) {
      await denganMock(async ({ sesi, lokal }) => {
        // Guard peran: tanpa sesi, fitur admin ditolak
        t.sama(sudahMasuk(), false, 'Awal: belum ada sesi login');
        await t.melempar(() => getSemuaProgram(), 'Akses khusus admin', 'Tanpa login, getSemuaProgram() ditolak');

        // Autentikasi: sandi salah ditolak, tidak membuat sesi
        await t.melempar(() => masuk(akunAdmin.username, 'sandi-salah'), 'kata sandi salah', 'Login admin dengan sandi salah ditolak');
        t.sama(sudahMasuk(), false, 'Setelah login gagal tetap belum ada sesi');

        // Admin login & tambah program
        t.sama(await masuk(akunAdmin.username, akunAdmin.sandi), 'admin', 'Login admin → peran "admin"');
        t.sama(sesi.getItem('lumina.sesi'), 'aktif', 'Sesi tersimpan di sessionStorage (mock)');
        const sebelum = (await getSemuaProgram()).length;
        const NAMA = 'Beasiswa Uji QA — Lumina';
        await simpanProgram({
          nama: NAMA, penyedia: 'Tim QA JTI', deskripsi: 'Program dibuat oleh Integration Test IT-01.',
          periodeBuka: tanggalWib(-1), periodeTutup: tanggalWib(30), minIpk: 3.25, minSemester: 2, kuota: 12,
          persyaratan: [{ id: 'dok1', nama: 'Transkrip Nilai', wajib: true }, { id: 'dok2', nama: 'Surat Motivasi', wajib: true }]
        });

        // Tersimpan di storage
        const mentah = JSON.parse(lokal.getItem('lumina.program'));
        const tersimpan = mentah.find((p) => p.nama === NAMA);
        t.sama(mentah.length, sebelum + 1, `Jumlah program di localStorage ${sebelum} → ${sebelum + 1}`);
        t.ok(Boolean(tersimpan), 'Program baru ditemukan di localStorage (mock)');
        t.sama(tersimpan?.status, 'Dibuka', 'Status awal program baru = "Dibuka"');
        t.ok(Number.isInteger(tersimpan?.id) && tersimpan.id > 6, 'ID otomatis unik (> data awal)');

        // Siklus CRUD admin: tutup/buka, tenggat lewat, hapus
        const statusDi = (id) => JSON.parse(lokal.getItem('lumina.program')).find((p) => p.id === id)?.status;
        await simpanProgram({ ...tersimpan, kuota: 15 });
        const setelahEdit = JSON.parse(lokal.getItem('lumina.program'));
        t.sama(setelahEdit.find((p) => p.id === tersimpan.id).kuota, 15, 'Edit program: kuota 12 → 15 diperbarui di tempat');
        t.sama(setelahEdit.length, sebelum + 1, 'Edit tidak menambah baris baru (update, bukan insert)');
        await ubahStatus(tersimpan.id);
        t.sama(statusDi(tersimpan.id), 'Ditutup', 'ubahStatus: Dibuka → Ditutup tersimpan di storage');
        await ubahStatus(tersimpan.id);
        t.sama(statusDi(tersimpan.id), 'Dibuka', 'ubahStatus: Ditutup → Dibuka (tenggat masih di masa depan)');
        await t.melempar(() => ubahStatus(99999), 'Program tidak ditemukan', 'ubahStatus ID tak dikenal → error terkendali');
        await simpanProgram({
          nama: 'Program Lewat Tenggat', penyedia: 'QA', deskripsi: 'Data uji BR-03.', periodeBuka: tanggalWib(-30),
          periodeTutup: tanggalWib(-1), minIpk: 3, minSemester: 1, kuota: 1, persyaratan: []
        });
        const lewat = JSON.parse(lokal.getItem('lumina.program')).find((p) => p.nama === 'Program Lewat Tenggat');
        t.sama(isTutup(lewat), true, 'periodeTutup kemarin → isTutup=true walau status "Dibuka" (BR-03)');
        await t.melempar(() => ubahStatus(lewat.id), 'Batas tutup sudah lewat', 'Admin tidak dapat membuka program yang tenggatnya sudah lewat');
        await hapusProgram(lewat.id);
        t.sama(JSON.parse(lokal.getItem('lumina.program')).some((p) => p.id === lewat.id), false, 'hapusProgram: program terhapus dari storage');

        // Pindah ke sesi mahasiswa
        keluar();
        t.sama(sudahMasuk(), false, 'Setelah keluar() sesi bersih');
        t.sama(await masuk(akunDemo.nim, akunDemo.sandi), 'mahasiswa', 'Login mahasiswa → peran "mahasiswa"');
        await t.melempar(() => simpanProgram({ nama: 'Percobaan ilegal' }), 'Akses khusus admin', 'Mahasiswa tidak boleh menambah program');

        // Terbaca di service katalog mahasiswa
        const katalog = await getProgramList();
        const dikatalog = katalog.find((p) => p.nama === NAMA);
        t.ok(Boolean(dikatalog), 'Program baru terbaca di getProgramList() (katalog mahasiswa)');
        t.sama(isTutup(dikatalog), false, 'Program baru belum ditutup (isTutup=false)');
        t.sama(dikatalog.sudahMengajukan, false, 'Mahasiswa belum pernah mengajukan program baru');
        t.sama((await getProgram(dikatalog.id)).nama, NAMA, 'getProgram(id) mengembalikan program yang sama');
        t.sama((await getPersyaratan(dikatalog.id)).length, 2, 'getPersyaratan(id) mengembalikan 2 dokumen');
        t.sama(checkEligibility(await getMahasiswa(), dikatalog).eligible, true, 'Mahasiswa demo (IPK 3.88, sem 3) memenuhi syarat program baru');
      });
    }
  },
  {
    id: 'IT-02', jenis: 'Integration', teknik: 'Integration', fungsi: 'service.js + components.js (form → riwayat → tiket)', tc: ['TC-01', 'TC-07', 'TC-08'],
    nama: 'Submit form pengajuan valid → tersimpan di riwayat → render data di tiket bukti',
    async jalankan(t) {
      await denganMock(async ({ sesi }) => {
        await masuk(akunDemo.nim, akunDemo.sandi);
        const berkas = berkasPdf(2.4, 'berkas-gabungan-qa.pdf');
        t.sama(validatePdfFile(berkas).valid, true, 'Prasyarat: PDF 2.4 MB lolos validasi');
        t.sama(validateIPK(DATA_DIRI.ipk, 3.5).valid, true, 'Prasyarat: IPK 3.88 lolos validasi program');
        t.sama(wajibMasuk('mahasiswa'), true, 'wajibMasuk("mahasiswa") mengizinkan sesi mahasiswa yang aktif');
        const awal = (await getDaftarPengajuan()).length;

        // Submit valid
        const hasil = await kirimPengajuan(1, DATA_DIRI, berkas);
        t.sama(hasil.status, 'Diajukan', 'Hasil submit berstatus "Diajukan"');
        t.sama(hasil.programId, 1, 'Pengajuan terikat ke program ID 1');

        // Tersimpan di riwayat (sessionStorage mock + service)
        const mentah = JSON.parse(sesi.getItem('lumina.pengajuan'));
        t.sama(mentah.length, 1, 'Tepat 1 pengajuan baru tersimpan di sessionStorage (mock)');
        t.sama(mentah[0].berkasGabungan, 'berkas-gabungan-qa.pdf', 'Nama file PDF tercatat');
        const riwayat = await getDaftarPengajuan();
        t.sama(riwayat.length, awal + 1, `Riwayat bertambah ${awal} → ${awal + 1}`);
        t.ok(riwayat.some((x) => x.id === hasil.id && x.mahasiswa.nim === DATA_DIRI.nim), 'Pengajuan baru muncul di getDaftarPengajuan()');

        // Render di tiket bukti
        const data = await getPengajuan(hasil.id);
        const html = htmlTiket(data);
        const kode = formatTicketCode(hasil.id);
        t.mengandung(html, kode, `Tiket menampilkan kode ${kode}`);
        t.mengandung(html, DATA_DIRI.nama, 'Tiket menampilkan nama mahasiswa');
        t.mengandung(html, DATA_DIRI.nim, 'Tiket menampilkan NIM');
        t.mengandung(html, 'Beasiswa Prestasi Akademik Polinema', 'Tiket menampilkan nama program');
        t.mengandung(html, 'Diajukan', 'Tiket menampilkan status "Diajukan"');
        t.mengandung(html, DATA_DIRI.email, 'Tiket menyebut email tujuan salinan bukti');
        if (typeof document !== 'undefined' && document.createElement) {
          const wadah = document.createElement('div');
          wadah.innerHTML = html;
          t.sama(wadah.querySelector('h1')?.textContent, kode, 'DOM tiket: <h1> berisi kode registrasi');
        }

        // Aturan bisnis: pengajuan yang ditolak tidak boleh mengubah riwayat
        await t.melempar(() => kirimPengajuan(1, DATA_DIRI, berkas), 'BR-02', 'Pengajuan ganda ke program yang sama ditolak (BR-02)');
        await t.melempar(() => kirimPengajuan(5, DATA_DIRI, berkas), 'BR-03', 'Program berstatus Ditutup ditolak (BR-03)');
        await t.melempar(() => kirimPengajuan(4, DATA_DIRI, berkas), 'belum memenuhi syarat', 'IPK 3.88 < syarat 3.90 ditolak');
        await t.melempar(() => kirimPengajuan(2, { ...DATA_DIRI, telepon: '12ab' }, berkas), 'Data diri belum lengkap', 'Nomor telepon tidak valid ditolak');
        keluar();
        await masuk(akunAdmin.username, akunAdmin.sandi);
        const masukAdmin = await getSemuaPengajuan();
        t.ok(masukAdmin.some((x) => x.id === hasil.id && x.namaProgram === data.namaProgram), 'Admin melihat pengajuan baru di "Daftar Pengajuan Masuk"');
        keluar();
        await masuk(akunDemo.nim, akunDemo.sandi);
        t.sama((await getDaftarPengajuan()).length, awal + 1, 'Setelah 4 penolakan, riwayat tetap bertambah hanya 1');
        await t.melempar(() => getPengajuan(9999), 'Pengajuan tidak ditemukan', 'ID pengajuan tak dikenal → error terkendali');
      });
    }
  }
];

/* ---------- 6. Runner ---------- */
export async function jalankanSemua({ saatMulai, saatSelesai } = {}) {
  const fotoAwal = fotoStorageAsli();
  const hasil = [];
  const t0 = performance.now();
  for (const tes of TESTS) {
    saatMulai?.(tes);
    const t = new Konteks();
    const mulai = performance.now();
    let galat = null;
    try { await tes.jalankan(t); } catch (e) { galat = e; }
    const durasi = performance.now() - mulai;
    const lulus = !galat && t.cek.length > 0 && t.cek.every((c) => c.lulus);
    const r = {
      id: tes.id, nama: tes.nama, jenis: tes.jenis, teknik: tes.teknik, fungsi: tes.fungsi, tc: tes.tc,
      lulus, durasi, cek: t.cek, galat: galat ? String(galat.message ?? galat) : null
    };
    hasil.push(r);
    saatSelesai?.(r);
  }
  const total = performance.now() - t0;
  return { hasil, total, storageAsliUtuh: fotoStorageAsli() === fotoAwal };
}

/* ---------- 7. Coverage metrics (C) — hasil pengukuran nyata ---------- */
/*COVERAGE_START*/
export const COVERAGE = {
  tanggal: '2026-12-04',
  alat: 'Node.js 22 · node:test --experimental-test-coverage (V8; line dipakai sebagai pendekatan statement)',
  target: { statement: 85, branch: 80, function: 100 },
  ringkasan: { statement: 94.56, branch: 85.48, function: 95.56 },
  berkas: [
    { nama: 'js/validators.js', statement: 100.0, branch: 94.74, function: 100.0 },
    { nama: 'js/service.js', statement: 92.57, branch: 81.4, function: 94.74 }
  ],
  catatan: 'Function coverage 95.56%: hanya 2 fungsi belum tersentuh, keduanya jalur REST nyata (request() dan callback FormData di kirimPengajuan) yang tidak dapat dijangkau selama USE_MOCK = true. Seluruh fungsi pada mode mock (37 dari 37) tercakup.'
};
/*COVERAGE_END*/

/* ---------- 8. Bug report contoh (C) ---------- */
export const BUG_REPORT = {
  id: 'BUG-001',
  title: 'Karakter semester di luar rentang 1–8 (mis. "0") dibuang diam-diam tanpa pesan error',
  env: 'Lumina Grant build 2026-12-04 (mock API) · Chromium 158 (Playwright) · Linux · viewport 1280×720 · ajukan.html?id=7',
  severity: 'Minor',
  priority: 'Medium',
  langkah: [
    'Login sebagai mahasiswa (NIM 254107060028 / polinema2026).',
    'Buka ajukan.html untuk program dengan syarat semester minimal 1.',
    'Klik kolom "Semester" (belum pernah diisi), ketik angka 0, lalu tekan Tab.'
  ],
  aktual: 'Angka 0 tidak masuk ke kolom (disaring oleh keydown/oninput), kolom tetap kosong, dan tidak ada pesan error apa pun. Pengguna tidak tahu mengapa input tidak bekerja.',
  ekspektasi: 'Input di luar rentang ditolak disertai pesan jelas: "Semester harus bilangan bulat 1 sampai 8." sehingga pengguna memahami aturan input (konsisten dengan pesan validasi IPK).',
  lampiran: [
    'Log E2E TC-05: "0 → ditolak (isi kolom=\'\', pesan error tampil=False)".',
    'Fungsi terkait: validateSemester() & saringan.semester di js/ajukan.js.',
    'Unit test pembanding: UT-04 (validateSemester(\'0\') → DI_LUAR_RENTANG, pesan tersedia namun tidak ditampilkan karena karakter dibuang sebelum validasi).'
  ],
  tahap: ['New', 'Fixed', 'Retest', 'Closed'],
  tahapAktif: 0
};

/* ==========================================================================
   9. UI Dashboard (hanya jalan di browser pada testing.html)
   ========================================================================== */
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtMs = (n) => `${n.toFixed(2)} ms`;

function mulaiDashboard() {
  const $ = (s) => document.querySelector(s);
  const tampilan = { hasil: new Map(), berjalan: false, tahapBug: BUG_REPORT.tahapAktif };

  const badgeTeknik = (teks) => `<span class="badge badge-tech">${esc(teks)}</span>`;
  const badgeStatus = (status) => ({
    PASSED: '<span class="badge badge-pass">PASSED · LULUS</span>',
    FAILED: '<span class="badge badge-fail">FAILED · GAGAL</span>',
    IDLE: '<span class="badge badge-idle">Belum dijalankan</span>',
    RUNNING: '<span class="badge badge-run">Berjalan…</span>'
  }[status]);

  function statusTC(tc) {
    const terkait = tc.otomatis.map((id) => tampilan.hasil.get(id));
    if (terkait.some((r) => !r)) return { status: 'IDLE', durasi: 0 };
    const lulus = terkait.every((r) => r.lulus);
    return { status: lulus ? 'PASSED' : 'FAILED', durasi: terkait.reduce((a, r) => a + r.durasi, 0) };
  }

  function renderTabelTC() {
    $('#isi-tc').innerHTML = TEST_CASES.map((tc) => {
      const s = statusTC(tc);
      const e2e = HASIL_E2E.hasil[tc.id];
      return `<tr>
        <td><b>${tc.id}</b></td>
        <td>${esc(tc.judul)}</td>
        <td>${tc.teknik.map(badgeTeknik).join(' ')}</td>
        <td>${esc(tc.prekondisi)}</td>
        <td>${esc(tc.langkah)}</td>
        <td>${esc(tc.ekspektasi)}</td>
        <td class="status-cell">
          ${badgeStatus(s.status)}
          ${s.status !== 'IDLE' ? `<small>${fmtMs(s.durasi)}</small>` : ''}
          <small>Otomatis: ${tc.otomatis.join(', ')}</small>
          <small title="${esc(e2e.detail)}">E2E: <b>${e2e.status}</b> · ${HASIL_E2E.tanggal}</small>
        </td>
      </tr>`;
    }).join('');
  }

  function renderRingkasan(total = null) {
    const semua = [...tampilan.hasil.values()];
    const lulus = semua.filter((r) => r.lulus).length;
    $('#sum-total').textContent = `${TESTS.length}`;
    $('#sum-lulus').textContent = semua.length ? `${lulus}/${TESTS.length}` : '–';
    $('#sum-gagal').textContent = semua.length ? `${semua.length - lulus}` : '–';
    $('#sum-waktu').textContent = total == null ? '–' : fmtMs(total);
  }

  function kartuHasil(tes, r) {
    const status = r ? (r.lulus ? 'PASSED' : 'FAILED') : tampilan.berjalan ? 'RUNNING' : 'IDLE';
    return `<article class="hasil ${r ? (r.lulus ? 'ok' : 'gagal') : ''}">
      <header>
        <div>
          <b>${tes.id}</b> ${badgeTeknik(tes.jenis)} ${badgeTeknik(tes.teknik)}
          <h3>${esc(tes.nama)}</h3>
          <code>${esc(tes.fungsi)}</code> · menguji ${tes.tc.join(', ')}
        </div>
        <div class="hasil-status">${badgeStatus(status)}<span class="ms">${r ? fmtMs(r.durasi) : '– ms'}</span></div>
      </header>
      ${r ? `<details ${r.lulus ? '' : 'open'}>
        <summary>${r.cek.filter((c) => c.lulus).length}/${r.cek.length} assertion lulus</summary>
        <ul class="assert">${r.cek.map((c) => `<li class="${c.lulus ? 'p' : 'f'}"><span>${c.lulus ? '✔' : '✘'}</span> ${esc(c.label)}${c.detail ? `<br><small>${esc(c.detail)}</small>` : ''}</li>`).join('')}</ul>
        ${r.galat ? `<p class="galat">Error tak tertangani: ${esc(r.galat)}</p>` : ''}
      </details>` : ''}
    </article>`;
  }

  function renderHasil() {
    $('#daftar-hasil').innerHTML = TESTS.map((tes) => kartuHasil(tes, tampilan.hasil.get(tes.id))).join('');
  }

  const jam = () => new Date().toLocaleTimeString('id-ID', { hour12: false }) + '.' + String(new Date().getMilliseconds()).padStart(3, '0');
  const log = (baris) => { const el = $('#log'); el.textContent += `[${jam()}] ${baris}\n`; el.scrollTop = el.scrollHeight; };

  async function jalankan() {
    if (tampilan.berjalan) return;
    tampilan.berjalan = true;
    tampilan.hasil.clear();
    $('#jalankan').disabled = true;
    $('#log').textContent = '';
    renderRingkasan(); renderTabelTC(); renderHasil();
    log('Memulai: 5 Unit Test + 2 Integration Test (storage = MockStorage, data aplikasi asli tidak disentuh)');
    const keluaran = await jalankanSemua({
      saatMulai: (tes) => log(`▶ ${tes.id} [${tes.jenis}] ${tes.nama}`),
      saatSelesai: (r) => {
        tampilan.hasil.set(r.id, r);
        log(`${r.lulus ? '✔ PASSED' : '✘ FAILED'}  ${r.id}  ${fmtMs(r.durasi)}  (${r.cek.filter((c) => c.lulus).length}/${r.cek.length} assertion)`);
        if (!r.lulus) r.cek.filter((c) => !c.lulus).forEach((c) => log(`    ↳ ${c.label} ${c.detail}`));
        if (r.galat) log(`    ↳ ERROR: ${r.galat}`);
        renderHasil(); renderRingkasan(); renderTabelTC();
      }
    });
    tampilan.berjalan = false;
    $('#jalankan').disabled = false;
    renderRingkasan(keluaran.total); renderHasil(); renderTabelTC();
    const lulus = keluaran.hasil.filter((r) => r.lulus).length;
    log(`Selesai: ${lulus}/${keluaran.hasil.length} lulus dalam ${fmtMs(keluaran.total)}. Storage asli utuh: ${keluaran.storageAsliUtuh ? 'ya' : 'TIDAK'}.`);
    $('#status-live').textContent = `Selesai: ${lulus} dari ${keluaran.hasil.length} tes lulus dalam ${fmtMs(keluaran.total)}.`;
  }

  function renderCoverage() {
    const { target, ringkasan, berkas, alat, tanggal } = COVERAGE;
    const baris = [['statement', 'Statement (Line) Coverage'], ['branch', 'Branch Coverage'], ['function', 'Function Coverage']];
    $('#coverage-bars').innerHTML = baris.map(([k, label]) => {
      const nilai = ringkasan[k]; const terpenuhi = nilai >= target[k];
      return `<div class="cov">
        <div class="cov-head"><b>${label}</b><span>${nilai.toFixed(2)}% <small>(target ≥ ${target[k]}%)</small></span></div>
        <div class="bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${nilai}">
          <div class="bar-fill ${terpenuhi ? 'met' : 'unmet'}" style="width:${Math.min(100, nilai)}%"></div>
          <div class="bar-target" style="left:${target[k]}%" title="Target ${target[k]}%"></div>
        </div>
        <span class="cov-flag">${terpenuhi ? 'Terpenuhi ✔' : 'Belum terpenuhi'}</span>
      </div>`;
    }).join('');
    $('#coverage-tabel').innerHTML = berkas.map((b) => `<tr><td><code>${esc(b.nama)}</code></td><td>${b.statement.toFixed(2)}%</td><td>${b.branch.toFixed(2)}%</td><td>${b.function.toFixed(2)}%</td></tr>`).join('');
    $('#coverage-meta').textContent = `Diukur ${tanggal} dengan ${alat}. Scope: modul logika bisnis (validators.js, service.js). Modul UI (ajukan.js, katalog.js, admin.js, dll.) diverifikasi lewat E2E TC-01..TC-10. ${COVERAGE.catatan}`;
  }

  function renderBug() {
    const b = BUG_REPORT;
    $('#bug').innerHTML = `
      <div class="bug-head"><b>${b.id}</b> ${badgeTeknik('Defect')}<h3>${esc(b.title)}</h3></div>
      <dl class="bug-grid">
        <dt>Env / Build</dt><dd>${esc(b.env)}</dd>
        <dt>Severity / Priority</dt><dd><span class="badge badge-tech">${esc(b.severity)}</span> / <span class="badge badge-tech">${esc(b.priority)}</span></dd>
        <dt>Steps to Reproduce</dt><dd><ol>${b.langkah.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></dd>
        <dt>Actual</dt><dd>${esc(b.aktual)}</dd>
        <dt>Expected</dt><dd>${esc(b.ekspektasi)}</dd>
        <dt>Attachment / Logs</dt><dd><ul>${b.lampiran.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></dd>
      </dl>
      <h4>Defect Lifecycle</h4>
      <ol class="lifecycle" aria-label="Defect lifecycle">${b.tahap.map((s, i) => `<li class="${i < tampilan.tahapBug ? 'selesai' : i === tampilan.tahapBug ? 'aktif' : ''}">${s}</li>`).join('')}</ol>
      <p class="catatan">Status nyata temuan ini: <b>New</b>. Tombol di bawah hanya <i>simulasi</i> untuk mendemonstrasikan alur New → Fixed → Retest → Closed.</p>
      <div class="aksi">
        <button type="button" class="btn-sekunder" id="maju-bug" ${tampilan.tahapBug >= b.tahap.length - 1 ? 'disabled' : ''}>Majukan tahap (simulasi)</button>
        <button type="button" class="btn-sekunder" id="reset-bug" ${tampilan.tahapBug === 0 ? 'disabled' : ''}>Reset</button>
      </div>`;
    $('#maju-bug')?.addEventListener('click', () => { tampilan.tahapBug += 1; renderBug(); });
    $('#reset-bug')?.addEventListener('click', () => { tampilan.tahapBug = 0; renderBug(); });
  }

  $('#jalankan').addEventListener('click', jalankan);
  $('#reset').addEventListener('click', () => {
    tampilan.hasil.clear(); $('#log').textContent = 'Klik "Jalankan Semua Tes" untuk memulai.\n';
    $('#status-live').textContent = '';
    renderRingkasan(); renderHasil(); renderTabelTC();
  });
  $('#log').textContent = 'Klik "Jalankan Semua Tes" untuk memulai.\n';
  renderRingkasan(); renderTabelTC(); renderHasil(); renderCoverage(); renderBug();
}

if (typeof document !== 'undefined' && typeof document.getElementById === 'function' && document.getElementById('app-testing')) {
  mulaiDashboard();
}
