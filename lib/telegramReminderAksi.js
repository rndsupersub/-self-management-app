// lib/telegramReminderAksi.js
// Aksi tombol reminder harian. Dipakai bot Daily Reminder.
import { editTelegramMessageVia } from "./telegramData";
import {
  REMINDER_CONFIG,
  buildStatusReminderText,
  buildStatusReminderButtons,
  buildPindahText,
  buildPindahButtons,
  getPindahInfo,
  getJadwalHariIni,
  cariJadwalUntukReminder,
  parseReminderCallback,
  getReminderConfig,
  getJadwalSumber,
  nowHHMM,
  todayStr,
} from "./telegramReminder";
import {
  bersihkanLabel,
  formatJamJadwal,
  getJadwalDasar,
  isKegiatanMalam,
  parseJamJadwal,
  SLOT_SUBUH,
  tanggalSubuh,
} from "./jadwalHarian";

export async function handleReminderCallback({ token, firestore, chatId, messageId, data, userData }) {
  const parts = data.split("|");
  const action = parts[0];

  if (action.startsWith("rem_")) {
    const { action: remAction, menuId } = parseReminderCallback(data);

    if (remAction === "rem_status") {
      const settings = userData.reminderSettings || {};
      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        buildStatusReminderText(settings, userData),
        buildStatusReminderButtons(settings, userData)
      );
      return;
    }

    if (remAction === "rem_toggle" && menuId) {
      const settings = userData.reminderSettings || {};
      const settingKey = getReminderConfig(menuId)?.id || menuId;
      const current = settings[settingKey]?.enabled ?? true;
      const newSettings = {
        ...settings,
        [settingKey]: { ...(settings[settingKey] || {}), enabled: !current },
      };
      await firestore.collection("users").doc(userData._uid).set(
        { reminderSettings: newSettings },
        { merge: true }
      );
      const text = buildStatusReminderText(newSettings, userData);
      const buttons = buildStatusReminderButtons(newSettings, userData);
      await editTelegramMessageVia(token, chatId, messageId, text, buttons);
      return;
    }

    if (remAction === "rem_pause_all") {
      const settings = userData.reminderSettings || {};
      const newSettings = { ...settings };
      Object.keys(REMINDER_CONFIG).forEach((mid) => {
        newSettings[mid] = { ...(newSettings[mid] || {}), enabled: false };
      });
      await firestore.collection("users").doc(userData._uid).set(
        { reminderSettings: newSettings },
        { merge: true }
      );
      const text = buildStatusReminderText(newSettings, userData);
      const buttons = buildStatusReminderButtons(newSettings, userData);
      await editTelegramMessageVia(token, chatId, messageId, text, buttons);
      return;
    }

    if (remAction === "rem_resume_all") {
      const settings = userData.reminderSettings || {};
      const newSettings = { ...settings };
      Object.keys(REMINDER_CONFIG).forEach((mid) => {
        newSettings[mid] = { ...(newSettings[mid] || {}), enabled: true };
      });
      await firestore.collection("users").doc(userData._uid).set(
        { reminderSettings: newSettings },
        { merge: true }
      );
      const text = buildStatusReminderText(newSettings, userData);
      const buttons = buildStatusReminderButtons(newSettings, userData);
      await editTelegramMessageVia(token, chatId, messageId, text, buttons);
      return;
    }

    // Satu sumber jadwal: config → item hari ini (termasuk yang dipindah).
    const remInfo = getReminderConfig(menuId);
    const reminderKey = remInfo?.id || menuId;
    const scheduleKey = remInfo?.config?.scheduleId || menuId;
    const reminderLabel = remInfo?.config?.label || menuId;
    const todayLocal = todayStr();
    const jadwalHariIni = getJadwalHariIni(userData, todayLocal);
    const jadwalItem = remInfo
      ? cariJadwalUntukReminder(jadwalHariIni, remInfo.config)
      : null;
    // ID yang benar-benar dibaca web hari ini (Minggu: olahraga_ringan).
    const itemId = jadwalItem?.id || jadwalItem?._kunci || scheduleKey;
    const reminderIds = [...new Set([reminderKey, scheduleKey, itemId].filter(Boolean))];

    const logHariIni = { ...((userData.reminderLog || {})[todayLocal] || {}) };
    // Lapis 5 ("sedang berjalan") juga wajib ditandai. Dulu cuma 1–4, jadi
    // setelah user pilih "Skip Hari Ini" atau "Isi Sekarang" bot masih
    // ngirim reminder "sedang berjalan" di menit berikutnya.
    const tandaiSemuaLapis = () => {
      reminderIds.forEach((id) => {
        logHariIni[id] = {
          ...(logHariIni[id] || {}),
          1: true,
          2: true,
          3: true,
          4: true,
          5: true,
        };
      });
    };
    const simpanLog = () =>
      firestore
        .collection("users")
        .doc(userData._uid)
        .set(
          {
            reminderLog: {
              ...(userData.reminderLog || {}),
              [todayLocal]: logHariIni,
            },
          },
          { merge: true }
        );

    if (remAction === "rem_mulai" && menuId) {
      const progressHariIni = (userData.dailyProgress || {})[todayLocal] || {};
      tandaiSemuaLapis();
      await firestore.collection("users").doc(userData._uid).set(
        {
          dailyProgress: {
            ...(userData.dailyProgress || {}),
            [todayLocal]: {
              ...progressHariIni,
              // Pakai ID item hari ini (bukan cuma ID config), biar tombol
              // "Udah Mulai" juga kebaca di web untuk item Minggu.
              [itemId]: {
                ...(progressHariIni[itemId] || {}),
                mulai: true,
                mulaiAt: new Date().toISOString(),
                override: true,
              },
            },
          },
          reminderLog: {
            ...(userData.reminderLog || {}),
            [todayLocal]: logHariIni,
          },
        },
        { merge: true }
      );
      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        `✅ <b>Mantap!</b>\n\nLo udah mulai <b>${reminderLabel}</b>.\n\n📝 Jangan lupa isi log-nya di web ya.\n\n<i>Reminder buat aktivitas ini dimatiin.</i>`
      );
      return;
    }

    if (remAction === "rem_belum" && menuId) {
      // Tandai lapis 1–3 sudah dibaca. Dulu log nggak ditulis, jadi tombol
      // "Belum Mau Mulai" tetap dibarengi reminder yang sama tiap menit.
      reminderIds.forEach((id) => {
        logHariIni[id] = { ...(logHariIni[id] || {}), 1: true, 2: true, 3: true };
      });
      await simpanLog();
      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        `🚫 <b>Oke, dicatat.</b>\n\nReminder sebelum mulai buat <b>${reminderLabel}</b> dimatiin.\nKalau sampai jam mulai belum dikerjain, bot bakal nawarin <b>pindah jadwal</b> atau skip.\n\n<i>Semangat, bos!</i>`
      );
      return;
    }

    if (remAction === "rem_isi" && menuId) {
      tandaiSemuaLapis();
      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        `✅ <b>Oke!</b>\n\nLo mau isi <b>${reminderLabel}</b> sekarang.\n\n📝 Silakan buka web: <b>self-management-app</b>\n\n<i>Reminder dimatiin.</i>`
      );
      await simpanLog();
      return;
    }

    if (remAction === "rem_skip" && menuId) {
      tandaiSemuaLapis();
      await simpanLog();
      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        `🚫 <b>Oke, skip hari ini.</b>\n\nReminder buat <b>${reminderLabel}</b> dimatiin sampai besok.\n\n<i>Jangan lupa besok ya, bos!</i>`
      );
      return;
    }

    if (remAction === "rem_pindah" && menuId) {
      const info = getPindahInfo(userData, reminderKey, todayLocal);
      if (!info) {
        await editTelegramMessageVia(token, 
          chatId,
          messageId,
          `⚠️ <b>${reminderLabel}</b> nggak ada di jadwal hari ini.\n\nJadi belum bisa dipindah sekarang. Cek <b>Kelola Jadwal</b> di web, atau ketik /reminder buat lihat aktivitas yang ada hari ini.`
        );
        return;
      }
      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        buildPindahText(info),
        info.slots.length > 0
          ? buildPindahButtons(reminderKey, info.slots, info.bisaSubuh)
          : [
              [
                { text: "✅ Isi Sekarang", callback_data: `rem_isi|${reminderKey}` },
                { text: "🚫 Skip Hari Ini", callback_data: `rem_skip|${reminderKey}` },
              ],
              ...(info.bisaSubuh
                ? [
                    [
                      {
                        text: `🌙 Subuh ${SLOT_SUBUH.mulai} – ${SLOT_SUBUH.selesai}`,
                        callback_data: `rem_subuh|${reminderKey}`,
                      },
                    ],
                  ]
                : []),
            ]
      );
      return;
    }

    // Pindah kegiatan malam ke subuh 03:00--04:30. Kalau subuh hari ini sudah
    // lewat, dipindah ke subuh besok dan malam ini dianggap sudah dilewati.
    if (remAction === "rem_subuh" && menuId) {
      const tanggalTujuan = tanggalSubuh(todayLocal, nowHHMM());
      const sumberJadwal = getJadwalSumber(userData);
      const dasarTujuan = getJadwalDasar(sumberJadwal, tanggalTujuan).daftar || [];

      // Utamakan blok yang persis 21:00, lalu kegiatan malam mana pun.
      let indexTujuan = dasarTujuan.findIndex(
        (item) => parseJamJadwal(item).mulai === "21:00"
      );
      if (indexTujuan < 0) {
        indexTujuan = dasarTujuan.findIndex((item) => isKegiatanMalam(item));
      }

      // Daftar tujuan sudah memakai perubahan harian, urutannya sama dengan
      // jadwal dasar, jadi index-nya bisa dipakai langsung.
      const daftarTujuan = getJadwalHariIni(userData, tanggalTujuan);
      const itemTujuan = indexTujuan >= 0 ? daftarTujuan[indexTujuan] : null;

      if (!itemTujuan?._kunci) {
        await editTelegramMessageVia(
          token,
          chatId,
          messageId,
          `⚠️ Nggak ada kegiatan malam yang bisa dipindah ke subuh.\n\nCek <b>Kelola Jadwal</b> di web.`
        );
        return;
      }

      const jamAsli = parseJamJadwal(itemTujuan);
      const jamSubuh = formatJamJadwal(SLOT_SUBUH.mulai, SLOT_SUBUH.selesai);
      const overrideHari = {
        ...(userData.jadwalOverride?.[tanggalTujuan] || {}),
        [itemTujuan._kunci]: {
          jam: jamSubuh,
          mulai: SLOT_SUBUH.mulai,
          selesai: SLOT_SUBUH.selesai,
          asli:
            itemTujuan._jamAsli || formatJamJadwal(jamAsli.mulai, jamAsli.selesai),
          label: bersihkanLabel(itemTujuan.label),
          at: new Date().toISOString(),
        },
      };

      const besok = tanggalTujuan !== todayLocal;
      // Kalau subuh-nya besok, malam ini dilewati supaya bot nggak nagih lagi.
      if (besok) tandaiSemuaLapis();

      await firestore
        .collection("users")
        .doc(userData._uid)
        .set(
          {
            jadwalOverride: {
              ...(userData.jadwalOverride || {}),
              [tanggalTujuan]: overrideHari,
            },
            ...(besok
              ? {
                  reminderLog: {
                    ...(userData.reminderLog || {}),
                    [todayLocal]: logHariIni,
                  },
                }
              : {}),
          },
          { merge: true }
        );

      const labelTujuan = bersihkanLabel(itemTujuan.label) || reminderLabel;
      await editTelegramMessageVia(
        token,
        chatId,
        messageId,
        [
          `🌙 <b>${labelTujuan} dipindah ke subuh</b>`,
          ``,
          `🕒 Jam baru: <b>${jamSubuh}</b>`,
          `📅 ${besok ? `Besok (${tanggalTujuan})` : `Hari ini (${tanggalTujuan})`}`,
          besok ? `Malam ini dilewati, jadi lo bisa tidur cukup dulu.` : null,
          ``,
          `Jadwal di web otomatis ikut berubah. Setelah itu balik ke jam semula.`,
        ]
          .filter((baris) => baris !== null)
          .join("\n")
      );
      return;
    }

    if (remAction === "rem_slot" && menuId) {
      const pilihan = parts[2] || "";
      const info = getPindahInfo(userData, reminderKey, todayLocal);
      // Versi baru ngirim jam ("21:30") supaya nggak geser kalau daftar slot
      // berubah; pesan lama yang masih pakai index tetap didukung.
      const slot = /^\d{1,2}:\d{2}$/.test(pilihan)
        ? info?.slots?.find((s) => s.mulai === pilihan)
        : info?.slots?.[Number(pilihan)];

      // Fail-closed: slot dihitung ulang dari jadwal terbaru. Kalau jadwal
      // sempat berubah, jangan pindah ke jam yang udah nggak kosong.
      if (!info || !slot) {
        await editTelegramMessageVia(token, 
          chatId,
          messageId,
          `⚠️ Slot itu udah nggak tersedia karena jadwal berubah.\n\nKetik /reminder atau tunggu pengingat berikutnya buat lihat pilihan terbaru.`
        );
        return;
      }

      const overrideHari = { ...(userData.jadwalOverride?.[todayLocal] || {}) };
      overrideHari[info.item._kunci] = {
        jam: `${slot.mulai} - ${slot.selesai}`,
        mulai: slot.mulai,
        selesai: slot.selesai,
        asli:
          info.item._jamAsli ||
          formatJamJadwal(info.sekarang.mulai, info.sekarang.selesai),
        label: reminderLabel,
        at: new Date().toISOString(),
      };

      // Reset log hari ini buat aktivitas ini: reminder harus bunyi lagi
      // sesuai jam baru, bukan dianggap "udah lewat".
      reminderIds.forEach((id) => delete logHariIni[id]);

      await firestore.collection("users").doc(userData._uid).set(
        {
          jadwalOverride: {
            ...(userData.jadwalOverride || {}),
            [todayLocal]: overrideHari,
          },
          reminderLog: {
            ...(userData.reminderLog || {}),
            [todayLocal]: logHariIni,
          },
        },
        { merge: true }
      );

      await editTelegramMessageVia(token, 
        chatId,
        messageId,
        `✅ <b>${reminderLabel} dipindah</b>\n\n🕒 Jam baru: <b>${slot.mulai} – ${slot.selesai}</b>\n📅 Berlaku: hari ini (${todayLocal}) saja\n\nJadwal di web otomatis ikut berubah. Besok balik ke jam semula.\n\n<i>Reminder disesuaikan ke jam baru.</i>`
      );
      return;
    }

    return;
  }

  return false;
}
