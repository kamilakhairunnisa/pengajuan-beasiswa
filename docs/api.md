# Dokumentasi API Pengajuan Beasiswa

Base URL: `http://localhost:3000`

## GET /

Menampilkan halaman formulir pengajuan.

## GET /health

Pemeriksaan server. Response 200: `{ "status": "OK" }`

## POST /api/v1/pengajuan

Mengajukan beasiswa. Header: `Content-Type: application/json`

| Field | Tipe | Aturan |
|---|---|---|
| nim | string | wajib, satu NIM satu pengajuan |
| nama | string | wajib |
| ipk | number | wajib, 0 sampai 4, minimal 3.00 |
| alasan | string | wajib |

Contoh request:

```json
{ "nim": "254100000001", "nama": "Budi", "ipk": 3.5, "alasan": "Membantu biaya kuliah" }
```

Response 201:

```json
{ "status": "OK", "data": { "id": 1, "nim": "254100000001", "nama": "Budi", "ipk": 3.5, "alasan": "Membantu biaya kuliah", "statusPengajuan": "DIAJUKAN" } }
```

| Kode | Status | Penyebab |
|---|---|---|
| 201 | OK | pengajuan tersimpan |
| 400 | INVALID | JSON rusak, data tidak lengkap, atau ipk di luar rentang |
| 404 | NOT_FOUND | endpoint salah |
| 409 | DUPLIKAT | nim sudah mengajukan |
| 422 | DITOLAK | ipk di bawah 3.00 |
