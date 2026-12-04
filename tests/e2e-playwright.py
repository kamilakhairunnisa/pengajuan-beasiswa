#!/usr/bin/env python3
"""E2E black-box TC-01..TC-10 Lumina Grant (Playwright + Chromium).
Jalankan dari root proyek:  python3 tests/e2e-playwright.py
Server statis dijalankan otomatis pada port 8765. Hasil dicetak sebagai JSON."""
import json, subprocess, sys, time, datetime, os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8765
BASE = f"http://localhost:{PORT}"
MB = 1048576
HASIL = {}


def pdf(nama, ukuran, mime="application/pdf"):
    return {"name": nama, "mimeType": mime, "buffer": b"%PDF-1.4\n" + b"0" * (ukuran - 9)}


def hari(n):
    return (datetime.datetime.utcnow() + datetime.timedelta(days=n, hours=7)).strftime("%Y-%m-%d")


def konteks(browser):
    ctx = browser.new_context()
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
    return ctx


def login(page, id_, sandi):
    page.goto(f"{BASE}/login.html")
    page.fill("#nim", id_)
    page.fill("#sandi", sandi)
    page.click("#form-login button[type=submit]")
    page.wait_for_url(lambda u: u.endswith("katalog.html") or u.endswith("admin.html"))


def mhs(page):
    login(page, "254107060028", "polinema2026")


def seed(page, daftar_tambahan):
    page.goto(f"{BASE}/login.html")
    page.evaluate("""async (extra) => {
        const m = await import('/js/service.js');
        await m.getProgramList();
        const list = JSON.parse(localStorage.getItem('lumina.program'));
        localStorage.setItem('lumina.program', JSON.stringify([...list, ...extra]));
    }""", daftar_tambahan)


def program_uji(id_, nama, min_ipk, min_sem, tutup, status="Dibuka"):
    return {"id": id_, "nama": nama, "penyedia": "QA", "deskripsi": "Program data uji E2E.",
            "minIpk": min_ipk, "minSemester": min_sem, "kuota": 10, "periodeBuka": hari(-60),
            "periodeTutup": tutup, "status": status,
            "persyaratan": [{"id": "d1", "nama": "Transkrip Nilai", "wajib": True}]}


def buka_ajukan(page, id_):
    page.goto(f"{BASE}/ajukan.html?id={id_}")
    page.wait_for_function("document.querySelector('#judul').textContent !== 'Memuat...'")


def isi_valid(page):
    page.fill("#nim", "254107060028")
    page.fill("#nama", "Erinazzahra Kamila Khairunnisa")
    page.fill("#email", "erinazkk@gmail.com")
    page.fill("#telepon", "081234567890")
    page.select_option("#programStudi", "D4 Teknik Informatika")
    page.fill("#semester", "3")
    page.fill("#ipk", "3.88")


def catat(kode, lulus, detail):
    HASIL[kode] = {"status": "PASSED" if lulus else "FAILED", "detail": detail}


def tc01(b):
    ctx = konteks(b); p = ctx.new_page(); mhs(p); buka_ajukan(p, 1); isi_valid(p)
    p.set_input_files("input[type=file]", [pdf("berkas-gabungan.pdf", 2 * MB)])
    p.click("#kirim"); p.wait_for_url("**/tiket.html?id=*")
    p.wait_for_selector("#tiket h1")
    kode = p.inner_text("#tiket h1"); status = p.inner_text("#tiket .badge")
    catat("TC-01", kode == "LUM-2026-00002" and status == "Diajukan", f"kode={kode}; status={status}")
    ctx.close()


def tc02(b):
    ctx = konteks(b); p = ctx.new_page(); mhs(p); buka_ajukan(p, 1)
    hasil = []
    for nama, mime in [("foto.jpg", "image/jpeg"), ("berkas.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")]:
        p.set_input_files("input[type=file]", [pdf(nama, 200 * 1024, mime)])
        err = p.inner_text("#berkas .error"); ada_file = p.locator("#berkas .file").count()
        hasil.append((nama, err, ada_file))
    ok = all("Format berkas tidak didukung" in e and n == 0 for _, e, n in hasil)
    catat("TC-02", ok, "; ".join(f"{n}→'{e}' (file diterima={c})" for n, e, c in hasil))
    ctx.close()


