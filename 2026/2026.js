/* 2026のゲームの描画と操作。ルールは sim.js、音は audio.js */
(() => {
const root = document.getElementById('y2026'); let vis = true;
const $ = i => document.getElementById(i), T = THREE, { sin, cos, min, max, abs, floor, PI, random } = Math, FAR = 46, NB = 5 * 58, cv = $('c'), rd = new T.WebGLRenderer({ canvas:cv, antialias:true, powerPreference:'high-performance' }), S = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 200), U = { inv:{ value:0 }, night:{value:0} }, FL = 'Teachers', fmt = n => Math.round(n).toLocaleString('en-US');
rd.outputColorSpace = T.LinearSRGBColorSpace; const nightColor = new T.Color().setRGB(.078,.078,.078), BG = new T.Color(), O = [245 / 255, 149 / 255, 99 / 255], K = .078; S.background = BG;
function atlas() { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 32; i++) { const a = i % 8 * 256, b = (i >> 3) * 256; x.fillStyle = '#f00'; x.beginPath(); x.roundRect(a + 10, b + 10, 236, 236, 46); x.fill(); if (i) { x.fillStyle = '#ff0'; x.font = '700 150px "' + FL + '"'; x.save(); x.translate(a + 128, b + 134); x.fillText(i, 0, 0); x.restore(); }
    // 数字のアトラスの空きチャンネルにひびを描く。ひびのために描画回数を増やさない。
    x.save(); x.translate(a + 128,b + 128); x.rotate(i % 4 * PI / 2);
    x.globalCompositeOperation = 'lighter'; x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#00f';
    x.beginPath(); x.moveTo(-116, -58); x.lineTo(-43,-39); x.lineTo(-57,-3); x.lineTo(7,9);
    x.lineTo(40,79); x.lineTo(78,109); x.moveTo(7,9); x.lineTo(56,-48); x.lineTo(116,-43);
    x.moveTo(-57,-3); x.lineTo(-91,49); x.lineTo(-84,105); x.stroke(); x.restore();
  } const t = new T.CanvasTexture(c); t.anisotropy = rd.capabilities.getMaxAnisotropy(); return t; }
let tiles, aC, aK, aEdge, runners; const TM = new T.Matrix4(), TD = new T.Object3D();
function mkTiles() { // 角の丸いマス
  const q = .475, c = .2, sh = new T.Shape(); sh.moveTo(-q + c, -q); sh.lineTo(q - c, -q); sh.quadraticCurveTo(q, -q, q, -q + c); sh.lineTo(q, q - c); sh.quadraticCurveTo(q, q, q - c, q); sh.lineTo(-q + c, q); sh.quadraticCurveTo(-q, q, -q, q - c); sh.lineTo(-q, -q + c); sh.quadraticCurveTo(-q, -q, -q + c, -q);
  const g = new T.ExtrudeGeometry(sh, { depth:.2, bevelEnabled:false, curveSegments:5 }); g.rotateX(-PI / 2); g.translate(0, -.2, 0); const gp = g.attributes.position, gu = g.attributes.uv; for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) / .95 + .5, -gp.getZ(i) / .95 + .5);
  aC = new T.InstancedBufferAttribute(new Float32Array(NB), 1); aK = new T.InstancedBufferAttribute(new Float32Array(NB), 1); aC.setUsage(T.DynamicDrawUsage); aK.setUsage(T.DynamicDrawUsage); g.setAttribute('cell', aC); g.setAttribute('kind', aK);
  aEdge = new T.InstancedBufferAttribute(new Float32Array(NB),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('edges',aEdge);
  tiles = new T.InstancedMesh(g, new T.ShaderMaterial({
    uniforms:{ inv:U.inv, night:U.night, map:{ value:atlas() } },
    vertexShader:`
      attribute float cell,kind,edges;
      varying vec2 u,localUV;
      varying float top,k,mask;
      void main(){
        top=normal.y; k=kind; mask=edges; localUV=uv;
        vec2 c=vec2(mod(cell,8.),floor(cell/8.));
        u=(vec2(c.x,3.-c.y)+uv)/vec2(8.,4.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D map;
      uniform float inv,night;
      varying vec2 u,localUV;
      varying float top,k,mask;
      void main(){
        vec3 m=texture2D(map,u).rgb;
        float ink=top>.5?m.r-m.g:0.;
        vec3 orange=vec3(${O});
        vec3 c=vec3(mix(${K},1.,ink));
        if(k>.5&&k<1.5)c=top>.5?mix(vec3(${K}),orange,m.g):vec3(${K});
        if(k>1.5&&k<2.5)c=mix(vec3(${K}),orange,ink);
        if(top<-.5)c=vec3(.2);
        if(k>2.5&&k<3.5&&top>.5){
          float e=max(.001,fwidth(m.g));
          c=mix(vec3(${K}),orange,smoothstep(.5-e,.5+e,m.g));
        }
        if(k>3.5&&top>.5)c=mix(c,orange,m.b);
        if(inv>.5&&!(k>.5&&k<1.5&&m.g>.3&&top>.5))
          c=(k>1.5&&k<2.5&&ink>.3)?c:vec3(1.+${K})-c;
        if(night>0.&&top>.5){
          vec4 edge=mod(floor(mask/vec4(1.,2.,4.,8.)),2.);
          vec4 d=vec4(localUV,1.-localUV);
          float border=dot(edge,1.-smoothstep(vec4(.025),vec4(.065),d));
          vec3 dim=vec3(mix(${K},1.,min(1.,border)));
          if(k>.5&&k<1.5)dim=mix(vec3(${K}),orange,max(1.-m.r,m.g));
          c=mix(c,dim,night);
        }
        gl_FragColor=vec4(c,1.);
      }`,
    extensions:{derivatives:true}
  }), NB); tiles.frustumCulled = false; tiles.instanceMatrix.setUsage(T.DynamicDrawUsage); S.add(tiles); }
