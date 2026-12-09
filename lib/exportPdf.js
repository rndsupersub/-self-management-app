// lib/exportPdf.js
// Export PDF "beneran" (bukan window.print()).
//
// Kenapa dibuat sendiri:
// - window.print() memaksa @page A4 portrait, jadi tabel/daftar yang lebar
//   terpotong di kanan dan kartu yang tinggi terbelah.
// - Di sini isi halaman ditangkap utuh (semua scroll dibuka dulu), lalu
//   dipotong per halaman A4 dengan orientasi otomatis: konten lebar -> landscape.
// - Ruang kosong di atas/bawah isi dipangkas dan halaman yang benar-benar
//   kosong dibuang, jadi dokumen satu halaman tidak pernah dapat halaman
//   putih tambahan di depan atau belakang.
// - Slide punya jalur sendiri: satu slide = satu halaman A4 landscape penuh
//   (297 x 210 mm), persis seperti yang terlihat di website.
//
// Semua proses terjadi di browser user: tanpa server, tanpa API key, tanpa biaya.

const MARGIN_MM = 8;
const MAKS_HALAMAN = 60;
const A4_LANDSCAPE = 297 / 210;
// Untuk halaman portrait, konten selebar desktop dipersempit dulu supaya
// huruf tidak mengecil di kertas A4. 800px masih nyaman dibaca (~8pt).
const LEBAR_PORTRAIT = 800;

const jeda = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function tambahKelas(elemen, kelas) {
  if (elemen) elemen.classList.add(kelas);
}

function hapusKelas(elemen, kelas) {
  if (elemen) elemen.classList.remove(kelas);
}

// Buka semua pembatas tinggi (h-screen, overflow-hidden, scroll internal)
// supaya isi yang tadinya di luar layar ikut tertangkap.
function bukaPembatas(area, { tandaiArea = true } = {}) {
  // Semua leluhur ikut dibuka: area bisa berada di dalam main yang punya
  // tinggi tetap + overflow-y-auto, dan itu yang bikin isi panjang terpotong.
  const leluhur = [];
  let induk = area.parentElement;
  while (induk && induk !== document.body) {
    tambahKelas(induk, "pdf-ekspor-induk");
    leluhur.push(induk);
    induk = induk.parentElement;
  }

  document.documentElement.classList.add("pdf-ekspor");
  document.body.classList.add("pdf-ekspor");
  if (tandaiArea) {
    tambahKelas(area, "pdf-ekspor-area");
    area.scrollTop = 0;
  }

  // Elemen bertanda data-html2canvas-ignore (tombol, tab, filter, overlay)
  // jangan cuma dilewati html2canvas: ruangnya harus ikut dihilangkan dari
  // layout SEBELUM posisi kartu diukur. Kalau tidak, html2canvas membuang
  // ruang itu dari gambar tetapi garis potong masih memakai posisi lama,
  // sehingga potongan PDF bergeser dan memotong kartu.
  const tersembunyi = [];
  document.querySelectorAll('[data-html2canvas-ignore="true"]').forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    // Jangan sembunyikan area export atau leluhurnya.
    if (el === area || el.contains(area)) return;
    tersembunyi.push([
      el,
      el.style.getPropertyValue("display"),
      el.style.getPropertyPriority("display"),
    ]);
    el.style.setProperty("display", "none", "important");
  });

  // Time Schedule / tabel lebar sering berada di kotak scroll yang sudah
  // digeser user. Reset posisi scroll dulu supaya PDF menangkap dari kolom
  // paling awal, bukan cuma potongan yang sedang terlihat di layar.
  const posisiScroll = [];
  const resetScroll = (el) => {
    if (!(el instanceof HTMLElement)) return;
    if (!el.scrollLeft && !el.scrollTop) return;
    posisiScroll.push([el, el.scrollLeft, el.scrollTop]);
    el.scrollLeft = 0;
    el.scrollTop = 0;
  };
  resetScroll(area);
  area.querySelectorAll("*").forEach(resetScroll);

  return () => {
    if (tandaiArea) hapusKelas(area, "pdf-ekspor-area");
    leluhur.forEach((el) => hapusKelas(el, "pdf-ekspor-induk"));
    hapusKelas(document.body, "pdf-ekspor");
    hapusKelas(document.documentElement, "pdf-ekspor");
    tersembunyi.forEach(([el, nilai, prioritas]) => {
      if (nilai) el.style.setProperty("display", nilai, prioritas);
      else el.style.removeProperty("display");
    });
    posisiScroll.forEach(([el, kiri, atas]) => {
      el.scrollLeft = kiri;
      el.scrollTop = atas;
    });
  };
}

