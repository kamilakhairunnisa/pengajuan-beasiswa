const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { PengajuanService } = require('../main/pengajuanService');
const { InMemoryPengajuanRepository } = require('../main/pengajuanRepository');

const valid = { nim: '254100000001', nama: 'Budi', ipk: 3.5, alasan: 'Membantu biaya kuliah' };
let service;

beforeEach(() => {
  service = new PengajuanService(new InMemoryPengajuanRepository());
});

test('ajukan: input valid', () => {
  const result = service.ajukan(valid);
  assert.equal(result.status, 'OK');
  assert.equal(result.data.statusPengajuan, 'DIAJUKAN');
});

test('ajukan: data tidak lengkap', () => {
  assert.equal(service.ajukan({ ...valid, nama: '' }).status, 'INVALID');
});

test('ajukan: ipk di bawah 3.00', () => {
  assert.equal(service.ajukan({ ...valid, ipk: 2.99 }).status, 'DITOLAK');
});

test('ajukan: nim duplikat', () => {
  service.ajukan(valid);
  assert.equal(service.ajukan(valid).status, 'DUPLIKAT');
});
