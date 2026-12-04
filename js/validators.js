/* Lumina Grant — fungsi logika bisnis murni (tanpa DOM, tanpa storage).
   Dipakai oleh halaman aplikasi dan oleh Dashboard QA (testing.html). */

export const MAKS_MB = 5;
export const BYTE_PER_MB = 1048576;
export const IPK_MAKS = 4;
export const TAHUN_TIKET = 2026;

const hasil = (valid, code, message = '', tambahan = {}) => ({ valid, code, message, ...tambahan });

/** Sanitasi input khusus angka (NIM, nomor telepon): buang semua non-digit lalu potong ke panjang maksimal. */
export function sanitizeNumericInput(nilai, maksPanjang = Infinity) {
  return String(nilai ?? '').replace(/\D/g, '').slice(0, maksPanjang);
}

/** Validasi IPK: format & rentang 0.00–4.00, lalu syarat minimal program (minIpk). */
export function validateIPK(nilai, minIpk = 0) {
  const teks = String(nilai ?? '').trim().replace(',', '.');
  if (!teks) return hasil(false, 'KOSONG', 'IPK wajib diisi.');
  if (!/^\d(\.\d{1,2})?$/.test(teks) || Number(teks) > IPK_MAKS) {
    return hasil(false, 'DI_LUAR_RENTANG', 'IPK harus 0.00 sampai 4.00 (contoh: 3.85).');
  }
  if (Number(teks) < minIpk) {
    return hasil(false, 'DI_BAWAH_MINIMUM', `IPK minimal program ini ${Number(minIpk).toFixed(2)}.`);
  }
  return hasil(true, 'OK', '', { nilai: Number(teks) });
}

/** Validasi semester: bilangan bulat 1–8, lalu syarat semester minimal program. */
export function validateSemester(nilai, minSemester = 1) {
  const teks = String(nilai ?? '').trim();
  if (!teks) return hasil(false, 'KOSONG', 'Semester wajib diisi.');
  if (!/^[1-8]$/.test(teks)) return hasil(false, 'DI_LUAR_RENTANG', 'Semester harus bilangan bulat 1 sampai 8.');
  if (Number(teks) < minSemester) return hasil(false, 'DI_BAWAH_MINIMUM', `Program ini minimal semester ${minSemester}.`);
  return hasil(true, 'OK', '', { nilai: Number(teks) });
}

/** Validasi berkas PDF gabungan: ekstensi/MIME harus PDF, ukuran > 0 dan ≤ maksMb (inklusif). */
export function validatePdfFile(file, maksMb = MAKS_MB) {
  if (!file) return hasil(false, 'TIDAK_ADA', 'Berkas PDF gabungan wajib diunggah');
  const namaPdf = String(file.name ?? '').toLowerCase().endsWith('.pdf');
  const tipePdf = !file.type || file.type === 'application/pdf';
  if (!namaPdf || !tipePdf) {
    return hasil(false, 'FORMAT', 'Format berkas tidak didukung. Harap gabungkan semua dokumen menjadi 1 file PDF.');
  }
  if (file.size > maksMb * BYTE_PER_MB) {
    return hasil(false, 'UKURAN', `Ukuran file PDF gabungan melebihi batas maksimal ${maksMb} MB.`);
  }
  if (file.size === 0) return hasil(false, 'KOSONG', 'File PDF kosong.');
  return hasil(true, 'OK');
}

/** Kelayakan otomatis: IPK dan semester mahasiswa dibandingkan dengan syarat minimal program. */
export function checkEligibility(mahasiswa, program) {
  const ipkOk = Number(mahasiswa.ipk) >= Number(program.minIpk);
  const semesterOk = Number(mahasiswa.semester) >= Number(program.minSemester);
  const alasan = [];
  if (!ipkOk) alasan.push(`IPK minimal ${Number(program.minIpk).toFixed(2)}`);
  if (!semesterOk) alasan.push(`Semester minimal ${program.minSemester}`);
  return { eligible: ipkOk && semesterOk, ipkOk, semesterOk, alasan };
}

/** Kode registrasi tiket digital, contoh: LUM-2026-00001. */
export const formatTicketCode = (id, tahun = TAHUN_TIKET) => `LUM-${tahun}-${String(id).padStart(5, '0')}`;
