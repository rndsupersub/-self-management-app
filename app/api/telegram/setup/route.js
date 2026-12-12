// app/api/telegram/setup/route.js
import { NextResponse } from "next/server";
import { setBotCommands, aturMenuGrup } from "@/lib/telegramData";
import { BOT_COMMANDS } from "@/lib/telegramHelp";
import { verifySetupRequest, getSetupSecret } from "@/lib/telegramSecurity";
import {
  resolveWebhookUrl,
  getTelegramWebhookInfo,
  registerTelegramWebhook,
} from "@/lib/telegramWebhookSetup";
import {
  DAFTAR_ROLE_BOT,
  getBotConfig,
  getBotToken,
  usernameBot,
  ambilUsernameBot,
} from "@/lib/telegramBots";

function setupUnauthorized() {
  return NextResponse.json(
    {
      error:
        "Unauthorized. Set TELEGRAM_SETUP_SECRET (atau CRON_SECRET), lalu kirim header x-setup-secret atau ?secret=...",
    },
    { status: 401 }
  );
}

async function infoBot(req, role) {
  const config = getBotConfig(role);
  const token = getBotToken(role);
  const expectedUrl = resolveWebhookUrl(req, config.path);
  if (!token) {
    return { role, label: config.label, aktif: false, expectedUrl };
  }
  const info = await getTelegramWebhookInfo(token);
  return {
    role,
    label: config.label,
    aktif: true,
    username: usernameBot(role) || null,
    webhook: info,
    expectedUrl,
    urlCocok: !!expectedUrl && info?.url === expectedUrl,
  };
}

// GET — cek info webhook semua bot
export async function GET(req) {
  if (!verifySetupRequest(req)) return setupUnauthorized();

  const bots = [];
  for (const role of DAFTAR_ROLE_BOT) {
    bots.push(await infoBot(req, role));
  }
  return NextResponse.json({
    bots,
    setupSecretConfigured: !!getSetupSecret(),
  });
}

// POST — set webhook + secret token untuk semua bot yang tokennya ada
export async function POST(req) {
  if (!verifySetupRequest(req)) return setupUnauthorized();

  const hasil = [];
  for (const role of DAFTAR_ROLE_BOT) {
    const token = getBotToken(role);
    if (!token) {
      hasil.push({ role, ok: false, error: "Token belum diset" });
      continue;
    }
    const config = getBotConfig(role);
    const url = resolveWebhookUrl(req, config.path);
    if (!url) {
      hasil.push({ role, ok: false, error: "URL webhook belum diset" });
      continue;
    }
    try {
      const data = await registerTelegramWebhook({ token, url });
      if (role === "self") {
        await setBotCommands(BOT_COMMANDS, token);
        // Di grup, bot utama bisa dipanggil lewat menu "/".
        await aturMenuGrup(token, await ambilUsernameBot(role), "Self Management (chat pribadi)");
      } else {
        // Di grup, menu "/" berisi nama bot ini saja.
        await aturMenuGrup(token, await ambilUsernameBot(role), config.label);
      }
      hasil.push({
        role,
        ok: data.ok,
        url: data.url,
        description: data.description,
        terdaftar: data.info?.url || null,
      });
    } catch (err) {
      console.error(`[setup] ${role} error:`, err.message);
      hasil.push({ role, ok: false, error: err.message });
    }
  }

  return NextResponse.json({ ok: hasil.some((b) => b.ok), bots: hasil });
}
