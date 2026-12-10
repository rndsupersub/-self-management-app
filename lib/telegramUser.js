// lib/telegramUser.js
// Helper bersama untuk semua bot: cari user dari chat ID, dan proses pairing.
// Semua bot memakai chat ID yang sama, jadi link sekali berlaku untuk semua.

export async function resolveUser(firestore, chatId) {
  const chatIdNum = Number(chatId);
  const chatIdStr = String(chatId);
  try {
    const snap = await firestore
      .collection("users")
      .where("telegramChatId", "==", chatIdNum)
      .limit(1)
      .get();
    if (!snap.empty) return { uid: snap.docs[0].id, data: snap.docs[0].data() };
  } catch (e) {}
  try {
    const snap = await firestore
      .collection("users")
      .where("telegramChatId", "==", chatIdStr)
      .limit(1)
      .get();
    if (!snap.empty) return { uid: snap.docs[0].id, data: snap.docs[0].data() };
  } catch (e) {}
  return null;
}

// Pakai pairing code yang sudah ada. Mengembalikan status, bukan pesan, biar
// tiap bot bisa memakai teksnya sendiri.
export async function linkTelegramChat(firestore, chatId, code, fromData) {
  const codeUpper = String(code || "").toUpperCase().trim();
  if (!codeUpper) return { status: "kosong" };
  const codeRef = firestore.collection("pairingCodes").doc(codeUpper);

  return firestore.runTransaction(async (tx) => {
    const codeSnap = await tx.get(codeRef);
    if (!codeSnap.exists) return { status: "invalid" };

    const data = codeSnap.data();
    const createdAt = data.createdAt ? new Date(data.createdAt).getTime() : 0;
    const expiresAt = data.expiresAt
      ? new Date(data.expiresAt).getTime()
      : createdAt + 10 * 60 * 1000;

    if (!expiresAt || expiresAt < Date.now()) {
      tx.delete(codeRef);
      return { status: "expired" };
    }

    const userRef = firestore.collection("users").doc(data.uid);
    const chatIdNum = Number(chatId);
    const chatIdStr = String(chatId);
    const sameChatSnap = await tx.get(
      firestore.collection("users").where("telegramChatId", "in", [chatIdNum, chatIdStr])
    );
    sameChatSnap.docs.forEach((docSnap) => {
      if (docSnap.id === data.uid) return;
      tx.update(docSnap.ref, {
        telegramChatId: null,
        telegramUsername: null,
        telegramFirstName: null,
        telegramLinkedAt: null,
      });
    });
    tx.update(userRef, {
      telegramChatId: chatIdNum,
      telegramUsername: fromData?.username || "",
      telegramFirstName: fromData?.first_name || "",
      telegramLinkedAt: new Date().toISOString(),
    });
    tx.delete(codeRef);
    return { status: "ok", uid: data.uid };
  });
}
