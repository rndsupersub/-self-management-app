"use client";

import { useEffect, useState } from "react";
import { langgananAksesPekerjaan, peranUntukUser } from "@/lib/pekerjaanAkses";

// Mengembalikan role akses untuk PT tertentu. Owner selalu punya akses penuh;
// user lain harus terdaftar di dokumen pekerjaanAkses.
export default function useAksesPekerjaan(user, ownerUid, ptId) {
  const [state, setState] = useState({
    loading: true,
    owner: false,
    role: "none",
    akses: null,
  });

  useEffect(() => {
    if (!user?.uid || !ownerUid || !ptId) return;

    const owner = ownerUid === user.uid;
    const unsub = langgananAksesPekerjaan(ownerUid, ptId, (akses) => {
      setState({
        loading: false,
        owner,
        role: owner ? "owner" : peranUntukUser(akses, user.uid),
        akses,
      });
    });
    return unsub;
  }, [user?.uid, ownerUid, ptId]);

  return {
    ...state,
    canEdit: state.owner || state.role === "edit",
    canView: state.owner || state.role === "view" || state.role === "edit",
  };
}
