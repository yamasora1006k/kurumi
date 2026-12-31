/* 2025(上)と2026(下)の行き来。いつも2026から開く */
(() => {
  const go = (id, smooth) => document.getElementById(id).scrollIntoView({ behavior: smooth ? "smooth" : "instant", block: "start" });
  let moved = false; // 見る人が動かしたあとは、勝手に2026へ戻さない
  for (const t of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(t, () => { moved = true; }, { passive: true });
  for (const y of ["2025", "2026"]) document.getElementById("to" + y).addEventListener("click", (e) => { moved = true; e.currentTarget.blur(); go("y" + y, true); });
  // 2025が見える前に2026へ合わせ、文字の読み込みで高さが変わったら合わせ直す
  history.scrollRestoration = "manual";
  const open = () => { if (!moved) go("y2026", false); };
  open();
  document.fonts.ready.then(open);
  addEventListener("pageshow", (e) => { if (e.persisted) moved = false; open(); });
})();
