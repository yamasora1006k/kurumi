/* ホームのランキングの名前。まだの人には、開いたときに聞く。「あとで」を選んだ人には、もう自動では出さない。
   左上の年の下(2025と2026)に「NAME: 名前」と「PASS: 数字」を出し、押すと変えられる(まだの人は「NAME: 登録する」)。
   数字は端末にしか残していないので、この端末で入れたことがない人には「PASS: 入力する」を出し、入れると出る */
{
  const all = document.querySelectorAll('.my-name');
  const paint = () => { const n = Name.get(), p = Name.pin?.(), u = t => { const v = document.createElement('span'); v.textContent = t; return v; }; for (const b of all) { b.replaceChildren('NAME: ', u(n || '登録する')); if (n) b.append(document.createElement('br'), 'PASS: ', u(p || '入力する')); b.setAttribute('aria-label', n ? 'ランキングの名前は' + n + '、数字は' + (p || 'まだ入力していません') + '。変える' : 'ランキングの名前を登録する'); b.hidden = false; } };
  const save = n => { Name.set(n); paint(); };
  const first = o => Name.ask({ title:'ランキングの名前と、6桁の数字を決めてね', text:'自己ベストが出たら、自動でランキングにのります。のせたくない記録は、そのつど「のせない」を選べます。遊んだ回数も数えます。', no:'あとで', done:save, ...o });
  for (const b of all) b.addEventListener('click', () => { b.blur(); if (!Name.get()) first(); else if (Name.pin?.()) Name.ask({ title:'名前を変える', text:'いままでの記録も、新しい名前に引きつぎます。', hint:'数字は今までと同じで大丈夫です。', move:true, done:save }); else Name.ask({ title:'6桁の数字を入れてね', text:'登録したときの数字を入れると、ホームに出ます。', hint:'名前を変えることもできます。', value:Name.get(), move:true, done:save }); });
  paint();
  if (!Name.get() && !Name.asked()) first({ focus:false, cancel:Name.later });
  addEventListener('pageshow', e => { if (e.persisted) paint(); }); // ゲームの中で変えて戻ってきたとき
}