// Saat html2canvas meng-clone dokumen: buka kotak ber-scroll, jangan biarkan
// teks "..." terpotong, dan pertahankan warna latar seperti di layar.
function siapkanClone(dokumen) {
  dokumen.documentElement.classList.add("pdf-ekspor");
  dokumen.body.classList.add("pdf-ekspor");
  dokumen.querySelectorAll("*").forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    const gaya = dokumen.defaultView?.getComputedStyle(el);
    if (!gaya) return;
    if (
      el.scrollHeight > el.clientHeight + 4 &&
      /(auto|scroll|hidden)/.test(`${gaya.overflowY} ${gaya.overflow}`)
    ) {
      el.style.height = "auto";
      el.style.maxHeight = "none";
      el.style.overflow = "visible";
    }
    if (/(auto|scroll|hidden)/.test(`${gaya.overflowX} ${gaya.overflow}`)) {
      el.style.overflowX = "visible";
    }
    if (el.classList.contains("truncate")) {
      el.style.overflow = "visible";
      el.style.textOverflow = "clip";
      el.style.whiteSpace = "normal";
    }
  });
}

async function tangkapKanvas(area, { skala = 2, lebar, tinggi } = {}) {
  const html2canvas = (await import("html2canvas-pro")).default;
  const kotak = area.getBoundingClientRect();
  const lebarAkhir = Math.max(1, Math.ceil(lebar || area.scrollWidth || kotak.width));
  const tinggiAkhir = Math.max(1, Math.ceil(tinggi || area.scrollHeight || kotak.height));

  return html2canvas(area, {
    scale: skala,
    backgroundColor: "#ffffff",
    width: lebarAkhir,
    height: tinggiAkhir,
    windowWidth: Math.max(window.innerWidth, lebarAkhir),
    windowHeight: Math.max(window.innerHeight, tinggiAkhir),
    scrollX: 0,
    scrollY: 0,
    useCORS: true,
    logging: false,
    ignoreElements: (el) => el?.getAttribute?.("data-html2canvas-ignore") === "true",
    onclone: siapkanClone,
  });
}

function barisPutih(ctx, lebar, y) {
  let data;
  try {
    data = ctx.getImageData(0, y, lebar, 1).data;
  } catch {
    return false;
  }
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 250 || data[i + 1] < 250 || data[i + 2] < 250) return false;
  }
  return true;
}

// Cari batas atas & bawah isi yang benar-benar ada, supaya sisa ruang kosong
// (mis. tinggi area mengikuti layar) tidak jadi halaman putih ekstra.
function batasIsi(kanvas) {
  const ctx = kanvas.getContext("2d");
  if (!ctx) return { atas: 0, bawah: kanvas.height };

  let atas = 0;
  let bawah = kanvas.height;
  try {
    while (atas < bawah - 2 && barisPutih(ctx, kanvas.width, atas)) atas += 2;
    while (bawah > atas + 2 && barisPutih(ctx, kanvas.width, bawah - 1)) bawah -= 2;
  } catch {
    return { atas: 0, bawah: kanvas.height };
  }
  return {
    atas: Math.max(0, atas - 2),
    bawah: Math.min(kanvas.height, bawah + 2),
  };
}

// Halaman dianggap kosong kalau seluruh pikselnya putih.
function halamanKosong(kanvas) {
  if (!kanvas || kanvas.width < 2 || kanvas.height < 2) return true;
  const ctx = kanvas.getContext("2d");
  if (!ctx) return false;
  let data;
  try {
    data = ctx.getImageData(0, 0, kanvas.width, kanvas.height).data;
  } catch {
    return false;
  }
  const totalPiksel = data.length / 4;
  const langkah = Math.max(1, Math.floor(totalPiksel / 120000)) * 4;
  for (let i = 0; i < data.length; i += langkah) {
    if (data[i] < 250 || data[i + 1] < 250 || data[i + 2] < 250) return false;
  }
  return true;
}

