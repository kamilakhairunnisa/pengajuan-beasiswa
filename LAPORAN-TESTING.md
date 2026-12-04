# LAPORAN TUGAS PRAKTIKUM RPL — PERTEMUAN 15: TESTING (PENGUJIAN PERANGKAT LUNAK)

**Studi Kasus:** Use Case "Pengajuan Beasiswa" — Lumina Grant, Jurusan Teknologi Informasi, Politeknik Negeri Malang
**Tanggal Eksekusi:** 4 Desember 2026
**Lingkungan Uji:** Chromium 158 (Playwright), Node.js 22, aplikasi dalam mode mock (`USE_MOCK = true`)

---

## A. Perancangan 10 Test Case Black-Box (EP & BVA)

| ID | Judul | Teknik | Prekondisi | Langkah Uji | Ekspektasi | Status |
|---|---|---|---|---|---|---|
| TC-01 | Pengajuan lengkap & valid (Positif) | EP | Login mahasiswa (NIM 254107060028); program "Beasiswa Prestasi Akademik Polinema" Dibuka & belum diajukan; ada 1 PDF 2 MB | 1. Buka ajukan.html?id=1. 2. Isi NIM 254107060028, Nama, Email, Telepon 081234567890, Prodi D4 TI, Semester 3, IPK 3.88. 3. Unggah PDF 2 MB. 4. Klik Kirim Pengajuan | Pengajuan tersimpan berstatus "Diajukan"; pindah ke tiket.html dengan kode LUM-2026-00002 | **PASSED** |
| TC-02 | Format file tidak valid (.jpg / .docx) | EP | Login mahasiswa; halaman ajukan.html terbuka | 1. Unggah foto.jpg. 2. Unggah berkas.docx. 3. Amati pesan | Kedua file ditolak: "Format berkas tidak didukung. Harap gabungkan semua dokumen menjadi 1 file PDF."; berkas tidak tersimpan | **PASSED** |
| TC-03 | Batas ukuran PDF maksimal 5 MB | BVA | Login mahasiswa; siapkan PDF 4.99 / 5.00 / 5.01 MB | Unggah 4.99 MB → hapus → 5.00 MB → hapus → 5.01 MB | 4.99 MB diterima; 5.00 MB diterima; 5.01 MB ditolak ("Ukuran file PDF gabungan melebihi batas maksimal 5 MB.") | **PASSED** |
| TC-04 | Rentang IPK 0.00–4.00 & minimal program 3.50 | BVA | Login mahasiswa; ajukan.html?id=1 (IPK min 3.50) | Isi IPK: 3.49, 3.50, 4.00, 4.01 (Tab setiap kali) | 3.49 ditolak; 3.50 diterima; 4.00 diterima; 4.01 ditolak | **PASSED** |
| TC-05 | Rentang semester valid 1–8 | BVA | Login mahasiswa; program uji dengan Semester minimal 1 | Ketik semester: 0, 1, 8, 9 | 0 & 9 ditolak; 1 & 8 diterima | **PASSED** (lihat BUG-001) |
| TC-06 | Input non-angka pada NIM & No. WhatsApp | EP | Login mahasiswa; ajukan.html terbuka | Ketik "25a4!1070#6x" di NIM; "08ab12-34+56" di Telepon | Terfilter otomatis: NIM = 25410706, Telepon = 08123456 | **PASSED** |
| TC-07 | BR-02: cegah pengajuan ganda | Rule | Login mahasiswa; "Beasiswa Bantuan UKT Polinema" sudah "Diajukan" | Katalog → Periksa Syarat & Ajukan; lalu buka ajukan.html?id=3 | Peringatan "Anda sudah mengajukan program ini (BR-02)."; tombol & seluruh form nonaktif | **PASSED** |
| TC-08 | BR-03: program ditutup (lewat periodeTutup) | Rule | Login mahasiswa; program berstatus Dibuka tetapi periodeTutup kemarin | Katalog → Periksa Syarat & Ajukan; lalu buka halaman ajukan program itu | Ditolak: "Pendaftaran program ini sudah ditutup (BR-03)."; tombol kirim nonaktif | **PASSED** |
| TC-09 | CRUD Admin: tambah & sinkron ke katalog | CRUD | Login admin (admin / admin2026) | 1. admin.html → Tambah Program. 2. Isi data valid → Simpan. 3. Keluar, login mahasiswa, buka Katalog | Program muncul di tabel admin & Katalog Mahasiswa; total program 6 → 7 | **PASSED** |
| TC-10 | Autentikasi & role guard admin.html | Auth | A: belum login. B: login sebagai mahasiswa | Akses langsung admin.html pada kondisi A, lalu B | Dialihkan ke login.html; data admin tidak dimuat (sesi mahasiswa diteruskan ke katalog.html karena sesi masih aktif) | **PASSED** |

Status di atas adalah hasil eksekusi nyata `tests/e2e-playwright.py` pada aplikasi Lumina Grant (10 dari 10 PASSED). Setiap TC juga dikaitkan dengan tes otomatis: TC-01 (IT-02, UT-02), TC-02/03 (UT-02), TC-04 (UT-01, UT-04), TC-05 (UT-04), TC-06 (UT-03), TC-07/08 (IT-02), TC-09/10 (IT-01).

---

## B. Implementasi 5 Unit Test + 2 Integration Test (`js/testing.js`)

Runner assertion ditulis zero-dependency (tanpa library). Fungsi yang diuji ada di `js/validators.js` dan `js/service.js`, dan fungsi yang sama dipakai oleh halaman aplikasi (`ajukan.js`, `tiket.js`).

