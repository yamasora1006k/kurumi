/* ホームのランキングの名前。まだの人には、開いたときに聞く。「あとで」を選んだ人には、もう自動では出さない。
   左上の年の下(2025と2026)に「NAME: 名前」と「PASS: ••••••」を出す。NAME を押すと変えられ(まだの人は「NAME: 登録する」)、PASS を押すと数字を見せる、隠すが切り替わる。
   数字は端末にしか残していないので、この端末で入れたことがない人には「PASS: 入力する」を出し、入れると出る */
{
  const all = document.querySelectorAll('.my-name');
  let open = false; // PASS を見せているか。開き直したら、また隠す
  const line = (label, text, aria, act) => { const b = document.createElement('button'), v = document.createElement('span'); b.type = 'button'; v.textContent = text; if (text[0] === '•') v.className = 'dots'; b.append(label, v); b.setAttribute('aria-label', aria); b.addEventListener('click', act); return b; };
  const paint = () => { const n = Name.get(), p = Name.pin?.(); for (const b of all) { b.replaceChildren(line('NAME: ', n || '登録する', n ? 'ランキングの名前は' + n + '。変える' : 'ランキングの名前を登録する', rename));
    if (n) b.append(p ? line('PASS: ', open ? p : '••••••', open ? '数字は' + p + '。隠す' : '数字を見る', toggle) : line('PASS: ', '入力する', '6桁の数字を入力する', enter)); b.hidden = false; } };
  const save = n => { Name.set(n); open = false; paint(); };
  const first = o => Name.ask({ title:'ランキングの名前と、6桁の数字を決めてね', text:'自己ベストが出たら、自動でランキングにのります。のせたくない記録は、そのつど「のせない」を選べます。遊んだ回数も数えます。', no:'あとで', done:save, ...o });
  const rename = () => { if (!Name.get()) first(); else Name.ask({ title:'名前を変える', text:'いままでの記録も、新しい名前に引きつぎます。', hint:'数字は今までと同じで大丈夫です。', move:true, done:save }); };
  const enter = () => Name.ask({ title:'6桁の数字を入れてね', text:'登録したときの数字を入れると、ホームで見られます。', hint:'名前を変えることもできます。', value:Name.get(), move:true, done:save });
  const toggle = e => { const at = [...all].indexOf(e.currentTarget.parentNode); open = !open; paint(); all[at].lastChild.focus({ preventScroll:true }); };
  paint();
  if (!Name.get() && !Name.asked()) first({ focus:false, cancel:Name.later });
  addEventListener('pageshow', e => { if (e.persisted) { open = false; paint(); } }); // ゲームの中で変えて戻ってきたとき
}