/* 胡桃: 顔なし。球の上に筆でひいたような溝 */
let nut, nutM, shell, shd; function mkNut() {
  const L = [], add = (pts, w) => { for (let i = 1; i < pts.length; i++) L.push([...pts[i - 1], ...pts[i], w]); }, nm = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, seam = []; for (let i = 0; i <= 72; i++) { const a = i / 72 * PI * 2; seam.push(nm([sin(a * 3) * .13 + sin(a * 2 + 1) * .06, cos(a), sin(a)])); } add(seam, .058);
  let q = 9; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 20; i++) { const y = 1 - (i + .5) / 10, a = i * 2.39996, r = Math.sqrt(1 - y * y), c = [y * .98, r * cos(a), r * sin(a)]; if (abs(c[0]) < .3) c[0] = (c[0] < 0 ? -1 : 1) * .36; const n = nm(c), t = nm([n[1] - n[2] * .4, -n[0], n[0] * .4]), b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], o = R() * 6.3, k = i % 3, pts = []; for (let j = 0; j <= 14; j++) { const s = j / 14; let u, v; if (k < 2) { const w = o + s * (3.3 + R() * .02); u = cos(w) * .19; v = sin(w) * .22; } else { const e = (s - .5) * .66, f = sin(s * 6.28) * .09; u = cos(o) * e - sin(o) * f; v = sin(o) * e + cos(o) * f; } pts.push(nm([0, 1, 2].map(h => n[h] + t[h] * u + b[h] * v))); } add(pts, .05); }
  const W = 768, H = 384, d = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) { const th = (j + .5) / H * PI; for (let i = 0; i < W; i++) { const f = (i + .5) / W * 2 * PI, X = -cos(f) * sin(th), Y = cos(th), Z = sin(f) * sin(th); let m = 1; for (const s of L) { const ax = X - s[0], ay = Y - s[1], az = Z - s[2]; if (ax * ax + ay * ay + az * az > .035) continue; const bx = s[3] - s[0], by = s[4] - s[1], bz = s[5] - s[2], t = max(0, min(1, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz))), e = Math.hypot(ax - bx * t, ay - by * t, az - bz * t) - s[6]; if (e < m) m = e; } const o = ((H - 1 - j) * W + i) * 4; d[o] = max(0, min(255, 128 + m * 5000)); d[o + 3] = 255; } } const tx = new T.DataTexture(d, W, H); tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.wrapS = T.RepeatWrapping; tx.anisotropy = 4; tx.needsUpdate = true;
  nut = new T.Group(); const g = new T.SphereGeometry(.5, 48, 32); nutM = new T.Mesh(g, new T.ShaderMaterial({ uniforms:{ map:{ value:tx } }, vertexShader:'varying vec2 u;varying vec3 n;void main(){u=uv;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader:`uniform sampler2D map;varying vec2 u;varying vec3 n;void main(){float l=dot(normalize(n),normalize(vec3(-.62,.62,.48)));float w=fwidth(l);vec3 c=mix(vec3(.788,.541,.333),vec3(.929,.749,.553),smoothstep(.38-w,.38+w,l));c=mix(vec3(${K}),c,texture2D(map,u).r);gl_FragColor=vec4(c,1.);}`, extensions:{ derivatives:true } })); nut.add(nutM);
  shell = new T.Mesh(g, new T.ShaderMaterial({ side:T.BackSide, uniforms:{ inv:U.inv, night:U.night }, vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position*1.09,1.);}', fragmentShader:`uniform float inv,night;void main(){gl_FragColor=vec4(vec3(mix(${K},1.,max(inv,night))),1.);}` })); nut.add(shell); S.add(nut); shd = new T.Mesh(new T.CircleGeometry(.44, 32).rotateX(-PI / 2), new T.MeshBasicMaterial({ color:'#808080', transparent:true, opacity:.5, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 })); S.add(shd); }
let sun, sunX, lastFace, lastLine;
function sunFace(a, b) {
  if (a === lastFace && b === lastLine) return;
  lastFace = a; lastLine = b;
  const x = sunX;
  x.clearRect(0, 0, 512, 512);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(256, 256, 254, 0, 7); x.fill();
  x.fillStyle = '#141414'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (b) {
    x.font = '700 138px "' + FL + '", "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif';
    x.fillText(a, 256, 135, 392);
    if (b.length > 5) x.font = '700 98px "' + FL + '"';
    x.fillText(b, 256, 255, 464);
  } else {
    x.font = '700 176px "' + FL + '"';
    x.fillText(a, 256, 236, 458);
  }
  if (sun) sun.material.map.needsUpdate = true;
}
function mkSun() { const c = document.createElement('canvas'); c.width = c.height = 512; sunX = c.getContext('2d'); const t = new T.CanvasTexture(c); sun = new T.Mesh(new T.PlaneGeometry(19, 19), new T.MeshBasicMaterial({ map:t, transparent:true, depthWrite:false })); sun.renderOrder = -1; S.add(sun); }
let sh, SP = []; function mkSh() { sh = new T.InstancedMesh(new T.BoxGeometry(.13, .13, .13), new T.MeshBasicMaterial(), 70); sh.frustumCulled = false; for (let i = 0; i < 70; i++) { SP.push({ l:0 }); sh.setColorAt(i, new T.Color().setRGB(...(i % 3 ? i % 3 > 1 ? [1, 1, 1] : [K, K, K] : O))); } S.add(sh); }
const burst = (n, x, y, z, f) => { for (const p of SP) if (p.l <= 0 && n-- > 0) { const a = random() * 6.3, k = f * (.4 + random()); Object.assign(p, { l:.75, x, y, z, a:cos(a) * k, b:1 + random() * f, c:sin(a) * k - 2, r:random() * 6 }); } };
/* 胡桃の描画位置から輪を出す。カメラの傾き、レーン移動とジャンプも反映する。 */
const fx = Impact(root);
let pickup = null, zoom = null, perfect = null;
function resetFX() {
  pickup = zoom = perfect = null;
  fx.clear();
}
function reward() {
  if (!pickup && !perfect) return;
  V.copy(nut.position).project(cam);
  const x = (V.x + 1) * VW / 2, y = (1 - V.y) * VH / 2;
  if (pickup) zoom = fx.streak(G.streak, pickup, x, y);
  if (perfect) {
    const at = Snd.timing.perfect - perfect();
    fx.bounce($('mu'), .67, 280, at);
    fx.spray(x, y, min(VW,VH)*.28, true, at);
  }
  pickup = perfect = null;
}
/* 操作の記録(replay.js)。どの端末でも同じ結果に再現できるよう、ルールは決まった細かさ(STEP)で進める。古いページが残っていて replay.js がなくても遊べる */
const STEP = 1 / 240, hasRec = typeof Replay !== 'undefined', rec = hasRec && Replay.Recorder(), PL = hasRec && window.REPLAY ? Replay.Player(window.REPLAY.data) : null; let acc = 0, speed = 1;
const op = (k, back = 0) => { if (PL || G.dead || G.done) return; const ms = Math.round(min(.1, back) * 1000); if (rec) rec.add(k, ms); if (k === 'L') G.move(-1); else if (k === 'R') G.move(1); else if (k === 'D') G.drop(); else G.jump(ms / 1000); };
/* 状態 */
let hard = PL?.segs[0]?.hard || false;
const gameKey = () => hard ? '2026hard' : '2026';
const bestKey = () => hard ? 'hardBest' : 'best';
let G, mode = 'st', fz = 0, kick = 0, shake = 0, sq = 0, roll = 0, fall = {}, camX = 0, last = 0, deadT = 0, fy = 0, tut = 0, vy = 0, disp = 0, cel = 0; const mem = { get:k => { try { return +localStorage.getItem('k001.' + k) || 0; } catch (e) { return 0; } }, set:(k, v) => { try { localStorage.setItem('k001.' + k, v); } catch (e) {} } }; const bestOf = () => Name.best ? Name.best(gameKey()) : mem.get(bestKey()); let best = bestOf(), bestR = mem.get('row'); tut = mem.get('tut');
const hint = t => { $('hint').innerHTML = t ? '<span>' + t + '</span>' : ''; }, pulse = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }, touch = matchMedia('(pointer:coarse)').matches;
const begin = () => { Rank.close(); $('st').classList.remove('on'); $('re').classList.remove('on'); $('z').classList.remove('on'); $('snd').style.display = 'none'; root.classList.add('playing'); hint(''); };
function start(m = 0, resume = false) {
  begin();
  if (mode === 'st') {
    disp = 0; mode = 'play'; Snd.move();
  } else {
    const course = resume
      ? { year:G.year, m, lap:G.lap, track:G.track, previous:G.previous }
      : { year:startYear() };
    rewind(course, G.day, .9);
  }
}
function result() { resetFX(); mode = 're'; root.classList.remove('playing'); const s = Math.round(G.score), nb = s > best, [m, d] = G.dateOf(G.day); $('rw').textContent = (G.lap ? G.lap + 1 + '周目 ' : '') + (G.dead === 2 ? m + 1 + '.' + d + ' に置いていかれた' : m + 1 + '.' + d + ' で落ちた'); $('cm').textContent = m + 1 + '月から'; $('cm').style.display = m || G.lap ? '' : 'none'; $('rs').textContent = fmt(s); $('rs').style.fontSize = min(84, 500 / fmt(s).length) + 'px';
  $('rb').textContent = (hard ? 'ハード　' : '') + (nb ? best ? '自己ベスト +' + fmt(s - best) : '自己ベスト' : 'ベストまで あと ' + fmt(best - s));
  Rank.result(s, { laps:G.lap + 1, z01:G.z01, sec:Math.round(G.t), rec:rec ? rec.text() : '' });
  if (nb) {
    fx.record(Snd.record()); best = s;
    if (Name.setBest) Name.setBest(gameKey(), s); else mem.set(bestKey(), s);
  }
  const far = G.lap ? G.END : floor(G.z);
  if (!hard && far > bestR) { bestR = far; mem.set('row', bestR); }
  hint(''); $('re').classList.add('on'); $('snd').style.display = ''; }
function events() { for (const e of G.ev) { if (e.k === 'today') {
    const clock = Snd.today(G.streak);
    const i = (G.streak - 1) % 5;
    fx.bounce($('sv'), .07 + .025*i, 155, -clock());
    if (i === 4) pickup = clock;
    burst(5, e.l, .1, G.z, 1.6); if (!(tut & 1) && G.got > 3) { tut |= 1; if (!hard) mem.set('tut', tut); hint(''); } } else if (e.k === 'miss') Snd.miss(); else if (e.k === 'jump') { Snd.jump(); sq = -.22; if (!(tut & 2)) { tut |= 2; if (!hard) mem.set('tut', tut); hint(''); } } else if (e.k === 'land') { Snd.land(); sq = .26; shake = max(shake, .05); burst(4, G.x, .05, G.z, 1.2); } else if (e.k === 'move') Snd.move(e.a); else if (e.k === 'near') { Snd.near(); $('n').textContent = max(.02, e.e).toFixed(2) + '秒　+' + fmt(e.p); pulse($('n'), 'on'); } else if (e.k === 'z01') { perfect = Snd.z01(); fz = Snd.timing.perfect/1000; kick = 1; pulse($('z'), 'on'); burst(26, G.x, .2, G.z, 4); U.inv.value = 1; root.classList.add('iv'); if (navigator.vibrate) navigator.vibrate(30); } else if (e.k === 'dead') { Snd.dead(); shake = .3; hint(''); } else if (e.k === 'done') { Snd.done(); finishYear(); shake = .2; burst(40, G.x, .5, G.z, 5); hint(''); } } G.ev.length = 0; }
/* 表題は To 2027。新年を初めて迎えたら前年の道を走り、到達後はその年の道から続ける。
   何年かぶりに遊ぶときも、過ぎた年を何周も消化しなくてよい。 */
let reachedYear = mem.get('reachedYear');
function startYear() {
  const now = new Date().getFullYear();
  return max(2026, reachedYear === now ? now : now - 1);
}
function finishYear() {
  // 12/31に着いた瞬間で固定。録画では次の区間の年を使い、端末の進行には触れない。
  const now = PL ? (PL.segs[PL.i + 1]?.year ?? G.year) : new Date().getFullYear();
  if (now <= G.year) return;
  G.arrived = G.year + 1;
}
const targetYear = () => (G.revealed ? G.arrived : G.year) + 1;
const timeLeft = () => new Date(targetYear(), 0, 1) - Date.now();
const two = n => String(floor(n)).padStart(2, '0'), cdBox = [...$('cd').querySelectorAll('div')];
const digits = (box, s) => { while (box.children.length < s.length) box.append(document.createElement('span')); while (box.children.length > s.length) box.lastChild.remove(); [...s].forEach((c, i) => { const e = box.children[i]; if (e.textContent !== c) { e.textContent = c; e.className = /\d/.test(c) ? '' : 'c'; } }); };
/* 24時間以上は日数を分ける。年明け直後でも数字が画面や円からはみ出さない。 */
function countdown() {
  const target = targetYear();
  const left = (G.fl || mode === 'rw') ? timeLeft() : 0;
  const big = G.fl && escapeAge() > .5 && left > 0;
  const face = mode === 'rw' && left > 0;
  $('cd').classList.toggle('on', !!big);
  if (!face) sunFace(String(target));
  if (!big && !face) return;
  const days = floor(left / 864e5), hm = two(left / 36e5 % 24) + ':' + two(left / 6e4 % 60);
  const sec = two(left / 1000 % 60), cs = two(left / 10 % 100);
  if (big) {
    const label = target + 'まで' + (days ? '　あと' + days + '日' : '');
    if ($('cdYear').textContent !== label) $('cdYear').textContent = label;
    digits(cdBox[0], hm);
    digits(cdBox[1], sec + '.' + cs);
  } else if (days) sunFace(days + '日', hm + ':' + sec);
  else sunFace(hm, sec + '.' + cs);
}
function intro() {
  G = Sim(1, { year:startYear() });
  Object.assign(G, { z:G.END + 4.2, done:1, day:G.days - 1, intro:1 });
  fall = {}; cel = 1;
}
const nextLap = () => ({
  year:G.arrived || G.year, lap:G.lap + 1, previous:G.track,
  keep:{ score:G.score, mul:G.mul, best:G.best, streak:G.streak, got:G.got, z01:G.z01, t:G.t }
});
// ゴールに向かって動き始めてからの秒数。白くなった瞬間に円を入れ替える。
const diveEnd = 1.8, revealAt = diveEnd + .15;
// 年をまたぐ初回だけ、次の年が逃げる前に道を吸い込む。時刻は白が引き始めた瞬間を基準にする。
const approachTime = 1.5, pullTime = 1.45, pluckAt = pullTime + .7, escapeAt = pluckAt + .30;
const pullAge = () => G.after - G.goAt - approachTime;
const escapeAge = () => pullAge() - (G.revealed ? escapeAt : 0);
function party(g) {
  const a = G.after - G.goAt;
  cel += (1 - cel) * min(1, g * 2.4);
  if (a < 0) return;
  if (G.arrived && !G.revealed) {
    $('wh').style.opacity = smooth((a - (diveEnd - .34)) / .34);
    if (a < revealAt) { $('dt').textContent = G.arrived; return; }
    G.revealed = true;
    G.goAt += revealAt;
    if (!PL && !hard) { reachedYear = G.arrived; mem.set('reachedYear', reachedYear); }
    $('dt').textContent = targetYear();
    Snd.move();
    return;
  }
  if (G.revealed) {
    $('wh').style.opacity = 1 - smooth(a / .35);
    if (pullAge() >= 0 && !G.pulling) { G.pulling = true; Snd.vortex(); }
    if (pullAge() >= pluckAt && !G.plucked) { G.plucked = true; Snd.pluck(); }
  }
  if (!G.fl) $('dt').textContent = targetYear();
  if (escapeAge() > 0 && !G.fl) { G.fl = 1; Snd.flee(); shake = .12; $('dt').textContent = '12.31'; }
  // 既に過ぎた年へ向かう導入では、残り時間を待たずに1月に戻る。
  if (escapeAge() > 3.5 || (escapeAge() > .6 && timeLeft() <= 0)) {
    rewind(G.intro ? { year:G.year } : nextLap(), G.days - 1, 1.25);
  }
}
/* 時が戻る: 日付が from から始まりの日まで逆に回り、胡桃が後ろへ転がる */
let RW;
function rewind(o, from, dur) {
  const fromEnd = from === G.days - 1;
  resetFX(); acc = 0;
  if (PL) G = PL.next();
  else {
    const seed = (random() * 1e9) | 0;
    G = Sim(seed, { ...o, hard });
    if (rec) rec.begin(o.keep ? 'n' : 'lap' in o ? 'r' : 'f', seed, o.m || 0, o.lap || 0, G.year, hard);
  }
  // 年をまたいで巻き戻すときも、平年・うるう年のどちらでも12/31から始める。
  RW = { t:0, from:fromEnd ? G.days - 1 : min(from, G.days - 1), to:G.day, z:G.z, dur };
  fall = {}; fz = kick = shake = deadT = fy = vy = 0;
  if (!o.keep) disp = 0;
  mode = 'rw'; Snd.rew(dur);
  $('wh').style.opacity = 0; root.classList.add('playing', 'iv'); U.inv.value = 1;
}
function rwTick(dt) { RW.t = min(1, RW.t + dt / RW.dur); const e = (1 - RW.t) ** 2, z = RW.z + 70 * e, [m, d] = G.dateOf(Math.round(RW.to + (RW.from - RW.to) * e)); G.v = dt ? (z - G.z) / dt : 0; if (abs(G.v) > 200) G.v = 0; G.z = z; G.y = sin(RW.t * PI) * .9; cel += (0 - cel) * min(1, dt * 5); $('dt').textContent = m + 1 + '.' + d;
  if (RW.t > .1) { U.inv.value = 0; root.classList.remove('iv'); } if (RW.t >= 1) { G.y = cel = 0; mode = 'play'; hint(tut & 1 ? '' : touch ? '左右にスワイプで、黒い日付を拾う' : '← → で、黒い日付を拾う'); } }
const num = (r, l) => { const MD = G.months; if (r >= G.END) return ((r - G.END - 5) * 5 + l + 2) % 31 + 1; const d = floor((r - LEAD) / 4), m = r < LEAD ? 0 : G.dateOf(min(G.days - 1, max(0, d)))[0], s = LEAD + MD.slice(0, m).reduce((a, b) => a + b, 0) * 4; return ((((r - s) * 5 + l + 2) % MD[m]) + MD[m]) % MD[m] + 1; };
// 足場は通過するまでに必ず最終位置に着く。描画が遅れても見た目と判定がずれないよう距離で動かす。
function smooth(q) {
  const a = min(1,max(0,q));
  return a*a*(3-2*a);
}
/* 年越しの足場。白が引いてからの道は判定の終わった区間なので、元のマスと同じ
   インスタンスを使い、最後の「31」がちょうど胡桃の下で止まるように並べる。 */
const brake = .34, trail = new T.Object3D();
const tileGoal = new T.Vector3(), tileTurn = new T.Quaternion(), tilt = new T.Euler(0,0,0,'ZXY');
function drawVortex(t, radius) {
  const before = max(0,-t);
  const distance = 13 * (before > brake ? before - brake/2 : before*before/(2*brake));
  const tan = Math.tan(cam.fov * PI/360);
  const z = -G.z;
  let count = 0, trails = 0;
  // カメラから見た年の円を中心にする。横長・縦長とも数字の前を横切らない。
  function fly(x,y,depth,size,turn,pitch,blend) {
    const h = depth*tan;
    tileGoal.set(x*h,y*h,-depth).applyQuaternion(cam.quaternion).add(cam.position);
    tileTurn.setFromEuler(tilt.set(pitch,0,turn,'ZXY')).premultiply(cam.quaternion);
    TD.position.lerp(tileGoal,blend);
    TD.quaternion.slerp(tileTurn,blend);
    TD.scale.setScalar(1 + (h*size-1)*blend);
  }
  function tile(day) {
    TD.updateMatrix();
    tiles.setMatrixAt(count,TD.matrix);
    aC.setX(count,day); aK.setX(count,0);
    count++;
  }
  // 破片用の白い箱を細く伸ばし、流れに沿った短い軌跡にする。
  function streak(x,y,angle,len,width) {
    if (trails >= 23 || len < .001) return;
    const h = 10*tan;
    trail.position.set(x*h,y*h,-10).applyQuaternion(cam.quaternion).add(cam.position);
    trail.quaternion.copy(cam.quaternion); trail.rotateZ(angle);
    trail.scale.set(len*h/.13,width*h/.13,.03); trail.updateMatrix();
    sh.setMatrixAt(2 + 3*trails++,trail.matrix);
  }
  if (t < pullTime) {
    for (let r=-11-floor(distance); r<FAR-floor(distance); r++) {
      for (let l=-2; l<=2; l++) {
        if (r===0 && l===0) continue;
        TD.position.set(l,0,z-r-distance);
        TD.rotation.set(0,0,0); TD.scale.setScalar(1);
        if (t >= 0) {
          // 遠方はそのまま円の裏へ。手前は左右からはがれて渦に合流する。
          const i = r*5+l, side = l || (r%2 ? 1 : -1);
          if (r < -6) continue;
          if (r > 7) {
            const f = smooth(t/.24);
            if (f >= 1) continue;
            TD.position.y = 7*f; TD.position.z -= 7*f;
            TD.position.x *= 1-f;
            TD.scale.setScalar(1-f);
          } else {
            // 左右を交互に放し、同じ流れのマス同士が重ならないようにする。
            const second = (l>0) !== (r%2 !== 0);
            const order = (7-r)*5 + (l===0 ? 4 : (abs(l)-1)*2 + Number(second));
            const spread = .64, start = .018 + spread * order/69;
            const u = (t-start)/(pullTime - spread - .018);
            if (u >= 1) continue;
            if (u > 0) {
              const p = (u-.3)/.7, blend = smooth(u/.32);
              const outer = side > 0;
              const angle = outer ? -1.06 + max(-.19,p*5.64) : -2.45 + max(-.11,p*4.15);
              const d = radius * (.925 + (outer ? 1.1 : .84)*(1-p) + .018*sin(i*7));
              const size = radius * (outer ? .364-.261*p : .30-.217*p) * (1-smooth((p-.84)/.16));
              const turn = .4*sin(i*4+u*6) + .24*sin(angle);
              // 手前のマスは胡桃の左右を回り込ませる。
              if (r<=0 && u<.32) TD.position.x += Math.sign(side)*1.5*sin(PI*u/.32);
              fly(cos(angle)*d,.34+sin(angle)*d,10+7*u,size,turn,1.14+.24*sin(i+u*10),blend);
              if (i%4===0 && p>0 && p<.85) {
                const a = angle-.15, b = d+.84*size;
                streak(cos(a)*b,.34+sin(a)*b,a+PI/2+.13,size*1.08*sin(p*PI/.85),radius*.021);
              }
            }
          }
        }
        tile(((r*5+l+30)%31+31)%31+1);
      }
    }
  }
  // 静止中に日付が読めるよう足場を少し手前に広げ、最後の1枚を引き抜く。
  if (t < escapeAt) {
    const focus = smooth((t-.55)/.45);
    TD.position.set(0,0,z-distance+focus*.65); TD.rotation.set(0,0,0);
    TD.scale.setScalar(1+.65*focus);
    if (t >= pluckAt) {
      const u = (t-pluckAt)/(escapeAt-pluckAt);
      const p = smooth(.85*u), w = 1-smooth((u-.64)/.36);
      const x = radius*.37*sin(PI*u);
      TD.position.z -= smooth(u/.24)*1.6;
      fly(x,.34,14.6,radius*.35,.4,1.12,p);
      TD.scale.multiplyScalar((1+.65*(1-p))*w);
      for (const dir of [-1,1]) {
        const length = .2 * sin(PI*smooth((u-.26)/.74));
        streak(x*p+dir*radius*.11,.34-(1-p)*.74-.13,PI/2-.05*dir,length,radius*.021);
      }
    }
    if (TD.scale.x > .001) tile(31);
  }
  TD.scale.setScalar(1);
  tiles.count = count;
}

function frame(now) {
  requestAnimationFrame(frame); if (!vis) { last = now; return; } let dt = min(.05, (now - last) / 1000 || 0); last = now; for (let i = 0; i < speed; i++) tick(dt); }
function tick(dt) {
  let g = dt; if (fz > 0) { fz -= dt; g = dt * .03; if (fz <= 0) { U.inv.value = 0; root.classList.remove('iv'); } }
  if (mode === 'rw') rwTick(dt); else if (mode !== 'st') { for (acc += g; acc >= STEP; acc -= STEP) if (PL && !G.intro) PL.step(); else { G.step(STEP); if (rec) rec.step(); } events(); if (G.done) party(g); if (G.dead) { deadT += g; if (G.dead) { vy -= 26 * g; fy += vy * g; } if (deadT > .55 && mode === 'play') result(); } if (!(tut & 2) && mode === 'play' && G.air < 0) { let a = 0; for (let i = 1; i < 6; i++) if (!G.on(floor(G.z) + i, G.lane)) a = 1; if (a && G.z > 20) hint(touch ? '穴は、上にスワイプでジャンプ' : '穴は、スペースでジャンプ'); } }
  // 日付のマス。1歩に満たない分は、描く間だけ先へ進めておく(なめらかに見せるため)
  const z0 = G.z; if (mode === 'play' && !G.dead) G.z += acc * G.v;
  const zr = floor(G.z), ny = G.after * 2.4, flee = G.fl ? min(1, escapeAge() / .6) : 0;
  const lead = G.done ? -1 : .8 + max(0, G.lead) * (cam.aspect < .8 ? .5 : .4);
  const active = mode === 'play' && !G.done && !G.dead;
  const night = U.night.value = active && !U.inv.value ?
    [0,1,2,3].reduce((v,i) => v + (G.need(zr+i).dark ? .25 : 0),0) : 0;
  root.classList.toggle('night',night >= .5);
  let n = 0;
  // 年明けの道だけはカメラが決まってから渦と一緒に描く。
  const rowEnd = G.revealed ? -12 : zr + FAR;
  for (let r = max(-12,zr-11); r < rowEnd; r++) {
    if (r >= G.END && (r < G.END + 5 || ny <= 0) || G.intro && r < G.END) continue;
    const q = G.need(max(0,r)), dist = r-G.z;
    const off = q.sl ? G.off(r) : 0;
    for (let l = -2; l <= 2; l++) {
      const collapse = q.breaks?.[l+2];
      if (r >= 0 && !q.on[l+2] && (!collapse || dist < (collapse==='chain' ? 0 : 2))) continue;
      const id = r*9 + l, rn = ((sin(id*12.9898)*43758.5453)%1+1)%1, td = r >= 0 && q.today === l;
      let y=0, rx=0, rz=0, x=l, z=-(r+.5), k=td ? q.got ? 0 : 1 : 0;
      if (!hard && r === bestR && bestR > 12 && !td) k=2;
      const lone = r < zr && G.dead !== 2 && l === Math.round(G.x) && !G.on(r + 1, l), gone = r < G.END && (r < G.z - lead - .5 + rn * 1.5 || lone && r > zr - 3) && mode !== 'rw'; if (gone && !fall[id]) fall[id] = .001; if (fall[id]) { const t = fall[id] += g; y = -9 * t * t; rx = t * (rn * 5 - 2.5); rz = t * (rn * 7 % 1 * 5 - 2.5); if (y < -14) continue; } else if (r >= G.END) { const e = 1 - ny * 1.6 + (r - G.END - 5) * .09 + rn * .3; if (e > 1) continue; const f = max(0, escapeAge() / .6) * (G.fl || 0); y = -max(0, e) * max(0, e) * 9 - f * f * (9 + 14 * rn); if (y < -40) continue; rx = f * (rn - .5) * 2; rz = f * (rn * 7 % 1 - .5) * 2; } else if (mode === 'rw' && r < G.z - lead) { const e = (G.z - lead - r) * .5; y = -e * e; rx = e * (rn - .5); rz = e * (rn * 7 % 1 - .5); } else if (r < G.z - lead + 1.6) y = sin(last * .05 + rn * 9) * .035; else if (r > zr + FAR - 14) { const e = (r - G.z - FAR + 14) / 14; y = -max(0, e) * max(0, e) * 6 * (.4 + rn); }
      if (!fall[id] && td && q.got) { q.p = (q.p || 0) + g; y -= max(0, .16 * sin(min(1, q.p * 5) * PI)); }

      if (collapse && !q.on[l+2]) {
        const ghost = collapse==='ghost', chain = collapse==='chain', crack = collapse==='crack' || chain;
        if (collapse === 'domino') {
          const f = smooth((13-dist-abs(l-q.edge)*.9)/3);
          if (f >= 1) continue;
          rz = Math.sign(q.edge)*f*PI*.72;
          x += Math.sign(q.edge)*(.5-.5*cos(rz));
          y += .5*abs(sin(rz))-2*f*f*f;
        } else if (collapse === 'fold') {
          const f = smooth((12-(q.hinge-G.z))/5);
          if (f >= 1) continue;
          // 舞台の手前を軸に、2行を一枚の紙として立ち上げてめくる。
          const hinge = q.hinge, arm = r+.5-hinge;
          rx = PI*f; y += arm*sin(rx) - 3*smooth((f-.57)/.43);
          z = -hinge-arm*cos(rx);
        } else {
          const start = chain ? 1.9 - abs(l-q.source)*.4 : ghost ? 4.6 : 9, duration = chain ? 1.6 : ghost ? 2.45 : 3;
          const f = (start-dist)/duration;
          if (f>=1) continue;
          if (crack && dist<15) { k=4; rz=.025*sin(G.t*48+rn); }
          if (f>0) {
            if (collapse==='weekend') {
              const dir = Math.sign(l);
              rz = -dir*f*PI*.68;
              x += dir*(.5*(cos(rz)-1)+1.4*f*f);
              y += dir*.5*sin(rz)-4.2*f*f*f;
            } else {
              y -= 6*f*f;
              x += (rn-.5)*1.7*f;
              rx += (rn*4-2)*f; rz += sin(id)*2.4*f;
            }
          }
        }
      } else if (off>0) {
        const sl = q.sl;
        if (q.shuffle) {
          // 端を回り込む1枚だけは他の4枚より高く跳ねる。
          const wrap = l === sl*2;
          x += sl*off*(wrap ? -4 : 1);
          y += sin(off*PI)*(wrap ? 1.17 : .28);
          rz -= sl*.075*sin(off*PI);
        } else if (td) {
          const near = smooth((10-dist)/3);
          x += sl*off*(1-.12*near);
          y += near*min(1,off*4)*.27;
        } else if (l===q.today+sl) x -= sl*min(off,1);
        else if (q.double && l===q.today+2*sl) x -= sl*max(0,off-1);
      }
      if (q.pause && dist>1) {
        const f = smooth((dist-1)/4);
        y += f*(1.1+.55*rn); rz += (rn-.5)*f*.65;
      }
      if (td && (q.ink || q.memory) && dist < (q.memory ? 7 : 4) && !q.got) k=0;
      if (night) {
        const edges = (!G.on(r,l-1)?1:0) + (!G.on(r-1,l)?2:0) +
          (!G.on(r,l+1)?4:0) + (!G.on(r+1,l)?8:0);
        aEdge.setX(n,edges);
      }
      TD.position.set(x,y,z); TD.rotation.set(rx,0,rz); TD.updateMatrix();
      tiles.setMatrixAt(n,TD.matrix); aC.setX(n, td ? G.dateOf(q.day)[1] : num(r,l)); aK.setX(n,k); n++;
    }
  }
  if (night) aEdge.needsUpdate=true;
  // 12/31は5マス分の大きな1枚。崩れない
  if (!G.revealed && n < NB && G.END < zr + FAR && G.END > zr - 40) { const e = max(0, (G.END - G.z - FAR + 14) / 14); TD.position.set(0, -e * e * 4, -(G.END + 2.5)); TD.rotation.set(0, 0, 0); TD.scale.set(5.2, 1, 5.2); TD.updateMatrix(); TD.scale.setScalar(1); tiles.setMatrixAt(n, TD.matrix); aC.setX(n, 31); aK.setX(n, 3); n++; }
  tiles.count = n; tiles.instanceMatrix.needsUpdate = aC.needsUpdate = aK.needsUpdate = true;
  // 年を越せるときだけ、最後に胡桃が足場を離れて円の中へ飛び込む。
  const diving = G.arrived && !G.revealed;
  const diveTime = G.after - G.goAt;
  const rise = diving ? 2.25 * sin(.5 * PI * max(0, min(1, (diveTime - 1.2) / (diveEnd - 1.2)))) : 0;
  const v = mode === 'st' ? 0 : G.revealed ? 13 * min(1, max(0, -pullAge() / brake)) : G.v; roll -= v * g / .5; sq += (0 - sq) * min(1, dt * 13); const Y = G.y + rise + .52 + fy - (G.hang ? G.hang * .8 : 0); nut.position.set(G.x, Y, -G.z); nutM.rotation.set(roll, 0, 0); nut.rotation.z = -(G.lane - G.x) * .35 * (G.k < 1 ? 1 : 0); nut.scale.set(1 + sq * .5, 1 - sq, 1 + sq * .5); const over = G.on(zr, Math.round(G.x)) && !G.dead; shd.visible = over && !flee && G.y + rise < .6 + (mode !== 'rw'); shd.position.set(G.x, .008, -G.z); shd.scale.setScalar(1 - (G.y + rise) * .22);
  SP.forEach((p, i) => { if (p.l > 0) { p.l -= g; p.x += p.a * g; p.y += p.b * g; p.z -= p.c * g; p.b -= 11 * g; TD.position.set(p.x, p.y, -p.z); TD.rotation.set(p.r + p.l * 9, p.r, 0); TD.scale.setScalar(max(.01, min(1, p.l * 3))); } else { TD.position.set(0, -99, 0); TD.scale.setScalar(.01); } TD.updateMatrix(); sh.setMatrixAt(i, TD.matrix); TD.scale.setScalar(1); }); sh.instanceMatrix.needsUpdate = true;
  // カメラ
  camX += (G.x - camX) * min(1, dt * 7); if (kick > 0 && fz <= 0) kick = max(0, kick - dt * 1.4); shake *= Math.exp(-dt * 8); const asp = cam.aspect, base = max(46, 2 * Math.atan(Math.tan(.355) / asp) * 180 / PI), por = asp < .8;
  const snap = zoom && zoom();
  if (snap === null) zoom = null;
  cam.fov = base * (1 + (fz > 0 ? -.1 : kick * .2 + (snap || 0)));
  lift += ((mode === 'st' ? 1 : 0) - lift) * (last && mode !== 'st' ? min(1, dt * 5) : 1); if (lift > .001) cam.setViewOffset(VW, VH, 0, lift * VH * (por ? .05 + max(0, asp - .5) * .5 : .14), VW, VH); else { lift = 0; cam.clearViewOffset(); } cam.updateProjectionMatrix(); const cz = -G.z; const mix = (a, b) => a + (b - a) * cel, go = max(0, min(1, (G.after - G.goAt) / (G.arrived ? 2.4 : 2))); cam.position.set(mix(camX * .62 + .55, 0) + (random() - .5) * shake, mix(por ? 5.1 : 4.3, por ? 7 : 6.5) + G.y * .12 + (random() - .5) * shake + max(-2, fy * .12), cz + mix(por ? 5.1 : 5.3, por ? 10.5 : 11.5)); cam.lookAt(mix(camX * .72 + (por ? .05 : .15), 0), mix(por ? -.1 : 0, por ? 1.6 : .5), cz - mix(por ? 3.1 : 2.5, 10)); cam.rotateZ(mix(-.075, 0) + (G.x - camX) * .02); sun.position.set(mix(camX * .5 + (por ? .8 : 13), 0), mix(por ? -2.5 : -13, por ? 3 - max(0, asp - .47) * 45 : -14) + (por ? -2 * go : 17 * min(1, go * 3) - 4 * go), cz - 62 + go * go * 55 - flee * flee * 700); sun.quaternion.copy(cam.quaternion);
  if (diving) {
    // 走路の先から胡桃の高さへ。最後の一歩で円と胡桃が重なる。
    const t = max(0, min(1, diveTime / diveEnd));
    sun.position.z += (cz - sun.position.z) * t * t;
    sun.position.y += (2.77 - sun.position.y) * smooth(t * 2);
  }
  if (G.revealed) {
    // 白が引くと、道の奥から次の年が近づき、足元が崩れる瞬間に遠くへ逃げる。
    const approach = smooth((G.after - G.goAt) / approachTime);
    const depth = 36 - 21 * approach;
    const height = depth * Math.tan(cam.fov * PI / 360);
    const diameter = min(.52 * asp, .36) * (.22 + .78 * approach);
    sun.position.set(0, height * .34, -depth - flee * flee * 700).applyQuaternion(cam.quaternion).add(cam.position);
    sun.scale.setScalar(2 * height * diameter / sun.geometry.parameters.width);
    drawVortex(pullAge(), diameter);
    shd.visible = pullAge() < pluckAt;
  } else sun.scale.setScalar(1);
  if (mode === 'st') { cam.updateMatrixWorld(); $('sb').style.top = (1 - V.set(0, 9.4, 0).applyQuaternion(cam.quaternion).add(sun.position).project(cam).y) / 2 * VH + 'px'; }
  root.classList.toggle('vortex', !!G.revealed && escapeAge() < .32);
  const paper = mode === 'st' || mode === 're'; BG.setRGB(...(U.inv.value ? [K, K, K] : paper ? [1, 1, 1] : O)); sun.material.color.setRGB(...(U.inv.value || paper ? O : [1, 1, 1])); root.classList.toggle('paper', paper); /* 遊ぶとき以外は2025と同じ白 */ shd.material.opacity = U.inv.value ? .8 : .5; if (mode !== 'st') { const [m, d] = G.dateOf(G.day), a = m + 1 + '.' + d; if (mode !== 'rw' && G.after <= G.goAt && $('dt').textContent !== a) $('dt').textContent = a; disp += (G.score - disp) * min(1, dt * 16); $('sv').textContent = fmt(disp); $('mu').textContent = G.mul > 1 ? '×' + G.mul : ''; }
  const weekend = active && G.weekend(G.day);
  const sub = [active && hard ? 'ハード' : '', active && G.lap ? (G.lap+1)+'周目' : '', weekend ? (G.weekday(G.day) === 6 ? '土曜' : '日曜') : ''].filter(Boolean).join('  ');
  if ($('dt').dataset.note !== sub) $('dt').dataset.note = sub;
  countdown();
  if (night) BG.lerp(nightColor,night);
  sun.visible = !(active && G.chase);
  runners(G,cam,active);
  rd.render(S,cam); reward(); G.z = z0; }
/* タイトルでは景色を少し上げて、下にボタンの場所をあける。転がり始めると元に戻る */
let VW = 1, VH = 1, lift = 1; const V = new T.Vector3();
function size() { const w = VW = root.clientWidth, h = VH = root.clientHeight; rd.setPixelRatio(min(devicePixelRatio || 1, 2)); rd.setSize(w, h, false); cam.aspect = w / h; }
/* 操作 */
let P = null; const act = () => { Snd.init(); if (mode === 're' && performance.now() - act.t > 250) { start(); return true; } if (mode === 'play' && G.done && !G.arrived && !G.fl && G.after > (G.intro ? .25 : 1)) { G.after = G.goAt + 1.5; return true; } if (mode === 'play' && G.fl && escapeAge() > .7) { G.after += 3.5 - escapeAge(); return true; } }; act.t = 0;
root.addEventListener('pointerdown', e => { if (e.target.closest('button,a,#re .pg')) return; if (document.activeElement) document.activeElement.blur(); e.preventDefault(); if (act()) { P = null; return; } P = { x:e.clientX, y:e.clientY, t:performance.now(), id:e.pointerId, u:0 }; }, { passive:false });
addEventListener('pointermove', e => { if (!P || P.id !== e.pointerId || mode !== 'play') return; const x = e.clientX - P.x, y = e.clientY - P.y, D = P.u ? 34 : 20; if (abs(x) > D && abs(x) > abs(y)) { op(x < 0 ? 'L' : 'R'); P.x = e.clientX; P.y = e.clientY; P.u = 1; } else if (abs(y) > 20 && abs(y) >= abs(x)) { if (y < 0) { const b = (performance.now() - P.t) / 1000; op('J', b < .16 ? b : 0); } else op('D'); P.x = e.clientX; P.y = e.clientY; P.t = performance.now(); P.u = 1; if (y < 0) P.lock = 1; if (P.lock > 1) P = null; } });
addEventListener('pointerup', e => { if (P && !P.u && mode === 'play') op('J', (performance.now() - P.t) / 1000); P = null; }); addEventListener('pointercancel', () => P = null); root.addEventListener('touchmove', e => e.preventDefault(), { passive:false }); root.addEventListener('contextmenu', e => e.preventDefault());
root.addEventListener('wheel', e => { if (mode === 'play') e.preventDefault(); }, { passive:false });
addEventListener('keydown', e => { if (!vis || e.target.closest && e.target.closest('input,textarea,button,a')) return; if (e.repeat) { if (mode === 'play') e.preventDefault(); return; } const k = e.key; if ([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); if (mode !== 'play' || G.done) { if (k === ' ' || k === 'Enter') act(); return; } if (k === 'ArrowLeft' || k === 'a') op('L'); else if (k === 'ArrowRight' || k === 'd') op('R'); else if (k === ' ' || k === 'ArrowUp' || k === 'w') op('J'); else if (k === 'ArrowDown' || k === 's') op('D'); });
for (const id of ['go','hard']) {
  $(id).addEventListener('click', e => {
    e.currentTarget.blur();
    if (mode !== 'st' || PL) return;
    hard = id === 'hard';
    root.classList.toggle('hard', hard);
    if (hard) {
      Rank.setGame(gameKey());
      best = bestOf();
      $('rkb').href = '../ranking/ranking.html?mode=hard';
    }
    Snd.init(); start();
  });
}
$('cm').addEventListener('click', e => { e.currentTarget.blur(); if (mode === 're') { Snd.init(); start(G.dateOf(G.day)[0],true); } }); $('snd').addEventListener('click', e => { Snd.init(); $('snd').setAttribute('aria-pressed', Snd.toggle()); e.currentTarget.blur(); }); document.addEventListener('visibilitychange', () => document.hidden || !vis ? Snd.sleep() : Snd.wake()); new ResizeObserver(size).observe(root); new IntersectionObserver(l => { vis = l[l.length - 1].intersectionRatio > .4; vis ? Snd.wake() : Snd.sleep(); }, { threshold:[0, .4, .6, 1] }).observe(root);
(async () => { try { await document.fonts.load('700 80px "' + FL + '"', '0123456789'); } catch (e) {} mkSun(); mkTiles(); mkNut(); mkSh(); runners = RunnerFX(T,S,nut,sun); intro(); size(); $('st').classList.add('on'); const showBest = () => { best = bestOf(); $('sb').textContent = best ? 'ベスト ' + fmt(best) : '落ちる前に、' + targetYear() + 'へ'; }; showBest(); addEventListener('kurumi-best', showBest); const r0 = result; result = () => { act.t = performance.now(); r0(); };
  // 再現(持ち主が手元で見るとき。tools/replay-view.js が動かす)。区間 i の day 日目まで画面なしで進めて、そこから見せる。のせる処理は呼ばない
  if (PL) { result = () => { if (mode === 're') return; mode = 're0'; speed = 0; dispatchEvent(new Event('replay-end')); };
    window.ReplayView = { segs:PL.segs, first:PL.first, speed:v => { speed = v; }, seek:(i, day) => { $('st').classList.remove('on'); resetFX(); PL.i = -1; let g; do { g = PL.next(); while (PL.i < i || g.day < day && !g.dead && !g.done) { if (g.dead || g.done) break; PL.step(); g.ev.length = 0; } } while (PL.i < i);
      G = g; acc = fz = kick = shake = deadT = fy = vy = cel = lift = 0; tut = 3; fall = {}; disp = G.score; camX = G.x; U.inv.value = 0; mode = 'play'; $('wh').style.opacity = 0; root.classList.remove('iv'); root.classList.add('playing'); hint(''); $('snd').style.display = ''; tick(0); } }; dispatchEvent(new Event('replay-ready')); speed = 0; } requestAnimationFrame(frame); })();
})();