def tc03(b):
    ctx = konteks(b); p = ctx.new_page(); mhs(p); buka_ajukan(p, 1)
    out = []; ok = True
    for label, ukuran, harus_terima in [("4.99", round(4.99 * MB), True), ("5.00", 5 * MB, True), ("5.01", round(5.01 * MB), False)]:
        p.set_input_files("input[type=file]", [pdf("gabungan.pdf", ukuran)])
        diterima = p.locator("#berkas .file").count() == 1
        err = p.inner_text("#berkas .error") if p.locator("#berkas .error").count() else ""
        out.append(f"{label} MB→{'diterima' if diterima else 'ditolak'}" + (f" ('{err}')" if err else ""))
        ok &= diterima == harus_terima
        if diterima:
            p.click("[data-aksi=hapus]")
    catat("TC-03", ok, "; ".join(out))
    ctx.close()


def tc04(b):
    ctx = konteks(b); p = ctx.new_page(); mhs(p); buka_ajukan(p, 1)
    out = []; ok = True
    for nilai, harus_terima in [("3.49", False), ("3.50", True), ("4.00", True), ("4.01", False)]:
        p.fill("#ipk", nilai); p.press("#ipk", "Tab")
        tampil = p.locator("#err-ipk").is_visible(); err = p.inner_text("#err-ipk") if tampil else ""
        out.append(f"{nilai}→{'ditolak' if tampil else 'diterima'}" + (f" ('{err}')" if err else ""))
        ok &= (not tampil) == harus_terima
    catat("TC-04", ok, "; ".join(out))
    ctx.close()


def tc05(b):
    ctx = konteks(b); p = ctx.new_page(); seed(p, [program_uji(7, "Program Uji Semester 1", 0, 1, hari(30))])
    mhs(p); buka_ajukan(p, 7)
    out = []; ok = True; pesan_untuk_tolak = []
    for nilai, harus_terima in [("0", False), ("1", True), ("8", True), ("9", False)]:
        p.fill("#semester", ""); p.type("#semester", nilai); isi = p.input_value("#semester")
        p.press("#semester", "Tab")
        err_tampil = p.locator("#err-semester").is_visible()
        diterima = isi == nilai and not err_tampil
        out.append(f"{nilai}→{'diterima' if diterima else 'ditolak'} (isi kolom='{isi}', pesan error tampil={err_tampil})")
        ok &= diterima == harus_terima
        if not harus_terima:
            pesan_untuk_tolak.append(err_tampil)
    catat("TC-05", ok, "; ".join(out))
    HASIL["TC-05"]["tanpa_pesan_error_saat_ditolak"] = not any(pesan_untuk_tolak)
    ctx.close()


def tc06(b):
    ctx = konteks(b); p = ctx.new_page(); mhs(p); buka_ajukan(p, 1)
    p.type("#nim", "25a4!1070#6x"); nim = p.input_value("#nim")
    p.type("#telepon", "08ab12-34+56"); tel = p.input_value("#telepon")
    catat("TC-06", nim == "25410706" and tel == "08123456", f"NIM '25a4!1070#6x'→'{nim}'; Telepon '08ab12-34+56'→'{tel}'")
    ctx.close()


def tc07(b):
    ctx = konteks(b); p = ctx.new_page(); mhs(p)
    p.goto(f"{BASE}/katalog.html"); p.wait_for_selector("[data-id='3']"); p.click("[data-id='3']")
    p.wait_for_selector("#drawer .alert")
    pesan = p.inner_text("#drawer .alert"); nonaktif = p.locator("#drawer button.btn.block").is_disabled()
    buka_ajukan(p, 3)
    alert = p.inner_text("#alert"); kirim_off = p.locator("#kirim").is_disabled(); nim_off = p.locator("#nim").is_disabled()
    catat("TC-07", "BR-02" in pesan and nonaktif and "BR-02" in alert and kirim_off and nim_off,
          f"drawer='{pesan}' (tombol nonaktif={nonaktif}); ajukan.html='{alert}' (kirim nonaktif={kirim_off}, form nonaktif={nim_off})")
    ctx.close()


