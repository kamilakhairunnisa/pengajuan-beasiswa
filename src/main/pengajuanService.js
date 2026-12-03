class PengajuanService {
  constructor(repository) {
    this.repository = repository;
  }

  ajukan(input) {
    const { nim, nama, ipk, alasan } = input || {};
    const isText = (value) => typeof value === 'string' && value.trim() !== '';

    if (!isText(nim) || !isText(nama) || !isText(alasan) || typeof ipk !== 'number') {
      return { status: 'INVALID', message: 'nim, nama, ipk, dan alasan wajib diisi dengan benar' };
    }
    if (ipk < 0 || ipk > 4) {
      return { status: 'INVALID', message: 'ipk harus di antara 0 dan 4' };
    }
    if (ipk < 3) {
      return { status: 'DITOLAK', message: 'ipk minimal 3.00' };
    }
    if (this.repository.findByNim(nim)) {
      return { status: 'DUPLIKAT', message: 'nim sudah pernah mengajukan' };
    }

    const data = this.repository.save({ nim, nama, ipk, alasan, statusPengajuan: 'DIAJUKAN' });
    return { status: 'OK', data };
  }
}

module.exports = { PengajuanService };
