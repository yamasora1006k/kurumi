/* ランキングの名前と、のせる処理。ホームと、2025と2026のゲームで共通。名前はクッキーに覚える(名前がある人=自動でのせる人)。端末が変わったときは、名前と6桁の数字で本人か確かめる。先に firebase.js を読む */
const Name = (() => {
  const NAME = 'kurumi-rank-user', ASKED = 'kurumi-rank-asked';
  const cget = k => { const f = document.cookie.split('; ').find(c => c.startsWith(k + '=')); try { return f ? decodeURIComponent(f.slice(k.length + 1)) : ''; } catch (e) { return ''; } };
  const cset = (k, v) => { document.cookie = `${k}=${encodeURIComponent(v)}; path=/; max-age=${60 * 60 * 24 * 400}; SameSite=Lax`; };
  const lget = k => { try { return localStorage.getItem('k001.' + k) || ''; } catch (e) { return ''; } }, lset = (k, v) => { try { localStorage.setItem('k001.' + k, v); } catch (e) {} };
  const key = r => (r.game === '2026' ? '' : r.game + '.') + r.name;

  /* 名前の窓。見た目は2025と同じで、上に説明を足せる */
  document.body.insertAdjacentHTML('beforeend', `<div class="save-modal is-hidden" id="save-modal" role="dialog" aria-modal="true" aria-labelledby="save-title" aria-hidden="true">
    <div class="save-modal__frame">
      <div class="save-modal__text"><b id="save-title"></b><p></p></div>
      <div class="save-modal__fields">
        <input id="save-name-input" class="save-modal__input" type="text" name="save-name" maxlength="10" placeholder="名前を入力してね" autocomplete="off" aria-label="名前を入力してね" />
        <input id="save-pin-input" class="save-modal__input" type="text" inputmode="numeric" name="save-pin" maxlength="6" placeholder="6桁の数字" autocomplete="off" aria-label="6桁の数字" />
      </div>
      <p class="save-modal__error" role="alert"></p>
      <div class="save-modal__actions">
        <button class="save-modal__cancel" type="button"></button>
        <button class="save-modal__submit" type="button">完了</button>
      </div>
    </div>
  </div>`);
  const modal = document.getElementById('save-modal'), input = document.getElementById('save-name-input'), pin = document.getElementById('save-pin-input'), no = modal.querySelector('.save-modal__cancel'), ok = modal.querySelector('.save-modal__submit'), err = modal.querySelector('.save-modal__error');
  // ホームに「PASS: 数字」を出すため、入れた数字をこの端末にだけ残す(名前ごと)。友達が代わりに入れたとき(guest)は残さない
  const pins = () => { try { return JSON.parse(lget('pins') || '{}') || {}; } catch (e) { return {}; } };
  let cur = null, busy = false, tried = '';
  const hide = () => { if (!cur) return; cur = null; input.blur(); pin.blur(); pin.value = ''; modal.classList.add('is-hidden'); modal.setAttribute('aria-hidden', 'true'); };
  const cancel = () => { if (busy || !cur) return; const c = cur; hide(); c.cancel && c.cancel(); };
  // 名前と数字を確かめてから done を呼ぶ。だめなら理由を出して、窓は開けたまま
  const submit = async () => { if (busy || !cur) return; const name = input.value.trim(), num = pin.value.normalize('NFKC').trim(), o = cur; err.textContent = '';
    if (!name) { input.focus(); return; } if (!/^[0-9]{6}$/.test(num)) { err.textContent = '数字を6桁で入れてね'; pin.focus(); return; }
    if (/2025$/.test(name.normalize('NFKC'))) { err.textContent = '2025で終わる名前は、去年の記録用なので使えません'; input.focus(); return; }
    busy = true; ok.disabled = no.disabled = true; ok.textContent = '…'; let mine = '';
    try { const from = cget(NAME), c = await claim(name, num); mine = c.name; if (mine && !o.guest) lset('pins', JSON.stringify({ ...pins(), [mine]:num })); if (mine && o.move) await move(from, mine, c.fresh); if (!mine) { err.textContent = 'この名前はもう使われています。自分の名前なら、数字をたしかめてね'; pin.select(); } } catch (e) { console.warn(e); err.textContent = 'つながりませんでした。もう一度おしてね'; }
    busy = false; ok.disabled = no.disabled = false; ok.textContent = '完了'; if (mine) { hide(); o.done(mine); } };
  const ask = o => { cur = o; modal.querySelector('b').textContent = o.title; modal.querySelector('p').textContent = o.text + (o.hint || '数字は、端末が変わったときに使います。銀行などと同じ番号はやめてね。'); no.textContent = o.no || 'キャンセル'; input.value = o.value || ''; pin.value = err.textContent = ''; modal.classList.remove('is-hidden'); modal.setAttribute('aria-hidden', 'false'); if (o.focus !== false) input.focus(); };
  no.addEventListener('click', cancel);
  ok.addEventListener('click', submit);
  // 窓が開いている間は、キーをゲームに渡さない(渡すとEnterでやり直しになる)。漢字に変換中のEnterでは送らない
  addEventListener('keydown', e => { if (!cur) return; e.stopImmediatePropagation(); if (e.isComposing || e.keyCode === 229) return; if (e.key === 'Escape') cancel(); else if (e.key === 'Enter' && (e.target === input || e.target === pin)) { e.preventDefault(); if (e.target === input && !pin.value) pin.focus(); else submit(); } }, true);

  /* ランキングのお知らせの窓。ホーム(非表示にした記録)と、ゲームの結果(弾いた記録)で使う。閉じたら done を呼ぶ。
     開いている間はキーをゲームに渡さない。遊んでいた勢いのキーですぐ閉じないよう、はじめの0.8秒は受けつけない */
  let shut = null;
  // ゲームのキーより先に受け取るため、窓を開く前から待っておく
  addEventListener('keydown', e => { if (!shut) return; e.stopImmediatePropagation(); if (e.key === 'Tab') e.preventDefault(); else if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); if (!e.repeat) shut(); } }, true);
  const notice = (text, done) => { if (document.getElementById('notice')) return; const at = performance.now();
    document.body.insertAdjacentHTML('beforeend', '<div class="save-modal" id="notice" role="alertdialog" aria-modal="true" aria-labelledby="notice-title" aria-describedby="notice-text"><div class="save-modal__frame"><div class="save-modal__text"><b id="notice-title">ランキングのお知らせ</b><p id="notice-text"></p></div><div class="save-modal__actions"><button class="save-modal__submit" type="button">閉じる</button></div></div></div>');
    const el = document.getElementById('notice'), b = el.querySelector('button'); el.querySelector('p').textContent = text;
    shut = () => { if (performance.now() - at < 800) return; shut = null; el.remove(); done?.(); };
    b.addEventListener('click', () => shut?.()); b.focus({ preventScroll:true }); };

  /* 名前の登録。数字はそのまま送らず、もとに戻しにくい形(PBKDF2)にして names に置く。登録できたか、数字が合えばその名前を、ちがえば '' を返す。fresh は、いま新しく登録した名前か */
  const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  const derive = async (num, salt) => { const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(num), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name:'PBKDF2', hash:'SHA-256', salt:enc.encode(salt), iterations:300000 }, k, 256)); };
  const claim = async (name, num) => { const id = 'n_' + encodeURIComponent(name.normalize('NFKC').toLowerCase()), salt = hex(crypto.getRandomValues(new Uint8Array(16))), hash = await derive(num, salt);
    // 返事が来なくても登録だけできていることがある。そのあとやり直したら、新しい名前として扱う
    const again = tried === id; tried = id; const old = await wait(window.firebaseClaimName({ id, name, salt, hash })); tried = '';
    if (!old) return { name, fresh:true }; if (await derive(num, old.salt) !== old.hash) return { name:'' };
    return { name:old.name, fresh:again }; };

  /* のせる。のせる前に画面を離れても消えないよう、待っている記録(pend)は端末に残し、次に開いたときにのせる */
  // つながらないとき、Firestoreは返事をしないまま待ち続けるので8秒で切る
  const wait = p => Promise.race([p, new Promise((_, ng) => setTimeout(() => ng(new Error('timeout')), 8000))]);
  const pend = () => { try { return JSON.parse(lget('pend') || '[]'); } catch (e) { return []; } };
  const same = a => b => a.name === b.name && a.score === b.score && a.game === b.game;
  const drop = r => lset('pend', JSON.stringify(pend().filter(p => !same(r)(p))));
  const hold = r => { drop(r); lset('pend', JSON.stringify([...pend(), r])); };
  const send = async r => { await wait(window.firebaseAddRanking(r)); drop(r); if (r.score > Number(lget('sent.' + key(r)))) lset('sent.' + key(r), r.score); };
  const flush = async () => { for (const r of pend()) try { await send(r); } catch (e) { console.warn(e); return; } };
  // いまの順位。同じ名前は最高点だけ数える
  const place = async r => { const m = new Map(); for (const d of await wait(window.firebaseGetRanking(r.game, Infinity))) m.set(d.name, Math.max(m.get(d.name) || 0, Number(d.score) || 0)); const mine = Math.max(m.get(r.name) || 0, r.score); return 1 + [...m].filter(([n, v]) => n !== r.name && v > mine).length; };
  // その名前でこれまでにのせた点と「のせない」にした点の、高い方。これを超えたら自己ベスト
  const top = r => Math.max(Number(lget('sent.' + key(r))), Number(lget('skip.' + key(r))));
  // その名前がランキングに持っている最高点を端末に写す。端末が変わっても、それより低い点を自己ベストにしない
  const sync = async (name, game) => { try { const best = Math.max(0, ...(await wait(window.firebaseGetRanking(game, Infinity))).filter(d => d.name === name).map(d => Number(d.score) || 0)), k = 'sent.' + key({ name, game }); unhide(); if (best > Number(lget(k))) lset(k, best); } catch (e) { console.warn(e); } dispatchEvent(new Event('kurumi-best')); };
  /* ゲームの画面に出す「ベスト」(2026の2つ)。名前ごとに端末に残し(top.)、ランキングにある最高点(sent.)の方が高ければそちら。だから端末が変わっても戻る。sync が終わると kurumi-best を投げる。
     名前がないうちの分は best と tower に入っていて、名前ができたらその人のものにする */
  const PLAIN = { '2026':'best', '2026hard':'hardBest', '2026tower':'tower' }; let undo = null;
  const best = game => { const n = cget(NAME), g = Number(lget(PLAIN[game])); if (!n) return g; const k = key({ name:n, game }); if (g > 0) { lset('top.' + k, Math.max(g, Number(lget('top.' + k)))); lset(PLAIN[game], ''); } return Math.max(Number(lget('top.' + k)), Number(lget('sent.' + k))); };
  const setBest = (game, score) => { const n = cget(NAME); undo = { game, name:n, score, old:best(game) }; lset(n ? 'top.' + key({ name:n, game }) : PLAIN[game], score); };
  // ゲームの結果で友達の名前に変えたとき。いまの点は、前の人のベストから外して友達のものにする
  const lend = (name, game, score) => { const from = cget(NAME); cset(NAME, name); if (from !== name) relog(from, name, { game, score }); if (!PLAIN[game] || from === name) return; if (undo && undo.game === game && undo.name === from && undo.score === score) lset('top.' + key({ name:from, game }), undo.old); undo = null; const k = 'top.' + key({ name, game }); lset(k, Math.max(score, Number(lget(k)))); };
  /* 自分の記録。この端末で遊んだ回の点数を、ゲームごとに新しい30回まで残す(ランキングのページの「自分」に出す)。g ゲーム n 名前 s 点数 t 時刻 */
  const logs = () => { try { return JSON.parse(lget('log') || '[]'); } catch (e) { return []; } };
  const log = (game, score) => { if (!(score > 0)) return; let k = 0; lset('log', JSON.stringify([{ g:game, n:cget(NAME), s:score, t:Date.now() }, ...logs()].filter(r => r.g !== game || ++k <= 30))); };
  const relog = (from, to, one) => { let hit = false; lset('log', JSON.stringify(logs().map(r => r.n !== from || one && (hit || r.g !== one.game || r.s !== one.score) ? r : (hit = true, { ...r, n:to })))); };
  /* 名前を変えたとき、それまでの最高点を新しい名前に引きつぐ(前の名前は from に残し、一覧から外す)。
     新しく登録した名前か、この端末で前に使っていた自分の名前(mine)へ変えたときだけ。ほかの登録済みの名前なら、別の人に代わったとみてうつさない */
  const GAMES = ['2026', '2026hard', '2026tower', '2025', 'KurumiChoice'];
  const move = async (from, to, fresh) => { if (!from || from === to) return; let mine = []; try { mine = JSON.parse(lget('mine') || '[]'); } catch (e) {} if (!mine.includes(from)) mine = [from]; if (!fresh && !mine.includes(to)) return;
    const best = await Promise.all(GAMES.map(async game => { try { return Math.max(0, ...(await wait(window.firebaseGetRanking(game, Infinity))).filter(d => d.name === from).map(d => Number(d.score) || 0)); } catch (e) { console.warn(e); return Number(lget('sent.' + key({ name:from, game }))); } }));
    cset(NAME, to); relog(from, to); lset('mine', JSON.stringify([...new Set([...mine, to])]));
    lset('pend', JSON.stringify(pend().map(r => r.name === from ? { ...r, name:to } : r).filter(r => r.from !== r.name))); // まだのせていない分
    GAMES.forEach((game, i) => { if (best[i] > 0) hold({ name:to, score:best[i], game, from }); const k = 'skip.' + key({ name:to, game }); lset(k, Math.max(Number(lget(k)), Number(lget('skip.' + key({ name:from, game }))))); });
    for (const game in PLAIN) { const k = 'top.' + key({ name:to, game }); lset(k, Math.max(Number(lget(k)), Number(lget('top.' + key({ name:from, game }))))); }
    await flush(); };
  const skip = r => { drop(r); lset('skip.' + key(r), Math.max(r.score, Number(lget('skip.' + key(r))))); };

  /* 回数を数える。kind は 'play'(1回終わった)か 'later'(「あとで」を押した)か 'notice'(非表示のお知らせを閉じた)。play には、のせない回もふくめて、点数と操作の記録もつける。名前がない人だけ、端末ごとのランダムな番号をつける。
     失敗しても遊びは止めない */
  const device = () => { let d = lget('device'); if (!d) lset('device', d = hex(crypto.getRandomValues(new Uint8Array(8)))); return d; };
  const id = () => hex(crypto.getRandomValues(new Uint8Array(10))); // 1回ごとの id。ランキングにのせた記録と結びつける
  const count = async (kind, game, score, run) => { try { const name = cget(NAME); await window.firebaseAddPlay({ kind, game, name, device:name ? '' : device(), score, run }); } catch (e) { console.warn(e); } };

  // 非表示にした記録(firebase.js の HIDDEN)が端末のベストに残っていたら、代わりの最高点に戻す。残すと、それを超えるまで新しい記録がのらない
  const unhide = () => { for (const h of window.firebaseHidden || []) for (const k of ['sent.', 'top.']) if (Number(lget(k + key(h))) === h.score) lset(k + key(h), h.best); };
  unhide();
  flush();
  return { get:() => cget(NAME), pin:() => pins()[cget(NAME)] || '', set:n => { if (!cget(NAME)) relog('', n); cset(NAME, n); }, asked:() => !!cget(ASKED), later:() => { count('later', ''); cset(ASKED, '1'); }, ask, hide, hold, unhold:drop, send, skip, top, sync, place, count, id, log, notice, best, setBest, lend };
})();
