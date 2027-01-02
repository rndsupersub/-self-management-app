// lib/urutKegiatan.js
// Satu aturan urutan untuk daftar kegiatan di Kalender Pekerjaan.

export function rentangTanggalKegiatan(kegiatan) {
  return {
    mulai: kegiatan?.tanggalMulai || kegiatan?.tanggal || "",
    selesai: kegiatan?.tanggalSelesai || kegiatan?.tanggal || kegiatan?.tanggalMulai || "",
  };
}

export function cocokFilterStatusKegiatan(kegiatan, status) {
  if (status === "belum") return kegiatan?.status !== "selesai";
  if (status === "selesai") return kegiatan?.status === "selesai";
  return true;
}

function bandingTanggal(a, b) {
  const kiri = String(a || "");
  const kanan = String(b || "");
  if (kiri === kanan) return 0;
  if (!kiri) return 1;
  if (!kanan) return -1;
  return kiri.localeCompare(kanan);
}

// Urutan: tanggal mulai, tanggal selesai, lalu judul. Kegiatan tanpa tanggal
// diletakkan di akhir. Kegiatan yang baru dimasukkan dengan tanggal kemarin
// akan masuk ke posisi tanggalnya, bukan ke urutan terakhir.
export function urutkanKegiatanMenurutTanggal(daftar, ambilRentang = rentangTanggalKegiatan) {
  return (daftar || [])
    .map((kegiatan, urutanAwal) => ({ kegiatan, urutanAwal }))
    .sort((a, b) => {
      const rentangA = ambilRentang(a.kegiatan) || {};
      const rentangB = ambilRentang(b.kegiatan) || {};
      return (
        bandingTanggal(rentangA.mulai, rentangB.mulai) ||
        bandingTanggal(rentangA.selesai, rentangB.selesai) ||
        String(a.kegiatan.judul || "").localeCompare(String(b.kegiatan.judul || ""), "id", {
          numeric: true,
          sensitivity: "base",
        }) ||
        a.urutanAwal - b.urutanAwal
      );
    })
    .map(({ kegiatan }) => kegiatan);
}