// Kotak-kotak yang TIDAK BOLEH terbelah: teks/tulisan, gambar, dan kotak
// berhias (kartu dengan latar, border, atau bayangan). Pemenggalan halaman
// hanya boleh lewat celah di antara kotak-kotak ini, jadi kartu tanggal tetap
// utuh di satu halaman, tidak tersobek seperti sebelumnya.
//
// Kotak raksasa (tinggi hampir sama atau lebih dari satu halaman, mis. wadah
// putih yang membungkus semua kartu) sengaja tidak dihitung: kalau tidak,
// isinya tidak akan pernah bisa dipenggal. Penyaringan itu dilakukan nanti,
// setelah tahu tinggi satu halaman.
function kumpulkanAtom(area) {
  const kotakArea = area.getBoundingClientRect();
  const atom = [];

  for (const el of area.querySelectorAll("*")) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.getAttribute("data-html2canvas-ignore") === "true") continue;
    if (el.closest('[data-html2canvas-ignore="true"]')) continue;

    const gaya = getComputedStyle(el);
    if (gaya.display === "none" || gaya.visibility === "hidden") continue;
    if (gaya.position === "fixed" || gaya.position === "sticky") continue;

    const r = el.getBoundingClientRect();
    if (r.height < 2 || r.width < 4) continue;
    const atas = r.top - kotakArea.top;
    const bawah = r.bottom - kotakArea.top;
    if (bawah <= 0 || atas >= kotakArea.height) continue;

    const daun = el.childElementCount === 0;
    const teksLangsung =
      !daun &&
      Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim());
    const berhias =
      (gaya.backgroundColor &&
        gaya.backgroundColor !== "rgba(0, 0, 0, 0)" &&
        gaya.backgroundColor !== "transparent") ||
      gaya.boxShadow !== "none" ||
      ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"].some(
        (k) => parseFloat(gaya[k]) > 0
      );
    if (!daun && !teksLangsung && !berhias) continue;

    atom.push({ atas, bawah, tinggi: bawah - atas });
  }

  return atom;
}

// Garis potong dianggap aman kalau tidak melewati satu pun kotak atom.
function garisAman(atom, y) {
  for (const a of atom) {
    if (a.atas < y - 0.5 && a.bawah > y + 0.5) return false;
  }
  return true;
}

// Cari garis potong paling bawah (paling dekat batas halaman) yang aman,
// supaya halaman terisi penuh tanpa memotong kartu.
function cariBatasAman(atom, kandidat, posisiY, target, tepi = 0) {
  for (let i = kandidat.length - 1; i >= 0; i -= 1) {
    const y = kandidat[i];
    if (y > target) continue;
    if (y <= posisiY + 8) break;
    if (!garisAman(atom, y)) continue;

    // Jangan potong tepat di garis border/shadow kartu. Geser sedikit ke
    // celah di atas/bawah kalau aman, jadi halaman berikutnya tetap punya
    // sedikit napas dan sudut kartu tidak terlihat terpangkas.
    if (tepi > 0) {
      for (const geser of [-tepi, tepi]) {
        const aman = y + geser;
        if (geser < 0 && aman <= posisiY + 8) continue;
        if (geser > 0 && aman >= target) continue;
        if (garisAman(atom, aman)) return aman;
      }
    }
    return y;
  }
  return null;
}

