// app/api/telegram/proyek/[brand]/route.js
// Webhook bot reminder proyek per brand: /api/telegram/proyek/supersub dan
// /api/telegram/proyek/velqo. Tiap bot hanya mengirim reminder brand-nya.
import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebaseAdmin";
import { verifyTelegramWebhook } from "@/lib/telegramSecurity";
import { getBotToken, linkBot, usernameBot, ROLE_BOT_PROYEK, labelBrand } from "@/lib/telegramBots";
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
  cariReminderProyek,
  buildStatusProyekBrand,
} from "@/lib/telegramReminderProyek";
import { handleProyekCallback, settingsProyek } from "@/lib/telegramProyekAksi";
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
} from "@/lib/telegramTanyaJawab";

function commandsBrand(brandLabel) {
  return [
    { command: "start", description: `Reminder proyek ${brandLabel}` },
    { command: "jadwalhariini", description: `Time Schedule ${brandLabel}` },
    { command: "cari", description: "Cari kegiatan" },
    { command: "tambahjadwal", description: "Isi Time Schedule baru" },
    { command: "reminder", description: `Status reminder ${brandLabel}` },
    { command: "pause", description: "Matikan reminder proyek" },
    { command: "resume", description: "Nyalakan reminder proyek" },
    { command: "link", description: "Hubungkan akun dengan kode" },
    { command: "help", description: "Panduan singkat" },
  ];
}

function tombolNavigasi() {
  const rows = [];
  const utama = linkBot("self");
  if (utama) rows.push([{ text: "🤖 Buka bot utama", url: utama }]);
  const channel = String(process.env.TELEGRAM_CHANNEL_URL || "").trim();
  if (channel) rows.push([{ text: "📣 Buka channel", url: channel }]);
  return rows;
}

function tampilanStatus(userData, role) {
  return buildStatusProyekBrand(settingsProyek(userData), cariReminderProyek(userData), role);
}

async function kirimBantuan(token, chatId, role, userData) {
  const label = labelBrand(role);
  const username = usernameBot(role) || "(bot proyek)";
  const linked = userData
    ? "Status: <b>akun sudah terhubung</b>."
    : "Status: <b>belum terhubung</b>. Kirim <code>/link KODE</code> (kode dari web).";
  const text = [
    `<b>📋 Reminder Proyek ${label}</b>`,
    ``,
    `Bot ini hanya mengirim reminder deadline dan vendor brand <b>${label}</b>.`,
    ``,
    linked,
    ``,
    `<b>Command:</b>`,
    `/jadwalhariini — Time Schedule ${label} (bulanan/triwulan/semester/tahunan)`,
    `/tambahjadwal — isi Time Schedule baru`,
    `/reminder — status & ON/OFF`,
    `/pause — matikan reminder proyek`,
    `/resume — nyalakan reminder proyek`,
    `/link KODE — hubungkan akun`,
    ``,
    `<i>Bot: @${username}</i>`,
  ].join("\n");
  await sendTelegramWithButtonsVia(token, chatId, text, tombolNavigasi());
}

