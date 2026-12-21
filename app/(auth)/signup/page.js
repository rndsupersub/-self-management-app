// app/(auth)/signup/page.js
"use client";

import { useState, useEffect } from "react";
import { signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from "firebase/auth";
import { auth, provider, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { hashPassword, validatePassword, validateEmail, nowISO } from "@/lib/authdata";
import { TEMPLATE_VERSION } from "@/lib/akunBaru";
import { perluRedirectGoogle } from "@/lib/googleAuth";
import { UserPlus, User, Eye, EyeOff, CheckCircle2 } from "lucide-react";

export default function Signup() {
  const [step, setStep] = useState("choose");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [googleUser, setGoogleUser] = useState(null);
  const [nama, setNama] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [lihatPassword, setLihatPassword] = useState(false);
  const [lihatKonfirmasi, setLihatKonfirmasi] = useState(false);

  const router = useRouter();

  const lanjutkanSignupGoogle = async (user) => {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists() && userSnap.data().passwordHash) {
      setError("Akun ini udah terdaftar sebagai User. Silakan login.");
      return false;
    }

    setGoogleUser({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || "",
      photoURL: user.photoURL || "",
    });
    setNama(user.displayName || "");
    setStep("form");
    return true;
  };

  const handleGoogleSignup = async () => {
    setLoading(true);
    setError("");

    try {
      const result = await signInWithPopup(auth, provider);
      await lanjutkanSignupGoogle(result.user);
      setLoading(false);
    } catch (err) {
      // Popup bisa gagal karena skrip Google diblokir jaringan. Coba jalur
      // pengalihan halaman yang tidak membutuhkan skrip tersebut.
      if (perluRedirectGoogle(err)) {
        console.warn("[signup] Popup gagal, mencoba lewat pengalihan halaman:", err?.code);
        try {
          await signInWithRedirect(auth, provider);
          return; // halaman akan dialihkan ke Google
        } catch (err2) {
          console.error("[signup] Redirect error:", err2);
          setError("Sign up gagal: " + err2.message);
          setLoading(false);
          return;
        }
      }
      console.error("[signup] Error:", err);
      setError("Sign up gagal: " + err.message);
      setLoading(false);
    }
  };

  // Lanjutkan pendaftaran setelah kembali dari halaman Google.
  useEffect(() => {
    let aktif = true;
    (async () => {
      try {
        const hasil = await getRedirectResult(auth);
        if (!aktif || !hasil?.user) return;
        setLoading(true);
        await lanjutkanSignupGoogle(hasil.user);
        if (aktif) setLoading(false);
      } catch (err) {
        console.error("[signup] Redirect result error:", err);
        if (aktif) {
          setError("Sign up gagal: " + err.message);
          setLoading(false);
        }
      }
    })();
    return () => {
      aktif = false;
    };
  }, []);

  const handleSubmit = async () => {
    setError("");

    const emailCheck = validateEmail(googleUser.email);
    if (!emailCheck.valid) {
      setError(emailCheck.error);
      return;
    }
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.error);
      return;
    }
    if (password !== passwordConfirm) {
      setError("Password dan konfirmasi password nggak sama.");
      return;
    }

    setLoading(true);
    try {
      const passwordHash = await hashPassword(password);

      const userRef = doc(db, "users", googleUser.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        // Jangan timpa role akun yang sudah ada (mis. akun Viewer lama).
        await setDoc(userRef, {
          email: googleUser.email,
          nama: nama || googleUser.displayName,
          photoURL: googleUser.photoURL,
          passwordHash,
          templateVersion: TEMPLATE_VERSION,
          updatedAt: nowISO(),
        }, { merge: true });
      } else {
        await setDoc(userRef, {
          email: googleUser.email,
          nama: nama || googleUser.displayName,
          photoURL: googleUser.photoURL,
          passwordHash,
          templateVersion: TEMPLATE_VERSION,
          role: "owner",
          createdAt: nowISO(),
          updatedAt: nowISO(),
        });
      }

      // Lepas sesi Google supaya halaman login dimulai dari awal.
      try {
        await signOut(auth);
      } catch (err) {}

      setStep("success");
      setLoading(false);
    } catch (err) {
      console.error("[signup] Submit error:", err);
      setError("Gagal daftar: " + err.message);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (step === "success") {
      const t = setTimeout(() => {
        router.push("/login");
      }, 3000);
      return () => clearTimeout(t);
    }
  }, [step, router]);

  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-white/50">
          Self Management
        </span>
        <div>
          <p className="auth-brand-judul">Buat akun.</p>
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-white/60">
            Anda mulai dari halaman kosong. Isi sesuai pekerjaan Anda.
          </p>
        </div>
        <span className="text-xs text-white/35">Self Management</span>
      </aside>

      <main className="auth-panel">
        <div className="auth-form">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">
            Daftar akun
          </p>
          <h1 className="auth-judul mt-2">
            {step === "choose" && "Buat akun."}
            {step === "form" && "Lengkapi akun Anda."}
            {step === "success" && "Pendaftaran selesai."}
          </h1>

          {step === "choose" && (
            <div className="mt-8">
              <p className="text-sm leading-relaxed text-stone-500">
                Daftar dengan akun Google, lalu buat password.
              </p>

              <button
                className="btn btn-primary mt-6 w-full gap-2"
                onClick={() => handleGoogleSignup()}
                disabled={loading}
              >
                {loading ? <span className="loading loading-spinner loading-sm" /> : <User size={17} />}
                {loading ? "Menghubungkan..." : "Daftar sebagai User"}
              </button>
              <p className="mt-3 text-xs text-stone-400">
                Gunakan akun Google Anda.
              </p>

              <div className="auth-divider my-7">atau</div>

              <button
                className="btn btn-outline w-full gap-2 border-stone-300 text-stone-700"
                onClick={() => router.push("/viewer")}
                disabled={loading}
              >
                <Eye size={16} /> Buka Viewer (tanpa login)
              </button>

              <button
                className="mt-7 text-sm text-stone-500 transition hover:text-stone-900"
                onClick={() => router.push("/login")}
              >
                Sudah punya akun? <span className="font-semibold text-stone-900">Login</span>
              </button>
            </div>
          )}

          {step === "form" && googleUser && (
            <div className="mt-8">
              <div className="flex items-center gap-3">
                {googleUser.photoURL && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={googleUser.photoURL} alt="avatar" className="h-10 w-10 rounded-full" />
                )}
                <div className="min-w-0 text-left">
                  <p className="truncate text-sm font-semibold text-stone-900">{googleUser.displayName}</p>
                  <p className="truncate text-xs text-stone-500">{googleUser.email}</p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="auth-label" htmlFor="signup-nama">Nama panggilan</label>
                  <input
                    id="signup-nama"
                    type="text"
                    className="input w-full"
                    placeholder="Nama panggilan"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                  />
                </div>

                <div>
                  <label className="auth-label" htmlFor="signup-password">Password (min 6 karakter)</label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={lihatPassword ? "text" : "password"}
                      className="input w-full pr-10"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setLihatPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-center text-stone-400 hover:text-stone-800"
                      title={lihatPassword ? "Sembunyikan password" : "Lihat password"}
                      aria-label={lihatPassword ? "Sembunyikan password" : "Lihat password"}
                    >
                      {lihatPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="auth-label" htmlFor="signup-konfirmasi">Konfirmasi password</label>
                  <div className="relative">
                    <input
                      id="signup-konfirmasi"
                      type={lihatKonfirmasi ? "text" : "password"}
                      className="input w-full pr-10"
                      placeholder="Ulangi password"
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setLihatKonfirmasi((v) => !v)}
                      className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-center text-stone-400 hover:text-stone-800"
                      title={lihatKonfirmasi ? "Sembunyikan password" : "Lihat password"}
                      aria-label={lihatKonfirmasi ? "Sembunyikan password" : "Lihat password"}
                    >
                      {lihatKonfirmasi ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                className="btn btn-primary mt-6 w-full gap-2"
                onClick={handleSubmit}
                disabled={loading}
              >
                {loading ? <span className="loading loading-spinner loading-sm" /> : <UserPlus size={17} />}
                {loading ? "Mendaftarkan..." : "Daftar Sekarang"}
              </button>

              <button
                className="mt-4 text-sm text-stone-500 transition hover:text-stone-900"
                onClick={() => {
                  setStep("choose");
                  setGoogleUser(null);
                  setPassword("");
                  setPasswordConfirm("");
                }}
                disabled={loading}
              >
                â† Batal
              </button>
            </div>
          )}

          {step === "success" && (
            <div className="mt-8">
              <div className="flex items-center gap-3 rounded-lg bg-stone-100 px-4 py-4">
                <CheckCircle2 size={22} className="shrink-0 text-green-700" />
                <div>
                  <p className="text-sm font-semibold text-stone-900">Berhasil daftar!</p>
                  <p className="mt-0.5 text-sm text-stone-500">
                    Anda akan diarahkan ke halaman login dalam 3 detik...
                  </p>
                </div>
              </div>
              <span className="loading loading-dots loading-sm mt-4 text-stone-500"></span>
            </div>
          )}

          {error && (
            <div className="alert alert-error mt-5 py-2 text-xs">
              <span>{error}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