// Cari baris yang benar-benar kosong (putih) di sekitar titik potong, supaya
// pemenggalan tidak melewati tengah tulisan atau tengah kartu.
function cariGarisPotong(ctx, lebar, target, bawahMaks) {
  const pita = 110;
  const atas = Math.max(0, target - pita);
  const bawah = Math.min(bawahMaks, target + pita);
  const tinggi = Math.floor(bawah - atas);
  if (tinggi < 4) return target;

  let data;
  try {
    data = ctx.getImageData(0, Math.floor(atas), Math.floor(lebar), tinggi).data;
  } catch {
    return target;
  }

  const lebarBulat = Math.floor(lebar);
  const barisKosong = (baris) => {
    if (baris < 0 || baris >= tinggi) return false;
    for (let x = 0; x < lebarBulat; x += 3) {
      const i = (baris * lebarBulat + x) * 4;
      if (data[i] < 249 || data[i + 1] < 249 || data[i + 2] < 249) return false;
    }
    return true;
  };

  const targetRelatif = Math.round(target - atas);
  for (let jarak = 0; jarak <= pita; jarak += 1) {
    const kandidat = [targetRelatif + jarak, targetRelatif - jarak];
    for (const baris of kandidat) {
      if (baris <= 2 || atas + baris >= bawahMaks) continue;
      if (barisKosong(baris)) return Math.floor(atas) + baris;
    }
  }
  return target;
}

// Pilih garis potong yang seimbang: jangan sampai satu halaman hanya berisi
// judul (isi terlalu pendek), dan jangan sampai sisa isi cuma sepotong kecil
// di halaman terakhir. Kalau perlu, potong sedikit melewati tinggi halaman
// lalu gambarnya diperkecil saat digambar, jadi tidak ada halaman hampir
// kosong dan tidak ada kartu yang terbelah.
export function pilihPotongAman({
  potong,
  posisiY,
  batasBawah,
  tinggiHalaman,
  garisKandidat = [],
  atom = [],
  minIsi = 0.16,
  maksNaik = 1.18,
} = {}) {
  const batasMin = Math.max(1, Math.round(tinggiHalaman * minIsi));
  const batasAtas = posisiY + Math.round(tinggiHalaman * maksNaik);
  const isi = potong - posisiY;
  const sisa = batasBawah - potong;
  const isiPendek = isi < batasMin;
  const sisaPendek = sisa > 0 && sisa < batasMin;
  if (!isiPendek && !sisaPendek) return potong;

  const kandidat = [...garisKandidat, batasBawah]
    .filter((y) => y > potong + 0.5 && y <= batasBawah + 0.5)
    .sort((a, b) => a - b);

  for (const y of kandidat) {
    if (y > batasAtas) break;
    if (!garisAman(atom, y)) continue;
    const isiBaru = y - posisiY;
    const sisaBaru = batasBawah - y;
    if (isiBaru < batasMin) continue;
    if (sisaBaru > 0.5 && sisaBaru < batasMin) continue;
    return y;
  }

  return potong;
}

function potongKanvas(kanvas, mulaiY, tinggi) {
  const potongan = document.createElement("canvas");
  potongan.width = kanvas.width;
  potongan.height = tinggi;
  const ctx = potongan.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, potongan.width, potongan.height);
  ctx.drawImage(kanvas, 0, mulaiY, kanvas.width, tinggi, 0, 0, potongan.width, tinggi);
  return potongan;
}

// Paksa kanvas ke rasio A4 landscape tanpa membuat gambar gepeng: kelebihan
// tinggi sedikit dipotong di tengah.
function kanvasRasioA4(kanvas) {
  const targetTinggi = Math.round(kanvas.width / A4_LANDSCAPE);
  if (Math.abs(kanvas.height - targetTinggi) <= 2) return kanvas;

  const hasil = document.createElement("canvas");
  hasil.width = kanvas.width;
  hasil.height = targetTinggi;
  const ctx = hasil.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, hasil.width, hasil.height);

  const potong = Math.min(kanvas.height, targetTinggi);
  const mulai = Math.max(0, Math.round((kanvas.height - potong) / 2));
  ctx.drawImage(kanvas, 0, mulai, kanvas.width, potong, 0, 0, hasil.width, potong);
  return hasil;
}

