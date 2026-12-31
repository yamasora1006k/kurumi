/* 2026の効果音。操作や判定があった瞬間だけ鳴らす。 */
const Snd = (() => {
  let A, out, on = true;
  const sounds = {};
  // 音と絵の共通の譜面。時刻は各イベントの先頭からのミリ秒。
  const timing = Object.freeze({
    five:28, rebound:91, ten:34, echo:92, perfect:340, record:119,
    drop:120, step:85, contact:48, finish:59
  });
  // 一連の音を同じ時刻から予約する。描画側にも同じ時計を渡す。
  // 音を切った端末では画面の時計だけで動かす。
  let origin;
  function timed(fn) {
    return (...args) => {
      const start = performance.now();
      const ctx = on && A && A.state === 'running' ? A : null;
      const t = origin = A?.currentTime;
      const lag = ctx ? Math.min(40, (ctx.outputLatency || 0) * 1000) : 0;
      try { fn(...args); } finally { origin = undefined; }
      if (!ctx) return () => performance.now() - start;
      // 通話などで音声出力だけが中断しても、塔の表示を止めない。
      let wall = false;
      return () => {
        if (ctx.state !== 'running') wall = true;
        return (wall ? performance.now() - start : (ctx.currentTime - t) * 1000) - lag;
      };
    };
  }
  const sr = 24000;
  const vary = () => .96 + Math.random() * .08;

  // 原音を最初の1回だけ用意する。余韻は短く切り、末端は滑らかにゼロへ戻す。
  function sample(id, seconds, wave) {
    const n = Math.round(sr * seconds);
    const buf = A.createBuffer(1, n, sr), data = buf.getChannelData(0);
    let peak = .001;
    for (let i = 0; i < n; i++) {
      data[i] = wave(i/sr, i) * Math.min(1, (n-1-i)/192);
      peak = Math.max(peak, Math.abs(data[i]));
    }
    for (let i = 0; i < n; i++) data[i] /= peak;
    sounds[id] = buf;
  }

  function build() {
    // ホームの PC-Mouse06-1.mp3 の押下冒頭16msだけを打音の質感に使う。
    // 171msから24kHz、平方根圧縮の符号付き8bit。マウスの戻り音は使わない。
    const bytes = atob(
      'AP398goNDxMNEPTh8fDi8PAnKOfaKiTlKirw1QofHy/Vzgnp3OEf4R0o/RMQ4wMyIPf0Hgwq9cvM7+Qi2sY21B099yE84hk6' +
      'DZ9AM6dFzbwNVMXdMbIgVCvdIbmgIlTrzjJLtzZF5w8jD83k09e2Fra3QTXXMFAhQ2BP6iTvwS3kO1mtsVJmOd9VbcA6TZsn' +
      '/IufotspwMemsrZYqDdusleggWcqPV7McKHRXL9NFLFCxrY0q7Fhoo69q0spWK/OyLDauF5UY3UfK6WWzcNFQGlc6PfOxb+e' +
      'pqXBL0pCNaqOq7gyMEpGLx4f2cbSzewdJipFQxkY3d3Ywa26IT9gWCbG3eEzPDBMQzw6JsfW49kkSUBLQszBxdEUPj8aJykd' +
      'NRXvIiAPHQ334/Df3OgbINzMvby4ubXM9h8sMzMtJiwQDjI0OCXj2NHJ1NXh9hX5FO7d1cvR6echNigcCxreGi4kKxL8Hx0v' +
      'Ky3p8B/T5eshG/jq1x0N1foXHB0jHQjx'
    );
    const edge = new Float32Array(bytes.length);
    let low = 0;
    for (let i = 0; i < edge.length; i++) {
      const x = (bytes.charCodeAt(i) << 24 >> 24) / 127;
      low += .36 * (x * Math.abs(x) - low);
      edge[i] = low * Math.min(1, (edge.length-1-i)/120);
    }

    // 胡桃の殻・積み木・下地。共鳴ごとに [周波数, 強さ, 減衰秒数] を指定する。
    function tap(id, length, texture, modes) {
      sample(id, length, (t, i) => {
        let body = 0;
        for (const [hz, amp, decay] of modes)
          body += amp * Math.sin(2*Math.PI*hz*t) * Math.exp(-t/decay);
        return body * Math.min(1, t/.0014) + texture * (edge[i] || 0);
      });
    }
    tap('nut', .091, .99, [[408,.78,.014],[696,.52,.010],[1074,.47,.007],[1765,.19,.004]]);
    tap('wood', .109, .95, [[244,.86,.019],[386,.56,.013],[728,.39,.009],[1125,.25,.005]]);
    tap('thud', .132, .31, [[141,.84,.024],[223,.58,.016],[366,.36,.009],[592,.21,.004]]);

    // 手元の打音には短い弾み、節目には低い衝撃と金属片が散る余韻を使う。
    const tau = 2 * Math.PI;
    sample('pop', .112, (t, i) => {
      const p = tau * (365*t + 2.65*(1-Math.exp(-t/.008)) + 570*t*t);
      const shell = Math.sin(p) + .36*Math.sin(p*1.91)*Math.exp(-t/.014);
      return shell * Math.min(1,t/.002) * Math.exp(-t/.023) + .43*(edge[i] || 0);
    });
    sample('punch', .235, t => {
      const p = tau * (67*t + 2.32*(1-Math.exp(-t/.016)));
      return Math.tanh(1.45*Math.sin(p) + .54*Math.sin(2*p)) *
        Math.min(1,t/.002) * Math.exp(-t/.055);
    });
    tap('chip', .096, .98, [[760,.58,.021],[1360,.62,.012],[2260,.43,.009],[3890,.21,.006]]);
    tap('shine', .36, .32, [[914,.55,.085],[1395,.38,.061],[2336,.21,.046],[3102,.18,.022]]);

    // 風切り音と、静止中に次の衝撃へ向かって膨らむ音。
    let fast = 0, slow = 0, soft = 0;
    sample('air', .116, t => {
      fast += .30 * (Math.random()*2 - 1 - fast);
      slow += .105 * (fast - slow);
      soft += .38 * (fast - slow - soft);
      return soft * Math.min(1,t/.022) * Math.exp(-Math.max(0,t-.022)/.023);
    });
    const air = sounds.air.getChannelData(0);
    sample('pull', .116, (_, i) => air[air.length - 1 - i]);

    // 渦を半周する風。奥へ吸われるにつれて、低い風音から細い風切り音に変わる。
    sample('swirl', .44, t => {
      const u = t/.44, sweep = u*u;
      fast += (.08 + .4*sweep) * (Math.random()*2 - 1 - fast);
      slow += (.017 + .16*sweep) * (fast - slow);
      soft += .44 * (fast - slow - soft);
      return soft * Math.sin(Math.PI*sweep);
    });
    // 最後の1枚が抜ける、栓のような丸い音。
    sample('cork', .14, t => {
      const p = tau * (780*t - 9*(1-Math.exp(-t/.015)));
      return (Math.sin(p) + .22*Math.sin(2*p)) * Math.min(1,t/.006) * Math.exp(-t/.033);
    });
  }

  function wake() {
    if (A && A.state !== 'running' && !document.hidden) A.resume().catch(() => {});
  }
  function init() {
    if (A) { wake(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { A = new C(); } catch { return; }
    wake();
    out = A.createGain();
    out.gain.value = on ? .82 : 0;
    const comp = A.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = .004;
    comp.release.value = .14;
    out.connect(comp);
    comp.connect(A.destination);
    build();
  }
  function toggle() {
    on = !on;
    if (A) out.gain.setTargetAtTime(on ? .82 : 0, A.currentTime, .008);
    if (on) play('wood', .26);
    return on;
  }

  function play(id, volume, speed = 1, delay = 0, pan = 0) {
    if (!A || !on) return;
    const src = A.createBufferSource(), g = A.createGain();
    src.buffer = sounds[id];
    src.playbackRate.value = speed;
    g.gain.value = volume;
    src.connect(g);
    if (pan && A.createStereoPanner) {
      const p = A.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(out);
    } else g.connect(out);
    src.start((origin ?? A.currentTime) + delay);
  }

  // 5回のうちに打音を少しずつ硬くし、次の組で元の音域に戻す。
  const tension = [.90, .99, 1.09, 1.23, 1.36];
  function hit(id, i) {
    play(id, .31 + i*.024, tension[i] * vary());
    play('pop', .14 + i*.018, tension[i] * (id === 'nut' ? 1.12 : .94), .009);
    if (i >= 2) play('chip', .065 + .014*i, 1.09, .02, .12);
  }
  // 芯のある一撃のあと、小さな破片が左右に跳ねる。大きい成功だけ余韻を伸ばす。
  function burst(at, size = 1) {
    play('punch', .32 * size, 1, at);
    play('chip', .24 * size, .94, at + .008);
    play('shine', .17 * size, .97, at + .018, -.1);
    play('air', .105 * size, .82, at + .011, .24);
    play('chip', .16 * size, 1.13 * vary(), at + .059, -.49);
    play('chip', .102 * size, .85 * vary(), at + .102, .58);
    if (size > 1) {
      play('shine', .11, 1.48, at + timing.echo/1000, .32);
      play('chip', .082, 1.26, at + .166, -.28);
    }
  }
  function miss() {
    play('thud', .31, .78 * vary());
    play('air', .09, .86, .016);
  }

  return {
    timing, init, wake, toggle, sleep() { if (A) A.suspend().catch(() => {}); },
    today: timed((n) => {
      const i = (n-1) % 5;
      hit('nut', i);
      if (i !== 4) return;
      if (n % 10 === 0) burst(timing.ten/1000, 1.1);
      else {
        // 5個目は跳ね返りを短く、10個目は一段長い余韻を残す。
        play('punch', .235, 1.14, timing.five/1000);
        play('chip', .23, 1.03, .046, -.18);
        play('pop', .18, 1.63, timing.rebound/1000, .2);
      }
    }),
    move(dir = 0) {
      if (dir) play('air', .096, 1.21 * vary(), 0, dir * .37);
      else play('nut', .28, .93);
    },
    jump() {
      play('wood', .25, 1.2 * vary());
      play('air', .18, .96);
    },
    land() {
      play('thud', .33, 1.05);
      play('nut', .18, .86, .007);
    },
    near() {
      play('chip', .22, 1.1, .03);
      play('pop', .18, 1.38, .051);
    },
    miss,
    z01: timed(() => {
      // 起点の短い音、間、吸い込み。白黒反転が解ける0.34秒で一番強い衝撃を返す。
      play('chip', .26, 1.19, .014);
      play('pull', .22, .52, .107);
      burst(timing.perfect/1000, 1.24);
      play('thud', .21, .8, .353);
      play('air', .16, .41, .358, -.25);
    }),
    dead() {
      miss();
      play('wood', .22, .8, .105, -.21);
      play('nut', .12, .86, .248, .27);
    },
    vortex: timed(() => {
      // 半周ごとに左右を入れ替えて加速し、1.45秒でぴたりと止める。
      const turns = [0, .35, .65, .9, 1.11];
      turns.forEach((at, i) => {
        const duration = i === 4 ? 1.45-at : .62-.069*i;
        play('swirl', .22 + i*.028, .44/duration, at, i%2 ? .46 : -.46);
      });
      for (let i = 0; i < 20; i++) {
        const u = i/19, at = 1.34 * u * (1.55 - .55*u);
        play(i%3 ? 'wood' : 'nut', .16-.06*u, .86+.94*u, at, .65*Math.sin(at*(9+3*at)));
      }
      play('pull', .2, .42, 1.17);
    }),
    pluck() {
      play('pull', .19, 1.5);
      play('cork', .38, 1, .056);
      play('nut', .13, 1.24, .06);
    },
    flee() { play('air', .23, .54, 0, .32); },
    rew(t) {
      // 日付を逆にめくる動きに合わせて、紙の擦れる音を減速。
      play('air', .132, .21/t, 0, -.2);
      for (let i = 0; i < 5; i++) {
        const at = t * (1 - Math.sqrt(1 - i/5));
        play('nut', .078 - .008*i, 1.13 - .1*i, at, .17 - .07*i);
      }
      play('pull', .117, .39/t, t*.68, .2);
      play('wood', .25, .88, t-.046);
    },
    done() { burst(0, 1.18); },
    record: timed(() => {
      play('wood', .29, 1.09);
      play('pull', .14, .92, .004);
      play('punch', .28, .97, timing.record/1000);
      play('shine', .23, .84, .122, -.18);
      play('shine', .14, 1.27, .188, .21);
    }),

    towerStart() { play('wood', .28); },
    stack(i = 0) { hit('wood', i); },
    name: timed(() => {
      play('pull', .15, .85, .023);
      for (let i = 0; i < 5; i++) Snd.bonus(i, timing.drop + timing.step*i);
    }),
    bonus(i, at = 0) {
      // 追加の5段が落ちるたびに音を重ねて、最後の1段で締める。
      play('wood', .22 + i*.026, tension[i], (at + timing.contact)/1000, (i-2)*.14);
      if (i < 4) play('pop', .16 + i*.015, tension[i]*1.2, (at + timing.contact + 8)/1000, (i-2)*.13);
      else burst((at + timing.finish)/1000, 1.12);
    },
    flick(dir, bad) {
      if (bad) miss();
      else {
        play('nut', .18, 1.21, 0, dir * .19);
        play('air', .166, 1.13 * vary(), 0, dir * .46);
        play('chip', .117, 1.16, .027, dir * .58);
      }
    },
    fall(lost) {
      play('thud', .36, .76);
      const times = [.064,.104,.177,.245,.316];
      for (let i = 0; i < Math.min(lost, times.length); i++)
        play('wood', .25 - i*.033, .79 + Math.random()*.22, times[i], i%2 ? .32 : -.32);
    },
    towerEnd() {
      play('wood', .33, .91);
      play('nut', .21, 1.05, .112);
    }
  };
})();
