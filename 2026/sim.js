/* ルールだけ。画面なしで動く。 1拍=4行=1日 */
const MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], DAYS = 365, LEAD = 8, AIR = .56, JH = 1.35, GRACE = .075, SLIDE = [4.4, 2.8]; // 黒いマスは4.4行手前(前の日付を拾うころ)で動きだし、2.8行手前で止まる
// 進む年はプレイ開始時に決める。時計やタイムゾーンによらず、録画でも同じ道を作る。
function calendarFor(year = 2026) {
  const months = MD.slice();
  if (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) months[1]++;
  const days = months[1] === 29 ? 366 : 365;
  const dateOf = d => { let m = 0; while (m < 11 && d >= months[m]) d -= months[m++]; return [m, d + 1]; };
  const jan1 = new Date(Date.UTC(year, 0, 1)).getUTCDay(), weekday = d => (jan1 + d) % 7;
  // 最初の週末は操作練習。2回目の土曜から両端が崩れる。12/31は全列残す。
  const secondSaturday = 6 - jan1 + 7;
  const weekend = d => d >= secondSaturday && d < days - 1 && (weekday(d) === 6 || weekday(d) === 0);
  return { year, months, days, dateOf, weekday, weekend };
}
const dateOf = calendarFor().dateOf; // 旧ツールの年指定なしは2026年
/* 月ごとの道のくせ。gap:全部の列が切れる率 len:穴の長さ(行)の最小と最大 rest:次の穴まで空ける日数 hole:脇の穴 turn:道が曲がる率 two:2列ずれる率 slide:黒いマスが隣からすべってくる率 way:曲がり方(1=同じ向きに階段, -1=左右交互) */
const MON = [
  { gap:.40, len:[1, 2], rest:2, hole:.14, turn:.65, two:0, slide:0 },           // 1月 ならし
  { gap:.45, len:[2, 2], rest:2, hole:.20, turn:.70, two:0, slide:0 },           // 2月
  { gap:.50, len:[2, 3], rest:1, hole:.26, turn:.70, two:.10, slide:.25 },         // 3月
  { gap:.35, len:[2, 2], rest:1, hole:.34, turn:.95, two:0, way:1, slide:.25 },    // 4月 階段
  { gap:.85, len:[1, 1], rest:1, hole:.26, turn:.50, two:0, slide:.3 },           // 5月 小さい穴が続く
  { gap:.38, len:[2, 2], rest:1, hole:.75, turn:.70, two:.10, slide:.3 },         // 6月 雨のように穴だらけ
  { gap:.55, len:[2, 3], rest:2, hole:1.6, turn:.30, two:0, slide:.35 },           // 7月 細い橋
  { gap:.80, len:[3, 3], rest:1, hole:.20, turn:.60, two:.10, slide:.35 },         // 8月 大きい穴
  { gap:.40, len:[2, 2], rest:1, hole:.50, turn:1, two:0, way:-1, slide:.45 },     // 9月 ジグザグ
  { gap:.45, len:[2, 3], rest:1, hole:.50, turn:.80, two:.45, slide:.45 },         // 10月 大きく曲がる
  { gap:.75, len:[1, 2], rest:1, hole:.90, turn:.60, two:.10, slide:.5 },         // 11月 細くて穴が続く
  { gap:.70, len:[1, 3], rest:1, hole:.80, turn:.85, two:.25, slide:.55 },         // 12月 ぜんぶ
];
// ハードは月ごとに日程を引き直す。月末の穴の前後と、ジャンプの間に着地できる日を残す。
function hardSchedule(months, weekend, R) {
  const pick = n => Math.floor(R() * n);
  const take = list => list.splice(pick(list.length), 1)[0];
  let start = 0;
  return months.flatMap((length, m) => {
    const month = m + 1, combo = month >= 6, rush = month >= 10;
    const days = Array.from({length}, () => ({})), jumps = [];
    const spacing = () => rush ? 2 + pick(2) : combo ? 2 + pick(3) : 3 + pick(3);
    for (let i = m ? 1 + pick(3) : pick(3); i < length - 2; i += spacing()) {
      days[i].gap = 1 + pick(month <= 2 ? 2 : 3);
      jumps.push(i);
    }
    const types = ['chase'];
    if (month >= 2) types.push('curve');
    if (month >= 4) types.push('fold');
    const bag = [];
    for (const i of jumps) {
      if (!bag.length) bag.push(...types);
      days[i].type = take(bag);
    }
    // 日付間の足場を使う仕掛け。横に広い平日に崩落用の場所を優先確保。
    const flat = days.slice(0, -2).filter(q => !q.gap);
    const effects = [];
    if (month >= 3) effects.push('domino');
    if (month >= 4) effects.push('chain');
    if (month >= 5) effects.push('pause','ink');
    for (let k = 0; k < (rush ? 3 : 2); k++) {
      for (const effect of effects) {
        if (!flat.length) break;
        const wide = flat.filter(q => !weekend(start + days.indexOf(q)));
        const q = (effect === 'domino' || effect === 'chain') && wide.length ? take(wide) : flat[pick(flat.length)];
        flat.splice(flat.indexOf(q), 1);
        q.effect = effect;
      }
    }
    if (month >= 5) {
      const light = jumps.filter(i => days[i].type !== 'fold');
      for (let k = 0; k < (rush ? 3 : combo ? 2 : 1) && light.length; k++) {
        const from = take(light);
        for (const q of days.slice(from, from + 4)) q.low = true;
      }
    }
    if (combo) {
      for (let k = 0; k < (rush ? 2 : 1); k++) {
        const from = k * 14 + pick(rush ? 7 : length - 7);
        const zone = days.slice(from, from + (rush ? 7 : 5));
        for (const q of zone) q.dark = true;
        const visible = zone.filter(q => q.effect !== 'ink');
        for (let j = 0; j < (rush ? 3 : 2) && visible.length; j++) take(visible).memory = true;
      }
    }
    const ghost = pick(16), crack = pick(11);
    days.forEach((q,i) => {
      q.ghost = month >= 3 && (combo || !q.effect && !q.gap) && (i + ghost) % 16 < (rush ? 12 : 8);
      q.crack = (combo || !q.ghost && !q.effect && !q.gap) && (i + crack) % 11 < (rush ? 7 : 4);
    });
    start += length;
    return days;
  });
}
/* o: year=走る西暦、m=始める月(0〜11) lap=何周目か(0から)。周をまたぐときは点数なども渡す */
function Sim(seed, o = {}) {
  const calendar = calendarFor(o.year), { months:MD, days:DAYS, dateOf } = calendar;
  // 旧録画だけは当時の道と表示を再現する。新規プレイとボットには実際の曜日を使う。
  if (o.legacyWeekend) {
    calendar.weekend = d => d >= 9 && d < DAYS - 1 && (d + 2) % 7 < 2;
    calendar.weekday = d => (d + 1) % 7;
  }
  const hard = !!o.hard;
  if (hard) calendar.weekend = d => d >= 0 && d < DAYS-1 && [0,6].includes(calendar.weekday(d));
  const D0 = MD.slice(0, o.m || 0).reduce((a, b) => a + b, 0), LAP = o.lap || 0;
  let s = seed >>> 0 || 1; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hardDays = hard ? hardSchedule(MD, calendar.weekend, R) : null;
  const G = Object.assign({ hard, rows:[], ev:[], z:LEAD + D0 * 4 - 6.5, x:0, lane:0, from:0, k:1, y:0, air:-1, fast:0, v:5.2, t:0, score:0, mul:1, best:1, streak:0, got:0, z01:0, lead:5.5, day:D0, lap:LAP, dead:0, done:0, hang:0, buf:0, after:0, goAt:.6, END:LEAD + (DAYS - 1) * 4 }, o.keep, calendar);
  const trackLength = (G.END + 1) * 2;
  G.track = o.track?.length === trackLength ? o.track : new Float32Array(trackLength).fill(NaN);
  // 道を作る: p=必ず通れる列
  let p = 0, cool = 2, d = D0, way = 1; const row = r => G.rows[r] || (G.rows[r] = { on:[1, 1, 1, 1, 1], today:9, day:-1 }), keep = {}, K = (r, l) => { keep[r * 9 + l] = 1; row(r).on[l + 2] = 1; }, cut = (r, l) => { if (!keep[r * 9 + l]) row(r).on[l + 2] = 0; };
  function beat() {
    const b = LEAD + d * 4, n = d - D0, [m] = dateOf(d), M = hard ? MON[11] : MON[m], pre = d === DAYS - 2 || dateOf(d + 1)[1] === 1; for (let i = 0; i < 9; i++) row(b + i); row(b).today = p; for (let i = 0; i < 4; i++) row(b + i).day = d; const old = p; K(b, p);
    let gap = pre || n === 4 || n > 5 && cool >= (LAP ? 1 : M.rest) && R() < M.gap + Math.min(LAP, 5) * .085; if (!pre && (d === DAYS - 3 || dateOf(d + 2)[1] === 1)) gap = false;
    if (hard) gap = pre || !!hardDays[d].gap;
    if (!hard && n < 4) { if (n) p += R() < .5 && p > -2 || p > 1 ? -1 : 1; for (let i = 0; i < 9; i++) K(b + i, p); }
    else if (gap) { const len = hard ? pre ? 2 : hardDays[d].gap : d === DAYS - 2 ? 2 : d < 13 && !LAP ? 1 : M.len[0] + (R() * (M.len[1] - M.len[0] + 1) | 0), full = pre || n === 4 || R() < .4 + m * .03; row(b).gap = len; for (let i = 1; i <= len; i++) for (let l = -2; l <= 2; l++) if (full || l === p || R() < .45) row(b + i).on[l + 2] = 0; for (let i = len + 1; i < 9; i++) K(b + i, p); cool = 0; }
    else { cool++; if (R() < M.turn) { let st = R() < M.two ? 2 : 1, dir = M.way ? way * M.way : R() < .5 ? -1 : 1; if (Math.abs(p + dir * st) > 2) dir = -dir; if (Math.abs(p + dir * st) > 2) st = 1; p += dir * st; way = dir; } for (let i = 0; i < 4; i++) for (let l = Math.min(old, p); l <= Math.max(old, p); l++) K(b + i, l); for (let i = 3; i < 6; i++) K(b + i, p); }
    if (n > 3 && !gap) for (let l = -2; l <= 2; l++) if (R() < M.hole) { const a = 1 + (R() * 3 | 0), n = 2 + (R() * 3 | 0); for (let i = 0; i < n; i++) if (b + a + i < G.END && !pre) cut(b + a + i, l); }
    // 動く黒いマス: sl=動く前にいる側。止まる所が本当の位置なので、足元の床は途中で変わらない。つられて元の側へ行っても落ちないよう、そこにも床を残す
    if ((hard ? n > 0 : n > 5) && !gap && !pre && R() < M.slide) { const a = R() < .5 ? -1 : 1; const e = row(b).sl = Math.abs(old + a) > 2 ? -a : a; for (let i = -3; i <= 0; i++) if (row(b + i).on[old + 2]) row(b + i).on[old + e + 2] = 1; }
    d++;
  }
  // 12/31(END行から先)は道を作らない。全部の列が残る
  while (d < DAYS - 1) beat();
  calendarCourse(G, D0, o.previous, hardDays);
  G.need = row;
  G.on = (r, l) => r < 0 || G.need(r).on[l + 2]; 
  // まだ動いていない分(1=動く前 0=止まった)
  G.off = r => { const q = G.need(r); if (!q.sl) return 0; const offset = (a, b) => {
      const e = Math.max(0, Math.min(1, (G.z - r + a) / (a - b)));
      return 1 - e * e * (3 - 2 * e);
    };
    if (q.double) return offset(7.3, 5.8) + offset(4.8, 3.1);
    return q.shuffle ? offset(6.2, 3.4) : offset(SLIDE[0], SLIDE[1]); };
  const E = (k, o) => G.ev.push(Object.assign({ k }, o));
  G.move = a => { if (G.dead || G.done) return; const n = Math.max(-2, Math.min(2, G.lane + a)); if (n !== G.lane) { G.from = G.x; G.lane = n; G.k = 0; E('move', { a }); } };
  G.jump = (back = 0) => { if (G.dead || G.done) return; if (G.air >= 0) { G.buf = .14; return; } const z = G.z - Math.min(back, .1) * G.v, r = Math.floor(z); let e = 9; if (!G.on(r + 1, G.lane) && G.on(r, G.lane)) e = (r + 1 - z) / G.v; else if (!G.on(r, G.lane)) e = (z - r) / G.v; G.lightJump = !!G.need(Math.floor(G.z)).low;
    G.air = 0; G.hang = 0; E('jump');
    if (e < .048) { G.z01++; G.mul++; G.lead = Math.min(6.5, G.lead + 1.5); const p = 500 * G.mul; G.score += p; E('z01', { p }); } else if (e < .15) { const p = 50 * G.mul; G.score += p; E('near', { e, p }); } G.best = Math.max(G.best, G.mul); };
  G.drop = () => { if (G.air >= 0) G.fast = 1; };
  const slide = dt => { if (G.k < 1) { G.k = Math.min(1, G.k + dt / .12); const e = 1 - (1 - G.k) ** 2; G.x = G.from + (G.lane - G.from) * e; } };
  const fly = dt => { if (G.air >= 0) { G.air += dt / (G.lightJump ? .635 : AIR) * (G.fast ? 3 : 1); if (G.air >= 1) { G.air = -1; G.fast = 0; G.y = 0; E('land'); if (G.buf > 0) { G.buf = 0; G.jump(); } } else G.y = 4 * (G.lightJump ? 1.96 : JH) * G.air * (1 - G.air); } };
  G.step = dt => {
    // 12/31に着いたあと: まん中へ寄って31の奥の端まで寄り、goAt秒で翌年へ転がりだす
    if (G.done) { G.after += dt; if (G.after < G.goAt) G.v = Math.max(0, G.END + 4.2 - G.z) * 2.3; else G.v = Math.min(13, G.v + 8 * dt); G.z += G.v * dt; slide(dt); fly(dt); return; } G.t += dt; const a = Math.floor(G.z); if (G.dead) { G.z += G.v * .55 * dt; return; }
    G.v = hard ? 8 + 3.6 * G.z/G.END : 5.2 + 4.8 * Math.pow(Math.max(0, G.z / G.END), .6) + Math.min(LAP, 2) * .8; G.z += G.v * dt; slide(dt); if (G.buf > 0) G.buf -= dt;
    fly(dt);
    const r = Math.floor(G.z); for (let i = a + 1; i <= r; i++) { if (i >= G.END) { G.done = 1; G.day = DAYS - 1; G.got++; G.score += 1000 * G.mul; G.from = G.x; G.lane = 0; G.k = 0; G.fast = 0; E('done'); return; } G.track[i * 2] = G.x; G.track[i * 2 + 1] = G.y;
      const q = G.need(i); G.score += 10 * G.mul; E('row', { i }); if (q.today !== 9) { G.day = q.day; if (!hard && !LAP && G.day >= DAYS - 7) G.chase = 1; if (Math.abs(G.x - q.today) < .62 || G.lane === q.today) { q.got = 1;
        if (q.chain) for (const [tile,lane] of q.chain) {
          if (tile.safeLanes?.includes(lane)) continue;
          tile.on[lane+2] = 0;
          (tile.breaks ||= [])[lane+2] = 'chain';
        }
        G.got++; G.streak++; if (G.streak % 5 === 0) { G.mul++; G.best = Math.max(G.best, G.mul); E('up'); } G.score += 50 * G.mul; G.lead = Math.min(6, G.lead + .7); E('today', { i, l:q.today }); } else { q.miss = 1; if (G.streak > 4 || G.mul > 1) E('lost'); G.streak = 0; G.mul = Math.max(1, Math.ceil(G.mul / 2)); if (q.day - D0 > 2) G.lead -= 1.15; E('miss'); } } }
    if (G.lead < .5) { G.dead = 2; E('dead'); return; }
    if (G.air < 0) { const c = Math.round(G.x), ok = G.on(r, c) || G.k < 1 && G.on(r, G.lane) || G.k < .5 && G.on(r, Math.round(G.from)); if (ok) G.hang = 0; else if ((G.hang += dt) > GRACE) { G.dead = 1; E('dead'); } } else G.hang = 0;
  };
  return G;
}