// Konten yang memang butuh kertas lebar: tabel, grid banyak kolom, chart,
// gambar lebar, atau area yang masih perlu di-scroll ke samping.
function adaKontenLebar(area) {
  const kotak = area.getBoundingClientRect();
  const ambang = Math.max(520, kotak.width * 0.62);

  for (const el of area.querySelectorAll("table")) {
    if (el.getBoundingClientRect().width >= ambang) return true;
    if (el.scrollWidth > el.clientWidth + 24) return true;
  }

  for (const el of area.querySelectorAll('[class*="grid-cols-"]')) {
    const kelas = String(el.className || "");
    if (!/grid-cols-(2|3|4|5|6|7|8|9|1[0-2])\b/.test(kelas)) continue;
    if (el.getBoundingClientRect().width >= ambang) return true;
  }

  // Time Schedule memakai min-width tetap (mis. min-w-[1000px]). Walaupun di
  // layar lebar isinya belum overflow, konten ini tetap butuh kertas lebar.
  for (const el of area.querySelectorAll('[class*="min-w-"], [style*="min-width"]')) {
    const minWidth = parseFloat(getComputedStyle(el).minWidth);
    if (Number.isFinite(minWidth) && minWidth >= Math.max(700, kotak.width * 0.72)) {
      return true;
    }
  }

  for (const el of area.querySelectorAll("canvas, svg, img")) {
    const r = el.getBoundingClientRect();
    if (r.width < 140 || r.height < 40) continue;
    if (r.width >= ambang && r.width / Math.max(1, r.height) >= 1.3) return true;
  }

  for (const el of area.querySelectorAll(
    '.overflow-x-auto, .overflow-auto, [class*="overflow-x-"], [class*="overflow-auto"]'
  )) {
    if (el.scrollWidth > el.clientWidth + 24) return true;
  }

  return false;
}

// Perkiraan jumlah kartu/blok isi. Dipakai untuk memilih portrait saat isinya
// berupa daftar kartu yang panjang, bukan tabel/grid lebar.
function jumlahKartu(area) {
  const unik = new Set();
  for (const el of area.querySelectorAll(".card, [class*='rounded'][class*='border']")) {
    const r = el.getBoundingClientRect();
    if (r.width < 160 || r.height < 52) continue;
    unik.add(el);
  }
  return unik.size;
}

/**
 * Tangkap elemen lalu simpan jadi PDF A4 multi-halaman.
 * Halaman kosong (putih) tidak pernah ditulis, jadi dokumen pendek tetap
 * satu halaman saja.
 *
 * @param {object} opsi
 * @param {HTMLElement} opsi.area      elemen yang mau diekspor
 * @param {string} opsi.namaFile       nama file .pdf
 * @param {string} opsi.judul          judul dokumen (metadata PDF)
 * @param {"auto"|"portrait"|"landscape"} opsi.orientasi
 * @returns {Promise<{halaman:number, orientasi:string}>}
 */
