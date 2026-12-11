// lib/telegramProyekAksi.js
// Aksi tombol reminder proyek. Dipakai bot proyek Supersub dan Velqo.
import { editTelegramMessageVia, escapeHtml } from "./telegramData";
import { refKegiatan } from "./telegramTimeSchedule";
import {
  REMINDER_PROYEK_CONFIG,
  cariReminderProyek,
  buildStatusProyekBrand,
} from "./telegramReminderProyek";

export function settingsProyek(userData) {
  return {
    ...REMINDER_PROYEK_CONFIG,
    ...(userData?.reminderProyekSettings || {}),
  };
}

function snoozeUntil(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function simpanSnoozeProyek(userData, reminderId, days) {
  return {
    ...(userData.reminderProyekSnooze || {}),
    [reminderId]: snoozeUntil(days),
  };
}

function statusProyek(settings, userData, role) {
  return buildStatusProyekBrand(settings, cariReminderProyek(userData), role);
}

export async function handleProyekCallback({ token, firestore, chatId, messageId, data, userData, role = "" }) {
  const parts = data.split("|");
  const action = parts[0];

  if (action.startsWith("proyek_")) {
    if (action === "proyek_toggle_deadline") {
      const settings = settingsProyek(userData);
      const newSettings = { ...settings, deadlineH7: settings.deadlineH7 === false, deadlineH3: settings.deadlineH7 === false, deadlineH1: settings.deadlineH7 === false, deadlineLewat: settings.deadlineH7 === false };
      await firestore.collection("users").doc(userData._uid).set({ reminderProyekSettings: newSettings }, { merge: true });
      await editTelegramMessageVia(token, chatId, messageId, statusProyek(newSettings, userData, role).text, statusProyek(newSettings, userData, role).buttons);
      return;
    }

    if (action === "proyek_toggle_vendor") {
      const settings = settingsProyek(userData);
      const newSettings = { ...settings, vendorFollowUp: settings.vendorFollowUp === false };
      await firestore.collection("users").doc(userData._uid).set({ reminderProyekSettings: newSettings }, { merge: true });
      await editTelegramMessageVia(token, chatId, messageId, statusProyek(newSettings, userData, role).text, statusProyek(newSettings, userData, role).buttons);
      return;
    }

    if (action === "proyek_pause_all") {
      const settings = settingsProyek(userData);
      const newSettings = { ...settings, enabled: false };
      await firestore.collection("users").doc(userData._uid).set({ reminderProyekSettings: newSettings }, { merge: true });
      await editTelegramMessageVia(token, chatId, messageId, statusProyek(newSettings, userData, role).text, statusProyek(newSettings, userData, role).buttons);
      return;
    }

    if (action === "proyek_resume_all") {
      const settings = settingsProyek(userData);
      const newSettings = { ...settings, enabled: true };
      await firestore.collection("users").doc(userData._uid).set({ reminderProyekSettings: newSettings }, { merge: true });
      await editTelegramMessageVia(token, chatId, messageId, statusProyek(newSettings, userData, role).text, statusProyek(newSettings, userData, role).buttons);
      return;
    }

    if (action === "proyek_selesai") {
      const tipeData = parts[1];
      const kegId = parts[2];
      const isPekerjaan = tipeData === "pekerjaan_deadline";
      let updated = false;

      if (isPekerjaan) {
        const pekerjaan = userData.pekerjaan || [];
        for (let p of pekerjaan) {
          for (let b of p.brands || []) {
            const kegIdx = (b.kegiatan || []).findIndex((k) => k.id === kegId);
            if (kegIdx !== -1) {
              b.kegiatan[kegIdx].status = "selesai";
              b.kegiatan[kegIdx].updatedAt = new Date().toISOString();
              updated = true;
              break;
            }
          }
          if (updated) break;
        }
        if (updated) await firestore.collection("users").doc(userData._uid).set({ pekerjaan }, { merge: true });
      } else {
        const brands = userData.bisnisBrands || [];
        for (let b of brands) {
          const kegIdx = (b.kegiatan || []).findIndex((k) => k.id === kegId);
          if (kegIdx !== -1) {
            b.kegiatan[kegIdx].status = "selesai";
            b.kegiatan[kegIdx].updatedAt = new Date().toISOString();
            updated = true;
            break;
          }
        }
        if (updated) await firestore.collection("users").doc(userData._uid).set({ bisnisBrands: brands }, { merge: true });
      }

      if (updated) {
        const reminderId = isPekerjaan ? `pekerjaan_${kegId}` : `bisnis_${kegId}`;
        const snooze = { ...(userData.reminderProyekSnooze || {}) };
        delete snooze[reminderId];
        await firestore.collection("users").doc(userData._uid).set(
          { reminderProyekSnooze: snooze },
          { merge: true }
        );
        await editTelegramMessageVia(token, chatId, messageId, `✅ <b>Mantap!</b>\n\nKegiatan berhasil ditandai <b>Selesai</b>.`);
      } else {
        await editTelegramMessageVia(token, chatId, messageId, `⚠️ Gagal update, kegiatan nggak ketemu.`);
      }
      return;
    }

    if (action === "proyek_hapus_keg" || action === "proyek_hapus_keg_ya") {
      const tipeData = parts[1];
      const kegId = parts[2];
      const isPekerjaan = tipeData === "pekerjaan_deadline";

      const cariKegiatan = () => {
        if (isPekerjaan) {
          for (const p of userData.pekerjaan || []) {
            for (const b of p.brands || []) {
              const keg = (b.kegiatan || []).find((k) => k.id === kegId);
              if (keg) return { keg, ptId: p.id, brandId: b.id };
            }
          }
        } else {
          for (const b of userData.bisnisBrands || []) {
            const keg = (b.kegiatan || []).find((k) => k.id === kegId);
            if (keg) return { keg, ptId: "", brandId: b.id };
          }
        }
        return null;
      };

      const lokasi = cariKegiatan();
      const keg = lokasi?.keg;
      if (!keg) {
        await editTelegramMessageVia(token, chatId, messageId, "⚠️ Kegiatan nggak ketemu. Mungkin sudah dihapus atau diubah di web.");
        return;
      }

      if (action === "proyek_hapus_keg") {
        await editTelegramMessageVia(
          token,
          chatId,
          messageId,
          [
            `🗑️ <b>Hapus kegiatan ini?</b>`,
            ``,
            `📝 ${escapeHtml(keg.judul || "Tanpa nama")}`,
            `<i>Data yang dihapus nggak bisa dikembalikan dari sini. Kalau cuma ingin menyingkirkan reminder, pakai ⏳ Tunda.</i>`,
          ].join("\n"),
          [
            [{ text: "✅ Ya, hapus", callback_data: `proyek_hapus_keg_ya|${tipeData}|${kegId}` }],
            [{ text: "↩️ Batal", callback_data: "proyek_ts|bulanan" }],
          ]
        );
        return;
      }

      if (isPekerjaan) {
        const pekerjaan = (userData.pekerjaan || []).map((p) => ({
          ...p,
          brands: (p.brands || []).map((b) => ({
            ...b,
            kegiatan: (b.kegiatan || []).filter((k) => k.id !== kegId),
          })),
        }));
        await firestore.collection("users").doc(userData._uid).set({ pekerjaan }, { merge: true });
      } else {
        const bisnisBrands = (userData.bisnisBrands || []).map((b) => ({
          ...b,
          kegiatan: (b.kegiatan || []).filter((k) => k.id !== kegId),
        }));
        await firestore.collection("users").doc(userData._uid).set({ bisnisBrands }, { merge: true });
      }

      const reminderId = isPekerjaan ? `pekerjaan_${kegId}` : `bisnis_${kegId}`;
      const snooze = { ...(userData.reminderProyekSnooze || {}) };
      delete snooze[reminderId];
      await firestore.collection("users").doc(userData._uid).set({ reminderProyekSnooze: snooze }, { merge: true });

      // Simpan data buat tombol ↩️ Urungkan di pesan Time Schedule.
      try {
        const tipeKeg = isPekerjaan ? "pekerjaan" : "bisnis";
        const ptId = lokasi?.ptId || "";
        const brandId = lokasi?.brandId || "";
        const lama = {};
        Object.keys(keg).forEach((k) => {
          if (!k.startsWith("_")) lama[k] = keg[k];
        });
        await firestore.collection("users").doc(userData._uid).set(
          {
            telegramTsUndo: {
              at: new Date().toISOString(),
              ref: refKegiatan(tipeKeg, ptId, brandId, keg),
              tipe: tipeKeg,
              ptId,
              brandId,
              keterangan: "hapus kegiatan",
              lama,
            },
          },
          { merge: true }
        );
      } catch (err) {
        console.error("[proyek] Gagal simpan undo hapus:", err.message);
      }

      await editTelegramMessageVia(
        token,
        chatId,
        messageId,
        `🗑️ <b>${escapeHtml(keg.judul || "Kegiatan")}</b> dihapus.\n\n<i>Tekan ↩️ Urungkan di Time Schedule kalau salah hapus.</i>`,
        [[{ text: "📊 Buka Time Schedule", callback_data: "proyek_ts|bulanan" }]]
      );
      return;
    }

    if (action === "proyek_tunda") {
      const tipeData = parts[1];
      const idData = parts[2];
      const reminderId = tipeData === "pekerjaan_deadline" ? `pekerjaan_${idData}` : `bisnis_${idData}`;
      await firestore.collection("users").doc(userData._uid).set(
        { reminderProyekSnooze: simpanSnoozeProyek(userData, reminderId, 1) },
        { merge: true }
      );
      await editTelegramMessageVia(token, chatId, messageId, `⏳ Oke, reminder buat kegiatan ini ditunda 1 hari.`);
      return;
    }

    if (action === "proyek_vendor_followup") {
      await editTelegramMessageVia(token, chatId, messageId, `📞 <b>Siap Follow Up!</b>\n\nSilakan buka web di menu Pekerjaan/Bisnis untuk isi log kunjungan vendor.`);
      return;
    }

    if (action === "proyek_vendor_tunda") {
      const tipeData = parts[1];
      const vendorId = parts[2];
      const reminderId = tipeData === "vendor_followup" ? `vendor_${vendorId}` : `vendor_bisnis_${vendorId}`;
      await firestore.collection("users").doc(userData._uid).set(
        { reminderProyekSnooze: simpanSnoozeProyek(userData, reminderId, 7) },
        { merge: true }
      );
      await editTelegramMessageVia(token, chatId, messageId, `⏳ Oke, reminder vendor ini ditunda 1 minggu.`);
      return;
    }

    if (action === "proyek_vendor_belum") {
      const tipeData = parts[1];
      const vendorId = parts[2];
      const isPekerjaan = tipeData === "vendor_followup";
      let updated = false;

      if (isPekerjaan) {
        const pekerjaan = userData.pekerjaan || [];
        for (let p of pekerjaan) {
          for (let b of p.brands || []) {
            const vIdx = (b.vendorList || []).findIndex((v) => v.id === vendorId);
            if (vIdx !== -1) {
              // Bukan status mentah: “Belum Digunakan” = belum ada status,
              // dikunci manual supaya tidak tiba-tiba berubah jadi hitam.
              b.vendorList[vIdx].status = "belum";
              b.vendorList[vIdx].statusMode = "manual";
              updated = true;
              break;
            }
          }
          if (updated) break;
        }
        if (updated) await firestore.collection("users").doc(userData._uid).set({ pekerjaan }, { merge: true });
      } else {
        const brands = userData.bisnisBrands || [];
        for (let b of brands) {
          const vIdx = (b.vendorList || []).findIndex((v) => v.id === vendorId);
          if (vIdx !== -1) {
            b.vendorList[vIdx].status = "belum";
            b.vendorList[vIdx].statusMode = "manual";
            updated = true;
            break;
          }
        }
        if (updated) await firestore.collection("users").doc(userData._uid).set({ bisnisBrands: brands }, { merge: true });
      }

      if (updated) {
        const reminderId = isPekerjaan ? `vendor_${vendorId}` : `vendor_bisnis_${vendorId}`;
        const snooze = { ...(userData.reminderProyekSnooze || {}) };
        delete snooze[reminderId];
        await firestore.collection("users").doc(userData._uid).set(
          { reminderProyekSnooze: snooze },
          { merge: true }
        );
      }

      await editTelegramMessageVia(token, chatId, messageId, `🚫 Oke, vendor ini ditandai <b>Belum Digunakan</b>.\n\nDatanya tetap aman, cuma reminder-nya yang mati.`);
      return;
    }

    return;
  }

  return false;
}
