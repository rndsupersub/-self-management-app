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
} from "@/lib/telegramData";
import {
  cariReminderProyek,
  buildStatusProyekBrand,
} from "@/lib/telegramReminderProyek";
import { handleProyekCallback, settingsProyek } from "@/lib/telegramProyekAksi";
import {
  buildTimeScheduleText,
  buildTimeScheduleButtons,
  handleTimeScheduleCallback,
  prosesDraftTimeSchedule,
  mulaiTambahTimeSchedule,
} from "@/lib/telegramTimeSchedule";

function commandsBrand(brandLabel) {
  return [
    { command: "start", description: `Reminder proyek ${brandLabel}` },
    { command: "jadwalhariini", description: `Time Schedule ${brandLabel}` },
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
    const user = await resolveUser(firestore, chatId);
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

    const parsed = parseCommand(update.message?.text || "");
    if (!parsed) {
      await sendTelegramMessageVia(
        token,
        chatId,
        `📋 Bot ini hanya untuk reminder proyek ${labelBrand(role)}. Ketik /help atau /jadwalhariini.`
      );
      return NextResponse.json({ ok: true });
    }

    const { command, payload } = parsed;

    if (command === "start" || command === "help") {
      await setBotCommands(commandsBrand(labelBrand(role)), token);
      if (payload) {
        const hasil = await linkTelegramChat(firestore, chatId, payload, message.from || message.chat);
        if (hasil.status === "ok") {
          await sendTelegramMessageVia(token, chatId, "✅ <b>Berhasil di-link!</b> Semua bot langsung aktif.");
          const userBaru = await resolveUser(firestore, chatId);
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
      const hasil = await linkTelegramChat(firestore, chatId, payload, message.from || message.chat);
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

    if (await prosesDraftTimeSchedule({ token, firestore, chatId, text: update.message?.text || "", userData, role })) {
      return NextResponse.json({ ok: true });
    }

    if (command === "jadwalhariini" || command === "jadwal") {
      await sendTelegramWithButtonsVia(
        token,
        chatId,
        buildTimeScheduleText(userData, role),
        buildTimeScheduleButtons("bulanan")
      );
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
