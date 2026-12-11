// app/api/telegram/daily/route.js
// Webhook bot Daily Reminder. Bot ini HANYA mengirim dan mengatur reminder
// jadwal harian (hafalan, olahraga, dll). Pencatatan data tetap di bot utama.
import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebaseAdmin";
import { verifyTelegramWebhook } from "@/lib/telegramSecurity";
import { getBotToken, linkBot, usernameBot } from "@/lib/telegramBots";
import { resolveUser, linkTelegramChat } from "@/lib/telegramUser";
import {
  sendTelegramMessageVia,
  sendTelegramWithButtonsVia,
  answerCallbackQueryVia,
  parseCommand,
  setBotCommands,
} from "@/lib/telegramData";
import {
  REMINDER_CONFIG,
  buildStatusReminderText,
  buildStatusReminderButtons,
} from "@/lib/telegramReminder";
import { handleReminderCallback } from "@/lib/telegramReminderAksi";
import { buildJadwalHariIniText } from "@/lib/telegramJadwalHariIni";
import {
  buildTimeScheduleText,
  buildTimeScheduleButtons,
  handleTimeScheduleCallback,
  prosesDraftTimeSchedule,
  mulaiTambahTimeSchedule,
} from "@/lib/telegramTimeSchedule";

const COMMANDS = [
  { command: "start", description: "Mulai & status reminder" },
  { command: "jadwalhariini", description: "Time Schedule (bulanan s/d tahunan)" },
  { command: "tambahjadwal", description: "Isi Time Schedule baru" },
  { command: "jadwalpribadi", description: "Jadwal harian pribadi" },
  { command: "reminder", description: "Status + atur reminder harian" },
  { command: "pause", description: "Matikan semua reminder harian" },
  { command: "resume", description: "Nyalakan semua reminder harian" },
  { command: "link", description: "Hubungkan akun dengan kode" },
  { command: "help", description: "Panduan singkat" },
];

function tombolBukaBotUtama() {
  const url = linkBot("self");
  const channel = String(process.env.TELEGRAM_CHANNEL_URL || "").trim();
  const rows = [];
  if (url) rows.push([{ text: "🤖 Buka bot utama", url }]);
  if (channel) rows.push([{ text: "📣 Buka channel", url: channel }]);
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

    const text = update.message?.text || "";
    const parsed = parseCommand(text);
    const command = parsed?.command || "";
    const payload = parsed?.payload || "";

    if (command === "start" || command === "help") {
      await setBotCommands(COMMANDS, token);
      if (payload) {
        const hasil = await linkTelegramChat(firestore, chatId, payload, message.from || message.chat);
        if (hasil.status === "ok") {
          await sendTelegramMessageVia(token, chatId, "✅ <b>Berhasil di-link!</b> Semua bot langsung aktif.");
          const userBaru = await resolveUser(firestore, chatId);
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

    if (await prosesDraftTimeSchedule({ token, firestore, chatId, text, userData, role: "daily" })) {
      return NextResponse.json({ ok: true });
    }

    if (command === "jadwalhariini" || command === "jadwal") {
      await sendTelegramWithButtonsVia(
        token,
        chatId,
        buildTimeScheduleText(userData, "daily"),
        buildTimeScheduleButtons("bulanan")
      );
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
      await sendTelegramMessageVia(token, chatId, buildJadwalHariIniText(userData));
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