def tc08(b):
    ctx = konteks(b); p = ctx.new_page()
    seed(p, [program_uji(8, "Program Uji Lewat Tenggat", 0, 1, hari(-1), status="Dibuka")])
    mhs(p)
    p.goto(f"{BASE}/katalog.html"); p.wait_for_selector("[data-id='8']"); p.click("[data-id='8']")
    p.wait_for_selector("#drawer .alert"); pesan = p.inner_text("#drawer .alert"); nonaktif = p.locator("#drawer button.btn.block").is_disabled()
    buka_ajukan(p, 8)
    alert = p.inner_text("#alert"); kirim_off = p.locator("#kirim").is_disabled()
    catat("TC-08", "BR-03" in pesan and nonaktif and "BR-03" in alert and kirim_off,
          f"drawer='{pesan}' (tombol nonaktif={nonaktif}); ajukan.html='{alert}' (kirim nonaktif={kirim_off})")
    ctx.close()


def tc09(b):
    ctx = konteks(b); p = ctx.new_page(); login(p, "admin", "admin2026")
    p.wait_for_function("document.querySelector('#stat-total').textContent !== '0'")
    sebelum = int(p.inner_text("#stat-total"))
    p.click("#tambah")
    nama = "Beasiswa Uji QA E2E"
    p.fill("#f-nama", nama); p.fill("#f-penyedia", "Tim QA JTI"); p.fill("#f-deskripsi", "Program dibuat oleh pengujian E2E.")
    p.fill("#f-buka", hari(-1)); p.fill("#f-tutup", hari(45)); p.fill("#f-ipk", "3.10")
    p.select_option("#f-semester", "2"); p.fill("#f-kuota", "20")
    p.click("#form button[type=submit]")
    p.wait_for_function(f"Number(document.querySelector('#stat-total').textContent) === {sebelum + 1}")
    di_admin = nama in p.inner_text("#isi-program")
    p.click("#keluar"); p.wait_for_url("**/login.html")
    mhs(p); p.wait_for_selector("#daftar .card")
    di_katalog = nama in p.inner_text("#daftar")
    catat("TC-09", di_admin and di_katalog, f"total program {sebelum}→{sebelum + 1}; tampil di tabel admin={di_admin}; tampil di katalog mahasiswa={di_katalog}")
    ctx.close()


def tc10(b):
    rantai = []
    ctx = konteks(b); p = ctx.new_page(); p.on("framenavigated", lambda f: rantai.append(f.url.replace(BASE + "/", "")) if f == p.main_frame else None)
    p.goto(f"{BASE}/admin.html"); p.wait_for_url("**/login.html"); p.wait_for_timeout(300)
    tanpa_login = list(rantai); stat_a = p.url
    ctx.close()
    rantai.clear()
    ctx = konteks(b); p = ctx.new_page(); mhs(p)
    p.on("framenavigated", lambda f: rantai.append(f.url.replace(BASE + "/", "")) if f == p.main_frame else None)
    p.goto(f"{BASE}/admin.html"); p.wait_for_url("**/katalog.html"); p.wait_for_timeout(300)
    stat_total = p.evaluate("document.querySelector('#stat-total') ? document.querySelector('#stat-total').textContent : null")
    sesi_mhs = list(rantai)
    ok = "login.html" in tanpa_login[-1] and any("login.html" in u for u in sesi_mhs)
    catat("TC-10", ok, f"tanpa login: {' → '.join(tanpa_login)}; sesi mahasiswa: {' → '.join(sesi_mhs)} (data admin dimuat={stat_total not in ('0', None)})")
    ctx.close()


server = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for fn in (tc01, tc02, tc03, tc04, tc05, tc06, tc07, tc08, tc09, tc10):
            kode = fn.__name__.upper().replace("TC", "TC-")
            try:
                fn(b)
            except Exception as e:  # noqa
                HASIL[kode] = {"status": "ERROR", "detail": f"{type(e).__name__}: {str(e)[:300]}"}
        b.close()
finally:
    server.terminate()
print(json.dumps(HASIL, indent=2, ensure_ascii=False))
