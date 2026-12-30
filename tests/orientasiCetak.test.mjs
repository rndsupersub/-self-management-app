// tests/orientasiCetak.test.mjs
// Aturan orientasi PDF: potret tidak boleh dipakai untuk konten yang butuh lebar.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  normalisasiPilihanOrientasi,
  tentukanOrientasiCetak,
} from "../lib/orientasiCetak.js";

const akar = new URL("../", import.meta.url);
const baca = (path) => readFileSync(new URL(path, akar), "utf8");

test("otomatis memilih lanskap hanya bila konten butuh lebar", () => {
  assert.equal(tentukanOrientasiCetak({ pilihan: "otomatis", butuhLebar: false }).orientasi, "potret");
  assert.equal(tentukanOrientasiCetak({ pilihan: "otomatis", butuhLebar: true }).orientasi, "lanskap");
});

test("pilihan manual yang aman dihormati", () => {
  assert.equal(tentukanOrientasiCetak({ pilihan: "lanskap", butuhLebar: false }).orientasi, "lanskap");
  assert.equal(tentukanOrientasiCetak({ pilihan: "potret", butuhLebar: false }).orientasi, "potret");
});

test("potret ditolak untuk konten lebar supaya tidak terpotong", () => {
  const hasil = tentukanOrientasiCetak({ pilihan: "potret", butuhLebar: true });
  assert.equal(hasil.ok, false);
  assert.equal(hasil.orientasi, "potret");
  assert.match(hasil.pesan, /lebih lebar dari A4 potret/);
  assert.match(hasil.pesan, /tidak terpotong/);
});

test("nilai orientasi yang tidak dikenal kembali ke otomatis", () => {
  assert.equal(normalisasiPilihanOrientasi("ngawur"), "otomatis");
  assert.equal(normalisasiPilihanOrientasi(undefined), "otomatis");
  assert.equal(normalisasiPilihanOrientasi("lanskap"), "lanskap");
});

test("semua area ekspor memiliki penanda orientasi yang sama", () => {
  const css = baca("app/print.css");
  assert.match(css, /body\.cetak-landscape \[data-cetak-area="true"\]/);
  const fileTarget = [
    "app/(dashboard)/layout.js",
    "app/(dashboard)/dashboard/bisnis/page.js",
    "app/(dashboard)/dashboard/bisnis/[brandId]/page.js",
    "app/(dashboard)/dashboard/keuangan/page.js",
    "app/(dashboard)/dashboard/pekerjaan/[ptId]/[brandId]/page.js",
    "app/(dashboard)/dashboard/pekerjaan/[ptId]/[brandId]/[...slug]/page.js",
    "app/(dashboard)/dashboard/portofolio/page.js",
    "app/(dashboard)/dashboard/youtube/page.js",
    "app/(dashboard)/dashboard/youtube/[id]/page.js",
    "components/BukuProyek.js",
    "components/ViewerBrandWorkspace.js",
  ];
  for (const file of fileTarget) {
    assert.match(baca(file), /data-cetak-area="true"/, `${file} belum punya penanda area cetak`);
  }
});

test("Time Schedule punya penanda butuh lanskap dan tetap tampil saat dicetak", () => {
  const kalender = baca("components/KalenderPekerjaan.js");
  assert.match(kalender, /data-butuh-lanskap="true"/);
  assert.match(kalender, /data-cetak-timeschedule="true"/);
  const css = baca("app/print.css");
  assert.match(css, /\[data-cetak-timeschedule="true"\]\s*\{[\s\S]*?display:\s*block !important/);
  assert.match(css, /\[data-butuh-lanskap="true"\]\s*\{[\s\S]*?min-width:\s*1000px !important/);
});

test("menu orientasi memakai portal fixed supaya tidak terpotong wadah ber-overflow-hidden", () => {
  const komponen = baca("components/ExportPDFButton.js");
  assert.match(komponen, /createPortal\(/);
  assert.match(komponen, /document\.body/);
  assert.match(komponen, /fixed z-\[100\]/);
  assert.doesNotMatch(komponen, /absolute right-0 top-full/);
});
