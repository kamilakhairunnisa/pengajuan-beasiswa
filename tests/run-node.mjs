/* Menjalankan seluruh 5 Unit + 2 Integration Test di Node.js (tanpa browser) & menghitung coverage.
   Jalankan dari root proyek:
   node --test --experimental-test-coverage \
        --test-coverage-include=js/validators.js --test-coverage-include=js/service.js tests/run-node.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { addEventListener() {} }; // components.js memasang listener saat di-import

const { jalankanSemua } = await import('../js/testing.js');
const keluaran = await jalankanSemua();

for (const r of keluaran.hasil) {
  test(`${r.id} · ${r.nama}`, () => {
    const gagal = r.cek.filter((c) => !c.lulus).map((c) => `${c.label} ${c.detail}`).join('\n');
    assert.ok(r.lulus, gagal || r.galat || 'tidak ada assertion');
  });
}
test('Storage asli tidak tersentuh', () => assert.ok(keluaran.storageAsliUtuh));
