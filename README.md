# Pengajuan Beasiswa

Fitur: mahasiswa mengajukan beasiswa lewat halaman formulir (`/`) atau API. Dokumentasi API ada di `docs/api.md`.

```bash
npm ci
npm run lint
npm test
npm run build
npm start
```

Setelah `npm start`, buka http://localhost:3000 di browser.

## Deploy (Render)

Repo ini memuat `render.yaml`. Di render.com: New > Blueprint > pilih repo ini > Apply.
Catatan: data disimpan di memori, jadi hilang saat server restart.

## Demo statis (GitHub Pages)

`index.html` di folder utama adalah versi demo tanpa server. Aktifkan lewat Settings > Pages > Deploy from a branch > `main` > `/ (root)`.
Data demo hanya tersimpan di browser masing-masing pengunjung.
