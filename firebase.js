/* global firebase */
(function () {
  const getConfig = () => {
    if (typeof "AIzaSyCQHe6oqqp9dWPLTnbuSevPtH-OM61nmmg" !== "undefined") {
      return {
        apiKey: "AIzaSyCQHe6oqqp9dWPLTnbuSevPtH-OM61nmmg",
        authDomain: "hideend-8d9cc.firebaseapp.com",
        projectId: "hideend-8d9cc",
        storageBucket: "hideend-8d9cc.firebasestorage.app",
        messagingSenderId: "73697262710",
        appId: "1:73697262710:web:ba8aa964343f65e11cf357",
        measurementId: "G-4YW1T5E2B6"
      };
    }
    if (window.FIREBASE_CONFIG) return window.FIREBASE_CONFIG;
    console.warn("Firebase config is not defined.");
    return null;
  };

  const config = getConfig();
  if (!config || !window.firebase) {
    console.warn("Firebase not initialized. Missing config or firebase SDK.");
    return;
  }

  const app = firebase.initializeApp(config);
  if (firebase.analytics) {
    firebase.analytics(app);
  }
  const db = firebase.firestore();

  const addComment = async ({ text, name }) => {
    const docRef = await db.collection("comments").add({
      text,
      name: name || "",
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      source: "home"
    });
    return docRef.id;
  };

  // from は、名前を変えて記録を引きついだときの、前の名前
  const addRanking = async ({ name, score, game, from }) => {
    const col = db.collection("ranking");
    const docRef = await col.add({
      name: name || "名無し",
      score: Number(score) || 0,
      game: game || "unknown",
      ...(from ? { from } : {}),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return docRef.id;
  };

  // 名前の登録(6桁の数字)ができる前の、2025の2つのゲームの記録。だれでも名のれた頃のものなので、
  // 「くるみ 2025」のように後ろに2025をつけて、いま登録する名前と分ける。保存してあるデータは変えない
  const NAMES_SINCE = Date.parse("2026-12-31T12:33:00+09:00");
  const withYear = (d) =>
    ["2025", "KurumiChoice"].includes(d.game) && d.createdAt?.toMillis?.() < NAMES_SINCE
      ? { ...d, name: `${d.name || "名無し"} 2025` }
      : d;

  // 名前を変えた人の、それまでの記録(前の名前のもの)を外す。最高点は新しい名前の記録に引きついである。
  // 消すことはできない決まりなので、読むときに古い順にたどる。前の名前であとからのせた記録は残る
  const withoutMoved = (list) => {
    const time = (d) => d.createdAt?.toMillis?.() ?? Infinity;
    return [...list]
      .sort((a, b) => time(a) - time(b))
      .reduce((kept, d) => [...(d.from ? kept.filter((k) => k.name !== d.from) : kept), d], []);
  };

  const getRanking = async (game, limitCount = 5) => {
    // そのゲームの分だけ読む(無料枠は1日5万件の読み取りまで)
    const snap = await db.collection("ranking").where("game", "==", game).get();
    const filtered = withoutMoved(snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .map(withYear));
    filtered.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    return filtered.slice(0, limitCount);
  };

  // 遊んだ回数と「あとで」の数。足すだけで、サイトからは読めない(持ち主がFirebaseで見る)。手元で動かした分は数えない
  const addPlay = async ({ kind, game, name, device }) => {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    await db.collection("plays").add({
      kind,
      game,
      name,
      device,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  };

  // 名前の登録。まだ誰も使っていなければ登録して null、使われていれば登録済みの中身を返す(上書きはしない)
  const claimName = ({ id, name, salt, hash }) => {
    const ref = db.collection("names").doc(id);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) return snap.data();
      tx.set(ref, { name, salt, hash, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
      return null;
    });
  };

  const buildCommentsQuery = (limitCount) =>
    db.collection("comments").orderBy("createdAt", "desc").limit(limitCount);

  const normalizeComment = (doc) => {
    const data = doc.data() || {};
    const text = typeof data.text === "string" ? data.text.trim() : "";
    if (!text) return null;
    const name = typeof data.name === "string" ? data.name.trim() : "";
    return {
      id: doc.id,
      text,
      name: name || "名無し",
      createdAt: data.createdAt || null
    };
  };

  const getCommentEntries = async (limitCount = 30) => {
    try {
      const snap = await buildCommentsQuery(limitCount).get();
      return snap.docs.map((doc) => normalizeComment(doc)).filter(Boolean);
    } catch (err) {
      console.error("comments fetch failed", err);
      return [];
    }
  };

  const getComments = async (limitCount = 30) => {
    const entries = await getCommentEntries(limitCount);
    return entries.map((d) => d.text);
  };

  window.firebaseAddComment = addComment;
  window.firebaseAddRanking = addRanking;
  window.firebaseGetRanking = getRanking;
  window.firebaseClaimName = claimName;
  window.firebaseAddPlay = addPlay;
  window.firebaseGetComments = getComments;
  window.firebaseGetCommentEntries = getCommentEntries;
})();
