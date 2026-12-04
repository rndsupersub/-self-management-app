"use client";

import { useEffect, useState } from "react";
import { langgananAksesPekerjaan, peranUntukUser } from "@/lib/pekerjaanAkses";

// Mengembalikan role akses untuk PT tertentu. Owner selalu punya akses penuh;
// user lain harus terdaftar di dokumen pekerjaanAkses.
export default function useAksesPekerjaan(user, ownerUid, ptId) {
  const kunci = user?.uid && ownerUid && ptId ? `${user.uid}|${ownerUid}|${ptId}` : "";
  const [state, setState] = useState({
    kunci: "",
    loading: true,
    owner: false,
    role: "none",
    akses: null,
  });

  useEffect(() => {
    if (!kunci) return;

    const owner = ownerUid === user.uid;
    const unsub = langgananAksesPekerjaan(ownerUid, ptId, (akses) => {
      setState({
        kunci,
        loading: false,
        owner,
        role: owner ? "owner" : peranUntukUser(akses, user.uid),
        akses,
      });
    });
    return unsub;
  }, [kunci, user?.uid, ownerUid, ptId]);

  // Kunci mencegah izin PT lama dipakai sebentar saat pindah PT sebelum
  // snapshot akses yang baru datang.
  const valid = state.kunci === kunci && !!kunci;
  const role = valid ? state.role : "none";
  const owner = valid && state.owner;

  return {
    loading: !valid || state.loading,
    owner,
    role,
    akses: valid ? state.akses : null,
    canEdit: owner || role === "edit",
    canView: owner || role === "view" || role === "edit",
  };
}
