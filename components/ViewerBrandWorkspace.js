// components/ViewerBrandWorkspace.js
"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  Factory,
  FileText,
  Lightbulb,
} from "lucide-react";
import KalenderPekerjaan from "@/components/KalenderPekerjaan";
import VendorManager from "@/components/VendorManager";
import VendorDetail from "@/components/VendorDetail";
import LaporanPekerjaan from "@/components/LaporanPekerjaan";
import EvaluasiPekerjaan from "@/components/EvaluasiPekerjaan";
import DumpIdeas from "@/components/DumpIdeas";
import BukuProyek from "@/components/BukuProyek";
import DetailKegiatan from "@/components/DetailKegiatan";
import ExportPDFButton from "@/components/ExportPDFButton";
import {
  DEFAULT_PRIORITAS,
  DEFAULT_SUMBER,
  DEFAULT_SECTIONS,
  DEFAULT_KATEGORI_KEGIATAN,
} from "@/lib/pekerjaanData";
import {
  DEFAULT_KATEGORI_VENDOR,
  DEFAULT_PERTANYAAN_VENDOR,
  DEFAULT_TUJUAN_KUNJUNGAN,
  SATUAN_MOQ,
} from "@/lib/vendorData";
import {
  DEFAULT_FIELD_EVALUASI,
  DEFAULT_FIELD_EVALUASI_VENDOR,
  DEFAULT_PERIODE_EVALUASI,
} from "@/lib/evaluasiData";
import {
  DEFAULT_BISNIS_PRIORITAS,
  DEFAULT_BISNIS_SUMBER,
  DEFAULT_BISNIS_SECTIONS,
  DEFAULT_BISNIS_KATEGORI,
  DEFAULT_BISNIS_VENDOR_KATEGORI,
  DEFAULT_BISNIS_VENDOR_PERTANYAAN,
  DEFAULT_BISNIS_VENDOR_TUJUAN,
  DEFAULT_BISNIS_VENDOR_SATUAN_MOQ,
  DEFAULT_BISNIS_FIELD_EVALUASI,
  DEFAULT_BISNIS_FIELD_EVALUASI_VENDOR,
  DEFAULT_BISNIS_PERIODE_EVALUASI,
} from "@/lib/bisnisData";

const noop = () => {};

function konfigurasiDefault(modul) {
  if (modul === "bisnis") {
    return {
      prioritasList: DEFAULT_BISNIS_PRIORITAS,
      sumberList: DEFAULT_BISNIS_SUMBER,
      kategoriPekerjaanList: DEFAULT_BISNIS_KATEGORI,
      sections: DEFAULT_BISNIS_SECTIONS,
      vendorKategoriList: DEFAULT_BISNIS_VENDOR_KATEGORI,
      vendorPertanyaanList: DEFAULT_BISNIS_VENDOR_PERTANYAAN,
      vendorTujuanList: DEFAULT_BISNIS_VENDOR_TUJUAN,
      vendorSatuanMoqList: DEFAULT_BISNIS_VENDOR_SATUAN_MOQ,
      fieldEvaluasiPekerjaanList: DEFAULT_BISNIS_FIELD_EVALUASI,
      fieldEvaluasiVendorList: DEFAULT_BISNIS_FIELD_EVALUASI_VENDOR,
      periodeEvaluasiPekerjaanList: DEFAULT_BISNIS_PERIODE_EVALUASI,
    };
  }
  return {
    prioritasList: DEFAULT_PRIORITAS,
    sumberList: DEFAULT_SUMBER,
    kategoriPekerjaanList: DEFAULT_KATEGORI_KEGIATAN,
    sections: DEFAULT_SECTIONS,
    vendorKategoriList: DEFAULT_KATEGORI_VENDOR,
    vendorPertanyaanList: DEFAULT_PERTANYAAN_VENDOR,
    vendorTujuanList: DEFAULT_TUJUAN_KUNJUNGAN,
    vendorSatuanMoqList: SATUAN_MOQ,
    fieldEvaluasiPekerjaanList: DEFAULT_FIELD_EVALUASI,
    fieldEvaluasiVendorList: DEFAULT_FIELD_EVALUASI_VENDOR,
    periodeEvaluasiPekerjaanList: DEFAULT_PERIODE_EVALUASI,
  };
}

