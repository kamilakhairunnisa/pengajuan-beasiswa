/* ==========================================================================
   Lumina Grant — js/katalog.js
   Katalog: daftar program dengan pencarian, filter kategori, dan filter status.
   ========================================================================== */

import { listProgram } from './service.js';
import { escapeHtml, ikon, initIcons, kartuProgram } from './components.js';

const $ = (selector, root = document) => root.querySelector(selector);
const normal = (teks) => String(teks ?? '').toLowerCase();

const state = { semua: [], q: '', kategori: '', status: '' };

function terapkanFilter() {
  const q = normal(state.q).trim();
  return state.semua.filter((p) => {
    if (state.kategori && p.kategori !== state.kategori) return false;
    if (state.status && p.status !== state.status) return false;
    if (!q) return true;
    return [p.nama, p.penyelenggara, p.kategori, p.deskripsi].some((v) => normal(v).includes(q));
  });
}

function render() {
  const hasil = terapkanFilter();
  const area = $('#daftar-program');
  area.setAttribute('aria-busy', 'false');

  $('#hasil-info').textContent = `Menampilkan ${hasil.length} dari ${state.semua.length} program`;

  if (!hasil.length) {
    area.innerHTML = `
      <div class="card empty" style="grid-column:1/-1">
        <span class="empty__icon">${ikon('search-x')}</span>
        <h3>Program tidak ditemukan</h3>
        <p class="muted">Coba kata kunci lain, atau atur ulang filter kategori dan status.</p>
        <button class="btn btn--soft" type="button" id="btn-reset">${ikon('rotate-ccw')}Atur ulang filter</button>
      </div>`;
  } else {
    area.innerHTML = hasil.map(kartuProgram).join('');
  }
  initIcons();
}

function isiKategori() {
  const daftar = [...new Set(state.semua.map((p) => p.kategori))].sort();
  $('#filter-kategori').innerHTML = `<option value="">Semua kategori</option>${daftar.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('')}`;
}

function setupEvent() {
  $('#cari').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('#filter-kategori').addEventListener('change', (e) => { state.kategori = e.target.value; render(); });
  $('#filter-status').addEventListener('change', (e) => { state.status = e.target.value; render(); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#btn-reset')) return;
    state.q = ''; state.kategori = ''; state.status = '';
    $('#cari').value = ''; $('#filter-kategori').value = ''; $('#filter-status').value = '';
    render();
  });
}

async function init() {
  initIcons();
  setupEvent();
  try {
    state.semua = await listProgram();
    isiKategori();
    render();
  } catch (err) {
    const area = $('#daftar-program');
    area.setAttribute('aria-busy', 'false');
    area.innerHTML = `<div class="notice notice--error" role="alert" style="grid-column:1/-1">${ikon('circle-alert')}<div>${escapeHtml(err?.message ?? 'Katalog belum dapat dimuat. Coba muat ulang halaman.')}</div></div>`;
    $('#hasil-info').textContent = '';
    initIcons();
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
