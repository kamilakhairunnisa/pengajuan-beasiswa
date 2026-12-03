const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../main/app');
const { PengajuanService } = require('../main/pengajuanService');
const { InMemoryPengajuanRepository } = require('../main/pengajuanRepository');

let server;
let base;

before(async () => {
  server = createApp(new PengajuanService(new InMemoryPengajuanRepository()));
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const post = (body) =>
  fetch(`${base}/api/v1/pengajuan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  });

test('GET / menampilkan halaman formulir', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(await res.text(), /Pengajuan Beasiswa/);
});

test('GET /health', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
});

test('POST pengajuan valid lalu duplikat', async () => {
  const data = JSON.stringify({ nim: '1', nama: 'Budi', ipk: 3.5, alasan: 'biaya' });
  assert.equal((await post(data)).status, 201);
  assert.equal((await post(data)).status, 409);
});

test('POST JSON rusak', async () => {
  assert.equal((await post('{rusak')).status, 400);
});

test('endpoint salah', async () => {
  assert.equal((await fetch(`${base}/tidak-ada`)).status, 404);
});
