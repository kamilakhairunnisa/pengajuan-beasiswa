const http = require('node:http');

const HTTP_CODE = { OK: 201, INVALID: 400, DUPLIKAT: 409, DITOLAK: 422 };

function send(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function createApp(service) {
  return http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/api/v1/pengajuan') {
      return send(res, 404, { status: 'NOT_FOUND', message: 'endpoint tidak ditemukan' });
    }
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
  });
}

module.exports = { createApp };
