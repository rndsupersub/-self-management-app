// app/api/telegram/daily/route.js
// Webhook bot Daily Reminder. Bot ini HANYA mengirim dan mengatur reminder
// jadwal harian (hafalan, olahraga, dll). Pencatatan data tetap di bot utama.
import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebaseAdmin";
import { verifyTelegramWebhook } from "@/lib/telegramSecurity";
import { getBotToken, linkBot, usernameBot, labelBrand } from "@/lib/telegramBots";
import { resolveUser, linkTelegramChat } from "@/lib/telegramUser";
import {
  sendTelegramMessageVia,
  sendTelegramWithButtonsVia,
  answerCallbackQueryVia,
  parseCommand,
  setBotCommands,
  aturMenuGrup,
} from "@/lib/telegramData";
import {
  REMINDER_CONFIG,
  buildStatusReminderText,
  buildStatusReminderButtons,
} from "@/lib/telegramReminder";
import { handleReminderCallback } from "@/lib/telegramReminderAksi";
import { buildJadwalHariIniText } from "@/lib/telegramJadwalHariIni";
import {
  buildTimeScheduleView,
  buildHasilCari,
  handleTimeScheduleCallback,
  prosesDraftTimeSchedule,
  prosesAksiCepat,
  mulaiTambahTimeSchedule,
} from "@/lib/telegramTimeSchedule";
import { suaraSiap, pesanSuaraBelumAktif, transkripsiSuara } from "@/lib/telegramSuara";
import {
  putuskanPesanGrup,
  idPengirim,
  namaPengirim,
  aktifkanGrup,
  usernameBotUntukMention,
} from "@/lib/telegramGrup";
import {
  jawabPertanyaan,
  sapaanGrup,
  bantuanGrup,
  belumPahamGrup,
  pesanPribadiDiGrup,
} from "@/lib/telegramTanyaJawab";

const COMMANDS = [
  { command: "start", description: "Mulai & status reminder" },
  { command: "jadwalhariini", description: "Time Schedule (bulanan s/d tahunan)" },
  { command: "tambahjadwal", description: "Isi Time Schedule baru" },
  { command: "cari", description: "Cari kegiatan di Time Schedule" },
  { command: "jadwalpribadi", description: "Jadwal harian pribadi" },
  { command: "reminder", description: "Status + atur reminder harian" },
  { command: "pause", description: "Matikan semua reminder harian" },
  { command: "resume", description: "Nyalakan semua reminder harian" },
  { command: "link", description: "Hubungkan akun dengan kode" },
  { command: "help", description: "Panduan singkat" },
];

function tombolBukaBotUtama() {
  const url = linkBot("self");
  const rows = [];
  if (url) rows.push([{ text: "🤖 Buka bot utama", url }]);
  return rows;
}

async function kirimBantuan(token, chatId, userData) {
  const username = usernameBot("daily") || "(bot daily)";
  const linked = userData
    ? "Status: <b>akun sudah terhubung</b>."
    : "Status: <b>belum terhubung</b>. Kirim <code>/link KODE</code> (kode dari web).";
  const text = [
    `<b>🔔 Daily Reminder</b>`,
    ``,
    `Bot ini khusus reminder jadwal harian: ${Object.values(REMINDER_CONFIG)
      .map((c) => c.label)
      .join(", ")}.`,
    ``,
    linked,
    ``,
    `<b>Command:</b>`,
    `/jadwalhariini — Time Schedule (pilih bulanan/triwulan/semester/tahunan)`,
    `/tambahjadwal — isi Time Schedule baru`,
    `/jadwalpribadi — jadwal harian pribadi`,
    `/reminder — status & ON/OFF reminder`,
    `/pause — matikan semua`,
    `/resume — nyalakan semua`,
    `/link KODE — hubungkan akun`,
    ``,
    `<i>Tidak perlu link ulang kalau bot utama sudah terhubung.</i>`,
    `<i>Bot: @${username}</i>`,
  ].join("\n");
  await sendTelegramWithButtonsVia(token, chatId, text, tombolBukaBotUtama());
}

