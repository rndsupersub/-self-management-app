// app/api/telegram/reminder/route.js
import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  tentukanReminderYangHarusDikirim,
  kirimReminder,
  nowHHMM,
  todayStr,
} from "@/lib/telegramReminder";
import {
  cariReminderProyek,
  buildReminderProyekMessage,
  todayStr as todayStrProyek
} from "@/lib/telegramReminderProyek";
import { sendTelegramWithButtonsVia } from "@/lib/telegramData";
import { safeEqual } from "@/lib/telegramSecurity";
import { getBotToken, ROLE_BOT_PROYEK } from "@/lib/telegramBots";
import { grupUntukBot } from "@/lib/telegramGrup";
import { buildRekapHarianBrand } from "@/lib/telegramRekapHarian";
import { buildRingkasanMingguan, buildRekapBulanan } from "@/lib/telegramRingkasan";
import { syncUserToSheets } from "@/lib/sheetsSync";

let adminApp = null;
function getAdminApp() {
  if (adminApp) return adminApp;
  if (getApps().length > 0) {
    adminApp = getApps()[0];
    return adminApp;
  }
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "")
    .trim()
    .replace(/^"|"$/g, "")
    .replace(/\\n/g, "\n");
  adminApp = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
  });
  return adminApp;
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const secret =
      body?.secret ||
      req.headers.get("x-cron-secret") ||
      new URL(req.url).searchParams.get("secret");
    const expectedSecret = process.env.CRON_SECRET;

    // Fail closed: cron reminder nggak boleh bisa dipanggil siapa aja.
    if (!expectedSecret) {
      return NextResponse.json(
        { ok: false, error: "CRON_SECRET belum diset" },
        { status: 503 }
      );
    }
    if (!safeEqual(secret, expectedSecret)) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const admin = getAdminApp();
    const firestore = getFirestore(admin);
    const sekarang = nowHHMM();
    const tanggal = todayStr();
    const menitSekarang = Number(sekarang.slice(0, 2)) * 60 + Number(sekarang.slice(3, 5));

    console.log(`[reminder] Cek reminder jam ${sekarang}, tanggal ${tanggal}`);

    const usersSnap = await firestore
      .collection("users")
      .where("telegramChatId", "!=", null)
      .get();

    if (usersSnap.empty) {
      return NextResponse.json({ ok: true, message: "Nggak ada user yang link Telegram.", jam: sekarang });
    }

    const results = [];

    for (const userDoc of usersSnap.docs) {
      const userData = { ...userDoc.data(), _uid: userDoc.id };
      const chatId = userData.telegramChatId;
      if (!chatId) continue;

      // ==========================================
      // 1. REMINDER PRIBADI (DINAMIS DARI JADWAL WEB)
      // ==========================================
      const remindersPribadi = tentukanReminderYangHarusDikirim(userData, sekarang);
      const sentPribadi = [];
      // Kumpulin dulu, tulis sekali di akhir. Dulu tiap reminder nulis pakai snapshot lama
      // → key sebelumnya ketimpa dan reminder terkirim ulang tiap menit.
      const logPribadiHariIni = { ...((userData.reminderLog || {})[tanggal] || {}) };

      const tokenDaily = getBotToken("daily");
      if (remindersPribadi.length > 0 && !tokenDaily) {
        console.error(
          "[reminder] TELEGRAM_DAILY_BOT_TOKEN belum diset. Reminder harian dilewati."
        );
      }
      if (remindersPribadi.length > 0 && tokenDaily) {
        for (const rem of remindersPribadi) {
          try {
            // Pakai ID reminder (config), bukan ID item jadwal: tombol callback
            // harus bisa di-resolve balik ke config yang sama.
            const hasilKirim = await kirimReminder(
              chatId,
              rem.reminderId,
              rem.lapis,
              rem.config,
              rem.jamMulai,
              rem.deadline,
              tokenDaily
            );
            // Telegram bisa menolak pesan (chat diblokir, bot dihapus, dll).
            // Dulu hasil itu tetap dicatat "terkirim", jadi reminder hilang.
            if (hasilKirim && hasilKirim.ok === false) {
              console.error(
                `[reminder] Telegram menolak pesan ${rem.reminderId}:`,
                hasilKirim.description || hasilKirim.error_code
              );
              continue;
            }

            // Tulis log pakai ID jadwal + ID config lama + ID item hari ini.
            // Jadi web yang nulis progress dengan ID jadwal tetap kebaca,
            // setting lama tetap aman, dan item Minggu (olahraga_ringan) ikut.
            const ids = [...new Set([rem.reminderId, rem.scheduleId, rem.scheduleItemId].filter(Boolean))];
            ids.forEach((id) => {
              logPribadiHariIni[id] = {
                ...(logPribadiHariIni[id] || {}),
                [rem.lapis]: true,
              };
            });
            sentPribadi.push({ menuId: rem.reminderId, scheduleId: rem.scheduleId, lapis: rem.lapis });
          } catch (err) {
            console.error(`[reminder] Gagal kirim pribadi:`, err.message);
          }
        }

        if (sentPribadi.length > 0) {
          await firestore.collection("users").doc(userDoc.id).set(
            {
              reminderLog: {
                ...(userData.reminderLog || {}),
                [tanggal]: logPribadiHariIni,
              },
            },
            { merge: true }
          );
        }
      }

      // ==========================================
      // 2. REMINDER PROYEK (PEKERJAAN & BISNIS)
      // ==========================================
      const remindersProyek = cariReminderProyek(userData);
      const sentProyek = [];
      const todayLog = { ...(userData.reminderProyekLog?.[tanggal] || {}) };

      for (const rem of remindersProyek) {
        // Cek apakah hari ini udah dikirim
        if (todayLog[rem.id]) continue;

        // Tiap brand punya bot sendiri. Kalau token bot brand belum diset,
        // reminder TIDAK ditandai terkirim supaya bisa dicoba lagi nanti.
        const roleBot = rem.bot || "supersub";
        const tokenBot = getBotToken(roleBot);
        if (!tokenBot) {
          console.error(
            `[reminder proyek] Token bot ${roleBot} belum diset. Reminder ${rem.id} dilewati.`
          );
          continue;
        }

        try {
          const { text, buttons } = buildReminderProyekMessage(rem);
          const hasilKirim = await sendTelegramWithButtonsVia(tokenBot, chatId, text, buttons);
          if (hasilKirim && hasilKirim.ok === false) {
            console.error(
              `[reminder proyek] Telegram menolak pesan ${rem.id}:`,
              hasilKirim.description || hasilKirim.error_code
            );
            continue;
          }

          todayLog[rem.id] = true;
          sentProyek.push({ id: rem.id, tipe: rem.tipe });
        } catch (err) {
          console.error(`[reminder proyek] Gagal kirim:`, err.message);
        }
      }

      // Tulis log sekali setelah semua reminder diproses.
      if (sentProyek.length > 0) {
        await firestore.collection("users").doc(userDoc.id).set(
          {
            reminderProyekLog: {
              ...(userData.reminderProyekLog || {}),
              [tanggal]: todayLog,
            },
          },
          { merge: true }
        );
      }

      // ==========================================
      // 2b. REKAP KERJA HARIAN JAM 17:30 WIB
      // ==========================================
      // Satu pesan per bot brand. Kalau brand itu sudah dipakai di grup, rekap
      // masuk ke grup. Kalau belum, rekap masuk ke chat pribadi.
      if (menitSekarang >= 1050 && menitSekarang < 1060) {
        const logRekap = { ...((userData.rekapKerjaLog || {})[tanggal] || {}) };
        let adaBaru = false;

        for (const role of ROLE_BOT_PROYEK) {
          if (logRekap[role]) continue;
          const tokenBot = getBotToken(role);
          if (!tokenBot) continue;

          const teks = buildRekapHarianBrand(userData, role, tanggal);
          if (!teks) continue;

          const grup = await grupUntukBot(firestore, role, userDoc.id);
          const tujuan = grup.length > 0 ? grup : [chatId];
          let semuaTerkirim = true;

          for (const chatTujuan of tujuan) {
            try {
              const hasil = await sendTelegramWithButtonsVia(
                tokenBot,
                chatTujuan,
                teks,
                [[{ text: "📊 Time Schedule", callback_data: "proyek_ts|bulanan" }]]
              );
              if (hasil && hasil.ok === false) {
                semuaTerkirim = false;
                console.error(
                  `[rekap harian] Telegram menolak ${role}:`,
                  hasil.description || hasil.error_code
                );
              }
            } catch (err) {
              semuaTerkirim = false;
              console.error(`[rekap harian] Gagal kirim ${role}:`, err.message);
            }
          }

          if (semuaTerkirim) {
            logRekap[role] = true;
            adaBaru = true;
          }
        }

        if (adaBaru) {
          await firestore.collection("users").doc(userDoc.id).set(
            {
              rekapKerjaLog: {
                ...(userData.rekapKerjaLog || {}),
                [tanggal]: logRekap,
              },
            },
            { merge: true }
          );
        }
      }

      // ==========================================
      // 3. RINGKASAN OTOMATIS + BACKUP HARIAN
      // ==========================================
      const tokenRingkas = getBotToken("daily");
      const hariAngka = new Date(`${tanggal}T00:00:00`).getDay(); // 1 = Senin
      const logRingkas = { ...(userData.ringkasanLog || {}) };

      // Ringkasan mingguan: Senin 07:00–07:09 WIB.
      if (
        tokenRingkas &&
        hariAngka === 1 &&
        menitSekarang >= 420 &&
        menitSekarang < 430 &&
        logRingkas.mingguan !== tanggal
      ) {
        try {
          const hasil = await sendTelegramWithButtonsVia(
            tokenRingkas,
            chatId,
            buildRingkasanMingguan(userData, tanggal),
            [[{ text: "📊 Time Schedule", callback_data: "proyek_ts|bulanan" }]]
          );
          if (!(hasil && hasil.ok === false)) {
            logRingkas.mingguan = tanggal;
            await firestore.collection("users").doc(userDoc.id).set(
              { ringkasanLog: logRingkas },
              { merge: true }
            );
          }
        } catch (err) {
          console.error("[ringkasan mingguan] Gagal kirim:", err.message);
        }
      }

      // Rekap bulanan: tanggal 1, 07:00–07:09 WIB. Sekalian sinkron ke Sheets.
      if (
        tokenRingkas &&
        tanggal.slice(8, 10) === "01" &&
        menitSekarang >= 420 &&
        menitSekarang < 430 &&
        logRingkas.bulanan !== tanggal.slice(0, 7)
      ) {
        try {
          let catatanSheets = "";
          try {
            await syncUserToSheets(userData);
            catatanSheets = "\n📗 Rekap juga sudah dikirim ke Google Sheets.";
          } catch (err) {
            console.error("[rekap bulanan] Sync Sheets gagal:", err.message);
          }
          const teks = `${buildRekapBulanan(userData, tanggal)}${catatanSheets}`;
          const hasil = await sendTelegramWithButtonsVia(
            tokenRingkas,
            chatId,
            teks.slice(0, 4000),
            [[{ text: "🌐 Buka Laporan di Web", url: process.env.NEXT_PUBLIC_APP_URL || "https://self-management-app-rho.vercel.app" }]]
          );
          if (!(hasil && hasil.ok === false)) {
            logRingkas.bulanan = tanggal.slice(0, 7);
            await firestore.collection("users").doc(userDoc.id).set(
              { ringkasanLog: logRingkas },
              { merge: true }
            );
          }
        } catch (err) {
          console.error("[rekap bulanan] Gagal kirim:", err.message);
        }
      }

      // Backup harian Time Schedule: 02:00–02:09 WIB.
      if (menitSekarang >= 120 && menitSekarang < 130 && userData.backupLog !== tanggal) {
        try {
          await firestore
            .collection("users")
            .doc(userDoc.id)
            .collection("backupJadwal")
            .doc(tanggal)
            .set({
              at: new Date().toISOString(),
              pekerjaan: userData.pekerjaan || [],
              bisnisBrands: userData.bisnisBrands || [],
            });
          await firestore.collection("users").doc(userDoc.id).set(
            { backupLog: tanggal },
            { merge: true }
          );
        } catch (err) {
          console.error("[backup] Gagal simpan backup:", err.message);
        }
      }

      results.push({ 
        uid: userDoc.id, 
        sentPribadi: sentPribadi.length, 
        sentProyek: sentProyek.length,
        details: { sentPribadi, sentProyek }
      });
    }

    return NextResponse.json({ ok: true, jam: sekarang, tanggal, totalUsers: usersSnap.size, results });
  } catch (err) {
    console.error("[reminder] Fatal error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: "Endpoint reminder aktif. Cron-job.org harus POST ke endpoint ini tiap menit.",
    jamSekarang: nowHHMM(),
  });
}