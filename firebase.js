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
  // To 2027の操作の記録(replay.js)。一覧を読む量を増やさないよう、別の場所に置く。サイトからは読めない
  const savedReplays = new Set();
  const addReplay = async (id, { name, score, rec }) => {
    await db.collection("replays").doc(id).set({
      name: name || "",
      score: Number(score) || 0,
      data: rec,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    savedReplays.add(id);
  };

  // run.play は、その回の plays の id。laps などは To 2027 だけ: 周回数、「0.01秒」の回数、プレイ時間(秒)。高すぎる点をあとで確かめるため
  const detail = (run) => (run?.laps === undefined ? {} : { laps: run.laps, z01: run.z01, sec: run.sec });
  const addRanking = async ({ name, score, game, from, run }) => {
    const col = db.collection("ranking");
    const docRef = await col.add({
      name: name || "名無し",
      score: Number(score) || 0,
      game: game || "unknown",
      ...(from ? { from } : {}),
      ...(run?.play ? { play: run.play } : {}),
      ...detail(run),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    // 操作の記録は、ふつう1回終わったとき(addPlay)に残してある。そのとき通信できなかった分だけ、ここで残す(もうあれば、ルールで断られるだけ)
    if (run?.rec && !savedReplays.has(run.play)) {
      addReplay(run.play || docRef.id, { name, score, rec: run.rec }).catch((e) => console.warn(e));
    }
    return docRef.id;
  };

  // 名前の登録(6桁の数字)ができる前の、2025の2つのゲームの記録。だれでも名のれた頃のものなので、
  // 「くるみ 2025」のように後ろに2025をつけて、いま登録する名前と分ける。保存してあるデータは変えない
  const NAMES_SINCE = Date.parse("2026-12-31T12:33:00+09:00");
  const withYear = (d) =>
    ["2025", "KurumiChoice"].includes(d.game) && d.t < NAMES_SINCE
      ? { ...d, name: `${d.name || "名無し"} 2025` }
      : d;

  // 一覧に出さない記録。保存してあるデータは消さないので、ここから外せば元に戻る。best は、代わりに出るその人の最高点。
  // 本人の端末のベストを戻すのは name.js、ホームのお知らせは welcome.js
  const HIDDEN = [
    { id: "xygGoV2suMfAE0RQdopg", name: "あおくん", game: "2026", score: 281252060, best: 5761830 },
    // この2件は、画面の操作を通さずに動かしたもの(replays に跳ぶ操作が残っていない)
    { id: "4j4V6itVcSRtsXgBcztz", name: "あおくん", game: "2026", score: 22990050, best: 5761830 },
    { id: "47i13YQ3ZkBMpwztSIR5", name: "あおくん", game: "2026", score: 38733830, best: 5761830 },
    // 持ち主の判断(操作を残す前の記録)
    { id: "7iQDkW6igqE2batL0i2i", name: "あおくん", game: "2026", score: 22342970, best: 5761830 },
    { id: "mIgjbzBfIvX7cm1OB1FT", name: "😛", game: "2026", score: 1000058905980, best: 112860 }
  ];

  // 自動で外れたけれど、正しいと分かった記録の id。ここに足すと一覧に戻る
  const CLEARED = [];

  // Firebaseの中の判定(tools/firebase/functions)が、点と操作が合わないと見つけた記録。hidden/auto の1件にまとまっているので、読み取りは1回だけ増える
  const addFound = (items) => {
    for (const [id, h] of Object.entries(items || {})) {
      if (!h || CLEARED.includes(id) || HIDDEN.some((k) => k.id === id)) continue;
      HIDDEN.push({ id, name: h.name, game: h.game, score: Number(h.score), best: 0, auto: true, found: true });
    }
  };

  // だれにも出せない記録か。まちがって外さないよう、完璧な自動プレイで測った上限より、だいぶゆるくしてある。
  // 上限ぎりぎりの記録や、周回数や時間までつじつまを合わせた記録は見つけられない(持ち主が見て HIDDEN に足す)
  const OPENED = Date.parse("2026-12-31T12:30:00+09:00"); // 2026のゲームを公開した時刻
  const RUN_SINCE = Date.parse("2026-12-31T19:00:00+09:00"); // 周回数などを残すようにした時刻
  const LIMIT = { "2026tower": 1000, KurumiChoice: 150, 2025: 2e6 };
  const impossible = (d, bestOf) => {
    const score = Number(d.score), sec = Number(d.sec), z01 = Number(d.z01);
    if (!Number.isFinite(score)) return true;
    if (!["2026", "2026hard"].includes(d.game)) return score > (LIMIT[d.game] ?? Infinity);
    // 引きついだ点は、前の名前の最高点まで
    if (d.from) return score > bestOf(d.from);
    // 開いたままの古いページからは、周回数などがつかずに届く。人の最高の2倍あまりまでは、そのまま出す
    if (d.sec == null) return d.t >= RUN_SINCE && score > 5e7;
    return !(score <= 1e4 + 1500 * sec * sec) || !(z01 >= 0 && z01 <= 10 + 1.7 * sec)
      || d.t != null && (sec + z01 * 0.33) * 1000 > d.t - OPENED; // 「0.01秒」は、1回に0.34秒止まる
  };
  // 一覧に出す記録だけを返す。自動で外した分は HIDDEN にも入れ、本人のベストとお知らせに使う
  const visible = (all) => {
    const best = new Map(), out = [], key = (d, name = d.name) => d.game + "/" + name;
    for (const d of [...all].sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity))) {
      const known = HIDDEN.find((h) => h.id === d.id);
      if (known && (!known.auto || known.found)) continue;
      if (!CLEARED.includes(d.id) && impossible(d, (name) => best.get(key(d, name)) || 0)) {
        if (!known) HIDDEN.push({ id: d.id, name: d.name, game: d.game, score: Number(d.score), best: 0, auto: true });
        continue;
      }
      best.set(key(d), Math.max(best.get(key(d)) || 0, Number(d.score)));
      out.push(d);
    }
    for (const h of HIDDEN) if (h.auto) h.best = best.get(key(h)) || 0;
    return out;
  };

  // 名前を変えた人の、それまでの記録(前の名前のもの)を外す。最高点は新しい名前の記録に引きついである。
  // 消すことはできない決まりなので、読むときに古い順にたどる。前の名前であとからのせた記録は残る
  const withoutMoved = (list) => {
    const time = (d) => d.t ?? Infinity;
    return [...list]
      .sort((a, b) => time(a) - time(b))
      .reduce((kept, d) => [...(d.from ? kept.filter((k) => k.name !== d.from) : kept), d], []);
  };

  // Firestoreの読み取りを減らすため、ランキングは3つを重ねて読む(記録は足すだけなので、これで足りる)。
  // 1. サイトに置いた控え(ranking/seed.json。tools/seed.py で作る) 2. この端末が前に読んだ分 3. それより新しい分だけFirestoreから
  // 控えが新しくなったら、端末の分は捨てる(持ち主がFirebaseで消した記録は、ここで消える)。Firestoreが読めないとき(上限や圏外)は、1と2だけで出す
  const KEPT = "k001.ranking";
  const SEED = new URL("ranking/seed.json", document.currentScript.src).href;
  const within = (ms, p) => Promise.race([p, new Promise((_, ng) => setTimeout(() => ng(new Error("timeout")), ms))]);
  const checked = (k) => (Array.isArray(k?.list) ? k : null);
  const kept = () => {
    try {
      return checked(JSON.parse(localStorage.getItem(KEPT)));
    } catch (e) {
      return null;
    }
  };
  const getSeed = async () => {
    try {
      const res = await within(4000, fetch(SEED));
      return res.ok ? checked(await within(4000, res.json())) : null;
    } catch (e) {
      return null;
    }
  };
  const readRanking = async () => {
    const seed = await getSeed();
    const mine = kept();
    // 控えが取れなければ端末の分、どちらもなければ全部読む
    const base = seed && mine?.seed !== seed.seed ? seed : mine;
    try {
      const col = db.collection("ranking");
      // 読めなくても、一覧は前に読めた分で出す
      const finding = within(6000, db.collection("hidden").doc("auto").get())
        .then((s) => (s.metadata?.fromCache ? null : s.data()?.items || {})).catch((e) => { console.warn(e); return null; });
      const last = base ? base.list.reduce((m, d) => Math.max(m, d.t || 0), 0) : 0;
      // 上限のとき、Firestoreは返事をしないまま待つことがあるので6秒で切る
      const snap = await within(6000, (last ? col.where("createdAt", ">=", firebase.firestore.Timestamp.fromMillis(last)) : col).get());
      // つながらないと、エラーにならず空で返ることがある
      if (snap.metadata?.fromCache) throw new Error("offline");
      const map = new Map((base?.list || []).map((d) => [d.id, d]));
      for (const doc of snap.docs) {
        const { name, score, game, from, sec, z01, createdAt } = doc.data();
        map.set(doc.id, { id: doc.id, name, score, game, from, sec, z01, t: createdAt?.toMillis?.() });
      }
      const list = [...map.values()], found = (await finding) || mine?.found || {};
      addFound(found);
      try {
        localStorage.setItem(KEPT, JSON.stringify({ seed: base?.seed, list, found }));
      } catch (e) {}
      return list;
    } catch (e) {
      if (!base) throw e;
      console.warn(e);
      addFound(mine?.found);
      return base.list;
    }
  };
  // 同じときに何度呼ばれても、読むのは1回
  let reading = null;
  const getRanking = async (game, limitCount = 5) => {
    reading = reading || readRanking().finally(() => { reading = null; });
    const all = await reading;
    const filtered = withoutMoved(visible(all).filter((d) => d.game === game).map(withYear));
    filtered.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    return filtered.slice(0, limitCount);
  };

  // 1回ごとの点数(自己ベストでない回も)と「あとで」の数。足すだけで、サイトからは読めない(持ち主がFirebaseで見る)。手元で動かした分は数えない
  const addPlay = async ({ kind, game, name, device, score, run }) => {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    const col = db.collection("plays"), ref = run?.play ? col.doc(run.play) : col.doc();
    const jobs = [ref.set({
      kind,
      game,
      name,
      device,
      ...(score === undefined ? {} : { score: Number(score) || 0 }),
      ...detail(run),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    })];
    if (run?.rec) jobs.push(addReplay(ref.id, { name, score, rec: run.rec }));
    await Promise.all(jobs);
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
  window.firebaseHidden = HIDDEN;
  window.firebaseGetRanking = getRanking;
  window.firebaseClaimName = claimName;
  window.firebaseAddPlay = addPlay;
  window.firebaseGetComments = getComments;
  window.firebaseGetCommentEntries = getCommentEntries;
})();
