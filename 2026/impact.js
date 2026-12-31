/* 音の頭に合わせて出す、2026の2作共通の演出。判定・入力・ゲーム内の時計は動かさない。 */
function Impact(root) {
  const $ = id => document.getElementById(id), beat = Snd.timing;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();

  // 同じ場所を続けて弾くときは前の動きを取り消す。遅いフレームでは経過分を飛ばす。
  function stop(el) {
    const a = active.get(el);
    if (!a) return;
    a.cancel();
    active.delete(el);
  }
  function animate(el, frames, options) {
    const a = el.animate(frames, options);
    // 今回の描画フレームを基準にする。次のフレームが始まるまでの待ちを足さない。
    const now = document.timeline?.currentTime;
    if (now != null) a.startTime = now;
    return a;
  }
  function play(el, frames, duration, delay = 0) {
    stop(el);
    if (delay <= -duration) return;
    const a = animate(el, frames, {duration, delay});
    active.set(el, a);
    a.onfinish = () => { if (active.get(el) === a) active.delete(el); };
  }
  function bounce(el, strength, duration, delay = 0) {
    if (reduced.matches) return;
    play(el, [
      {transform:'scale(' + (1 + strength) + ')', easing:'cubic-bezier(.2,.7,.35,1)', offset:0},
      {transform:'scale(.96)', offset:.57, easing:'ease-out'},
      {transform:'none'}
    ], duration, delay);
  }

  // 円の中心は空けたまま、輪と破片だけを外に飛ばす。乱数はゲームのものを消費しない。
  const bursts = new Set();
  function spray(x, y, size, big, delay = 0) {
    if (reduced.matches || delay < -480) return;
    const group = document.createElement('div');
    group.className = 'spray';
    group.setAttribute('aria-hidden', 'true');
    group.style.left = x + 'px';
    group.style.top = y + 'px';
    group.style.fontSize = size + 'px';
    root.append(group);
    bursts.add(group);
    const piece = (cls, frames, duration, when) => {
      const el = document.createElement('i');
      el.className = cls;
      group.append(el);
      animate(el, frames, {duration, delay:delay + when});
    };
    for (let i = 0; i < (big ? 2 : 1); i++) {
      piece('ring' + (i ? ' rim' : ''), [
        {transform:'scale(.56)', opacity:1, easing:'cubic-bezier(.13,.7,.3,1)'},
        {transform:'scale(' + (i ? 1.38 : 1.09) + ')', opacity:0}
      ], i ? 275 : 215, i * beat.echo);
    }
    const count = big ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const a = (i + .32) * 2 * Math.PI / count;
      const k = (i * 7 % 11) / 11, r = size * (.84 + .67 * k);
      const star = i % 3 === 1;
      const pos = (t, turn, scale) => 'translate(' + (Math.cos(a) * r * t) + 'px,' +
        (Math.sin(a) * r * t * .76 + size * .24 * t*t) + 'px) rotate(' +
        (a + turn) + 'rad) scale(' + scale + ')';
      piece(star ? 'glint' : 'chip', [
        {transform:pos(.35, 0, .55), opacity:1, easing:'cubic-bezier(.13,.7,.3,1)'},
        {transform:pos(.86, star ? .33 : 1.25, 1), opacity:1, offset:.44},
        {transform:pos(1.09, star ? .6 : 2.8, .24), opacity:0}
      ], 260 + k * 170, star ? (big ? beat.echo : beat.rebound - beat.five) : 0);
    }
    // 親の寿命が終われば、子のアニメーションもまとめて破棄する。
    animate(group, [{opacity:1}, {opacity:1}], {duration:540, delay}).onfinish = () => {
      bursts.delete(group);
      group.remove();
    };
  }
  function clear() {
    for (const a of active.values()) a.cancel();
    active.clear();
    for (const group of bursts) group.remove();
    bursts.clear();
  }
  function record(clock) {
    const at = beat.record - clock();
    bounce($('rs'), .13, 275, at);
    bounce($('rb'), .35, 310, at + 69);
  }

  function streak(n, clock, x, y) {
    const big = n % 10 === 0, hit = big ? beat.ten : beat.five;
    const at = hit - clock(), echo = big ? beat.echo : beat.rebound - hit;
    bounce($('mu'), big ? .64 : .43, 275, at);
    const unit = Math.min(root.clientWidth, root.clientHeight);
    spray(x, y, unit * (big ? .255 : .18), big, at);
    // 2発目の音で少し引いてからカメラを戻す。物理的な速度は変えない。
    return () => {
      const t = clock() - hit;
      if (reduced.matches || t > echo + 200) return null;
      if (t < 0) return 0;
      const v = t < echo ? -((1 - t/echo)**2) : .68 * (1 - (t-echo)/200)**2;
      return v * (big ? .035 : .018);
    };
  }
  return {play, stop, bounce, spray, clear, record, streak, reduced};
}
