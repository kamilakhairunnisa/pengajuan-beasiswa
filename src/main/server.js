const { createApp } = require('./app');
const { PengajuanService } = require('./pengajuanService');
const { InMemoryPengajuanRepository } = require('./pengajuanRepository');

const port = process.env.PORT || 3000;
const service = new PengajuanService(new InMemoryPengajuanRepository());

createApp(service).listen(port, '0.0.0.0', () => {
  console.log(`Server berjalan di port ${port}`);
});
