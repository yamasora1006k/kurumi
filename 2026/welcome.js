/* ホームのランキングの名前。まだの人には、開いたときに聞く。「あとで」を選んだ人には、もう自動では出さない。
   左上の年の下(2025と2026)に「NAME: 名前」を出し、押すと変えられる(まだの人は「NAME: 登録する」) */
{
  const all = document.querySelectorAll('.my-name');
  const paint = () => { const n = Name.get(); for (const b of all) { const v = document.createElement('span'); v.textContent = n || '登録する'; b.replaceChildren('NAME: ', v); b.setAttribute('aria-label', n ? 'ランキングの名前は' + n + '。変える' : 'ランキングの名前を登録する'); b.hidden = false; } };
  const save = n => { Name.set(n); paint(); };
  const first = o => Name.ask({ title:'ランキングの名前と、6桁の数字を決めてね', text:'自己ベストが出たら、自動でランキングにのります。のせたくない記録は、そのつど「のせない」を選べます。遊んだ回数も数えます。', no:'あとで', done:save, ...o });
  for (const b of all) b.addEventListener('click', () => { b.blur(); if (!Name.get()) first(); else Name.ask({ title:'名前を変える', text:'いままでの記録も、新しい名前に引きつぎます。', hint:'数字は今までと同じで大丈夫です。', move:true, done:save }); });
  paint();
  if (!Name.get() && !Name.asked()) first({ focus:false, cancel:Name.later });
  addEventListener('pageshow', e => { if (e.persisted) paint(); }); // ゲームの中で変えて戻ってきたとき
}
