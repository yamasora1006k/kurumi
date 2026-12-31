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

  // 何度ものせられるので、同じ名前は最高点だけ(点数の高い順に来る)
  const fetchRanking = async (game, format = (score) => score) => {
    const fn = window.firebaseGetRanking;
    if (typeof fn !== "function") throw new Error("Firebase not ready");
    const seen = new Set();
    return (await fn(game, Infinity))
      .filter((d) => !seen.has(d.name) && seen.add(d.name))
      .slice(0, 10)
      .map((d) => ({ name: d.name, score: format(d.score) }));
  };
  const comma = (score) => Number(score).toLocaleString("en-US");

  const load = async () => {
    try {
      const [c, t, a, b] = await Promise.all([fetchRanking("2026", comma), fetchRanking("2026tower", (score) => comma(score) + "段"), fetchRanking("KurumiChoice"), fetchRanking("2025")]);
      renderList(list2026, c);
      renderList(listTower, t);
      renderList(listKurumi, a);
      renderList(list2025, b);
    } catch (err) {
      console.error(err);
      // fallback dummy data
      const dummy = Array.from({ length: 5 }, (_, i) => ({ score: 0, name: "N/A" }));
      renderList(list2026, dummy);
      renderList(listTower, dummy);
      renderList(listKurumi, dummy);
      renderList(list2025, dummy);
    }
  };

  load();
})();