export async function eksporElemenKePdf({
  area,
  namaFile = "laporan.pdf",
  judul = "Laporan",
  orientasi = "auto",
} = {}) {
  if (!area) throw new Error("Area yang mau diekspor tidak ditemukan.");

  // Kalau area yang diminta berisi halaman slide (tampilan baca slide), yang
  // diekspor cukup slide-nya: satu slide satu halaman A4 landscape, tanpa
  // kartu judul ide ("Ide Baru") dan tanpa halaman yang terbelah.
  // Aturan ini berlaku untuk semua fitur, bukan cuma Dump Ideas: begitu area
  // export memuat halaman slide, yang masuk PDF hanya halaman slide A4
  // landscape. Kartu judul ("Ide Baru") dan tombol layar tidak ikut.
  const halamanSlide = Array.from(area.querySelectorAll('[data-halaman-slide="true"]')).filter(
    (el) =>
      el instanceof HTMLElement &&
      el.getClientRects().length > 0 &&
      el.getBoundingClientRect().height > 10
  );
  if (halamanSlide.length > 0) {
    return eksporSlideKePdf({ halaman: halamanSlide, namaFile, judul });
  }

  const { jsPDF } = await import("jspdf");

  const pulihkan = bukaPembatas(area);
  // Beri waktu browser menghitung ulang layout setelah pembatas dibuka.
  await jeda(120);

  let kanvas;
  let skala = 2;
  let atomCss = [];
  let lebarCss = 1;
  let tinggiCss = 1;
  let portrait = orientasi === "portrait";
  let lebarTersimpan = null;

  try {
    const ukur = () => {
      const kotak = area.getBoundingClientRect();
      lebarCss = Math.max(1, Math.ceil(area.scrollWidth || kotak.width));
      tinggiCss = Math.max(1, Math.ceil(area.scrollHeight || kotak.height));
      // Batas aman kanvas browser: perkecil skala kalau isinya sangat panjang.
      skala = tinggiCss > 12000 ? 1 : tinggiCss > 7000 ? 1.5 : 2;
    };

    ukur();

    // Orientasi mengikuti isi: tabel/grid lebar tetap landscape. Daftar kartu
    // yang panjang atau dokumen tinggi dibuat portrait supaya lebih banyak
    // isi masuk per halaman. Untuk portrait, konten dipersempit dulu supaya
    // hurufnya tetap kebaca di A4.
    if (orientasi === "auto") {
      const butuhLebar = adaKontenLebar(area);
      const kartu = jumlahKartu(area);
      const padat = tinggiCss / Math.max(1, lebarCss) >= 1.3;
      // Portrait kalau isinya memanjang ke bawah (daftar kartu/dokumen) dan
      // tidak ada tabel/grid/chart yang butuh lebar.
      portrait = !butuhLebar && (padat || kartu >= 6);
    }

    if (portrait && lebarCss > LEBAR_PORTRAIT) {
      const [nilaiAwal, prioritasAwal] = [
        area.style.getPropertyValue("width"),
        area.style.getPropertyPriority("width"),
      ];
      lebarTersimpan = [nilaiAwal, prioritasAwal];
      area.style.setProperty("width", `${LEBAR_PORTRAIT}px`, "important");
      await jeda(120);
      ukur();

      // Kalau setelah dipersempit masih ada tabel/grid/min-width yang butuh
      // lebar, batalkan portrait. Ini yang dulu bikin Time Schedule terlihat
      // sebagai potongan sempit di PDF.
      if (adaKontenLebar(area)) {
        if (nilaiAwal) area.style.setProperty("width", nilaiAwal, prioritasAwal);
        else area.style.removeProperty("width");
        lebarTersimpan = null;
        portrait = false;
        await jeda(80);
        ukur();
      }
    }

    // Dibaca SEBELUM pembatas ditutup, selagi ukurannya sama dengan yang
    // akan ditangkap html2canvas.
    atomCss = kumpulkanAtom(area);
    kanvas = await tangkapKanvas(area, { skala, lebar: lebarCss, tinggi: tinggiCss });
  } finally {
    if (lebarTersimpan) {
      const [nilai, prioritas] = lebarTersimpan;
      if (nilai) area.style.setProperty("width", nilai, prioritas);
      else area.style.removeProperty("width");
    }
    pulihkan();
  }

  if (!kanvas || kanvas.width < 2 || kanvas.height < 2) {
    throw new Error("Isi halaman kosong, tidak ada yang bisa diekspor.");
  }

  const lebarKanvas = kanvas.width;
  const faktorSkala = lebarKanvas / Math.max(1, lebarCss);

  // Portrait dipilih dari isi konten; landscape untuk tabel/grid lebar.
  const landscape = !portrait;

  const [lebarHalaman, tinggiHalaman] = landscape ? [297, 210] : [210, 297];
  const lebarPakai = lebarHalaman - MARGIN_MM * 2;
  const tinggiPakai = tinggiHalaman - MARGIN_MM * 2;

  const mmPerPiksel = lebarPakai / lebarKanvas;
  const tinggiHalamanPiksel = Math.floor(tinggiPakai / mmPerPiksel);

  const batas = batasIsi(kanvas);
  const konteks = kanvas.getContext("2d");

  // Kotak atom dipindah ke koordinat kanvas (piksel gambar). Kotak yang lebih
  // tinggi dari satu halaman dibuang supaya isinya masih bisa dipenggal.
  const atom = atomCss
    .map((a) => ({
      atas: a.atas * faktorSkala,
      bawah: a.bawah * faktorSkala,
      tinggi: a.tinggi * faktorSkala,
    }))
    .filter((a) => a.tinggi < tinggiHalamanPiksel * 0.98);
  const kandidat = [];
  for (const a of atom) {
    kandidat.push(a.atas, a.bawah);
  }
  kandidat.sort((a, b) => a - b);
  const garisKandidat = kandidat.filter(
    (v, i) => v > 4 && v < kanvas.height - 4 && (i === 0 || Math.abs(v - kandidat[i - 1]) > 0.5)
  );

  const potonganHalaman = [];
  let posisiY = batas.atas;
  let putaran = 0;

  while (posisiY < batas.bawah && potonganHalaman.length < MAKS_HALAMAN && putaran < MAKS_HALAMAN * 2) {
    putaran += 1;
    const target = Math.min(batas.bawah, posisiY + tinggiHalamanPiksel);
    let tinggiPotong = target - posisiY;

    if (target < batas.bawah) {
      // 1) Potong hanya di celah antar-kotak: kartu, kotak tanggal, tabel, dan
      //    tulisan tetap utuh, tidak tersobek jadi dua halaman.
      let potong = cariBatasAman(
        atom,
        garisKandidat,
        posisiY,
        target,
        Math.max(2, Math.round(faktorSkala * 4))
      );
      // 2) Kalau tidak ada celah sama sekali (mis. satu tabel raksasa), cari
      //    baris kosong di dalamnya supaya tulisan tidak terpotong separuh.
      if (potong == null && konteks) {
        const garis = cariGarisPotong(konteks, lebarKanvas, target, batas.bawah);
        if (garis > posisiY + 40) potong = garis;
      }
      // 3) Terakhir: potong tepat di batas halaman (tidak ada pilihan lain).
      if (potong == null || potong <= posisiY + 40) potong = target;
      // 4) Jangan biarkan halaman cuma berisi judul, dan jangan biarkan sisa
      //    isi menggantung kecil di halaman berikutnya.
      potong = pilihPotongAman({
        potong,
        posisiY,
        batasBawah: batas.bawah,
        tinggiHalaman: tinggiHalamanPiksel,
        garisKandidat,
        atom,
      });
      if (potong > batas.bawah) potong = batas.bawah;
      tinggiPotong = potong - posisiY;
    }

    const potongan = potongKanvas(kanvas, posisiY, tinggiPotong);
    // Halaman yang seluruhnya putih dibuang: inilah penyebab halaman kosong
    // di depan/belakang dokumen yang isinya sebenarnya cuma satu halaman.
    if (!halamanKosong(potongan)) {
      potonganHalaman.push({ kanvas: potongan, tinggiPotong });
    }

    posisiY += tinggiPotong;
  }

  if (potonganHalaman.length === 0) {
    throw new Error("Isi halaman kosong, tidak ada yang bisa diekspor.");
  }

  const dok = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  dok.setProperties({ title: judul, creator: "Self Management App" });

  const hanyaSatuHalaman = potonganHalaman.length === 1;
  potonganHalaman.forEach((h, i) => {
    if (i > 0) dok.addPage();
    // Halaman yang sedikit melewati tinggi kertas (demi menghindari halaman
    // judul kosong) diperkecil utuh, bukan dipotong lagi. Rasio gambarnya
    // tetap, jadi tidak gepeng.
    const tinggiAsli = h.tinggiPotong * mmPerPiksel;
    const muat = tinggiAsli > tinggiPakai ? tinggiPakai / tinggiAsli : 1;
    const lebarGambar = lebarPakai * muat;
    const tinggiGambar = tinggiAsli * muat;
    const posisiGambarX = MARGIN_MM + (lebarPakai - lebarGambar) / 2;
    // Dokumen satu halaman (mis. mindmap lebar) diletakkan di tengah supaya
    // tidak menumpuk di atas dengan sisa kertas kosong besar di bawah.
    const posisiGambarY =
      MARGIN_MM + (hanyaSatuHalaman ? Math.max(0, (tinggiPakai - tinggiGambar) / 2) : 0);
    dok.addImage(
      h.kanvas.toDataURL("image/jpeg", 0.95),
      "JPEG",
      posisiGambarX,
      posisiGambarY,
      lebarGambar,
      tinggiGambar,
      undefined,
      "FAST"
    );
  });

  dok.save(namaFile);
  return { halaman: potonganHalaman.length, orientasi: landscape ? "landscape" : "portrait" };
}

