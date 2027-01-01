/* 結果画面のランキング。2025と2026の4つのゲームで共通。名前がある人は自己ベストを自動でのせ、のる前なら「のせない」で止められる。まだの人には「スコアを記録」を出す(2025と同じ流れ)。
   どのゲームかは <body data-game> で決まる(To 2027は書かずに "2026")。ボタンは #sa か data-save。名前と送信は name.js、一覧は ranking/ranking.html */
const Rank = (() => {
  let GAME = document.body.dataset.game || '2026';
  const WAIT = 8000, save = document.querySelector('#sa, [data-save]');
  save.insertAdjacentHTML('afterend', '<div id="ra" aria-live="polite"><span></span><button type="button">のせない</button></div>');
  const row = document.getElementById('ra'), text = row.querySelector('span'), no = row.querySelector('button');
  let score = 0, run, rec = null, timer = 0, turn = 0;
  const show = (t, b) => { text.replaceChildren(...[].concat(t)); no.style.display = b ? '' : 'none'; row.style.display = t ? '' : 'none'; };
  const commit = async () => { if (!rec) return; clearTimeout(timer); const r = rec, my = turn, say = t => my === turn && show(t); rec = null; say('のせています…');
    try { await Name.send(r); } catch (e) { console.warn(e); say('つながらないので、あとでのせます'); return; }
    try { say(await Name.place(r) + '位にのせました'); } catch (e) { say('ランキングにのせました'); } };
  // 名前を押すと変えられる(友達に貸したとき用)。窓が開いている間は待つ
  const rename = () => { const r = rec; if (!r) return; clearTimeout(timer); Name.ask({ guest:true, title:'名前を変える', text:'ほかの人に代わったとき用です。いままでの記録は、前の名前のまま残ります。', hint:'数字は今までと同じで大丈夫です。', cancel:() => { timer = setTimeout(commit, WAIT); }, done:async n => { drop(r); if (Name.lend) Name.lend(n, GAME, r.score); else Name.set(n); const my = turn; await Name.sync(n, GAME); if (my === turn) result(score, run); } }); };
  const drop = r => { rec = null; Name.unhold(r); };
  // To 2027は、残した操作(replay.js)から動かし直した点と同じときだけのせる。画面の操作を通さずに動かした回や、点だけ書き換えた回は合わない。
  // 操作が残っていない回(長すぎる、確かめる途中で失敗した)は、普通の人を止めないよう通す
  const honest = (s, u) => { if (!u?.rec || typeof Replay === 'undefined') return true; try { const check = Replay.run(u.rec); return check.score === s && check.hard === (GAME === '2026hard'); } catch (e) { console.warn(e); return true; } };
  function result(s, u) { turn++; score = s; run = u; rec = null; clearTimeout(timer); show(''); const name = Name.get(); if (s > 0 && !honest(s, u)) { save.style.display = 'none'; Name.notice?.(`To 2027の${s.toLocaleString('en-US')}点の記録は、不自然な操作が見つかったため、ランキングにのりませんでした。異議がある場合は、山口空に連絡してください。`, () => Name.count('notice', GAME, s)); return; } save.style.display = s > 0 && !name ? '' : 'none'; if (!name || !(s > 0)) return;
    const r = { name, score:s, game:GAME, run }; if (s <= Name.top(r)) return;
    rec = r; Name.hold(r); const b = document.createElement('button'); b.type = 'button'; b.className = 'nm'; b.textContent = name; b.setAttribute('aria-label', name + '。名前を変える'); b.addEventListener('click', rename); show([b, ' でのせます'], true); timer = setTimeout(commit, WAIT); }
  no.addEventListener('click', () => { if (!rec) return; clearTimeout(timer); Name.skip(rec); rec = null; show('この記録はのせません'); });
  row.addEventListener('pointerdown', e => e.stopPropagation()); // 押しそこねても、やり直しにしない
  save.addEventListener('click', () => Name.ask({ title:'ランキングの名前と、6桁の数字を決めてね', text:'次からは、自己ベストが出たら自動でのります。のせたくない記録は、そのつど「のせない」を選べます。遊んだ回数も数えます。', done:async name => {
    Name.set(name); save.style.display = 'none'; show('のせています…'); const r = { name, score, game:GAME, run }, my = turn;
    try { await Name.send(r); } catch (e) { console.warn(e); Name.hold(r); if (my === turn) show('つながらないので、あとでのせます'); return; }
    if (my !== turn) return; alert('スコアを記録しました'); location.href = '../ranking/ranking.html' + (r.game === '2026hard' ? '?mode=hard' : ''); } }));
  if (Name.get()) Name.sync(Name.get(), GAME);
  // やり直したら、待たずにのせる
  return {
    setGame(game) {
      if (game === GAME) return;
      GAME = game;
      if (Name.get()) Name.sync(Name.get(), game);
    },
    result(s, u) { u = { ...u, play:Name.id?.() }; Name.count?.('play', GAME, s, u); Name.log?.(GAME, s); result(s, u); }, close() { Name.hide(); commit(); turn++; } };
})();
