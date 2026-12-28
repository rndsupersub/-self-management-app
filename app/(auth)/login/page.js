// app/(auth)/login/page.js
"use client";

import { useEffect, useState } from "react";
import { signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from "firebase/auth";
import { auth, provider, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { verifyPassword, hashPassword } from "@/lib/authdata";
import { perluRedirectGoogle } from "@/lib/googleAuth";
import { User, Eye, EyeOff, Lock, ArrowRight, Save, CheckCircle2, AlertTriangle } from "lucide-react";

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("choose"); // "choose" | "password" | "reset"
  const [password, setPassword] = useState("");
  const [lihatPassword, setLihatPassword] = useState(false);
  const [userData, setUserData] = useState(null);
  const [error, setError] = useState("");

  // State buat Lupa Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [lihatBaru, setLihatBaru] = useState(false);
  const [lihatKonfirmasi, setLihatKonfirmasi] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);

  const router = useRouter();

  const prosesUserGoogle = async (user) => {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      // Bedakan akun yang belum pernah daftar dengan akun Viewer lama,
      // supaya pesannya jelas dan tidak menyuruh orang menebak.
      let viewerLama = false;
      try {
        const viewerSnap = await getDoc(doc(db, "viewers", user.uid));
        viewerLama = viewerSnap.exists();
      } catch (err) {}

      await signOut(auth);
      setError(
        viewerLama
          ? "Akun ini terdaftar sebagai Viewer lama. Viewer sekarang tidak perlu login. Silakan Sign Up sebagai User dengan akun Google yang sama untuk membuat workspace sendiri."
          : "Akun ini belum terdaftar sebagai User. Silakan Sign Up dulu."
      );
      return false;
    }

    const data = userSnap.data();
    if (!data.passwordHash) {
      await signOut(auth);
      setError("Akun ini belum punya password. Silakan Sign Up ulang.");
      return false;
    }

    setUserData({ ...data, _uid: user.uid });
    setStep("password");
    return true;
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError("");

    try {
      const result = await signInWithPopup(auth, provider);
      await prosesUserGoogle(result.user);
      setLoading(false);
    } catch (err) {
      // Popup bisa gagal karena skrip Google diblokir jaringan. Coba jalur
      // pengalihan halaman yang tidak membutuhkan skrip tersebut.
      if (perluRedirectGoogle(err)) {
        console.warn("[login] Popup gagal, mencoba lewat pengalihan halaman:", err?.code);
        try {
          await signInWithRedirect(auth, provider);
          return; // halaman akan dialihkan ke Google
        } catch (err2) {
          console.error("[login] Redirect error:", err2);
          setError("Login gagal: " + err2.message);
          setLoading(false);
          return;
        }
      }
      console.error("[login] Error:", err);
      setError("Login gagal: " + err.message);
      setLoading(false);
    }
  };

  // Selesaikan login setelah kembali dari halaman Google (signInWithRedirect).
  useEffect(() => {
    let aktif = true;
    (async () => {
      try {
        const hasil = await getRedirectResult(auth);
        if (!aktif || !hasil?.user) return;
        setLoading(true);
        await prosesUserGoogle(hasil.user);
        if (aktif) setLoading(false);
      } catch (err) {
        console.error("[login] Redirect result error:", err);
        if (aktif) {
          setError("Login gagal: " + err.message);
          setLoading(false);
        }
      }
    })();
    return () => {
      aktif = false;
    };
  }, []);

  const handleVerifyPassword = async () => {
    if (!password) {
      setError("Password wajib diisi.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const valid = await verifyPassword(password, userData.passwordHash);
      if (!valid) {
        setError("Password salah. Coba lagi.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
    } catch (err) {
      console.error("[login] Verify error:", err);
      setError("Terjadi error: " + err.message);
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setResetError("");
    setResetSuccess(false);

    if (newPassword.length < 6) {
      setResetError("Password minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Password dan konfirmasi nggak sama.");
      return;
    }

    setLoading(true);
    try {
      const newHash = await hashPassword(newPassword);
      
      await setDoc(doc(db, "users", userData._uid), { passwordHash: newHash }, { merge: true });

      // Update state lokal biar langsung sinkron
      setUserData({ ...userData, passwordHash: newHash });
      setResetSuccess(true);
      setNewPassword("");
      setConfirmPassword("");
      
      // Balik ke step password setelah 2 detik
      setTimeout(() => {
        setStep("password");
        setResetSuccess(false);
      }, 2000);

    } catch (err) {
      console.error("[reset] Error:", err);
      setResetError("Gagal reset password: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    await signOut(auth);
    setStep("choose");
    setPassword("");
    setLihatPassword(false);
    setLihatBaru(false);
    setLihatKonfirmasi(false);
    setUserData(null);
    setError("");
    setResetError("");
    setResetSuccess(false);
  };

  const namaTampil = userData ? userData.nama || userData.email : "";

  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <div className="auth-brand-atas"><span className="auth-brand-mark">SM</span>SELF MANAGEMENT</div>
        <div>
          <p className="auth-brand-judul">Ruang kerja<em>pribadi.</em></p>
          <p className="auth-brand-keterangan">Catat pekerjaan, keuangan, belajar, dan kebiasaan dalam satu tempat.</p>
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-form">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">
            {step === "reset" ? "Reset password" : step === "password" ? "Password" : "Selamat datang"}
          </p>
          <h1 className="auth-judul mt-2">
            {step === "choose" && "Masuk"}
            {step === "password" && userData && <>Halo, {namaTampil}.</>}
            {step === "reset" && userData && "Buat password baru."}
          </h1>
          {step === "choose" && (
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone-500">
              Gunakan akun Google yang sudah terdaftar di Self Management. Setelah akun dikenali, masukkan password akun Anda.
            </p>
          )}

          {step === "choose" && (
            <div className="mt-8">
              <button
                className="btn btn-primary w-full gap-2"
                onClick={() => handleGoogleLogin()}
                disabled={loading}
              >
                {loading ? <span className="loading loading-spinner loading-sm" /> : <User size={17} />}
                {loading ? "Menghubungkan..." : "Lanjut dengan Google"}
              </button>
              <p className="mt-3 text-xs text-stone-400">
                Password diminta setelah akun Google dikenali.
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
                onClick={() => router.push("/signup")}
              >
                Belum punya akun? <span className="font-semibold text-stone-900">Sign Up</span>
              </button>
            </div>
          )}

          {step === "password" && userData && (
            <div className="mt-8">
              <p className="text-sm leading-relaxed text-stone-500">
                Masukkan password akun Anda untuk melanjutkan.
              </p>

              <div className="mt-6">
                <label className="auth-label" htmlFor="login-password">Password</label>
                <div className="relative w-full">
                  <span className="auth-ikon-field">
                    <Lock size={16} />
                  </span>
                  <input
                    id="login-password"
                    type={lihatPassword ? "text" : "password"}
                    className="input w-full pl-10 pr-10"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleVerifyPassword()}
                    autoFocus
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

              <button
                className="btn btn-primary mt-5 w-full gap-2"
                onClick={handleVerifyPassword}
                disabled={loading || !password}
              >
                {loading ? <span className="loading loading-spinner loading-sm" /> : <ArrowRight size={17} />}
                {loading ? "Memverifikasi..." : "Masuk"}
              </button>

              <div className="mt-4 flex w-full items-center justify-between text-sm">
                <button
                  className="text-stone-500 transition hover:text-stone-900"
                  onClick={handleCancel}
                  disabled={loading}
                >
                  ← Batal
                </button>
                <button
                  className="text-stone-500 transition hover:text-stone-900"
                  onClick={() => { setStep("reset"); setError(""); }}
                  disabled={loading}
                >
                  Lupa password?
                </button>
              </div>
            </div>
          )}

          {step === "reset" && userData && (
            <div className="mt-8">
              <p className="text-sm leading-relaxed text-stone-500">
                Bikin password baru untuk <span className="font-semibold text-stone-800">{namaTampil}</span>. Pastikan password baru Anda diingat.
              </p>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="auth-label" htmlFor="login-pass-baru">Password baru</label>
                  <div className="relative w-full">
                    <span className="auth-ikon-field">
                      <Lock size={16} />
                    </span>
                    <input
                      id="login-pass-baru"
                      type={lihatBaru ? "text" : "password"}
                      className="input w-full pl-10 pr-10"
                      placeholder="Minimal 6 karakter"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setLihatBaru((v) => !v)}
                      className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-center text-stone-400 hover:text-stone-800"
                      title={lihatBaru ? "Sembunyikan password" : "Lihat password"}
                      aria-label={lihatBaru ? "Sembunyikan password" : "Lihat password"}
                    >
                      {lihatBaru ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="auth-label" htmlFor="login-pass-konfirmasi">Konfirmasi password baru</label>
                  <div className="relative w-full">
                    <span className="auth-ikon-field">
                      <Lock size={16} />
                    </span>
                    <input
                      id="login-pass-konfirmasi"
                      type={lihatKonfirmasi ? "text" : "password"}
                      className="input w-full pl-10 pr-10"
                      placeholder="Ulangi password baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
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

              {resetError && (
                <div className="alert alert-error mt-4 py-2 text-xs">
                  <AlertTriangle size={14} /> <span>{resetError}</span>
                </div>
              )}

              {resetSuccess && (
                <div className="alert alert-success mt-4 py-2 text-xs">
                  <CheckCircle2 size={14} /> <span>Password berhasil diubah! Mengalihkan...</span>
                </div>
              )}

              <button
                className="btn btn-primary mt-5 w-full gap-2"
                onClick={handleResetPassword}
                disabled={loading || !newPassword || !confirmPassword || resetSuccess}
              >
                {loading ? <span className="loading loading-spinner loading-sm" /> : <Save size={17} />}
                {loading ? "Menyimpan..." : "Simpan Password Baru"}
              </button>

              <button
                className="btn btn-ghost mt-2 w-full text-stone-500"
                onClick={() => { setStep("password"); setNewPassword(""); setConfirmPassword(""); setResetError(""); }}
                disabled={loading || resetSuccess}
              >
                â† Batal reset
              </button>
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
