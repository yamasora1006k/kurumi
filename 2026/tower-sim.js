/* 「つめ！宇都宮來美」のルールだけ。画面なしで動く */
const NAME = [...'宇都宮來美'], LIMIT = 30, FALL = 5;
// 名前がそろうと戻る秒数。n回目。だんだん減るので、どんなに上手でもいつかは終わる
let BACK = n => [5, 4, 4, 3, 3, 2, 2, 1, 1, 1][n - 1] || .5;
// FAKE:そっくりな字 EASY:はじめのうちの、少し似た字(名前と関係ない形の字は入れない)
const FAKE = { 宇:'字芋宅守', 都:'部堵郡郁', 宮:'官営宣', 來:'来夾米', 美:'姜羨差善' }, EASY = '安室家京者郷朱未羊着';
function Tower(seed) {
  let s = seed >>> 0 || 1; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, pick = a => a[R() * a.length | 0];
  // n:段数 k:名前の何文字目まで積んだか clean:今の名前をまちがえずに来たか names:そろえた回数 run:続けてそろえた回数 wait:操作を受けない時間 hold:時計が止まる時間
  const G = { n:0, t:LIMIT, k:0, clean:true, names:0, run:0, wait:0, hold:0, done:false, cur:'', real:true, ev:[] }; let count = 0, fakes = 0;
  // 本物は必ず名前の順に来る。にせものは、そろえるほど、そっくりな字が増える
  const next = () => { count++; const fake = count === 3 || count > 3 && fakes < 2 && R() < Math.min(.45, .3 + G.names * .03); fakes = fake ? fakes + 1 : 0; G.real = !fake; const c = NAME[G.k]; G.cur = !fake ? c : count > 3 && R() < Math.min(.95, .35 + G.names * .2) ? pick(FAKE[c]) : pick(EASY); G.wait = Math.max(G.wait, .07, .2 - G.run * .02); G.ev.push({ k:'next', c:G.cur }); };
  G.stack = () => { if (G.done || G.wait > 0) return;
    if (G.real) { G.n++; G.k++; G.ev.push({ k:'stack', c:G.cur });
      if (G.k === NAME.length) { G.k = 0; if (G.clean) { G.n += NAME.length; G.names++; G.run++; const back = BACK(G.names); G.t += back; G.wait = G.hold = .6; G.ev.push({ k:'name', back }); } else G.run = 0; G.clean = true; } }
    else { const lost = Math.min(FALL, G.n); G.n -= lost; G.k = 0; G.clean = true; G.run = 0; G.wait = .5; G.ev.push({ k:'fall', c:G.cur, lost }); }
    next(); };
  G.flick = dir => { if (G.done || G.wait > 0) return; if (G.real) { G.t -= 2; G.clean = false; } G.ev.push({ k:'flick', c:G.cur, dir, bad:G.real }); next(); };
  G.step = dt => { if (G.done) return; G.wait -= dt; if (G.hold > 0) G.hold -= dt; else G.t -= dt; if (G.t <= 0) { G.t = 0; G.done = true; G.ev.push({ k:'done' }); } };
  next(); return G;
}
