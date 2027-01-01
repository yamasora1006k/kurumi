(() => {
  const list2026 = document.getElementById("list-2026");
  const listTower = document.getElementById("list-tower");
  const listKurumi = document.getElementById("list-kurumi");
  const list2025 = document.getElementById("list-2025");

  const renderList = (el, data) => {
    if (!el) return;
    el.innerHTML = "";
    data.forEach((item, idx) => {
      const li = document.createElement("li");
      li.className = "r-item";

      const rank = document.createElement("span");
      rank.className = "r-rank";
      const crownIdx = idx + 1;
      if (crownIdx >= 1 && crownIdx <= 10) {
        rank.innerHTML = `<img src="../assets/imgs/crown/no${crownIdx}.png" alt="${crownIdx}位" />`;
      } else {
        rank.textContent = String(crownIdx);
      }

      const name = document.createElement("span");
      name.className = "r-name";
      // 去年の記録の「 2025」は、長い名前でも隠れないよう分けて小さく出す
      const [, base, year] = (item.name || "名無し").match(/^(.*?)( 2025)?$/s);
      name.textContent = base;

      const score = document.createElement("span");
      score.className = "r-score";
      score.textContent = item.score;

      li.append(rank, name);
      if (year) {
        const yearEl = document.createElement("span");
        yearEl.className = "r-year";
        yearEl.textContent = "2025";
        li.append(yearEl);
      }
      li.append(score);
      el.appendChild(li);
    });
  };

  const comma = (score) => Number(score).toLocaleString("en-US");
  const GAMES = [
    { game: "2026tower", el: listTower, format: (score) => comma(score) + "段" },
    { game: "2026", el: list2026, format: comma },
    { game: "KurumiChoice", el: listKurumi, format: (score) => score },
    { game: "2025", el: list2025, format: (score) => score }
  ];
  const HARD = [{ game: "2026hard", el: list2026, format: comma }];
  const boards = [...GAMES, ...HARD];
  let active = GAMES;
  let all = null; // 読んだランキング(ゲームごと)

  const showAll = () => {
    for (const { game, el, format } of active) {
      // 何度ものせられるので、同じ名前は最高点だけ(点数の高い順に来る)
      const seen = new Set();
      const top = (all?.[game] || []).filter((d) => !seen.has(d.name) && seen.add(d.name)).slice(0, 10);
      if (all && !top.length) {
        el.replaceChildren(line("r-none", ["", "まだありません"]));
        continue;
      }
      renderList(el, all ? top.map((d) => ({ name: d.name, score: format(d.score) })) : Array.from({ length: 5 }, () => ({ score: 0, name: "N/A" })));
    }
  };

  // 自分の記録。上に順位と最高点、下に最近の点数。点数は、この端末で遊んだ回(name.js の log)と、ランキングにのせた自分の記録。ほかに読み込みはしない
  const myName = () => {
    const c = document.cookie.split("; ").find((v) => v.startsWith("kurumi-rank-user="));
    try {
      return c ? decodeURIComponent(c.slice(17)) : "";
    } catch (e) {
      return "";
    }
  };
  const played = () => {
    try {
      return JSON.parse(localStorage.getItem("k001.log") || "[]");
    } catch (e) {
      return [];
    }
  };
  const when = (t) => {
    const d = new Date(t);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const line = (cls, ...texts) => {
    const li = document.createElement("li");
    li.className = cls;
    for (const [c, text] of texts) {
      const span = document.createElement("span");
      span.className = c;
      span.textContent = text;
      li.append(span);
    }
    return li;
  };
  const showMine = () => {
    const me = myName(), log = played().filter((r) => r.n === me);
    for (const { game, el, format } of active) {
      const names = [...new Set((all?.[game] || []).map((d) => d.name))], place = me ? names.indexOf(me) + 1 : 0;
      const ranked = me ? (all?.[game] || []).filter((d) => d.name === me) : [];
      const mine = log.filter((r) => r.g === game);
      const list = [...mine, ...ranked.filter((d) => d.t && !d.from && !mine.some((r) => r.s === Number(d.score))).map((d) => ({ s: Number(d.score), t: d.t }))].sort((a, b) => b.t - a.t).slice(0, 10);
      el.replaceChildren();
      if (place) el.append(line("r-best", ["r-place", place + "位"], ["r-point", format(ranked[0].score)]));
      if (!list.length && !place) el.append(line("r-none", ["", "まだありません"]));
      for (const r of list) el.append(line("r-play", ["r-when", when(r.t)], ["r-point", format(r.s)]));
    }
  };

  const tabs = [...document.querySelectorAll("[data-tab]")];
  const modes = [...document.querySelectorAll("[data-mode]")];
  const show = () => {
    const hard = new URLSearchParams(location.search).get("mode") === "hard";
    active = hard ? HARD : GAMES;
    for (const b of modes) b.setAttribute("aria-pressed", (b.dataset.mode === "hard") === hard);
    document.body.classList.toggle("is-hard", hard);
    for (const {el} of GAMES) el.closest("section").hidden = hard && el !== list2026;
    document.getElementById("r-to-title").textContent = hard ? "To 2027 ハード" : "To 2027ランキング";
    const me = location.hash === "#me";
    for (const b of tabs) b.setAttribute("aria-pressed", (b.dataset.tab === "me") === me);
    document.body.classList.toggle("is-me", me);
    (me ? showMine : showAll)();
  };
  for (const b of [...tabs, ...modes]) b.addEventListener("click", () => {
    const url = new URL(location.href);
    if (b.dataset.tab) url.hash = b.dataset.tab === "me" ? "me" : "";
    else if (b.dataset.mode === "hard") url.searchParams.set("mode", "hard");
    else url.searchParams.delete("mode");
    history.replaceState(null, "", url);
    show();
  });
  addEventListener("hashchange", show);

  const load = async () => {
    show(); // 端末に残っている分は、待たずに出す
    try {
      const fn = window.firebaseGetRanking;
      if (typeof fn !== "function") throw new Error("Firebase not ready");
      const lists = await Promise.all(boards.map((g) => fn(g.game, Infinity)));
      all = Object.fromEntries(boards.map((g, i) => [g.game, lists[i]]));
    } catch (err) {
      console.error(err);
    }
    show();
  };

  load();
})();