export async function POST(req, { params }) {
  const { brand } = await params;
  const role = String(brand || "").toLowerCase();
  if (!ROLE_BOT_PROYEK.includes(role)) {
    return NextResponse.json({ ok: false, error: "Brand bot tidak dikenal" }, { status: 404 });
  }

  const token = getBotToken(role);
  if (!token) {
    return NextResponse.json(
      { ok: false, error: `Token bot ${role} belum diset` },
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
    const keputusan = await putuskanPesanGrup({ firestore, update, role, chatId });
    if (keputusan.grup && !keputusan.balas) return NextResponse.json({ ok: true });

    // Menu "/" di grup: tampilkan nama bot ini, bukan perintah chat pribadi.
    if (keputusan.grup) {
      await aturMenuGrup(token, await usernameBotUntukMention(role), labelBrand(role));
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
        role,
      });
      if (ditanganiJadwal) return NextResponse.json({ ok: true });

      await handleProyekCallback({
        token,
        firestore,
        chatId,
        messageId: message.message_id,
        data: update.callback_query.data || "",
        userData,
        role,
      });
      return NextResponse.json({ ok: true });
    }

    // Teks bebas boleh masuk: wizard time schedule dan pencarian pakai teks.
    const teksMasuk = keputusan.teks || "";
    const parsed = parseCommand(teksMasuk);
    const { command = "", payload = "" } = parsed || {};

    // Dipanggil tanpa pertanyaan: sapa dulu, lalu buka sesi 30 menit.
    if (keputusan.grup && !command && !String(teksMasuk).trim()) {
      await aktifkanGrup(firestore, chatId, {
        role,
        namaGrup: message.chat?.title || "",
        uid: userData?._uid || "",
      });
      await sendTelegramMessageVia(token, chatId, sapaanGrup(role, namaPengirim(update)));
      return NextResponse.json({ ok: true });
    }

    if (command === "start" || command === "help") {
      if (keputusan.grup && !payload) {
        const username = await usernameBotUntukMention(role);
        await aktifkanGrup(firestore, chatId, {
          namaGrup: message.chat?.title || "",
          uid: userData?._uid || "",
        });
        await sendTelegramMessageVia(token, chatId, bantuanGrup(role, username));
        return NextResponse.json({ ok: true });
      }
      await setBotCommands(commandsBrand(labelBrand(role)), token);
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
          await kirimBantuan(token, chatId, role, dataBaru);
        } else if (hasil.status === "expired") {
          await sendTelegramMessageVia(token, chatId, "⌛ Kode udah kedaluwarsa. Generate kode baru di web.");
        } else {
          await sendTelegramMessageVia(token, chatId, "❌ Kode nggak valid atau udah kepake.");
        }
        return NextResponse.json({ ok: true });
      }
      await kirimBantuan(token, chatId, role, userData);
      return NextResponse.json({ ok: true });
    }

    if (command === "link") {
      if (!payload) {
        await sendTelegramMessageVia(token, chatId, "⚠️ Format: <code>/link KODE</code>");
        return NextResponse.json({ ok: true });
      }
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
      const ditangani = await prosesAksiCepat({ token, firestore, chatId, userData, role, teks: isiAksi });
      if (!ditangani) {
        await sendTelegramMessageVia(
          token,
          chatId,
          "⚠️ Caption belum kebaca. Contoh: <code>Selesai controlling produksi</code> atau <code>Hapus rapat vendor</code>."
        );
      }
      return NextResponse.json({ ok: true });
    }

    const teksBersih = keputusan.teks || "";
    if (await prosesDraftTimeSchedule({ token, firestore, chatId, text: teksBersih, userData, role })) {
      return NextResponse.json({ ok: true });
    }

    if (command === "cari") {
      await sendTelegramMessageVia(token, chatId, buildHasilCari(userData, role, payload));
      return NextResponse.json({ ok: true });
    }

    if (command === "jadwalhariini" || command === "jadwal") {
      const view = buildTimeScheduleView(userData, role, "bulanan");
      await sendTelegramWithButtonsVia(token, chatId, view.text, view.buttons);
      return NextResponse.json({ ok: true });
    }

    if (command === "tambahjadwal") {
      await mulaiTambahTimeSchedule({ token, firestore, chatId, userData, role });
      return NextResponse.json({ ok: true });
    }

    if (command === "reminder" || command === "status") {
      const { text, buttons } = tampilanStatus(userData, role);
      await sendTelegramWithButtonsVia(token, chatId, text, buttons);
      return NextResponse.json({ ok: true });
    }

    if (command === "pause" || command === "resume") {
      const aktif = command === "resume";
      await firestore.collection("users").doc(userData._uid).set(
        { reminderProyekSettings: { ...settingsProyek(userData), enabled: aktif } },
        { merge: true }
      );
      await sendTelegramMessageVia(
        token,
        chatId,
        aktif
          ? "▶️ <b>Reminder proyek dinyalakan.</b>"
          : "⏸️ <b>Reminder proyek dimatikan.</b>"
      );
      return NextResponse.json({ ok: true });
    }

    if (!command && String(teksMasuk || "").trim()) {
      const jawab = jawabPertanyaan({
        userData,
        role,
        teks: teksMasuk,
        nama: namaPengirim(update),
      });
      if (jawab) {
        await sendTelegramMessageVia(token, chatId, jawab.text);
        if (keputusan.grup) {
          await aktifkanGrup(firestore, chatId, {
            role,
            namaGrup: message.chat?.title || "",
            uid: userData._uid,
          });
        }
        return NextResponse.json({ ok: true });
      }
      if (keputusan.grup) {
        await sendTelegramMessageVia(token, chatId, belumPahamGrup(role));
        return NextResponse.json({ ok: true });
      }
      await sendTelegramMessageVia(token, chatId, buildHasilCari(userData, role, teksMasuk));
      return NextResponse.json({ ok: true });
    }

    // Dipanggil dengan nama bot sendiri (mis. /supersubreminderbot): sapa,
    // tunjukkan contoh pertanyaan, lalu buka sesi 30 menit.
    if (keputusan.grup && command) {
      const sendiri = await usernameBotUntukMention(role);
      if (sendiri && command.toLowerCase() === sendiri) {
        await aktifkanGrup(firestore, chatId, {
          role,
          namaGrup: message.chat?.title || "",
          uid: userData._uid,
        });
        await sendTelegramMessageVia(token, chatId, sapaanGrup(role, namaPengirim(update)));
        return NextResponse.json({ ok: true });
      }
    }

    // Di grup, perintah yang tidak dikenal tetap dijawab dengan panduan grup,
    // lalu sesi 30 menit dibuka.
    if (keputusan.grup) {
      await aktifkanGrup(firestore, chatId, {
        role,
        namaGrup: message.chat?.title || "",
        uid: userData._uid,
      });
      const username = await usernameBotUntukMention(role);
      await sendTelegramMessageVia(token, chatId, bantuanGrup(role, username));
      return NextResponse.json({ ok: true });
    }

    await sendTelegramMessageVia(token, chatId, "📋 Ketik /help buat lihat command yang tersedia.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[telegram proyek] Fatal error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET(req, { params }) {
  const { brand } = await params;
  const role = String(brand || "").toLowerCase();
  if (!ROLE_BOT_PROYEK.includes(role)) {
    return NextResponse.json({ ok: false, error: "Brand bot tidak dikenal" }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    message: `Webhook reminder proyek ${labelBrand(role)} aktif.`,
    tokenDiset: !!getBotToken(role),
    bot: usernameBot(role) || null,
  });
}
