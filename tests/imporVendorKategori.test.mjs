import test from "node:test";
import assert from "node:assert/strict";
import { buatItemImpor } from "../lib/imporData.js";

test("impor vendor: kategori dikenali dipakai apa adanya", () => {
  const item = buatItemImpor("vendor", { nama: "CV Contoh", kategori: "Bahan Baku" }, {});
  assert.ok(item);
  assert.equal(item.kategoriId, "bahan_baku");
});

test("impor vendor: kategori kosong atau tak dikenali tidak diisi Lainnya diam-diam", () => {
  assert.equal(buatItemImpor("vendor", { nama: "CV Contoh", kategori: "" }, {}), null);
  assert.equal(buatItemImpor("vendor", { nama: "CV Contoh", kategori: "Entah" }, {}), null);
});

test("impor vendor: Lainnya hanya dipakai kalau memang dipilih", () => {
  const item = buatItemImpor("vendor", { nama: "CV Contoh", kategori: "Lainnya" }, {});
  assert.ok(item);
  assert.equal(item.kategoriId, "lainnya");
});
