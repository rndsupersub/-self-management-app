#!/usr/bin/env node
// scripts/telegram-setup.mjs
// Cek & daftarin webhook SEMUA bot Telegram sekaligus.
//
//   npm run telegram:setup                      # cek status semua bot
//   npm run telegram:setup -- --url=https://domain-lo.com
//   npm run telegram:setup -- --status
//
// Token dibaca dari .env.local / environment. Nggak ada yang dicetak.
// Secret token tiap bot diturunkan dari token bot itu (sama dengan
// lib/telegramSecurity.js), jadi server dan Telegram selalu cocok.

import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const envFile = resolve(process.cwd(), ".env.local");
const env = { ...process.env };

if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!env[key]) env[key] = value;
  }
}

const BOTS = [
  { role: "self", label: "Self Management", tokenEnv: "TELEGRAM_BOT_TOKEN", path: "/api/telegram" },
  { role: "daily", label: "Daily Reminder", tokenEnv: "TELEGRAM_DAILY_BOT_TOKEN", path: "/api/telegram/daily" },
  { role: "supersub", label: "Proyek Supersub", tokenEnv: "TELEGRAM_SUPERSUB_BOT_TOKEN", path: "/api/telegram/proyek/supersub" },
  { role: "velqo", label: "Proyek Velqo", tokenEnv: "TELEGRAM_VELQO_BOT_TOKEN", path: "/api/telegram/proyek/velqo" },
];

const args = process.argv.slice(2);
const argValue = (name) => {
  const found = args.find((a) => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : "";
};

const statusOnly = args.includes("--status");

function safeSecret(value) {
  return String(value || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 256);
}

function webhookSecret(token) {
  const explicit = safeSecret(env.TELEGRAM_WEBHOOK_SECRET);
  if (explicit) return explicit;
  if (!token) return "";
  return createHash("sha256").update(`telegram-webhook:${token}`).digest("hex");
}

function baseUrl() {
  const explicit = (argValue("url") || env.TELEGRAM_WEBHOOK_URL || "").trim();
  if (explicit) {
    const clean = explicit.replace(/\/+$/, "");
    return clean.endsWith("/api/telegram") ? clean.slice(0, -"api/telegram".length) : clean;
  }
  return (
    env.NEXT_PUBLIC_APP_URL ||
    env.NEXT_PUBLIC_SITE_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "")
  )
    .trim()
    .replace(/\/+$/, "");
}

async function telegram(token, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: payload ? "POST" : "GET",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  return res.json();
}

function ringkas(info, expectedUrl) {
  return {
    url: info?.url || "(belum terdaftar)",
    cocokDenganEnv: expectedUrl ? info?.url === expectedUrl : null,
    pendingUpdate: info?.pending_update_count ?? 0,
    lastError: info?.last_error_message || null,
    lastErrorAt: info?.last_error_date
      ? new Date(info.last_error_date * 1000).toISOString()
      : null,
  };
}

async function main() {
  const base = baseUrl();
  let adaToken = false;
  const hasil = [];

  for (const bot of BOTS) {
    const token = String(env[bot.tokenEnv] || "").trim();
    if (!token) {
      hasil.push({ role: bot.role, label: bot.label, aktif: false, tokenEnv: bot.tokenEnv });
      continue;
    }
    adaToken = true;
    const info = await telegram(token, "getWebhookInfo");
    if (!info.ok) {
      hasil.push({ role: bot.role, label: bot.label, aktif: true, error: info.description });
      continue;
    }
    const expectedUrl = base ? `${base}${bot.path}` : "";
    const urlTarget = expectedUrl || info.result?.url || "";

    if (statusOnly || !urlTarget) {
      hasil.push({
        role: bot.role,
        label: bot.label,
        aktif: true,
        ...ringkas(info.result, urlTarget),
        secretSiap: !!webhookSecret(token),
      });
      continue;
    }

    const set = await telegram(token, "setWebhook", {
      url: urlTarget,
      secret_token: webhookSecret(token),
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: false,
    });
    const infoBaru = await telegram(token, "getWebhookInfo");
    hasil.push({
      role: bot.role,
      label: bot.label,
      aktif: true,
      didaftarkan: set.ok,
      error: set.ok ? null : set.description,
      ...ringkas(infoBaru.result, urlTarget),
    });
  }

  if (!adaToken) {
    console.error(
      "✖ Belum ada token bot. Isi TELEGRAM_BOT_TOKEN (bot utama) minimal, lalu token bot lain sesuai kebutuhan."
    );
    process.exit(1);
  }

  console.log(statusOnly ? "📡 Status webhook semua bot:" : "📡 Hasil setup webhook:");
  console.log(JSON.stringify(hasil, null, 2));

  const belum = hasil.filter((b) => !b.aktif);
  if (belum.length > 0) {
    console.log("\nℹ Bot yang belum diset (opsional kalau belum dipakai):");
    belum.forEach((b) => console.log(`  - ${b.label}: isi ${b.tokenEnv}`));
  }
  if (!base) {
    console.log("\nℹ URL publik belum diketahui. Jalankan:");
    console.log("  npm run telegram:setup -- --url=https://domain-lo.com");
  }
}

main().catch((err) => {
  console.error("✖ Error:", err.message);
  process.exit(1);
});
