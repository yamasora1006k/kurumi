/* 「つめ！宇都宮來美」の画面と操作。ルールは tower-sim.js */
(() => {
  const $ = i => document.getElementById(i), root = $('y2026'), tw = $('tw'), cu = $('cu'), touch = matchMedia('(pointer:coarse)').matches;
  const fx = Impact(root), beat = Snd.timing;
  const mem = { get:k => { try { return +localStorage.getItem('k001.' + k) || 0; } catch (e) { return 0; } }, set:(k, v) => { try { localStorage.setItem('k001.' + k, v); } catch (e) {} } };
  const bestOf = () => Name.best ? Name.best('2026tower') : mem.get('tower');
let G, mode = 'st', best = bestOf(), blocks = [], began = false, last = 0, over = 0, shown = 0, P = null, bonus = null, want = null, seen = LIMIT;
  const size = () => { const e = $('br'); return parseFloat(getComputedStyle(cu.firstChild || tw.querySelector('.bk') || e).width) || 80; };
  const mk = (c, o) => { const e = document.createElement('div'); e.className = 'bk' + (o ? ' o' : ''); e.textContent = c; return e; };
  const say = (t, small) => { const e = $('ms'); fx.stop(e); e.textContent = t; e.className = 'h' + (small ? ' s' : ''); void e.offsetWidth; e.classList.add('on'); };
  // 塔が伸びたら、てっぺんがいつも同じ高さに見えるように下げる
  const cam = () => { const b = size(), H = root.clientHeight; tw.style.transform = `translateY(${Math.max(0, blocks.length * b - H * (root.clientWidth > H ? .27 : .33))}px)`; };
  const put = (c, o, drop, age = 0) => { const e = mk(c, o), n = blocks.length, dx = n ? (Math.random() - .5) * .14 : 0; e.style.left = `calc(var(--b) * ${dx.toFixed(3)})`; e.style.bottom = `calc(var(--b) * ${n})`; tw.append(e); blocks.push(e); cam();
    if (!drop || fx.reduced.matches) return;
    const duration = o ? 110 : 154;
    fx.play(e, [
      {transform:`translateY(${-drop}px)`, easing:'ease-in'},
      {transform:'none', offset:(o ? beat.contact : 75)/duration},
      {transform:'scale(1.11,.87)', offset:.61, easing:'ease-out'},
      {transform:'none'}
    ], duration, -age);
  };
  const fling = (e, x, y, r, ms) => { e.animate([{ transform:'none' }, { transform:`translate(${x * .5}px,${-y}px) rotate(${r * .5}deg)`, offset:.4, easing:'ease-in' }, { transform:`translate(${x}px,${root.clientHeight}px) rotate(${r}deg)` }], { duration:ms, fill:'forwards' }).onfinish = () => e.remove(); };
  const letters = () => [...$('nm').children].forEach((e, i) => e.className = i < (bonus ? NAME.length : G.k) ? 'd' : '');
  const gap = () => { const a = cu.getBoundingClientRect().top, H = root.clientHeight, b = size(), top = H * .8 - Math.min(blocks.length * b, H * (root.clientWidth > H ? .27 : .33)); return Math.max(20, top - b - a); };

  // 名前が完成した時点でルール上は加算済み。表示だけ、音の時計で5段を追いかける。
  function startBonus(back) {
    const clock = Snd.name(), ms = $('ms');
    bonus = {clock, dropped:0, landed:0, base:G.n - NAME.length, back, from:G.t - back};
    tw.classList.add('bonus');
    fx.stop(ms);
    ms.className = 'h name';
    ms.replaceChildren();
    for (const c of NAME) {
      const tile = document.createElement('i');
      tile.textContent = c;
      ms.append(tile);
    }
    $('bk').className = 'h';
  }
  function advanceBonus() {
    if (!bonus) return;
    const b = bonus, t = b.clock() - beat.drop;
    while (b.dropped < NAME.length && t >= b.dropped * beat.step) {
      const i = b.dropped++;
      put(NAME[i], true, size() * .84, t - i * beat.step);
    }
    while (b.landed < NAME.length && t >= b.landed * beat.step + beat.contact) {
      const i = b.landed++, delay = i * beat.step + beat.contact - t;
      const letter = $('ms').children[i], head = $('nm').children[i];
      letter.className = 'ink';
      head.className = 'lit';
      fx.bounce(letter, .42, 162, delay);
      fx.bounce(head, .3, 146, delay);
      $('nn').textContent = (b.base + b.landed) + '段';
      fx.bounce($('nn'), .16, 106, delay);
      seen = b.from + b.back * b.landed / NAME.length;
    }
    const finish = (NAME.length - 1) * beat.step + beat.finish;
    if (t < finish) return;
    const ms = $('ms'), delay = finish - t;
    // 「美」もほかの字と同じ一拍。そろった名前はその場で消す。
    fx.play(ms, [{opacity:1}, {opacity:1, offset:.65}, {opacity:0}], 390, delay);
    ms.classList.add('out');
    $('bk').textContent = '＋' + b.back + '秒';
    $('bk').classList.add('on');
    tw.classList.remove('bonus');
    bonus = null;
    letters();
  }

  function events() {
    for (const e of G.ev) {
      if (e.k === 'stack') { put(e.c, false, gap()); cu.classList.remove('on'); const i = NAME.indexOf(e.c); Snd.stack(i); fx.bounce($('nm').children[i], .22 + .04*i, 165); }
      else if (e.k === 'name') startBonus(e.back);
      else if (e.k === 'fall') { Snd.fall(e.lost); root.classList.remove('shake'); void root.offsetWidth; root.classList.add('shake'); say('ちがう！', true); const bad = mk(e.c, true); bad.style.bottom = `calc(var(--b) * ${blocks.length})`; tw.append(bad); fling(bad, 60, 0, 80, 600); blocks.splice(blocks.length - e.lost).forEach((x, i) => fling(x, (i % 2 ? 1 : -1) * (70 + i * 28), 6, (i % 2 ? 1 : -1) * 150, 750)); cu.classList.remove('on'); cam(); }
      else if (e.k === 'flick') { const o = cu.firstChild; if (o) { cu.classList.add('on'); const c = o.cloneNode(true); c.style.animation = 'none'; const box = cu.cloneNode(false); box.id = ''; box.style.cssText = `position:absolute;width:0;height:0;left:50%;top:${cu.offsetTop}px`; box.append(c); root.append(box); c.animate([{ transform:'none' }, { transform:`translate(${e.dir * root.clientWidth * .7}px,-30px) rotate(${e.dir * 70}deg)` }], { duration:230, easing:'ease-out', fill:'forwards' }).onfinish = () => box.remove(); } cu.classList.remove('on'); if (e.bad) say('−2秒', true); Snd.flick(e.dir, e.bad); }
      else if (e.k === 'next') cu.replaceChildren();
      else if (e.k === 'done') { over = performance.now(); cu.classList.remove('on'); cu.replaceChildren(); P = null; say('おわり'); Snd.towerEnd(); $('hint').innerHTML = ''; }
    }
    G.ev.length = 0; letters(); $('nn').textContent = (bonus ? bonus.base + bonus.landed : G.n) + '段';
  }
  const hint = () => { $('hint').innerHTML = '<span>' + (G.real ? (touch ? 'タップで積む' : 'スペースで積む') : (touch ? 'ちがう字は、横にスワイプ' : 'ちがう字は、← → ではじく')) + '</span>'; };
  const wipe = () => { fx.clear(); bonus = null; tw.classList.remove('bonus'); tw.querySelectorAll('.bk').forEach(e => e.remove()); blocks = []; };
  function start() { Snd.init(); Snd.towerStart(); wipe(); Rank.close(); G = Tower(Math.random() * 1e9 | 0); mode = 'play'; began = false; want = null; seen = LIMIT; $('bk').className = 'h'; over = 0; root.classList.add('playing'); $('st').classList.remove('on'); $('re').classList.remove('on'); $('ms').className = 'h'; $('bl').style.bottom = `calc(var(--b) * ${best})`; $('bl').textContent = 'ベスト ' + best + '段'; $('bl').classList.toggle('on', best > 0); cu.replaceChildren(); cam(); events(); }
  function result() { mode = 're'; shown = performance.now(); const n = G.n, old = best; if (n > best) { fx.record(Snd.record()); best = n; if (Name.setBest) Name.setBest('2026tower', n); else mem.set('tower', n); } root.classList.remove('playing'); $('nn').textContent = $('tm').textContent = ''; $('rw').textContent = G.names ? '宇都宮來美 ×' + G.names : '時間切れ'; $('rs').textContent = n + '段'; $('rs').style.fontSize = '84px'; $('rb').textContent = n > old ? '自己ベスト' : n === old ? 'ベストと同じ' : 'ベストまで あと ' + (old - n) + '段'; $('re').classList.add('on'); Rank.result(n); }
  // 積む、はじく。連打のまま結果を飛ばさないよう、結果は少し待ってから受ける
  const menu = () => { if (mode === 're' && performance.now() - shown > 800) { start(); return true; } return mode !== 'play'; };
  // 字が見えてから受け付けるまでのわずかな間に押された分は、捨てずに受け付けた瞬間に動かす
  const act = dir => { if (mode !== 'play' || G.done || !cu.classList.contains('on')) return; if (!began) { began = true; Snd.wake(); } if (G.wait > 0) { want = dir; return; } want = null; dir ? G.flick(dir) : G.stack(); events(); };
  function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (mode !== 'play') return;
    advanceBonus();
    if (!G.done) { if (!began) G.hold = .05; G.step(dt); if (G.ev.length) events(); if (want !== null && G.wait <= 0) act(want); if (!G.done && G.wait <= .1 && !cu.firstChild) { cu.append(mk(G.cur)); cu.classList.add('on'); if (G.n < 5 && !G.names) hint(); else $('hint').innerHTML = ''; } }
    if (!bonus) seen = G.t;
    $('tm').textContent = seen.toFixed(1); $('br').firstChild.style.transform = `scaleX(${Math.min(1, seen / LIMIT)})`; if (over && performance.now() - over > 1100) result(); }

  root.addEventListener('pointerdown', e => { if (e.target.closest('button,a,#re .pg')) return; if (document.activeElement) document.activeElement.blur(); e.preventDefault(); if (!e.isPrimary || menu()) { P = null; return; } P = { x:e.clientX, id:e.pointerId }; }, { passive:false });
  addEventListener('pointermove', e => { if (!P || P.id !== e.pointerId) return; const x = e.clientX - P.x; if (Math.abs(x) > 26) { P = null; act(Math.sign(x)); } });
  addEventListener('pointerup', e => { if (P && P.id === e.pointerId) { P = null; act(0); } }); addEventListener('pointercancel', () => P = null);
  root.addEventListener('touchmove', e => e.preventDefault(), { passive:false }); root.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input,button,a')) return; const k = e.key, go = k === ' ' || k === 'Enter' || k === 'ArrowDown', d = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0; if (!go && !d) return; e.preventDefault(); if (e.repeat) return; if (mode !== 'play') { if (go) menu(); } else act(d); });
  // タイトルはスタートボタンだけで始まる。ほかを押しても、キーでも始まらない
  $('go').addEventListener('click', e => { e.currentTarget.blur(); if (mode === 'st') start(); });
  $('snd').addEventListener('click', e => { Snd.init(); $('snd').setAttribute('aria-pressed', Snd.toggle()); e.currentTarget.blur(); });
  document.addEventListener('visibilitychange', () => document.hidden ? Snd.sleep() : Snd.wake()); addEventListener('resize', () => mode === 'st' || cam());

  // そっくりな字だけ書体が遅れて変わると見分けがつくので、出る字は先に全部読み込む
  const font = '700 40px "M PLUS Rounded 1c"'; document.fonts.load(font, NAME.join('') + Object.values(FAKE).join('') + EASY).catch(() => {});
  $('nm').innerHTML = NAME.map(c => `<i>${c}</i>`).join(''); NAME.forEach(c => put(c)); tw.style.transform = ''; /* タイトルは5段ぜんぶ見せる */ $('st').classList.add('on');
  const showBest = () => { best = bestOf(); $('sb').textContent = best ? 'ベスト ' + best + '段' : '名前がそろうと、時間が戻る'; }; showBest(); addEventListener('kurumi-best', showBest); $('how').innerHTML = '名前の字なら積む、ちがう字ははじく<br>' + (touch ? 'タップで積む、横にスワイプではじく' : 'スペースで積む、← → ではじく');
  requestAnimationFrame(frame);
})();
