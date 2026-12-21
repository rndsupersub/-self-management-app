// tests/googleAuth.test.mjs
// Tes pemilihan jalur cadangan login Google (popup gagal -> redirect).
// Jalankan:
//   node --test tests/googleAuth.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import { perluRedirectGoogle } from "../lib/googleAuth.js";

test("gangguan jaringan/skrip Google dicoba lewat pengalihan halaman", () => {
  for (const code of [
    "auth/internal-error",
    "auth/network-request-failed",
    "auth/operation-not-supported-in-this-environment",
    "auth/popup-blocked",
    "auth/web-storage-unsupported",
    "auth/timeout",
  ]) {
    assert.equal(perluRedirectGoogle({ code }), true, code);
  }
});

test("error pilihan pengguna atau konfigurasi tidak diulang lewat redirect", () => {
  for (const code of [
    "auth/popup-closed-by-user",
    "auth/cancelled-popup-request",
    "auth/unauthorized-domain",
    "auth/invalid-api-key",
    "auth/too-many-requests",
  ]) {
    assert.equal(perluRedirectGoogle({ code }), false, code);
  }
});

test("error tanpa kode tidak dianggap perlu redirect", () => {
  assert.equal(perluRedirectGoogle(null), false);
  assert.equal(perluRedirectGoogle(new Error("x")), false);
});