// Ganti font-size inline bersatuan cqw menjadi piksel (1 cqw = 1% lebar slide).
// Mengembalikan fungsi untuk mengembalikan nilai aslinya.
function ukuranHurufKePiksel(elemen, lebar) {
  const asli = [];
  for (const el of [elemen, ...elemen.querySelectorAll("*")]) {
    if (!(el instanceof HTMLElement)) continue;
    const nilai = el.style?.fontSize;
    if (!nilai || !nilai.endsWith("cqw")) continue;
    const angka = parseFloat(nilai);
    if (!Number.isFinite(angka)) continue;
    asli.push([el, nilai]);
    el.style.fontSize = `${(angka * lebar) / 100}px`;
  }
  return () => {
    asli.forEach(([el, nilai]) => {
      el.style.fontSize = nilai;
    });
  };
}

/**
 * Ekspor slide: satu slide = satu halaman A4 landscape penuh.
 * Ukuran halaman di PDF sama dengan pratinjau A4 landscape di website
 * (297 x 210 mm, tanpa margin) sehingga tidak ada bagian yang mengecil.
 *
 * @param {object} opsi
 * @param {HTMLElement[]} opsi.halaman  elemen slide berurutan
 * @param {string} opsi.namaFile
 * @param {string} opsi.judul
 * @returns {Promise<{halaman:number, orientasi:"landscape"}>}
 */
