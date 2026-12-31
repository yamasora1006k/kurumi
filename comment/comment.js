document.addEventListener("DOMContentLoaded", () => {
  const statusEl = document.getElementById("status");
  const gridEl = document.getElementById("wish-grid");

  const tabs = [...document.querySelectorAll(".tab")];

  let wishes = [];
  let loaded = false;
  let year = 2026;

  // どの年の誕生日あてか。1月に遅れて届いた分は前の年に入れる(日本時間)
  const yearOf = (createdAt) => {
    if (typeof createdAt?.toDate !== "function") return 2026;
    const d = new Date(createdAt.toDate().getTime() + 9 * 60 * 60 * 1000);
    const y = d.getUTCMonth() === 0 ? d.getUTCFullYear() - 1 : d.getUTCFullYear();
    return y <= 2025 ? 2025 : 2026;
  };

  const setStatus = (message, isError = false) => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
  };

  const normalizeWish = (entry, index) => {
    const text = typeof entry?.text === "string" ? entry.text.trim() : "";
    if (!text) return null;
    const name =
      typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : "匿名";
    return {
      id: entry.id || `wish-${index}`,
      text,
      name,
      year: yearOf(entry.createdAt)
    };
  };

  const createCard = (wish) => {
    const card = document.createElement("article");
    card.className = "card";

    const textEl = document.createElement("p");
    textEl.className = "card-text";
    textEl.textContent = wish.text;

    const nameEl = document.createElement("div");
    nameEl.className = "card-name";
    nameEl.textContent = `from ${wish.name}`;

    card.append(textEl, nameEl);
    return card;
  };

  const renderGrid = () => {
    if (!gridEl) return;
    gridEl.innerHTML = "";

    const shown = wishes.filter((wish) => wish.year === year);

    if (!shown.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "まだカードがありません。";
      gridEl.appendChild(empty);
      return;
    }

    shown.forEach((wish) => {
      gridEl.appendChild(createCard(wish));
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      year = Number(tab.dataset.year);
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      gridEl?.setAttribute("aria-labelledby", tab.id);
      if (loaded) renderGrid();
    });
  });

  const fetchWishes = async () => {
    setStatus("読み込み中…");
    const fetchEntries = window.firebaseGetCommentEntries;
    const fetchLegacy = window.firebaseGetComments;

    try {
      let raw = [];
      if (window.firebase?.firestore) {
        const db = window.firebase.firestore();
        const snap = await db.collection("comments").orderBy("createdAt", "desc").get();
        raw = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      } else if (typeof fetchEntries === "function") {
        raw = await fetchEntries(200);
      } else if (typeof fetchLegacy === "function") {
        const texts = await fetchLegacy(200);
        raw = texts.map((text, index) => ({ id: `legacy-${index}`, text, name: "" }));
      } else {
        setStatus("Firebaseが準備できていません。", true);
        return;
      }

      wishes = raw.map((entry, index) => normalizeWish(entry, index)).filter(Boolean);
      loaded = true;

      if (!wishes.length) {
        setStatus("まだカードがありません。", false);
        renderGrid();
        return;
      }

      const countText = `カード ${wishes.length} 件`;
      setStatus(countText, false);
      renderGrid();
    } catch (err) {
      console.error(err);
      setStatus("読み込みに失敗しました。時間をおいて再試行してください。", true);
    }
  };

  fetchWishes();
});
