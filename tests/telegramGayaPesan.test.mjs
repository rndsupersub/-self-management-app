// tests/telegramGayaPesan.test.mjs
// Tes aturan gaya pesan semua bot: tanpa emoji hiasan, teks dan tombol tetap
// sampai ke Telegram dalam keadaan rapi. Data tidak diubah.
import test from "node:test";
import assert from "node:assert/strict";

import {
  answerCallbackQueryVia,
  editTelegramMessageVia,
  rapikanGayaPesan,
  rapikanTombolTelegram,
  sendTelegramMessageVia,
  sendTelegramWithButtonsVia,
  setBotCommands,
} from "../lib/telegramData.js";

test("semua emoji dihapus, teks dan baris tetap utuh", () => {
  const hasil = rapikanGayaPesan(
    "✅ Sudah dibayar\n🏦 Rekening: BCA · 123\n\n📅 31 Des 2026\n• ✅ lunas"
  );
  assert.equal(hasil, "Sudah dibayar\nRekening: BCA · 123\n\n31 Des 2026\n• lunas");
  assert.equal(rapikanGayaPesan("↩️ Batal"), "Batal");
  assert.equal(rapikanGayaPesan("⏸️ Pause Semua"), "Pause Semua");
  assert.equal(rapikanGayaPesan("  🗓️ Mulai 10.00"), "Mulai 10.00");
  assert.equal(rapikanGayaPesan("Tidak ada perubahan."), "Tidak ada perubahan.");
});

test("label tombol dibersihkan tanpa mengubah callback_data", () => {
  const tombol = [[
    { text: "✅ Ya, hapus", callback_data: "hapus|1" },
    { text: "⬅️ Kembali", callback_data: "kembali" },
  ]];
  assert.deepEqual(rapikanTombolTelegram(tombol), [[
    { text: "Ya, hapus", callback_data: "hapus|1" },
    { text: "Kembali", callback_data: "kembali" },
  ]]);
});

test("semua fungsi kirim menerapkan gaya pesan ke teks, tombol, edit, dan callback", async () => {
  const asli = globalThis.fetch;
  const panggilan = [];
  globalThis.fetch = async (url, opsi) => {
    panggilan.push({ url: String(url), body: opsi?.body ? JSON.parse(opsi.body) : null });
    return { json: async () => ({ ok: true }) };
  };
  try {
    await sendTelegramMessageVia("token", "chat", "✅ <b>Selesai</b> 🏃");
    await sendTelegramWithButtonsVia("token", "chat", "📋 Menu", [[{ text: "✅ Ya", callback_data: "ya" }]]);
    await answerCallbackQueryVia("token", "cb-1", "✅ tersimpan");
    await editTelegramMessageVia("token", "chat", 10, "⏳ Tunggu", [[{ text: "📅 Hari Ini", callback_data: "hari" }]]);
    await setBotCommands([{ command: "cek", description: "🔍 Cek data" }], "token");

    assert.equal(panggilan[0].body.text, "<b>Selesai</b>");
    assert.equal(panggilan[1].body.text, "Menu");
    assert.equal(panggilan[1].body.reply_markup.inline_keyboard[0][0].text, "Ya");
    assert.equal(panggilan[1].body.reply_markup.inline_keyboard[0][0].callback_data, "ya");
    assert.equal(panggilan[2].body.text, "tersimpan");
    assert.equal(panggilan[3].body.text, "Tunggu");
    assert.equal(panggilan[3].body.reply_markup.inline_keyboard[0][0].text, "Hari Ini");
    assert.equal(panggilan[4].body.commands[0].description, "Cek data");
  } finally {
    globalThis.fetch = asli;
  }
});