| ID | Jenis | Fungsi yang diuji | Fokus uji | Assertion | Hasil |
|---|---|---|---|---|---|
| UT-01 | Unit (BVA) | `validateIPK` | Batas 3.49 / 3.50 / 4.00 / 4.01, koma desimal, 0.00, -0.01, non-angka, kosong | 16 | PASSED |
| UT-02 | Unit (BVA+EP) | `validatePdfFile` | 4.99 / 5.00 / 5.01 MB; .pdf vs .png/.jpg/.docx; MIME palsu; 0 byte | 13 | PASSED |
| UT-03 | Unit (EP) | `sanitizeNumericInput` | Huruf, simbol, spasi, HTML, angka non-ASCII; batas 12 digit (NIM) & 14 digit (telepon) | 11 | PASSED |
| UT-04 | Unit (BVA) | `checkEligibility` + `validateSemester` | IPK & semester vs syarat program; batas semester 0 / 1 / 8 / 9 | 14 | PASSED |
| UT-05 | Unit (EP) | `formatTicketCode` | `LUM-2026-00001`, padding 5 digit, ID besar, parameter tahun | 7 | PASSED |
| IT-01 | Integration | `service.js` (MockStorage) | Admin login → tambah program → tersimpan di localStorage → terbaca di katalog mahasiswa; juga edit, tutup/buka, hapus, role guard, login gagal | 27 | PASSED |
| IT-02 | Integration | `service.js` + `components.js` (MockStorage) | Submit valid → tersimpan di riwayat → render tiket (kode, nama, NIM, program, status); BR-02, BR-03, syarat IPK, data tidak valid ditolak; admin melihat pengajuan masuk | 22 (23 di browser) | PASSED |

Hasil eksekusi: **7 dari 7 PASSED**. Waktu eksekusi total sekitar 16 ms di Node dan sekitar 50 ms di browser. Pengujian integrasi memakai `MockStorage` yang menggantikan sementara `sessionStorage` dan `localStorage`, dan pemeriksaan otomatis memastikan storage asli browser tidak berubah.

---

## C. Laporan Hasil Uji, Coverage Metrics, dan Bug Report

### C.1 Coverage Metrics (diukur nyata)

Alat: Node.js 22 `node:test --experimental-test-coverage` (V8). Node melaporkan *line*, *branch*, dan *function*; *line coverage* dipakai sebagai pendekatan *statement coverage*. Cakupan pengukuran: modul logika bisnis `validators.js` dan `service.js`.

| Metrik | Target (Slide 9) | Hasil | Status |
|---|---|---|---|
| Statement (Line) Coverage | ≥ 85% | **94.56%** | Terpenuhi |
| Branch Coverage | ≥ 80% | **85.48%** | Terpenuhi |
| Function Coverage | 100% | **95.56%** | Belum terpenuhi |

| Berkas | Statement | Branch | Function |
|---|---|---|---|
| js/validators.js | 100.00% | 94.74% | 100.00% |
| js/service.js | 92.57% | 81.40% | 94.74% |

**Analisis:** Function coverage belum 100% karena dua fungsi yang tidak tersentuh adalah jalur REST nyata, yaitu `request()` dan callback `FormData` di `kirimPengajuan()`. Keduanya tidak dapat dijangkau selama `USE_MOCK = true`. Seluruh 37 fungsi lain di mode mock (dan 8 dari 8 fungsi di `validators.js`) sudah tercakup. **Tindak lanjut:** tambahkan integration test dengan `fetch` di-stub ketika backend nyata disambungkan. Modul UI (`ajukan.js`, `katalog.js`, `admin.js`, dll.) tidak masuk pengukuran coverage dan diverifikasi lewat E2E TC-01..TC-10.

### C.2 Contoh Bug Report (template Slide 14)

| Field | Isi |
|---|---|
| **ID / Title** | BUG-001 — Karakter semester di luar rentang 1–8 (mis. "0") dibuang diam-diam tanpa pesan error |
| **Env / Build** | Lumina Grant build 2026-12-04 (mock API) · Chromium 158 (Playwright) · Linux · viewport 1280×720 · ajukan.html?id=7 |
| **Severity / Priority** | Minor / Medium |
| **Steps to Reproduce** | 1. Login mahasiswa (NIM 254107060028 / polinema2026). 2. Buka ajukan.html untuk program dengan syarat semester minimal 1. 3. Klik kolom "Semester" (belum pernah diisi), ketik angka 0, tekan Tab. |
| **Actual** | Angka 0 tidak masuk ke kolom (disaring oleh handler keydown/input), kolom tetap kosong, tidak ada pesan error. Pengguna tidak tahu mengapa input tidak bekerja. |
| **Expected** | Input di luar rentang ditolak disertai pesan jelas "Semester harus bilangan bulat 1 sampai 8." (konsisten dengan validasi IPK). |
| **Attachment / Logs** | Log E2E TC-05: `0 → ditolak (isi kolom='', pesan error tampil=False)`. Fungsi terkait: `validateSemester()` dan `saringan.semester` di js/ajukan.js. |

**Defect Lifecycle:** `New → Fixed → Retest → Closed`
Status nyata saat ini: **New**. Dashboard menyediakan tombol simulasi untuk mendemonstrasikan keempat tahap.

---

## D. Cara Menjalankan

1. Jalankan server statis dari root proyek (ES Module tidak bisa dibuka lewat `file://`): `python3 -m http.server 8000`
2. Buka `http://localhost:8000/testing.html`, lalu klik **Jalankan Semua Tes**.
3. Unit & integration test via Node (termasuk coverage): `node --test --experimental-test-coverage --test-coverage-include=js/validators.js --test-coverage-include=js/service.js tests/run-node.mjs`
4. E2E TC-01..TC-10 (butuh Python Playwright + Chromium): `python3 tests/e2e-playwright.py`
