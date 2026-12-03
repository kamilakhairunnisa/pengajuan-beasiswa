const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const HTTP_CODE = { OK: 201, INVALID: 400, DUPLIKAT: 409, DITOLAK: 422 };
const INDEX_FILE = path.join(__dirname, 'public', 'index.html');

function send(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function sendPage(res) {
  fs.readFile(INDEX_FILE, (err, html) => {
    if (err) {
      return send(res, 500, { status: 'ERROR', message: 'halaman tidak ditemukan' });
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
}

function handlePengajuan(service, req, res) {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
  });
  req.on('end', () => {
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return send(res, 400, { status: 'INVALID', message: 'format JSON tidak valid' });
    }
    const result = service.ajukan(input);
    send(res, HTTP_CODE[result.status], result);
  });
}

function createApp(service) {
  return http.createServer((req, res) => {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
      return sendPage(res);
    }
    if (req.method === 'GET' && req.url === '/health') {
      return send(res, 200, { status: 'OK' });
    }
    if (req.method === 'POST' && req.url === '/api/v1/pengajuan') {
      return handlePengajuan(service, req, res);
    }
    return send(res, 404, { status: 'NOT_FOUND', message: 'endpoint tidak ditemukan' });
  });
}

module.exports = { createApp };
