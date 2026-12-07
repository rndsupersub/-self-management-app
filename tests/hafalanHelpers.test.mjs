// tests/hafalanHelpers.test.mjs
// Tes helper alur hafalan (dipakai bot Telegram dan halaman web).
// Jalankan:
//   node --experimental-default-type=module --test tests/hafalanHelpers.test.mjs
// Tidak menyentuh data, repo, atau jaringan.

import test from "node:test";
import assert from "node:assert/strict";

import {
  pilihBagianBerurutan,
  labelRentangBagian,
  formatDurasiVoiceNote,
  getJuzListDari,
  getSuratListDari,
  getSegmenSelesai,
  getBagianIdsEntri,
  getJuzList,
} from "../lib/hafalanData.js";

const JUZ1 = "juz_1";

test("urutan bagian sama dengan daftar yang dipakai web", () => {
  const semua = getSuratListDari(undefined, JUZ1);
  const hasil = pilihBagianBerurutan(undefined, {
    juzId: JUZ1,
    mulaiSuratId: semua[1].id,
    jumlah: 3,
  });

  assert.equal(hasil.ok, true);
  assert.deepEqual(hasil.ids, semua.slice(1, 4).map((s) => s.id));
  assert.equal(hasil.jumlahBagian, 3);
  assert.equal(hasil.dipotong, false);
});

test("jumlah bagian berhenti di akhir Juz, tidak menyeberang", () => {
  const semua = getSuratListDari(undefined, JUZ1);
  const terakhir = semua[semua.length - 1];
  const hasil = pilihBagianBerurutan(undefined, {
    juzId: JUZ1,
    mulaiSuratId: terakhir.id,
    jumlah: 10,
  });

  assert.equal(hasil.ok, true);
  assert.deepEqual(hasil.ids, [terakhir.id]);
  assert.equal(hasil.dipotong, true);
});

test("jumlah kosong atau tidak valid dianggap 1 bagian", () => {
  const semua = getSuratListDari(undefined, JUZ1);
  for (const nilai of [undefined, 0, -3, "abc", null]) {
    const hasil = pilihBagianBerurutan(undefined, {
      juzId: JUZ1,
      mulaiSuratId: semua[0].id,
      jumlah: nilai,
    });
    assert.equal(hasil.ok, true);
    assert.equal(hasil.ids.length, 1);
  }
});

test("bagian awal di luar Juz ditolak dengan pesan jelas", () => {
  const hasil = pilihBagianBerurutan(undefined, {
    juzId: JUZ1,
    mulaiSuratId: "juz30_annaba",
    jumlah: 1,
  });
  assert.equal(hasil.ok, false);
  assert.match(hasil.error, /nggak ketemu/i);
  assert.equal(hasil.ids.length, 0);
});

test("label rentang untuk konfirmasi bot", () => {
  const semua = getSuratListDari(undefined, JUZ1);
  const satu = labelRentangBagian(undefined, [semua[0].id]);
  assert.match(satu, /1 bagian/);

  const tiga = labelRentangBagian(undefined, semua.slice(1, 4).map((s) => s.id));
  assert.ok(tiga.includes(semua[1].label));
  assert.ok(tiga.includes(semua[3].label));
  assert.ok(tiga.includes("3 bagian"));
});

test("daftar Juz memakai data user kalau ada, fallback ke default", () => {
  assert.equal(getJuzListDari(undefined).length, getJuzList().length);
  assert.equal(getJuzListDari([]).length, getJuzList().length);

  const kustom = [
    {
      id: "hafalan",
      label: "Hafalan",
      children: [{ id: "juz_x", label: "Juz X", children: [{ id: "x1", label: "Uji 1", type: "leaf" }] }],
    },
  ];
  const daftar = getJuzListDari(kustom);
  assert.equal(daftar.length, 1);
  assert.equal(daftar[0].id, "juz_x");
  assert.deepEqual(getSuratListDari(kustom, "juz_x").map((s) => s.id), ["x1"]);
});

test("durasi voice note ditulis sama di bot dan web", () => {
  assert.equal(formatDurasiVoiceNote(65), "1:05");
  assert.equal(formatDurasiVoiceNote(0), "0:00");
  assert.equal(formatDurasiVoiceNote(5.6), "0:06");
  assert.equal(formatDurasiVoiceNote(undefined), "0:00");
});

test("hafalan dari bot langsung terbaca sebagai selesai di web", () => {
  // Bentuk entri persis seperti yang ditulis route.js untuk menu hafalan.
  const semua = getSuratListDari(undefined, JUZ1);
  const pilihan = pilihBagianBerurutan(undefined, {
    juzId: JUZ1,
    mulaiSuratId: semua[0].id,
    jumlah: 2,
  });
  const entri = {
    juzId: JUZ1,
    bagianIds: pilihan.ids,
    jumlahBagian: pilihan.ids.length,
    mulaiSuratId: pilihan.ids[0],
    selesaiSuratId: pilihan.ids[pilihan.ids.length - 1],
    sudah: true,
    updatedAt: "2026-12-06T00:00:00.000Z",
  };

  assert.deepEqual(getBagianIdsEntri(entri), pilihan.ids);
  const selesai = getSegmenSelesai({ "2026-12-06": entri });
  pilihan.ids.forEach((id) => assert.equal(selesai.has(id), true));
});

test("tombol web 'Batalkan Status Hafal' tetap menang atas data bot", () => {
  const semua = getSuratListDari(undefined, JUZ1);
  const id = semua[0].id;
  const membaca = { "2026-12-06": { bagianIds: [id], sudah: true } };
  const selesai = getSegmenSelesai(membaca, { [id]: false });
  assert.equal(selesai.has(id), false);
});
