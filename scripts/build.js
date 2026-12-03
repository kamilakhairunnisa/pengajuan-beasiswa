const fs = require('node:fs');

fs.rmSync('dist', { recursive: true, force: true });
fs.cpSync('src/main', 'dist', { recursive: true });
console.log('Build selesai: dist/');
