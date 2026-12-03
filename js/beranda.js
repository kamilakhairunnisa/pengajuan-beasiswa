/* ==========================================================================
   Lumina Grant — js/beranda.js
   Beranda: ringkasan statistik program dan tiga program yang sedang dibuka.
   ========================================================================== */

import { listProgram } from './service.js';
import { escapeHtml, formatRupiah, formatTanggal, ikon, initIcons, kartuProgram, sisaHari } from './components.js';

const $ = (selector, root = document) => root.querySelector(selector);

function renderStatistik(program) {
  const dibuka = program.filter((p) => p.status === 'Dibuka');
  const terdekat = [...dibuka].sort((a, b) => a.tanggalTutup.localeCompare(b.tanggalTutup))[0];
  const terbesar = dibuka.reduce((maks, p) => Math.max(maks, p.nominal), 0);

  $('#stat-buka').textContent = String(dibuka.length);
  $('#stat-dana').textContent = terbesar ? formatRupiah(terbesar) : '-';
  $('#stat-tenggat').textContent = terdekat ? `${Math.max(sisaHari(terdekat.tanggalTutup), 0)} hari lagi` : '-';
  $('#stat-tenggat-ket').textContent = terdekat ? `Tenggat terdekat • ${formatTanggal(terdekat.tanggalTutup)}` : 'Tenggat terdekat';
}

function renderUnggulan(program) {
  const area = $('#program-unggulan');
  const pilihan = program.filter((p) => p.status === 'Dibuka').sort((a, b) => a.tanggalTutup.localeCompare(b.tanggalTutup)).slice(0, 3);
  area.setAttribute('aria-busy', 'false');
  area.innerHTML = pilihan.length
    ? pilihan.map(kartuProgram).join('')
    : `<div class="card empty" style="grid-column:1/-1"><span class="empty__icon">${ikon('calendar-x')}</span><h3>Belum ada program yang dibuka</h3><p class="muted">Cek kembali beberapa saat lagi.</p></div>`;
  initIcons();
}

async function init() {
  initIcons();
  try {
    const program = await listProgram();
    renderStatistik(program);
    renderUnggulan(program);
  } catch (err) {
    const area = $('#program-unggulan');
    area.setAttribute('aria-busy', 'false');
    area.innerHTML = `<div class="notice notice--error" role="alert" style="grid-column:1/-1">${ikon('circle-alert')}<div>${escapeHtml(err?.message ?? 'Data program belum dapat dimuat.')}</div></div>`;
    ['#stat-buka', '#stat-dana', '#stat-tenggat'].forEach((s) => { $(s).textContent = '-'; });
    initIcons();
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
