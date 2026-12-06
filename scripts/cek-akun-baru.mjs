// scripts/cek-akun-baru.mjs
// Cek cepat: akun baru memakai template netral, akun lama tidak tersentuh.
import { isAkunBaru, isAkunPristine, TEMPLATE_VERSION } from "../lib/akunBaru.js";
import { pakaiTemplate, perluTulisTemplate } from "../lib/templateAkun.js";
import { samaData } from "../lib/sama.js";
import { DEFAULT_PT, DEFAULT_PT_BARU } from "../lib/pekerjaanData.js";
import { DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU } from "../lib/defaultData.js";
import { DEFAULT_KATEGORI as DEFAULT_KATEGORI_BELAJAR, DEFAULT_KATEGORI_BARU as DEFAULT_KATEGORI_BELAJAR_BARU } from "../lib/belajarData.js";
import { DEFAULT_BEDAH_BUKU, DEFAULT_BEDAH_BUKU_BARU } from "../lib/bedahBukuData.js";
import { YOUTUBE_CHANNELS, YOUTUBE_CHANNELS_BARU } from "../lib/youtubeData.js";
import { DEFAULT_JADWAL, DEFAULT_JADWAL_BARU } from "../lib/jadwalData.js";
import { DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU } from "../lib/bisnisData.js";
import { DEFAULT_DOMPET, DEFAULT_DOMPET_BARU, DEFAULT_GOALS, DEFAULT_GOALS_BARU, DEFAULT_SUMBER_PEMASUKAN, DEFAULT_SUMBER_PEMASUKAN_BARU, DEFAULT_KATEGORI as DEFAULT_KATEGORI_KEUANGAN, DEFAULT_KATEGORI_BARU as DEFAULT_KATEGORI_KEUANGAN_BARU } from "../lib/keuanganData.js";

const akunBaru = { templateVersion: TEMPLATE_VERSION };
const akunUjiBaru = { createdAt: "2026-12-06T13:00:00.000Z" };
const akunLama = { createdAt: "2026-12-01T08:00:00.000Z" };
const akunEdit = { templateVersion: TEMPLATE_VERSION, pekerjaan: [{ id: "pt_saya", nama: "PT Saya", brands: [] }] };

const hasil = [];
const cek = (nama, benar) => hasil.push({ nama, lulus: Boolean(benar) });