export async function eksporSlideKePdf({
  halaman = [],
  namaFile = "slide.pdf",
  judul = "Slide",
} = {}) {
  const daftar = (Array.isArray(halaman) ? halaman : []).filter(Boolean);
  if (daftar.length === 0) {
    throw new Error("Tidak ada slide yang bisa diekspor.");
  }

  const { jsPDF } = await import("jspdf");

  const wadah = daftar[0].parentElement;
  const pulihkan = wadah ? bukaPembatas(wadah, { tandaiArea: false }) : () => {};
  await jeda(120);
  // Tunggu font siap supaya ukuran huruf tidak bergeser saat ditangkap.
  try {
    await document.fonts?.ready;
  } catch {
    /* abaikan: font lokal sudah terpasang */
  }

  const dok = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  dok.setProperties({ title: judul, creator: "Self Management App" });

  let jumlah = 0;
  try {
    for (const elemen of daftar) {
      const kotak = elemen.getBoundingClientRect();
      const lebar = Math.max(1, Math.round(kotak.width));
      const tinggi = Math.max(1, Math.round(kotak.height));
      // Resolusi target ~2600 px lebar, jadi teks tetap tajam saat dicetak.
      const skala = Math.min(4, Math.max(2, Math.ceil((2600 / lebar) * 10) / 10));

      // Huruf slide memakai satuan cqw (persen lebar slide). Sebelum
      // ditangkap, ubah ke piksel supaya html2canvas tidak salah menghitung
      // ukuran huruf (ini penyebab teks tumpang tindih di PDF).
      const pulihkanHuruf = ukuranHurufKePiksel(elemen, lebar);
      let kanvas;
      try {
        kanvas = await tangkapKanvas(elemen, { skala, lebar, tinggi });
      } catch (err) {
        console.error("[export-pdf] slide gagal ditangkap", err);
        continue;
      } finally {
        pulihkanHuruf();
      }
      if (!kanvas || kanvas.width < 2 || kanvas.height < 2) continue;

      const gambar = kanvasRasioA4(kanvas);
      if (jumlah > 0) dok.addPage();
      dok.addImage(gambar.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 297, 210, undefined, "FAST");
      jumlah += 1;
    }
  } finally {
    pulihkan();
  }

  if (jumlah === 0) {
    throw new Error("Tidak ada slide yang bisa diekspor.");
  }

  dok.save(namaFile);
  return { halaman: jumlah, orientasi: "landscape" };
}
