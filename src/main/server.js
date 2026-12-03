const { createApp } = require('./app');
const { PengajuanService } = require('./pengajuanService');
const { InMemoryPengajuanRepository } = require('./pengajuanRepository');

const port = process.env.PORT || 3000;
const service = new PengajuanService(new InMemoryPengajuanRepository());

createApp(service).listen(port, () => {
  console.log(`Server berjalan di http://localhost:${port}`);
});
