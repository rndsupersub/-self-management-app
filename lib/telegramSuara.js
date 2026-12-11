// lib/telegramSuara.js
// Ubah voice note Telegram jadi teks, supaya kegiatan bisa ditandai selesai
// sambil jalan tanpa ngetik.
//
// Butuh layanan speech-to-text. Isi env:
//   STT_API_KEY  (wajib; OPENAI_API_KEY juga dibaca kalau STT_API_KEY kosong)
//   STT_API_URL  (opsional, default OpenAI /v1/audio/transcriptions)
//   STT_MODEL    (opsional, default whisper-1)
// Kalau kuncinya belum ada, bot menjawab dengan petunjuk dan foto+caption
// tetap bisa dipakai.

export function suaraSiap() {
  return Boolean(process.env.STT_API_KEY || process.env.OPENAI_API_KEY);
}

export function pesanSuaraBelumAktif() {
  return [
    "🎤 <b>Voice note belum aktif.</b>",
    "",
    "Fitur ini butuh kunci layanan pengubah suara ke teks (STT).",
    "Sementara itu, kirim <b>foto dengan caption</b>, contoh: <code>Selesai controlling produksi</code>.",
    "Atau ketik langsung: <code>selesai controlling</code>.",
  ].join("\n");
}

export async function transkripsiSuara(token, fileId) {
  if (!suaraSiap()) return { ok: false, reason: "stt_belum_aktif" };

  try {
    const infoRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { cache: "no-store" }
    );
    const info = await infoRes.json();
    if (!info.ok || !info.result?.file_path) {
      return { ok: false, reason: "file_telegram" };
    }

    const fileRes = await fetch(
      `https://api.telegram.org/file/bot${token}/${info.result.file_path}`,
      { cache: "no-store" }
    );
    if (!fileRes.ok) return { ok: false, reason: "unduh_gagal" };
    const buffer = Buffer.from(await fileRes.arrayBuffer());

    const url = process.env.STT_API_URL || "https://api.openai.com/v1/audio/transcriptions";
    const key = process.env.STT_API_KEY || process.env.OPENAI_API_KEY;
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: "audio/ogg" }), "voice.ogg");
    form.append("model", process.env.STT_MODEL || "whisper-1");
    form.append("language", "id");

    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    if (!res.ok) {
      console.error("[suara] STT menolak:", res.status, await res.text().catch(() => ""));
      return { ok: false, reason: "stt_gagal" };
    }
    const data = await res.json();
    const teks = String(data.text || "").trim();
    return teks ? { ok: true, teks } : { ok: false, reason: "kosong" };
  } catch (err) {
    console.error("[suara] Gagal transkripsi:", err.message);
    return { ok: false, reason: "error" };
  }
}
