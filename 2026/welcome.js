/* ホームのランキングの名前。まだの人には、開いたときに聞く。「あとで」を選んだ人には、もう自動では出さない。
   左上の年の下(2025と2026)に「NAME: 名前」と「PASS: ••••••」と「SCORE: 自分の記録」を出す。NAME を押すと変えられ(まだの人は「NAME: 登録する」)、PASS を押すと数字を見せる、隠すが切り替わる。
   数字は端末にしか残していないので、この端末で入れたことがない人には「PASS: 入力する」を出し、入れると出る */
{
  const all = document.querySelectorAll('.my-name');
  let open = false; // PASS を見せているか。開き直したら、また隠す
  const line = (label, text, aria, act) => { const b = document.createElement('button'), v = document.createElement('span'); b.type = 'button'; v.textContent = text; if (text[0] === '•') v.className = 'dots'; b.append(label, v); b.setAttribute('aria-label', aria); b.addEventListener('click', act); return b; };
  const paint = () => { const n = Name.get(), p = Name.pin?.(); for (const b of all) { b.replaceChildren(line('NAME: ', n || '登録する', n ? 'ランキングの名前は' + n + '。変える' : 'ランキングの名前を登録する', rename));
    if (n) b.append(p ? line('PASS: ', open ? p : '••••••', open ? '数字は' + p + '。隠す' : '数字を見る', toggle) : line('PASS: ', '入力する', '6桁の数字を入力する', enter), line('SCORE: ', '自分の記録', '自分の記録を見る', () => { location.href = 'ranking/ranking.html#me'; })); b.hidden = false; } };
  const save = n => { Name.set(n); open = false; paint(); check(); };
  // 自動で外した記録(firebase.js の impossible)は、ランキングを読むと HIDDEN に入る。名前がある人だけ読む
  const check = async () => { notice(); if (!Name.get()) return; try { await window.firebaseGetRanking('2026', 1); notice(); } catch (e) { console.warn(e); } };
  // 記録を非表示にした人(firebase.js の HIDDEN)にだけ、ホームでお知らせを出す。閉じたら、その端末ではもう出さない。閉じた時刻は plays に残す(kind は notice、点数は非表示にした記録のもの)
  const GAMES = { '2026':'To 2027', '2026tower':'つめ！宇都宮來美', KurumiChoice:'來選別', 2025:'2025' };
  const notice = () => { let h; try { h = (window.firebaseHidden || []).find(h => h.name === Name.get() && !localStorage.getItem('k001.notice.' + h.id)); } catch (e) {} if (!h) return; const k = 'k001.notice.' + h.id;
    if (document.getElementById('notice')) return;
    document.body.insertAdjacentHTML('beforeend', '<div class="save-modal" id="notice" role="alertdialog" aria-modal="true" aria-labelledby="notice-title" aria-describedby="notice-text"><div class="save-modal__frame"><div class="save-modal__text"><b id="notice-title">ランキングのお知らせ</b><p id="notice-text"></p></div><div class="save-modal__actions"><button class="save-modal__submit" type="button">閉じる</button></div></div></div>');
    const el = document.getElementById('notice'), b = el.querySelector('button'), n = v => v.toLocaleString('en-US');
    el.querySelector('p').textContent = `${GAMES[h.game]}の${n(h.score)}点の記録は、違反している可能性があると検出されたため、非表示になりました。${h.best ? `いまは${n(h.best)}点の記録が出ています。` : ''}異議がある場合は、山口空に連絡してください。`;
    b.addEventListener('click', () => { try { localStorage.setItem(k, '1'); } catch (e) {} Name.count?.('notice', h.game, h.score); el.remove(); notice(); }); b.focus({ preventScroll:true }); };
  const first = o => Name.ask({ title:'ランキングの名前と、6桁の数字を決めてね', text:'自己ベストが出たら、自動でランキングにのります。のせたくない記録は、そのつど「のせない」を選べます。遊んだ回数も数えます。', no:'あとで', done:save, ...o });
  const rename = () => { if (!Name.get()) first(); else Name.ask({ title:'名前を変える', text:'いままでの記録も、新しい名前に引きつぎます。', hint:'数字は今までと同じで大丈夫です。', move:true, done:save }); };
  const enter = () => Name.ask({ title:'6桁の数字を入れてね', text:'登録したときの数字を入れると、ホームで見られます。', hint:'名前を変えることもできます。', value:Name.get(), move:true, done:save });
  const toggle = e => { const at = [...all].indexOf(e.currentTarget.parentNode); open = !open; paint(); all[at].children[1].focus({ preventScroll:true }); };
  paint();
  check();
  if (!Name.get() && !Name.asked()) first({ focus:false, cancel:Name.later });
  addEventListener('pageshow', e => { if (e.persisted) { open = false; paint(); notice(); } }); // ゲームの中で変えて戻ってきたとき
}
