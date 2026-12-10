// app/api/telegram/register-webhook/route.js
// Daftarin / perbaiki webhook SEMUA bot Telegram dari dashboard (cukup login
// Firebase). Tiap bot punya endpoint dan secret token sendiri.
import { NextResponse } from "next/server";
import {
  resolveWebhookUrl,
  getTelegramWebhookInfo,
  registerTelegramWebhook,
} from "@/lib/telegramWebhookSetup";
import { verifyFirebaseIdToken } from "@/lib/firebaseIdToken";
import { DAFTAR_ROLE_BOT, getBotConfig, getBotToken, usernameBot } from "@/lib/telegramBots";

async function verifyUser(req) {
  const header = req.headers.get("authorization") || "";
  const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!idToken) return null;
  try {
    return await verifyFirebaseIdToken(idToken);
  } catch (err) {
    console.error("[register-webhook] Token invalid:", err.message);
    return null;
  }
}

function statusFromInfo(info, expectedUrl) {
  if (!info) return { terdaftar: false, cocok: false };
  return {
    terdaftar: !!info.url,
    cocok: !!expectedUrl && info.url === expectedUrl,
    lastErrorMessage: info.last_error_message || null,
    lastErrorDate: info.last_error_date
      ? new Date(info.last_error_date * 1000).toISOString()
      : null,
    pendingUpdateCount: info.pending_update_count ?? 0,
  };
}

async function statusBot(req, role) {
  const config = getBotConfig(role);
  const token = getBotToken(role);
  const expectedUrl = resolveWebhookUrl(req, config.path);
  if (!token) {
    return {
      role,
      label: config.label,
      deskripsi: config.deskripsi,
      tokenEnv: config.tokenEnv,
      usernameEnv: config.usernameEnv,
      aktif: false,
      url: "",
      expectedUrl,
    };
  }
  const info = await getTelegramWebhookInfo(token);
  return {
    role,
    label: config.label,
    deskripsi: config.deskripsi,
    tokenEnv: config.tokenEnv,
    usernameEnv: config.usernameEnv,
    username: usernameBot(role) || null,
    aktif: true,
    url: info?.url || "",
    expectedUrl,
    ...statusFromInfo(info, expectedUrl),
  };
}

// GET — status webhook semua bot
export async function GET(req) {
  if (!(await verifyUser(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const bots = [];
    for (const role of DAFTAR_ROLE_BOT) {
      bots.push(await statusBot(req, role));
    }
    return NextResponse.json({ ok: true, bots });
  } catch (err) {
    console.error("[register-webhook] GET error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST — daftarin ulang webhook semua bot yang tokennya sudah diset
export async function POST(req) {
  if (!(await verifyUser(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const hasilSemua = [];
  for (const role of DAFTAR_ROLE_BOT) {
    const token = getBotToken(role);
    if (!token) {
      hasilSemua.push({ role, ok: false, error: "Token belum diset" });
      continue;
    }
    const config = getBotConfig(role);
    const url = resolveWebhookUrl(req, config.path);
    if (!url) {
      hasilSemua.push({ role, ok: false, error: "URL webhook belum bisa ditentukan" });
      continue;
    }
    try {
      const hasil = await registerTelegramWebhook({ token, url });
      hasilSemua.push({
        role,
        ok: hasil.ok,
        url: hasil.url,
        description: hasil.description,
        ...statusFromInfo(hasil.info, hasil.url),
      });
    } catch (err) {
      console.error(`[register-webhook] ${role} error:`, err.message);
      hasilSemua.push({ role, ok: false, error: err.message });
    }
  }

  const gagal = hasilSemua.filter((b) => !b.ok);
  const adaYangAktif = hasilSemua.some((b) => b.ok);
  return NextResponse.json(
    {
      ok: adaYangAktif,
      bots: hasilSemua,
      gagal: gagal.map((b) => b.role),
      description: gagal.map((b) => `${b.role}: ${b.error || b.description || "gagal"}`).join("; "),
    },
    { status: adaYangAktif ? 200 : 502 }
  );
}
