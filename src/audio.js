// 全部用 WebAudio 即時合成，沒有音檔。
(function (g) {
  let ac = null, out = null, noiseBuf = null, wind = null, muted = false, nextBeat = 0;

  function init() {
    if (ac) { ac.resume(); return; }
    ac = new (g.AudioContext || g.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.8;
    out.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 風聲
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.8;
    wind = ac.createGain(); wind.gain.value = 0.035;
    const lfo = ac.createOscillator(), lg = ac.createGain();
    lfo.frequency.value = 0.13; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    s.connect(f); f.connect(wind); wind.connect(out); s.start();
  }

  function env(vol, dur, attack = 0.001) {
    const n = ac.createGain(), t = ac.currentTime;
    n.gain.setValueAtTime(0.0001, t);
    n.gain.exponentialRampToValueAtTime(vol, t + attack);
    n.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    n.connect(out);
    return n;
  }
  function tone(freq, vol, dur, { type = 'sine', to, attack } = {}) {
    const o = ac.createOscillator(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(env(vol, dur, attack)); o.start(t); o.stop(t + dur + 0.1);
  }
  function noise(vol, dur, { type = 'bandpass', freq = 1000, to, q = 1, attack } = {}) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime;
    s.buffer = noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(f); f.connect(env(vol, dur, attack)); s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  // 金屬聲：不成倍數的泛音疊起來
  function metal(base, vol, dur) {
    [1, 1.47, 2.09, 2.56, 3.39, 4.08].forEach((m, i) =>
      tone(base * m * (1 + Math.random() * 0.01), vol / (1 + i * 0.6), dur / (1 + i * 0.35), { type: i < 2 ? 'triangle' : 'sine' }));
  }

  const SFX = {
    parry: (mul = 1) => { // 最重要的聲音：清亮、起音強
      const b = 1050 + (mul - 1) * 260;
      metal(b, 0.34, 0.55 + (mul - 1) * 0.25);
      noise(0.5, 0.05, { type: 'highpass', freq: 4500 });
      tone(170, 0.45, 0.13, { to: 60 });
    },
    guard: () => { // 悶
      metal(310, 0.16, 0.12);
      noise(0.4, 0.09, { freq: 700, q: 0.7 });
      tone(120, 0.5, 0.14, { to: 55 });
    },
    block: () => { metal(620, 0.13, 0.12); noise(0.2, 0.05, { freq: 2200 }); },
    deflect: () => { metal(780, 0.3, 0.4); noise(0.4, 0.06, { type: 'highpass', freq: 3000 }); tone(220, 0.3, 0.2, { to: 80 }); },
    hit: () => { noise(0.55, 0.13, { type: 'lowpass', freq: 2600, to: 300 }); tone(150, 0.5, 0.12, { to: 50 }); },
    hurt: () => { noise(0.8, 0.22, { type: 'lowpass', freq: 1800, to: 150 }); tone(110, 0.9, 0.3, { to: 35 }); },
    swing: () => noise(0.14, 0.13, { freq: 900, to: 2600, q: 1.5, attack: 0.03 }),
    enemySwing: () => noise(0.24, 0.17, { freq: 500, to: 1900, q: 1.3, attack: 0.05 }),
    raise: () => noise(0.05, 0.05, { type: 'highpass', freq: 3500 }),
    danger: () => { tone(92, 0.55, 0.8, { type: 'sawtooth', to: 80 }); metal(415, 0.16, 0.7); tone(1240, 0.14, 0.3); },
    glint: () => tone(3100, 0.05, 0.12),
    jump: () => noise(0.12, 0.2, { freq: 400, to: 1100, attack: 0.03 }),
    step: () => { noise(0.2, 0.14, { freq: 300, to: 800 }); tone(90, 0.3, 0.1, { to: 50 }); },
    dodge: () => { noise(0.2, 0.2, { freq: 350, to: 1500, q: 0.9, attack: 0.03 }); tone(85, 0.25, 0.1, { to: 50 }); },
    evade: () => { noise(0.35, 0.28, { freq: 1800, to: 350, q: 1.1, attack: 0.02 }); tone(95, 0.7, 0.25, { to: 40 }); metal(700, 0.1, 0.3); },
    // 架勢聲：閉著眼也能分辨是哪一類招式
    cloth: () => noise(0.1, 0.3, { freq: 420, to: 900, q: 0.7, attack: 0.09 }),
    twirl: () => [0, 130, 260, 390].forEach((d) => setTimeout(() => noise(0.17, 0.12, { freq: 700, to: 2100, q: 1.6, attack: 0.04 }), d)),
    scrape: () => { noise(0.13, 0.55, { type: 'highpass', freq: 3600, attack: 0.05 }); tone(1900, 0.03, 0.5, { type: 'sawtooth', to: 1500, attack: 0.05 }); },
    sheathe: () => { noise(0.14, 0.22, { type: 'highpass', freq: 2500, attack: 0.05 }); setTimeout(() => { tone(1500, 0.2, 0.06, { type: 'square' }); tone(240, 0.3, 0.08); }, 330); },
    tap: () => [0, 170, 340].forEach((d) => setTimeout(() => tone(520, 0.16, 0.06, { type: 'triangle', to: 380 }), d)),
    stamp: () => setTimeout(() => { tone(78, 0.9, 0.3, { to: 34 }); noise(0.35, 0.1, { type: 'lowpass', freq: 900, to: 150 }); }, 260),
    gong: () => { metal(155, 0.4, 2.4); tone(58, 0.8, 1.4, { to: 36 }); },
    grabbed: () => { tone(60, 1, 0.5, { to: 28 }); noise(0.7, 0.16, { type: 'lowpass', freq: 700, to: 120 }); },
    mikiri: () => { tone(80, 1, 0.45, { to: 32 }); metal(520, 0.35, 0.8); noise(0.6, 0.12, { type: 'lowpass', freq: 3000, to: 200 }); },
    stomp: () => { tone(100, 1, 0.3, { to: 35 }); noise(0.5, 0.1, { type: 'lowpass', freq: 1500, to: 200 }); },
    break: () => { tone(70, 1, 0.8, { to: 28 }); metal(240, 0.4, 1.2); noise(0.7, 0.4, { freq: 2500, to: 300 }); },
    deathblow: () => {
      noise(0.7, 0.2, { freq: 1200, to: 5000, q: 0.8, attack: 0.02 });
      setTimeout(() => { tone(75, 1, 1.4, { to: 25 }); metal(190, 0.3, 1.8); noise(0.6, 0.5, { type: 'lowpass', freq: 1200, to: 100 }); }, 330);
    },
    dead: () => { tone(65, 0.9, 1.8, { to: 30 }); metal(130, 0.25, 2.2); },
    win: () => [294, 349, 440, 587].forEach((f, i) => setTimeout(() => tone(f, 0.22, 1.6, { type: 'triangle' }), 500 + i * 190)),
    ui: () => tone(660, 0.1, 0.08, { type: 'triangle' }),
  };

  g.Sound = {
    init,
    play(name, arg) { if (ac && !muted && SFX[name]) SFX[name](arg); },
    // 太鼓：第二階段更急，體幹快滿時加重
    pulse(now, phase, tension) {
      if (!ac || muted || now < nextBeat) return;
      nextBeat = now + [900, 460, 360][phase];
      tone(66, 0.16 + tension * 0.3, 0.28, { to: 38 });
      if (phase) tone(140, 0.05, 0.08, { to: 80 });
    },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; return muted; },
  };
})(window);
