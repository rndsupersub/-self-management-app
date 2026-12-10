#!/usr/bin/env node
// Simpan token bot Telegram baru ke .env.local.
//
// Cara 1 (paling aman):
//   1. Buka Notepad, tempel token tiap bot pada baris sendiri (3 baris).
//   2. Simpan sebagai token.txt di folder proyek ini.
//   3. Jalankan: node scripts/isi-token-telegram.mjs token.txt
//      Skrip akan menyimpan token ke .env.local lalu menghapus token.txt.
//
// Cara 2 (ketik langsung, input disembunyikan):
//   node scripts/isi-token-telegram.mjs

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const ENV_PATH = path.join(process.cwd(), ".env.local");

const BOTS = [
  {
    tokenKey: "TELEGRAM_DAILY_BOT_TOKEN",
    userKey: "TELEGRAM_DAILY_BOT_USERNAME",
    label: "Daily Reminder",
  },
  {
    tokenKey: "TELEGRAM_SUPERSUB_BOT_TOKEN",
    userKey: "TELEGRAM_SUPERSUB_BOT_USERNAME",
    label: "Supersub",
  },
  {
    tokenKey: "TELEGRAM_VELQO_BOT_TOKEN",
    userKey: "TELEGRAM_VELQO_BOT_USERNAME",
    label: "Velqo",
  },
];

function tanyaTersembunyi(teks) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    rl._writeToOutput = () => {};
    process.stdout.write(teks);
    rl.question("", (jawaban) => {
      rl.close();
      process.stdout.write("\n");
      resolve(jawaban.trim());
    });
  });
}

async function cekToken(token) {
  const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `HTTP ${res.status}`);
  }
  return data.result.username;
}

function setVar(lines, key, value) {
  const re = new RegExp(`^\\s*${key}\\s*=`);
  const index = lines.findIndex((line) => re.test(line));
  if (index >= 0) {
    lines[index] = `${key}=${value}`;
  } else {
    lines.push(`${key}=${value}`);
  }
}

function ambilTokenDariFile(filePath) {
  const isi = fs.readFileSync(filePath, "utf8");
  const baris = isi
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => !line.startsWith("#"));

  // Baris kosong di tengah berarti bot itu dilewati.
  while (baris.length > 0 && baris[baris.length - 1] === "") baris.pop();
  return baris;
}

async function main() {
  if (!fs.existsSync(ENV_PATH)) {
    console.error(`File tidak ditemukan: ${ENV_PATH}`);
    process.exit(1);
  }

  const argumen = process.argv.slice(2).filter((a) => a !== "--file");
  const filePath = argumen[0];

  let daftarToken = [];

  if (filePath) {
    if (!fs.existsSync(filePath)) {
      console.error(`File token tidak ditemukan: ${filePath}`);
      process.exit(1);
    }
    daftarToken = ambilTokenDariFile(filePath);
    if (daftarToken.every((t) => !t)) {
      console.error("File token kosong.");
      process.exit(1);
    }
    if (daftarToken.length > BOTS.length) {
      console.error(`Isi file maksimal ${BOTS.length} token.`);
      process.exit(1);
    }
    console.log(`Membaca ${daftarToken.length} token dari ${filePath}\n`);
  }

  const lines = fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/);
  const tersimpan = [];

  for (let i = 0; i < BOTS.length; i += 1) {
    const bot = BOTS[i];

    let token;
    if (filePath) {
      if (i >= daftarToken.length) break;
      token = daftarToken[i];
    } else {
      console.log("");
      token = await tanyaTersembunyi(`Token ${bot.label} (Enter untuk lewati): `);
    }

    if (!token) {
      console.log(`  ${bot.label}: dilewati.`);
      continue;
    }

    if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token)) {
      console.log(`  ${bot.label}: bentuk token tidak benar. Dilewati.`);
      continue;
    }

    try {
      const username = await cekToken(token);
      setVar(lines, bot.tokenKey, token);
      setVar(lines, bot.userKey, username);
      tersimpan.push(`${bot.label} -> @${username}`);
      console.log(`  ${bot.label}: OK, @${username}`);
    } catch (error) {
      console.log(`  ${bot.label}: ditolak Telegram (${error.message}). Dilewati.`);
    }
  }

  if (tersimpan.length === 0) {
    console.log("\nTidak ada token yang disimpan. .env.local tidak berubah.");
    return;
  }

  fs.writeFileSync(ENV_PATH, lines.join("\n"), "utf8");
  console.log(`\n${tersimpan.length} token disimpan ke .env.local:`);
  for (const baris of tersimpan) console.log(`- ${baris}`);

  if (filePath) {
    fs.unlinkSync(filePath);
    console.log(`\n${filePath} sudah dihapus.`);
  }

  console.log("Restart dev server supaya nilai baru terbaca.");
}

main().catch((error) => {
  console.error("Gagal:", error.message);
  process.exit(1);
});