// Menampilkan isi brand dengan komponen yang sama seperti dashboard, tapi
// semuanya read-only. Jadi fitur baru yang memakai komponen ini ikut kebaca.
export default function ViewerBrandWorkspace({
  brand,
  modul = "pekerjaan",
  ptNama = "",
  config = {},
  initialKegiatanId = "",
}) {
  const [activeTab, setActiveTab] = useState("kalender");
  const [selectedVendorId, setSelectedVendorId] = useState(null);
  const [selectedKegiatanId, setSelectedKegiatanId] = useState(initialKegiatanId || "");

  const vendorList = useMemo(
    () => (Array.isArray(brand?.vendorList) ? brand.vendorList : []),
    [brand]
  );

  const cfg = useMemo(() => {
    const defaultCfg = konfigurasiDefault(modul);
    const hasil = {};
    Object.keys(defaultCfg).forEach((key) => {
      hasil[key] =
        Array.isArray(config?.[key]) && config[key].length > 0
          ? config[key]
          : defaultCfg[key];
    });
    return hasil;
  }, [config, modul]);

  const selectedVendor = selectedVendorId
    ? vendorList.find((v) => v.id === selectedVendorId)
    : null;
  const selectedKegiatan = selectedKegiatanId
    ? (brand?.kegiatan || []).find((k) => k.id === selectedKegiatanId) || null
    : null;

  if (!brand) {
    return (
      <div className="card border border-stone-200 bg-white shadow-sm">
        <div className="card-body p-6 text-center text-sm text-stone-400">
          Brand tidak ditemukan.
        </div>
      </div>
    );
  }

  if (selectedKegiatan) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm text-stone-600"
            onClick={() => setSelectedKegiatanId("")}
          >
            <ArrowLeft size={16} /> Kembali ke Kalender
          </button>
          <span className="badge badge-ghost badge-sm">Hanya lihat</span>
        </div>
        <DetailKegiatan
          kegiatan={selectedKegiatan}
          canEdit={false}
          prioritasList={cfg.prioritasList || []}
          sumberList={cfg.sumberList || []}
          sections={cfg.sections || []}
          kategoriList={cfg.kategoriPekerjaanList || []}
          vendorList={vendorList}
          onUpdate={noop}
          onDelete={noop}
          onToggleStatus={noop}
          onUpdateSections={noop}
        />
      </div>
    );
  }

  const tabs = [
    { id: "kalender", label: "Kalender", icon: Calendar },
    { id: "vendor", label: `Vendor (${vendorList.length})`, icon: Factory },
    { id: "laporan", label: "Laporan", icon: FileText },
    { id: "evaluasi", label: "Evaluasi", icon: BarChart3 },
    { id: "ide", label: `Dump Ideas (${(brand.dumpIdeas || []).length})`, icon: Lightbulb },
    ...(modul === "pekerjaan"
      ? [{ id: "buku", label: `Buku Proyek (${(brand.bukuList || []).length})`, icon: BookOpen }]
      : []),
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="tabs tabs-boxed w-full max-w-full flex-wrap border border-stone-200 bg-white p-1 shadow-sm">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`tab max-w-full shrink-0 whitespace-normal text-left ${activeTab === tab.id ? "tab-active bg-stone-800 text-white" : "text-stone-600"}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedVendorId(null);
                }}
              >
                <Icon size={15} className="mr-1.5" /> {tab.label}
              </button>
            );
          })}
        </div>
        <ExportPDFButton
          targetId="viewer-brand-export"
          fileName={`${modul === "bisnis" ? "Bisnis_" : ""}${brand.nama}.pdf`}
          title={`${brand.nama} - ${activeTab}`}
        />
      </div>

      <div id="viewer-brand-export" data-cetak-area="true">
        {activeTab === "kalender" && (
          <KalenderPekerjaan
            kegiatan={brand.kegiatan || []}
            canEdit={false}
            onAdd={noop}
            onClickKegiatan={(id) => setSelectedKegiatanId(id)}
            onEditKegiatan={noop}
            onDeleteKegiatan={noop}
            onToggleStatusKegiatan={noop}
            vendorList={vendorList}
            onBukaVendor={(id) => {
              setActiveTab("vendor");
              setSelectedVendorId(id);
            }}
            prioritasList={cfg.prioritasList || []}
            sumberList={cfg.sumberList || []}
            kategoriList={cfg.kategoriPekerjaanList || []}
            onUpdateKategoriList={noop}
            onUpdatePrioritasList={noop}
            onUpdateSumberList={noop}
          />
        )}

        {activeTab === "vendor" && (
          selectedVendor ? (
            <VendorDetail
              vendor={selectedVendor}
              canEdit={false}
              kategoriVendorList={cfg.vendorKategoriList || []}
              tujuanKunjunganList={cfg.vendorTujuanList || []}
              fieldEvaluasiVendorList={cfg.fieldEvaluasiVendorList || []}
              periodeEvaluasiList={cfg.periodeEvaluasiPekerjaanList || []}
              onUpdateVendor={noop}
              onDeleteVendor={noop}
              onBack={() => setSelectedVendorId(null)}
            />
          ) : (
            <VendorManager
              vendorList={vendorList}
              canEdit={false}
              kategoriVendorList={cfg.vendorKategoriList || []}
              pertanyaanVendorList={cfg.vendorPertanyaanList || []}
              tujuanKunjunganList={cfg.vendorTujuanList || []}
              satuanMoqList={cfg.vendorSatuanMoqList || []}
              onAddVendor={noop}
              onDeleteVendor={noop}
              onClickVendor={setSelectedVendorId}
              onUpdateKategoriVendor={noop}
              onUpdatePertanyaanVendor={noop}
              onUpdateTujuanKunjungan={noop}
              onUpdateSatuanMoq={noop}
            />
          )
        )}

        {activeTab === "laporan" && (
          <LaporanPekerjaan
            kegiatanList={brand.kegiatan || []}
            vendorList={vendorList}
            laporanData={brand.laporanData || {}}
            onUpdateLaporan={noop}
            canEdit={false}
            prioritasList={cfg.prioritasList || []}
            sumberList={cfg.sumberList || []}
            kategoriList={cfg.kategoriPekerjaanList || []}
            ptNama={ptNama}
            brandNama={brand.nama || ""}
          />
        )}

        {activeTab === "evaluasi" && (
          <EvaluasiPekerjaan
            kegiatanList={brand.kegiatan || []}
            laporanData={brand.laporanData || {}}
            evaluasiData={brand.evaluasiData || {}}
            vendorList={vendorList}
            insightData={brand.insightData || []}
            tujuanKunjunganList={cfg.vendorTujuanList || []}
            kategoriVendorList={cfg.vendorKategoriList || []}
            prioritasList={cfg.prioritasList || []}
            sumberList={cfg.sumberList || []}
            kategoriList={cfg.kategoriPekerjaanList || []}
            fieldEvaluasiList={cfg.fieldEvaluasiPekerjaanList || []}
            periodeEvaluasiList={cfg.periodeEvaluasiPekerjaanList || []}
            fieldEvaluasiVendorList={cfg.fieldEvaluasiVendorList || []}
            onUpdateEvaluasi={noop}
            onUpdateInsightData={noop}
            onUpdateFieldEvaluasi={noop}
            onUpdatePeriodeEvaluasi={noop}
            onUpdateFieldEvaluasiVendor={noop}
            canEdit={false}
          />
        )}

        {activeTab === "ide" && (
          <DumpIdeas
            ideList={brand.dumpIdeas || []}
            onUpdate={noop}
            brandNama={brand.nama || ""}
            canEdit={false}
          />
        )}

        {activeTab === "buku" && modul === "pekerjaan" && (
          <BukuProyek
            bukuList={brand.bukuList || []}
            onUpdate={noop}
            canEdit={false}
            brandNama={brand.nama || ""}
            brand={brand}
            vendorList={vendorList}
            kegiatanList={brand.kegiatan || []}
          />
        )}
      </div>
    </div>
  );
}