/* 1周目は土日と10月からの空中カーブ。以降は既に覚えた動きを残して重ねる。
   元の道を作った後に反映し、画面の広さ・先読み量・前周の操作で乱数列を変えない。 */
function calendarCourse(g, start, previous, hardDays) {
  const { hard, rows, weekend, dateOf } = g, end = g.days - 1;
  const lap = hard ? 4 : g.lap; // 仕掛けの強さだけ上げる。表示の周数は実際のまま。
  const at = d => rows[LEAD + d * 4];
  const radius = d => weekend(d) ? 1 : 2;
  const clampLane = (l, limit) => Math.max(-limit, Math.min(limit, l));
  const remove = (q, l, type) => {
    if (q.on[l + 2]) q.on[l + 2] = 0;
    (q.breaks || (q.breaks = []))[l + 2] = type;
  };

  // 1行ごとに実際の横位置と高さを記録。月初リトライを挟んでも前月までを利用する。
  const track = g.track;
  track.fill(NaN, (LEAD + start * 4) * 2);
  const replay = z => {
    if (hard && !previous && z >= LEAD && z < g.END-1) {
      // 1周目には前周がないため、先行する仮想の胡桃を使う。
      const x = 1.74*Math.sin((z-LEAD)*.29);
      return {x, y:0};
    }
    if (!previous || z < LEAD || z >= g.END - 1) return null;
    // ゴーストは3月以降。年末から同じ距離の行を使うと、平年とうるう年でも月日が合う。
    const r = Math.floor(z), k = r * 2 + (hard && z < LEAD+59*4 ? 0 : previous.length - track.length), f = z - r;
    if (!Number.isFinite(previous[k]) || !Number.isFinite(previous[k + 2])) return null;
    return { x:previous[k] + (previous[k + 2] - previous[k]) * f,
             y:previous[k + 1] + (previous[k + 3] - previous[k + 1]) * f };
  };
  g.ghostAt = z => rows[Math.floor(z)]?.ghost ? replay(z) : null;
  g.previous = previous;
  g.chase = lap ? 2 : 0;

  // 週末の端へ誘導しない。金曜から土曜のジャンプや月曜への着地も先に決める。
  for (let d = start; d < end; d++) {
    const q = at(d);
    let width = Math.min(radius(d), radius(d - 1));
    if (q.gap) width = Math.min(width, radius(d + 1));
    q.today = clampLane(q.today, width);
    if (d > start && at(d - 1).gap) q.today = at(d - 1).today;
  }
  let shifts = 0, lastCurve = -99, lastFeature = -99, lastShift = -99;
  for (let d = start; d < end; d++) {
    const b = LEAD + d * 4, q = rows[b], next = at(d + 1), p = q.today;
    const [m, day] = dateOf(d), n = d - start, width = radius(d);
    const ready = (hard || n >= 6) && d < end - 3;
    const plan = hardDays?.[d];
    const ghost = ready && lap >= 1 && (hard ? plan.ghost : m >= 2 && (day - 1) % 16 < (lap >= 3 ? 9 : 6));
    const cracks = ready && lap >= 1 && (hard ? plan.crack : m >= 8 && (day + m) % 11 < 4);
    const low = ready && lap >= 3 && (hard ? plan.low : m === 3 || m === 7 || m === 10 || lap >= 4 && m === 11);
    const dark = ready && lap >= 2 && (hard ? plan.dark : m >= 6 && day >= 18 && day <= (lap >= 4 ? 24 : 21));
    const feature = ready && lap && q.gap && (hard ? plan.type !== 'curve' : d - lastFeature >= Math.max(3, 7 - lap));
    const fold = feature && (hard ? plan.type === 'fold' : q.gap >= 2 && m >= 5 && (day + m) % 3 !== 0);
    if (feature) lastFeature = d;

    // 既存の穴を利用。次の日付を対岸へ移し、着地の直後に無理な折り返しを作らない。
    if (ready && q.gap && (hard ? plan.type === 'curve' : m >= (lap ? 1 : 9) && d - lastCurve >= (lap ? 7 : 10))
        && !fold && (hard || !dark) && (lap || q.gap >= 2)) {
      const limit = Math.min(width, radius(d + 1));
      const dist = lap >= 2 && !weekend(d) && day % 2 ? 2 : 1;
      const sign = p > 0 || p === 0 && day % 2 ? -1 : 1;
      const targets = [p + dist * sign, p - dist * sign];
      if (hard && dist === 2) targets.push(p + sign, p - sign);
      for (const dest of targets) {
        if (Math.abs(dest) > limit || Math.abs(at(d + 2).today - dest) > 2) continue;
        next.today = dest;
        next.curve = true;
        next.sl = 0;
        lastCurve = d;
        break;
      }
    }
    const to = d === end - 1 ? p : next.today;
    if (feature || next.curve) {
      // 1日のうち日付のある1行は常に残す。低重力の区間では残り3行すべてを飛び越える。
      q.gap = fold ? 2 : low ? 3 : q.gap;
      for (let j = 1; j <= q.gap; j++) {
        const a = rows[b + j];
        a.hazard = fold ? 'fold' : feature ? 'chase' : 'curve';
        a.hinge = b + 1;
        for (let l = -2; l <= 2; l++) {
          if (feature) remove(a, l, a.hazard);
          else a.on[l + 2] = 0;
        }
      }
    }
    // 横列シャッフルは足場ごと、2段移動は黒い日付だけ。移動が重ならないように間隔をあける。
    const shiftLimit = Math.min(width, radius(d - 1));
    if (q.sl && Math.abs(p + q.sl) > shiftLimit) q.sl = -q.sl;
    if (n > 0 && ready && lap && (hard ? m >= 1 && plan.effect !== 'ink' && !plan.memory && (m >= 5 || !plan.effect) : m >= 1) && !q.curve && !q.gap && (!dark || hard && m >= 9) &&
        !weekend(d - 1) && width === 2 && d - lastShift >= (hard ? (m >= 9 ? 2 : m >= 5 ? 4 : 5) : Math.max(5, 10 - lap))) {
      lastShift = d;
      const dir = p > 0 ? -1 : p < 0 ? 1 : day % 2 ? 1 : -1;
      q.sl = dir;
      if (hard ? m >= 3 && shifts++ % 2 : lap >= 2 && (day + m) % 2) q.double = true;
      else q.shuffle = true;
    }
    if (hard && ready) {
      q.ink = plan.effect === 'ink';
      q.memory = !!plan.memory;
      if (q.ink || q.memory) q.sl = 0;
    }
    const lo = Math.min(p, to), hi = Math.max(p, to);
    for (let j = 0; j < 4; j++) {
      const r = b + j, a = rows[r], hole = q.gap && j && j <= q.gap;
      if (hard && ready && plan.effect === 'pause' && j>0) a.pause = true;
      if (ghost) a.ghost = true;
      if (dark) a.dark = true;
      if (low) a.low = true;
      if (weekend(d)) for (const l of [-2, 2]) {
        if (!a.hazard) remove(a, l, 'weekend');
        else a.on[l + 2] = 0;
      }
      if (hole) {
        a.on[p + 2] = 0;
        continue;
      }
      // 常に日付と日付の間に通れる経路を確保。ゴーストやひび割れもこの範囲を壊さない。
      const left = q.gap ? (j ? to : p) : lo, right = q.gap ? left : hi;
      for (let l = left; l <= right; l++) a.on[l + 2] = 1;
      if (next.curve && j) a.on[p + 2] = 0;
      if (q.curve && j === 0 && d > start) a.on[at(d - 1).today + 2] = 0;
      if (q.shuffle && !j) a.on.fill(1);
      const old = ghost && replay(r);
      for (let l = -width; l <= width; l++) {
        if (l >= left && l <= right || q.shuffle && !j) continue;
        if (hard && ready && plan.effect === 'domino' && j>0) {
          a.edge = p>0 ? -2 : 2;
          remove(a,l,'domino');
        } else if (hard && ready && plan.effect === 'chain' && j>0) {
          a.source = p;
          a.on[l+2] = 1;
          (q.chain ||= []).push([a,l]);
        } else if (old && old.y < .26 && Math.round(old.x) === l) remove(a, l, 'ghost');
        else if (cracks && ((l + 2 + day) % 3 === 0 || lap >= 3 && l === -width)) remove(a, l, 'crack');
      }
    }
    if (q.sl) {
      // 追いかけた先に穴が残らないよう、前の3行も合わせて確保する。
      for (let j = -3; j <= 0; j++) {
        const a = rows[b + j];
        if (!a.on[p + 2]) continue;
        for (let k = 1; k <= (q.double ? 2 : 1); k++) {
          const l = p + k * q.sl;
          a.on[l + 2] = 1;
          if (hard) (a.safeLanes ||= []).push(l);
          if (a.breaks) a.breaks[l + 2] = null;
        }
      }
    }
  }
}