export async function POST(req) {
  const token = getBotToken("daily");
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "TELEGRAM_DAILY_BOT_TOKEN belum diset" },
      { status: 503 }
    );
  }
  if (!verifyTelegramWebhook(req, token)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const update = await req.json();
    const message = update.message || update.callback_query?.message;
    if (!message) return NextResponse.json({ ok: true });

    const chatId = message.chat.id;
    const firestore = getDb();
    // Di grup, user dicari dari ID pengirim. Reminder tetap ke chat pribadi.
    const pengirim = idPengirim(update);
    const keputusan = await putuskanPesanGrup({ firestore, update, role: "daily", chatId });
    if (keputusan.grup && !keputusan.balas) return NextResponse.json({ ok: true });

    // Menu "/" di grup: tampilkan nama bot ini, bukan perintah chat pribadi.
    if (keputusan.grup) {
      await aturMenuGrup(token, await usernameBotUntukMention("daily"), labelBrand("daily"));
    }

    const user = await resolveUser(firestore, keputusan.grup ? pengirim : chatId);
    const userData = user ? { ...user.data, _uid: user.uid } : null;

    if (update.callback_query) {
      await answerCallbackQueryVia(token, update.callback_query.id);
      if (!userData) {
        await sendTelegramMessageVia(token, chatId, "⚠️ Belum di-link. Kirim /link KODE dari web.");
        return NextResponse.json({ ok: true });
      }
      const ditanganiJadwal = await handleTimeScheduleCallback({
        token,
        firestore,
        chatId,
        messageId: message.message_id,
        data: update.callback_query.data || "",
        userData,
        role: "daily",
      });
      if (ditanganiJadwal) return NextResponse.json({ ok: true });

      await handleReminderCallback({
        token,
        firestore,
        chatId,
        messageId: message.message_id,
        data: update.callback_query.data || "",
        userData,
      });
      return NextResponse.json({ ok: true });
    }

    const text = keputusan.teks || "";
    const parsed = parseCommand(text);
    const command = parsed?.command || "";
    const payload = parsed?.payload || "";

    // Dipanggil tanpa pertanyaan: sapa dulu, lalu buka sesi 30 menit.
    if (keputusan.grup && !command && !String(text).trim()) {
      await aktifkanGrup(firestore, chatId, {
        role: "daily",
        namaGrup: message.chat?.title || "",
        uid: userData?._uid || "",
      });
      await sendTelegramMessageVia(token, chatId, sapaanGrup("daily", namaPengirim(update)));
      return NextResponse.json({ ok: true });
    }

    if (command === "start" || command === "help") {
      if (keputusan.grup && !payload) {
        const username = await usernameBotUntukMention("daily");
        await aktifkanGrup(firestore, chatId, {
          role: "daily",
          namaGrup: message.chat?.title || "",
          uid: userData?._uid || "",
        });
        await sendTelegramMessageVia(token, chatId, bantuanGrup("daily", username));
        return NextResponse.json({ ok: true });
      }
      await setBotCommands(COMMANDS, token);
      if (payload) {
        const hasil = await linkTelegramChat(
          firestore,
          keputusan.grup ? pengirim : chatId,
          payload,
          message.from || message.chat
        );
        if (hasil.status === "ok") {
          await sendTelegramMessageVia(token, chatId, "✅ <b>Berhasil di-link!</b> Semua bot langsung aktif.");
          const userBaru = await resolveUser(firestore, keputusan.grup ? pengirim : chatId);
          const dataBaru = userBaru ? { ...userBaru.data, _uid: userBaru.uid } : null;
          await kirimBantuan(token, chatId, dataBaru);
        } else if (hasil.status === "expired") {
          await sendTelegramMessageVia(token, chatId, "⌛ Kode udah kedaluwarsa. Generate kode baru di web.");
        } else {
          await sendTelegramMessageVia(token, chatId, "❌ Kode nggak valid atau udah kepake.");
        }
        return NextResponse.json({ ok: true });
      }
      await kirimBantuan(token, chatId, userData);
      return NextResponse.json({ ok: true });
    }

    if (command === "link") {
      if (!payload) {
        await sendTelegramMessageVia(token, chatId, "⚠️ Format: <code>/link KODE</code>");
        return NextResponse.json({ ok: true });
      }
      // Di grup tetap simpan ID pribadi pengirim, bukan ID grup.
      const hasil = await linkTelegramChat(
        firestore,
        keputusan.grup ? pengirim : chatId,
        payload,
        message.from || message.chat
      );
      if (hasil.status === "ok") {
        await sendTelegramMessageVia(token, chatId, "✅ <b>Berhasil di-link!</b>");
      } else if (hasil.status === "expired") {
        await sendTelegramMessageVia(token, chatId, "⌛ Kode udah kedaluwarsa.");
      } else {
        await sendTelegramMessageVia(token, chatId, "❌ Kode nggak valid atau udah kepake.");
      }
      return NextResponse.json({ ok: true });
    }

    if (!userData) {
      await sendTelegramMessageVia(
        token,
        chatId,
        "⚠️ Belum di-link.\n\nBuka web → Telegram → Generate Pairing Code, lalu kirim <code>/link KODE</code> ke bot ini."
      );
      return NextResponse.json({ ok: true });
    }

    // Foto dengan caption atau voice note: "selesai controlling" / "hapus rapat".
    const foto = update.message?.photo;
    const suara = update.message?.voice || update.message?.audio;
    if (foto || suara) {
      let isiAksi = String(update.message?.caption || "").trim();
      if (!isiAksi && suara) {
        if (!suaraSiap()) {
          await sendTelegramMessageVia(token, chatId, pesanSuaraBelumAktif());
          return NextResponse.json({ ok: true });
        }
        const transkrip = await transkripsiSuara(token, suara.file_id);
        if (!transkrip.ok) {
          await sendTelegramMessageVia(
            token,
            chatId,
            "⚠️ Suaranya belum bisa dibaca. Coba kirim foto dengan caption, atau ketik langsung: <code>selesai controlling</code>."
          );
          return NextResponse.json({ ok: true });
        }
        isiAksi = transkrip.teks;
      }
      if (!isiAksi) {
        await sendTelegramMessageVia(
          token,
          chatId,
          "📷 Kirim foto dengan caption, contoh: <code>Selesai controlling produksi</code> atau <code>Hapus rapat vendor</code>."
        );
        return NextResponse.json({ ok: true });
      }
      const ditangani = await prosesAksiCepat({
        token,
        firestore,
        chatId,
        userData,
        role: "daily",
        teks: isiAksi,
      });
      if (!ditangani) {
        await sendTelegramMessageVia(
          token,
          chatId,
          "⚠️ Caption belum kebaca. Contoh: <code>Selesai controlling produksi</code> atau <code>Hapus rapat vendor</code>."
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (await prosesDraftTimeSchedule({ token, firestore, chatId, text, userData, role: "daily" })) {
      return NextResponse.json({ ok: true });
    }

    if (command === "cari") {
      await sendTelegramMessageVia(token, chatId, buildHasilCari(userData, "daily", payload));
      return NextResponse.json({ ok: true });
    }

    if (command === "jadwalhariini" || command === "jadwal") {
      const view = buildTimeScheduleView(userData, "daily", "bulanan");
      await sendTelegramWithButtonsVia(token, chatId, view.text, view.buttons);
      return NextResponse.json({ ok: true });
    }

    if (command === "tambahjadwal") {
      await mulaiTambahTimeSchedule({
        token,
        firestore,
        chatId,
        userData,
        role: "daily",
      });
      return NextResponse.json({ ok: true });
    }

    if (command === "jadwalpribadi") {
      // Data pribadi hanya untuk chat pribadi, bukan di depan anggota grup.
      await sendTelegramMessageVia(
        token,
        chatId,
        keputusan.grup ? pesanPribadiDiGrup() : buildJadwalHariIniText(userData)
      );
      return NextResponse.json({ ok: true });
    }

    if (command === "reminder") {
      await sendTelegramWithButtonsVia(
        token,
        chatId,
        buildStatusReminderText(userData.reminderSettings || {}, userData),
        buildStatusReminderButtons(userData.reminderSettings || {}, userData)
      );
      return NextResponse.json({ ok: true });
    }

    if (command === "pause" || command === "resume") {
      const aktif = command === "resume";
      const settings = { ...(userData.reminderSettings || {}) };
      Object.keys(REMINDER_CONFIG).forEach((menuId) => {
        settings[menuId] = { ...(settings[menuId] || {}), enabled: aktif };
      });
      await firestore.collection("users").doc(userData._uid).set(
        { reminderSettings: settings },
        { merge: true }
      );
      await sendTelegramMessageVia(
        token,
        chatId,
        aktif
          ? "▶️ <b>Semua reminder harian dinyalakan.</b>"
          : "⏸️ <b>Semua reminder harian dimatikan.</b>"
      );
      return NextResponse.json({ ok: true });
    }

    // Teks bebas: tanya-jawab dulu (jadwal hari ini, terlewat, berapa hari
    // lagi, PIC, vendor), lalu pencarian biasa kalau tidak dikenali.
    if (!command && String(text || "").trim()) {
      const jawab = jawabPertanyaan({
        userData,
        role: "daily",
        teks: text,
        nama: namaPengirim(update),
      });
      if (jawab) {
        await sendTelegramMessageVia(token, chatId, jawab.text);
        if (keputusan.grup) {
          await aktifkanGrup(firestore, chatId, {
            role: "daily",
            namaGrup: message.chat?.title || "",
            uid: userData._uid,
          });
        }
        return NextResponse.json({ ok: true });
      }
      if (keputusan.grup) {
        await sendTelegramMessageVia(token, chatId, belumPahamGrup("daily"));
        return NextResponse.json({ ok: true });
      }
      await sendTelegramMessageVia(token, chatId, buildHasilCari(userData, "daily", text));
      return NextResponse.json({ ok: true });
    }

    // Dipanggil dengan nama bot sendiri (mis. /dailyreminderbot): sapa,
    // tunjukkan contoh pertanyaan, lalu buka sesi 30 menit.
    if (keputusan.grup && command) {
      const sendiri = await usernameBotUntukMention("daily");
      if (sendiri && command.toLowerCase() === sendiri) {
        await aktifkanGrup(firestore, chatId, {
          role: "daily",
          namaGrup: message.chat?.title || "",
          uid: userData._uid,
        });
        await sendTelegramMessageVia(token, chatId, sapaanGrup("daily", namaPengirim(update)));
        return NextResponse.json({ ok: true });
      }
    }

    // Di grup, perintah yang tidak dikenal tetap dijawab dengan panduan grup,
    // lalu sesi 30 menit dibuka.
    if (keputusan.grup) {
      await aktifkanGrup(firestore, chatId, {
        role: "daily",
        namaGrup: message.chat?.title || "",
        uid: userData._uid,
      });
      const username = await usernameBotUntukMention("daily");
      await sendTelegramMessageVia(token, chatId, bantuanGrup("daily", username));
      return NextResponse.json({ ok: true });
    }

    await sendTelegramMessageVia(token, chatId, "🔔 Ketik /help buat lihat command yang tersedia.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[telegram daily] Fatal error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: "Webhook Daily Reminder aktif.",
    tokenDiset: !!getBotToken("daily"),
    bot: usernameBot("daily") || null,
  });
}
