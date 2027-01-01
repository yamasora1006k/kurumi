/* To 2027の操作の記録と再現。コースの年、道の種と「何歩目に何をしたか」を残し、同じルール(sim.js)で動かし直すと、同じ点になる。
   文字の形: 1|区間|区間… 区間は「種類.種.始める月.周.操作.年」。ハードは末尾に .h を付ける。年のない旧記録は2026年。種類は f=1月から新しく r=「○月から」 n=次の周。操作は「前の操作からの歩数+LRDJ」で、Jの前の ,ms は、押した時刻まで戻して跳ぶ分 */
const Replay = (() => {
  const H = 1 / 240, MAX = 200000, b36 = n => n.toString(36);
  const ACT = { L:g => g.move(-1), R:g => g.move(1), D:g => g.drop(), J:(g, ms) => g.jump(ms / 1000) };
  /* 記録。「○月から」は前の回の道(前の周の自分)を使うので、いまの道にまだ効いている区間も残す */
  function Recorder() {
    let segs = [], cur = null, n = 0, last = 0;
    return {
      begin(kind, seed, m, lap, year = 2026, hard = false) {
        if (kind === 'f') segs = [];
        // 同じ周で、始める月より後ろから遊んだ分は、もう上書きされている
        if (kind === 'r') while (segs.length && segs[segs.length - 1].lap === lap && segs[segs.length - 1].m >= m) segs.pop();
        segs.push(cur = { kind, seed, m, lap, year, hard, ops:[] }); n = last = 0;
      },
      step() { n++; },
      add(k, ms = 0) { if (!cur) return; cur.ops.push(b36(n - last) + (ms ? ',' + b36(ms) : '') + k); last = n; },
      text() { const s = '1|' + segs.map(q => [q.kind, b36(q.seed), q.m, q.lap, q.ops.join(''), q.year].join('.') + (q.hard ? '.h' : '')).join('|'); return segs.length && s.length <= MAX ? s : ''; },
    };
  }
  const parse = text => { const [v, ...list] = text.split('|'); if (v !== '1' || !list.length) throw new Error('読めない形です');
    return list.map(s => {
      const [kind, seed, m, lap, ops, year, mode] = s.split('.');
      let at = 0;
      return {
        kind, hard:mode === "h", seed:parseInt(seed, 36), m:+m, lap:+lap, year:year === undefined ? 2026 : Number(year), legacy:year === undefined,
        ops:[...ops.matchAll(/([0-9a-z]+)(?:,([0-9a-z]+))?([LRDJ])/g)].map(o => ({ n:at += parseInt(o[1], 36), k:o[3], ms:o[2] ? parseInt(o[2], 36) : 0 })),
      };
    });
  };
  /* 再現。next で次の区間へ、step で1歩進む。offs は、穴のふちから何ミリ秒ずれて跳んだか(手前が+) */
  function Player(text) {
    const segs = parse(text), P = { segs, i:-1, G:null, offs:[], first:segs.findLastIndex(q => q.kind !== 'n') }; let tracks = {}, n = 0, o = 0;
    P.next = () => { const q = segs[++P.i], g = P.G; if (!q) return null; if (q.kind === 'f') tracks = {}; if (P.i === P.first) P.offs = []; n = o = 0;
      const opt = q.kind === 'f' ? {} : q.kind === 'r' ? { m:q.m, lap:q.lap, track:tracks[q.lap], previous:tracks[q.lap - 1] } : { lap:g.lap + 1, previous:g.track, keep:{ score:g.score, mul:g.mul, best:g.best, streak:g.streak, got:g.got, z01:g.z01, t:g.t } };
      P.G = Sim(q.seed, { ...opt, year:q.year, hard:q.hard, legacyWeekend:q.legacy });
      tracks[P.G.lap] = P.G.track; return P.G; };
    P.step = () => { const g = P.G, q = segs[P.i]; while (o < q.ops.length && q.ops[o].n <= n) { const c = q.ops[o++]; if (c.k === 'J' && g.air < 0 && !g.dead && !g.done) { const z = g.z - Math.min(c.ms / 1000, .1) * g.v, r = Math.floor(z); if (!g.on(r, g.lane)) P.offs.push((r - z) / g.v * 1000); else if (!g.on(r + 1, g.lane)) P.offs.push((r + 1 - z) / g.v * 1000); } ACT[c.k](g, c.ms); } g.step(H); n++; };
    return P;
  }
  /* 画面なしで最後まで動かし、点を確かめる */
  function run(text) { const P = Player(text); while (P.next()) { let k = 0; while (!P.G.dead && !P.G.done) { if (++k > 1e5) throw new Error('終わりません'); P.step(); P.G.ev.length = 0; } }
    const g = P.G, a = P.offs, avg = a.reduce((s, v) => s + v, 0) / (a.length || 1);
    return { hard:P.segs.every(q => q.hard === P.segs[0].hard) ? P.segs[0].hard : null, score:Math.round(g.score), laps:g.lap + 1, z01:g.z01, sec:g.t, day:g.day, dead:g.dead, jumps:a.length, offs:a, avg, sd:Math.sqrt(a.reduce((s, v) => s + (v - avg) ** 2, 0) / (a.length || 1)) }; }
  return { H, Recorder, Player, run };
})();
if (typeof module !== 'undefined') module.exports = Replay;