cek("akun bertanda templateVersion 2 dianggap baru", isAkunBaru(akunBaru));
cek("akun uji yang dibuat setelah template netral dianggap baru", isAkunBaru(akunUjiBaru));
cek("akun lama tetap dianggap lama", !isAkunBaru(akunLama));
cek("akun uji yang masih berisi PT template dianggap baru", isAkunBaru({ pekerjaan: DEFAULT_PT, bisnisBrands: [], activities: [] }));
cek("akun dengan kegiatan nyata tidak dianggap baru", !isAkunBaru({
  pekerjaan: [{ ...DEFAULT_PT[0], brands: [{ ...DEFAULT_PT[0].brands[0], kegiatan: [{ id: "kegiatan_nyata" }] }] }],
  bisnisBrands: [],
}));
cek("PT buatan sendiri tidak dianggap template", !isAkunPristine({ pekerjaan: [{ id: "pt_saya", nama: "PT Saya", brands: [] }] }));
cek("PT template dengan field tambahan tetap dianggap pristine", isAkunPristine({
  pekerjaan: [{
    ...DEFAULT_PT[0],
    vendorStatus: "baru",
    brands: DEFAULT_PT[0].brands.map((brand) => ({ ...brand, vendorStatus: "baru" })),
  }],
  bisnisBrands: [],
}));
cek("akun baru memakai PT kosong", samaData(pakaiTemplate(akunBaru, undefined, DEFAULT_PT, DEFAULT_PT_BARU), DEFAULT_PT_BARU));
cek("akun baru yang masih berisi PT lama dibersihkan", samaData(pakaiTemplate(akunBaru, DEFAULT_PT, DEFAULT_PT, DEFAULT_PT_BARU), DEFAULT_PT_BARU));
cek("akun lama tetap memakai PT lama", samaData(pakaiTemplate(akunLama, undefined, DEFAULT_PT, DEFAULT_PT_BARU), DEFAULT_PT));
cek("data yang sudah diedit user tidak ditimpa", samaData(pakaiTemplate(akunEdit, akunEdit.pekerjaan, DEFAULT_PT, DEFAULT_PT_BARU), akunEdit.pekerjaan));
cek("aktivitas baru tidak berisi NPD", !DEFAULT_ACTIVITIES_BARU.some((a) => a.id === "npd"));
cek("aktivitas baru tidak berisi hafalan", !DEFAULT_ACTIVITIES_BARU.some((a) => a.id === "hafalan"));
cek("aktivitas lama tetap punya NPD", DEFAULT_ACTIVITIES.some((a) => a.id === "npd"));
cek("kurikulum belajar baru kosong", Array.isArray(DEFAULT_KATEGORI_BELAJAR_BARU) && DEFAULT_KATEGORI_BELAJAR_BARU.length === 0);
cek("kurikulum belajar lama berisi data", Array.isArray(DEFAULT_KATEGORI_BELAJAR) && DEFAULT_KATEGORI_BELAJAR.length > 0);
cek("bedah buku baru tanpa buku contoh", Array.isArray(DEFAULT_BEDAH_BUKU_BARU.buku) && DEFAULT_BEDAH_BUKU_BARU.buku.length === 0);
cek("buku contoh lama memang buku pemilik", DEFAULT_BEDAH_BUKU.buku?.[0]?.id === "pdma");
cek("channel YouTube baru kosong", Array.isArray(YOUTUBE_CHANNELS_BARU) && YOUTUBE_CHANNELS_BARU.length === 0);
cek("akun baru tidak memakai channel lama", samaData(pakaiTemplate(akunBaru, YOUTUBE_CHANNELS, YOUTUBE_CHANNELS, YOUTUBE_CHANNELS_BARU), YOUTUBE_CHANNELS_BARU));
cek("akun baru tidak memakai jadwal pemilik", samaData(pakaiTemplate(akunBaru, DEFAULT_JADWAL, DEFAULT_JADWAL, DEFAULT_JADWAL_BARU), DEFAULT_JADWAL_BARU));
cek("akun baru tidak memakai brand bisnis pemilik", samaData(pakaiTemplate(akunBaru, DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU), DEFAULT_BISNIS_BRANDS_BARU));
cek("akun baru tidak memakai dompet pemilik", samaData(pakaiTemplate(akunBaru, DEFAULT_DOMPET, DEFAULT_DOMPET, DEFAULT_DOMPET_BARU), DEFAULT_DOMPET_BARU));
cek("akun baru tidak memakai target keuangan pemilik", samaData(pakaiTemplate(akunBaru, DEFAULT_GOALS, DEFAULT_GOALS, DEFAULT_GOALS_BARU), DEFAULT_GOALS_BARU));
cek("akun baru tidak memakai sumber gaji pemilik", samaData(pakaiTemplate(akunBaru, DEFAULT_SUMBER_PEMASUKAN, DEFAULT_SUMBER_PEMASUKAN, DEFAULT_SUMBER_PEMASUKAN_BARU), DEFAULT_SUMBER_PEMASUKAN_BARU));
cek("akun baru tidak memakai kategori gaji pemilik", samaData(pakaiTemplate(akunBaru, DEFAULT_KATEGORI_KEUANGAN, DEFAULT_KATEGORI_KEUANGAN, DEFAULT_KATEGORI_KEUANGAN_BARU), DEFAULT_KATEGORI_KEUANGAN_BARU));
cek("kurikulum belajar lama tidak dipakai akun baru", samaData(pakaiTemplate(akunBaru, DEFAULT_KATEGORI_BELAJAR, DEFAULT_KATEGORI_BELAJAR, DEFAULT_KATEGORI_BELAJAR_BARU), DEFAULT_KATEGORI_BELAJAR_BARU));
cek("perlu tulis template saat field lama masih menempel", perluTulisTemplate(akunBaru, DEFAULT_PT, DEFAULT_PT));
cek("tidak perlu tulis template kalau user sudah mengedit", !perluTulisTemplate(akunEdit, akunEdit.pekerjaan, DEFAULT_PT));

const gagal = hasil.filter((h) => !h.lulus);
console.log(JSON.stringify({ total: hasil.length, lulus: hasil.length - gagal.length, gagal }, null, 2));
if (gagal.length > 0) process.exit(1);
