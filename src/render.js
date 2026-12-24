// 水墨畫面。規則：紅色只用在「危」，金色只用在彈刀與借勢。
(function (g) {
  const P = g.PARAMS, W = 1280, H = 720;
  const INK = '#1b1916', PAPER = '#ddd5c3', RED = '#c3201c', GOLD = '#e9b23c', STEEL = '#f6f2e6';
  const FONT = '"DFKai-SB","BiauKai","KaiTi","Kaiti TC",serif';
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  // ── 敵人姿勢：hx,hy=雙手相對胸口 a=刀的角度 len=刀長比例 z=遠近 ──
  const E = {
    idle:   { x: 0, crouch: 0, lean: 0, hx: 26, hy: 62, a: -1.15, len: 1, z: 0.98 },
    guard:  { x: 0, crouch: 12, lean: 0, hx: 46, hy: 18, a: -2.35, len: 1, z: 0.97 },
    recover:{ x: 0, crouch: 34, lean: 0.12, hx: 60, hy: 120, a: 1.0, len: 0.95, z: 1.02 },
    broken: { x: 0, crouch: 118, lean: 0.24, hx: 96, hy: 138, a: 0.42, len: 0.9, z: 1.05 },
    hurt:   { x: 14, crouch: 22, lean: 0.2, hx: 88, hy: 74, a: -0.3, len: 1, z: 0.93 },
  };
  const WIND = {
    L: { x: -22, crouch: 14, lean: -0.16, hx: -128, hy: -74, a: -2.35, len: 1, z: 0.95 },
    R: { x: 22, crouch: 14, lean: 0.16, hx: 128, hy: -74, a: -0.8, len: 1, z: 0.95 },
    O: { x: 0, crouch: -8, lean: 0, hx: 4, hy: -196, a: -1.45, len: 1.1, z: 0.98 },
    T: { x: 34, crouch: 46, lean: 0.2, hx: 150, hy: -44, a: 2.98, len: 1.05, z: 0.92 },
    S: { x: -14, crouch: 128, lean: -0.22, hx: -142, hy: 112, a: 3.0, len: 1.12, z: 0.97 },
    I: { x: -10, crouch: 74, lean: -0.1, hx: -76, hy: 98, a: 2.5, len: 0.35, z: 0.92 },
    J: { x: 22, crouch: 30, lean: 0.18, hx: 128, hy: -30, a: -0.6, len: 1, z: 1.08 },
  };
  const STRIKE = {
    L: { x: 14, crouch: 42, lean: 0.14, hx: 74, hy: 92, a: 0.95, len: 1.3, z: 1.18 },
    R: { x: -14, crouch: 42, lean: -0.14, hx: -74, hy: 92, a: 2.2, len: 1.3, z: 1.18 },
    O: { x: 0, crouch: 58, lean: 0.03, hx: 6, hy: 60, a: 1.5, len: 1.15, z: 1.24, w: 17 },
    T: { x: 0, crouch: 60, lean: -0.05, hx: 10, hy: 34, a: 1.66, len: 0.62, z: 1.42, w: 30 },
    S: { x: 14, crouch: 138, lean: 0.16, hx: 138, hy: 128, a: 0.12, len: 1.35, z: 1.16 },
  };
  STRIKE.I = STRIKE.R; STRIKE.J = STRIKE.L;
  WIND.J = Object.assign({}, WIND.R);
  STRIKE.I = Object.assign({}, STRIKE.L); STRIKE.J = Object.assign({}, STRIKE.R);

  Object.assign(WIND, {
    H: { x: -24, crouch: 30, lean: -0.2, hx: -138, hy: 36, a: 3.2, len: 1, z: 0.95 },
    K: { x: 24, crouch: 30, lean: 0.2, hx: 138, hy: 36, a: -0.06, len: 1, z: 0.95 },
    U: { x: 30, crouch: 58, lean: 0.26, hx: 134, hy: 126, a: 0.6, len: 1, z: 0.94 },
    V: { x: -30, crouch: 58, lean: -0.26, hx: -134, hy: 126, a: 2.54, len: 1, z: 0.94 },
  });
  Object.assign(STRIKE, {
    O: { x: 0, crouch: 58, lean: 0.03, hx: 6, hy: 60, a: -1.6, len: -1.15, z: 1.24, w: 17 }, // 負的長度＝刀朝鏡頭劈過來，翻到另一側
    H: { x: 16, crouch: 44, lean: 0.18, hx: 106, hy: 44, a: 0.1, len: 1.2, z: 1.17, w: 12 },
    K: { x: -16, crouch: 44, lean: -0.18, hx: -106, hy: 44, a: 3.04, len: 1.2, z: 1.17, w: 12 },
    U: { x: -14, crouch: 2, lean: -0.16, hx: -96, hy: -78, a: -2.45, len: 1.2, z: 1.16 },
    V: { x: 14, crouch: 2, lean: 0.16, hx: 96, hy: -78, a: -0.69, len: 1.2, z: 1.16 },
  });
  STRIKE.I = STRIKE.H; WIND.J = WIND.K; STRIKE.J = STRIKE.K; // 居合：拔刀橫斬，反手斬回

  // 揮刀的旋轉方向 [右手刀, 左手刀]：1=順時針 -1=逆時針 0=走最近的路
  const TURN = { L: [1, 0], R: [-1, 0], U: [-1, 0], V: [1, 0], H: [-1, 0], K: [1, 0], I: [-1, 0], J: [1, 0], S: [-1, -1], X: [-1, 1] };
  const TURN_DUAL = Object.assign({}, TURN, { L: [0, 1], V: [0, 1] });
  function aim(cur, to, dir) { // 把目標角度換成「從現在往指定方向轉」的角度
    let d = (to - cur) % TAU;
    if (dir > 0) { if (d < 0) d += TAU; if (d > TAU - 0.5) d -= TAU; }
    else if (dir < 0) { if (d > 0) d -= TAU; if (d < 0.5 - TAU) d += TAU; }
    else if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
    return cur + d;
  }

  // ── 槍兵：hx,hy=握把中心 a=槍尖方向；抓技用 gx,gy=空手位置 g=空手程度 hs=手掌大小 ──
  const SPEAR_POSE = {
    idle:   { x: 0, crouch: 14, lean: 0, hx: 58, hy: 78, a: -1.32, len: 1, z: 1 },
    guard:  { x: 0, crouch: 24, lean: 0, hx: 6, hy: 36, a: -2.6, len: 0.9, z: 0.98 },
    recover:{ x: 0, crouch: 44, lean: 0.12, hx: 40, hy: 120, a: 0.75, len: 0.9, z: 1.03 },
    broken: { x: 0, crouch: 122, lean: 0.22, hx: 84, hy: 120, a: 0.3, len: 0.85, z: 1.05 },
  };
  const SPEAR_WIND = {
    P: { x: 24, crouch: 44, lean: 0.12, hx: 128, hy: 84, a: 2.86, len: 0.62, z: 0.92, w: 11 },
    Q: { x: -24, crouch: 44, lean: -0.12, hx: -128, hy: 84, a: 0.28, len: 0.62, z: 0.94, w: 11 },
    L: { x: -20, crouch: 22, lean: -0.18, hx: -112, hy: -26, a: -2.6, len: 0.9, z: 0.95 },
    R: { x: 20, crouch: 22, lean: 0.18, hx: 112, hy: -26, a: -0.54, len: 0.9, z: 0.95 },
    O: { x: 0, crouch: -8, lean: 0, hx: -4, hy: -176, a: -1.64, len: 0.95, z: 0.95 },
    T: { x: 40, crouch: 40, lean: 0.24, hx: 136, hy: -84, a: 2.9, len: 0.86, z: 0.88 },
    S: { x: -14, crouch: 134, lean: -0.22, hx: -120, hy: 118, a: 3.02, len: 0.95, z: 0.97 },
    G: { x: 26, crouch: 58, lean: -0.12, hx: 132, hy: 66, a: -1.02, len: 0.95, z: 0.92, gx: -168, gy: -70, g: 1, hs: 1.55 },
  };
  const SPEAR_STRIKE = {
    P: { x: -26, crouch: 56, lean: -0.12, hx: 60, hy: 36, a: 2.3, len: 0.5, z: 1.18, w: 25 },
    Q: { x: 26, crouch: 56, lean: 0.12, hx: -60, hy: 36, a: 0.84, len: 0.5, z: 1.18, w: 25 },
    L: { x: 14, crouch: 46, lean: 0.16, hx: 66, hy: 86, a: 0.7, len: 1.05, z: 1.16, w: 13 },
    R: { x: -14, crouch: 46, lean: -0.16, hx: -66, hy: 86, a: 2.44, len: 1.05, z: 1.16, w: 13 },
    O: { x: 0, crouch: 62, lean: 0.03, hx: 6, hy: 60, a: -1.64, len: -0.85, z: 1.22, w: 18 },
    T: { x: 0, crouch: 62, lean: -0.05, hx: 8, hy: 20, a: 1.66, len: 0.6, z: 1.4, w: 34 },
    S: { x: 14, crouch: 142, lean: 0.16, hx: 122, hy: 132, a: 0.1, len: 1.05, z: 1.14, w: 12 },
    G: { x: 0, crouch: 70, lean: 0.02, hx: 150, hy: 90, a: -0.7, len: 0.9, z: 1.42, gx: 6, gy: 76, g: 1, hs: 2.7 },
  };
  // ── 劍豪：前兩階段沿用劍客的刀法，多一個抓技；第三階段雙刀，左手刀用 gx,gy,a2,len2,w2 ──
  const KEN_WIND = Object.assign({}, WIND, { G: { x: 26, crouch: 58, lean: -0.12, hx: 136, hy: 104, a: 0.5, len: 1, z: 0.92, gx: -168, gy: -70, g: 1, hs: 1.55 } });
  const KEN_STRIKE = Object.assign({}, STRIKE, { G: { x: 0, crouch: 70, lean: 0.02, hx: 158, hy: 110, a: 0.35, len: 1, z: 1.42, gx: 6, gy: 76, g: 1, hs: 2.7 } });
  const DUAL_POSE = {
    idle:   { x: 0, crouch: 10, lean: 0, hx: 112, hy: 22, a: -1.86, len: 1, z: 1, gx: -92, gy: 96, a2: -0.62, len2: 0.86 },
    guard:  { x: 0, crouch: 22, lean: 0, hx: 58, hy: 34, a: -2.36, len: 0.95, z: 0.98, gx: -58, gy: 34, a2: -0.78, len2: 0.95 },
    recover:{ x: 0, crouch: 42, lean: 0.06, hx: 100, hy: 132, a: 0.86, len: 0.95, z: 1.03, gx: -100, gy: 132, a2: 2.28, len2: 0.95 },
    broken: { x: 0, crouch: 122, lean: 0.2, hx: 104, hy: 130, a: 0.36, len: 0.9, z: 1.05, gx: -96, gy: 150, a2: 2.8, len2: 0.85 },
  };
  const DUAL_WIND = {
    L: { x: -22, crouch: 18, lean: -0.15, hx: 104, hy: 96, a: 0.8, len: 0.95, z: 0.96, gx: -138, gy: -78, a2: -2.35, len2: 1 },
    R: { x: 22, crouch: 18, lean: 0.15, hx: 138, hy: -78, a: -0.8, len: 1, z: 0.96, gx: -104, gy: 96, a2: 2.34, len2: 0.95 },
    U: { x: 0, crouch: 50, lean: 0.12, hx: 134, hy: 134, a: 0.6, len: 1, z: 0.96, gx: -104, gy: 60, a2: -2.5, len2: 0.95 },
    V: { x: 0, crouch: 50, lean: -0.12, hx: 104, hy: 134, a: 0.7, len: 0.95, z: 0.96, gx: -134, gy: 134, a2: 2.54, len2: 1 },
    X: { x: 0, crouch: -4, lean: 0, hx: 118, hy: -150, a: -0.98, len: 1.05, z: 0.94, gx: -118, gy: -150, a2: -2.16, len2: 1.05 },
    T: { x: 34, crouch: 46, lean: 0.2, hx: 150, hy: -44, a: 2.98, len: 1.05, z: 0.92, gx: -118, gy: 104, a2: 2.3, len2: 0.9 },
    S: { x: -14, crouch: 128, lean: -0.22, hx: -96, hy: 134, a: 3.08, len: 1.02, z: 0.97, gx: -146, gy: 84, a2: 2.94, len2: 1.02 },
  };
  const DUAL_STRIKE = {
    L: { x: 14, crouch: 42, lean: 0.12, hx: 120, hy: 104, a: 0.7, len: 0.95, z: 1.15, gx: 58, gy: 92, a2: 0.95, len2: 1.25 },
    R: { x: -14, crouch: 42, lean: -0.12, hx: -58, hy: 92, a: 2.2, len: 1.25, z: 1.15, gx: -120, gy: 104, a2: 2.44, len2: 0.95 },
    U: { x: -12, crouch: 12, lean: -0.1, hx: -70, hy: -84, a: -2.4, len: 1.2, z: 1.14, gx: -120, gy: 60, a2: -2.6, len2: 0.95 },
    V: { x: 12, crouch: 12, lean: 0.1, hx: 120, hy: 120, a: 0.7, len: 0.95, z: 1.14, gx: 70, gy: -84, a2: -0.74, len2: 1.2 },
    X: { x: 0, crouch: 62, lean: 0, hx: -44, hy: 96, a: 2.3, len: 1.3, z: 1.26, w: 13, gx: 44, gy: 96, a2: 0.84, len2: 1.3, w2: 13 },
    T: { x: 0, crouch: 60, lean: -0.05, hx: 10, hy: 34, a: 1.66, len: 0.62, z: 1.42, w: 30, gx: -140, gy: 90, a2: 2.5, len2: 0.9 },
    S: { x: 14, crouch: 138, lean: 0.16, hx: 146, hy: 120, a: 0.1, len: 1.3, z: 1.16, gx: 70, gy: 146, a2: 0.18, len2: 1.3 },
  };
  for (const set of [DUAL_POSE, DUAL_WIND, DUAL_STRIKE]) for (const q in set) set[q].g = 1;
  const KITS = {
    kensei: { pose: E, wind: KEN_WIND, strike: KEN_STRIKE, len: 330 },
    dual: { pose: DUAL_POSE, wind: DUAL_WIND, strike: DUAL_STRIKE, len: 330, dual: true },
    ronin: { pose: E, wind: WIND, strike: STRIKE, len: 330 },
    spear: { pose: SPEAR_POSE, wind: SPEAR_WIND, strike: SPEAR_STRIKE, len: 470 },
  };
  const BASE = { w: 10, g: 0, gx: -110, gy: 60, hs: 1, a2: 2.4, len2: 0.9, w2: 10 }; // w=兵器寬：越朝向鏡頭越寬
  for (const k of Object.values(KITS)) for (const set of [k.pose, k.wind, k.strike]) for (const q in set) set[q] = Object.assign({}, BASE, set[q]);

  // ── 自己的刀（第一人稱）：x,y=手的位置 a=刀的角度 ──
  const S = {
    idle:   { x: 1010, y: 668, a: -1.72, len: 0.94 },
    guard:  { x: 835, y: 628, a: -2.86, len: 1.02 },
    aWind0: { x: 1010, y: 520, a: -1.0, len: 1 }, aHit0: { x: 520, y: 620, a: -2.75, len: 1.1 },
    aWind1: { x: 330, y: 560, a: -2.2, len: 1 }, aHit1: { x: 830, y: 610, a: -0.42, len: 1.1 },
    hurt:   { x: 1000, y: 760, a: -1.2, len: 1 },
    broken: { x: 1010, y: 800, a: -0.7, len: 1 },
    low:    { x: 1040, y: 720, a: -1.6, len: 0.94 },
    death:  { x: 700, y: 640, a: -1.66, len: 1.05 },
  };

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.c = canvas.getContext('2d');
      canvas.width = W; canvas.height = H;
      this.bg = [this.paintBg(0), this.paintBg(1), this.paintBg(2)]; // 晴、雨、雪
      this.reset();
    }
    reset(foe = 'ronin') {
      this.foe = foe; this.kit = KITS[foe]; this.side = 0;
      this.e = Object.assign({}, this.kit.pose.idle); this.s = Object.assign({}, S.low);
      this.kick = { x: 0, y: 0, a: 0 }; this.skick = { x: 0, y: 0, a: 0 };
      this.parts = []; this.arcs = []; this.texts = []; this.rings = [];
      this.shake = 0; this.flash = 0; this.flashC = '#fff'; this.jump = 0; this.zoom = 0;
      this.danger = 0; this.hurtV = 0; this.glint = 0; this.glintC = '#fff';
      this.ghostHp = 1; this.ghostE = 1; this.night = 0; this.snow = 0; this.t = 0; this.slash = 0; this.hatT = 0; this.stopShake = 0;
    }

    paintBg(mode) {
      const night = mode === 1;
      const cv = document.createElement('canvas'); cv.width = W + 80; cv.height = H + 80;
      const c = cv.getContext('2d'); c.translate(40, 40);
      const top = ['#e6dfcf', '#8f897d', '#bdbab3'][mode], bot = ['#cfc6b2', '#aaa394', '#eceae4'][mode];
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(1, bot);
      c.fillStyle = gr; c.fillRect(-40, -40, W + 80, H + 80);
      // 月
      const m = c.createRadialGradient(640, 270, 190, 640, 270, 330);
      m.addColorStop(0, night ? 'rgba(240,234,218,.95)' : 'rgba(250,247,238,.95)');
      m.addColorStop(0.16, night ? 'rgba(240,234,218,.35)' : 'rgba(250,247,238,.4)'); m.addColorStop(1, 'rgba(250,247,238,0)');
      c.fillStyle = m; c.beginPath(); c.arc(640, 270, 330, 0, TAU); c.fill();
      // 遠山，越近越濃
      for (let l = 0; l < 3; l++) {
        const base = 400 + l * 55, al = [0.13, 0.2, 0.3][l] * [1, 1.5, 0.75][mode];
        c.beginPath(); c.moveTo(-40, H);
        for (let x = -40; x <= W + 40; x += 8) {
          const side = Math.pow(Math.abs(x - 640) / 640, 1.4) * (150 - l * 30);
          c.lineTo(x, base - side + Math.sin(x * 0.011 + l * 2.1) * 26 + Math.sin(x * 0.037 + l) * 9 + Math.sin(x * 0.13) * 2);
        }
        c.lineTo(W + 40, H); c.closePath();
        const mg = c.createLinearGradient(0, base - 160, 0, base + 130);
        mg.addColorStop(0, `rgba(40,38,34,${al})`); mg.addColorStop(1, 'rgba(40,38,34,0)');
        c.fillStyle = mg; c.fill();
      }
      // 地面筆觸
      for (let i = 0; i < 90; i++) {
        const y = rnd(585, H + 30), w = rnd(60, 340) * ((y - 500) / 160), x = rnd(-100, W);
        c.strokeStyle = `rgba(27,25,22,${rnd(0.03, 0.13)})`; c.lineWidth = rnd(1, 7); c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y + rnd(-6, 6), x + w, y + rnd(-3, 3)); c.stroke();
      }
      // 紙紋
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(60,50,30,.05)';
        c.fillRect(rnd(-40, W + 40), rnd(-40, H + 40), rnd(1, 3), 1);
      }
      return cv;
    }

    // ── 事件 → 特效 ──
    bladePoint(d, f = 0.6) { // 敵人刀身上的一點（畫面座標）
      const e = this.e, z = e.z, two = this.kit.dual && 'LV'.includes(d); // 雙刀的左側斬擊用左手刀
      const a = (two ? e.a2 : e.a) + this.kick.a, len = this.kit.len * (two ? e.len2 : e.len) * f;
      const x = 640 + (e.x + (two ? e.gx : e.hx) + Math.cos(a) * len) * z;
      const y = 655 + (-385 + e.crouch + (two ? e.gy : e.hy) + Math.sin(a) * len) * z;
      return [lerp(clamp(x, 330, 950), 640, 0.45), lerp(clamp(y, 200, 560), 400, 0.5)]; // 往中央收，火花才在視線上
    }
    sparks(x, y, n, pow, color, life = 22) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, TAU), v = rnd(0.3, 1) * pow;
        this.parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - pow * 0.2, l: rnd(0.5, 1) * life, m: life, c: Math.random() < 0.35 ? '#fff' : color, w: rnd(1.5, 4.5) });
      }
    }
    ink(x, y, n, pow, dir) {
      for (let i = 0; i < n; i++) {
        const a = dir === undefined ? rnd(0, TAU) : dir + rnd(-0.6, 0.6), v = rnd(0.2, 1) * pow;
        this.parts.push({ k: 'ink', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: rnd(16, 38), m: 38, r: rnd(3, 15) });
      }
    }
    text(str, x, y, size, color, life = 40) { this.texts.push({ s: str, x, y, size, c: color, l: life, m: life }); }
    doShake(v) { this.shake = Math.max(this.shake, v * P.feel.shake); }
    doFlash(v, c = '#fff') { this.flash = v; this.flashC = c; }

    onEvent(ev, sim) {
      switch (ev.type) {
        case 'danger': this.danger = 48; break;
        case 'glint': this.glint = 12; this.glintC = ev.kind === 'slash' ? '#fff' : RED; break;
        case 'enemySwing': for (const d of ev.hit.d === 'X' ? ['L', 'R'] : [ev.hit.d]) this.arcs.push({ d, l: 17, m: 17, delay: 2, who: 'e' }); break;
        case 'feint': if (ev.fooled) this.text('虛', 965, 250, 110, INK, 34); break;
        case 'swing': this.arcs.push({ d: ev.side ? 'p1' : 'p0', l: 13, m: 13, delay: 6, who: 'p' }); break;
        case 'parry': {
          const [x, y] = this.bladePoint(ev.hit.d), b = ev.mul - 1;
          this.sparks(x, y, 26 + b * 26, 17 + b * 9, GOLD, 24 + b * 8);
          this.rings.push({ x, y, l: 15, m: 15, r: 130 + b * 110, c: GOLD });
          this.rings.push({ x, y, l: 9, m: 9, r: 70 + b * 40, c: '#fff', fill: true });
          this.doShake(9 + b * 8); this.doFlash(0.18 + b * 0.16, '#fff6da');
          const d = 'RJPKU'.includes(ev.hit.d) ? 1 : -1;
          this.kick = { x: 34 * d * (1 + b * 0.5), y: -50 * (1 + b * 0.5), a: 0.55 * d };
          this.skick = { x: 26 * d, y: 16, a: -0.24 * d };
          if (ev.mul >= 1.5) this.text('借勢 ×' + ev.mul.toFixed(1), x + rnd(-20, 20), y - 90, 34 + b * 12, GOLD, 38);
          break;
        }
        case 'guard': {
          const [x, y] = this.bladePoint(ev.hit.d);
          this.sparks(x, y, 7, 8, '#8d8778', 13); this.ink(x, y, 5, 5);
          this.doShake(6); this.skick = { x: 10, y: 46, a: 0.16 };
          break;
        }
        case 'block': this.sparks(640, 330, 8, 9, '#fff', 12); this.doShake(3); this.kick = { x: ev.side ? 14 : -14, y: 10, a: 0.1 }; this.skick = { x: 0, y: 18, a: 0.1 }; break;
        case 'deflect': this.sparks(640, 330, 24, 15, '#fff', 20); this.rings.push({ x: 640, y: 330, l: 13, m: 13, r: 140, c: '#fff' }); this.doShake(11); this.skick = { x: 130, y: 90, a: 0.7 }; this.text('被彈開', 900, 300, 40, INK, 34); break;
        case 'hit': this.ink(640, 340, ev.armor ? 12 : 20, 13, ev.side ? -0.3 : Math.PI + 0.3); this.doShake(5); this.kick = { x: ev.side ? 26 : -26, y: 8, a: 0.12 }; break;
        case 'hurt': this.hurtV = 1; this.doShake(22); this.doFlash(0.55, INK); this.ink(rnd(400, 880), 420, 26, 20); break;
        case 'mikiri': this.text('看破', 965, 250, 104, INK, 52); this.rings.push({ x: 640, y: 560, l: 20, m: 20, r: 300, c: INK }); this.ink(640, 580, 24, 16, -Math.PI / 2); this.doShake(18); this.doFlash(0.3); this.kick = { x: 0, y: 96, a: 0.5 }; this.zoom = 0.14; break;
        case 'evade': this.text('閃', 965, 250, 120, INK, 44); this.kick = { x: ev.dir * 90, y: 40, a: 0.2 }; this.doShake(9); this.ink(640 - ev.dir * 120, 470, 14, 14, ev.dir > 0 ? Math.PI : 0); break;
        case 'jumped': this.text('踏！攻擊', 640, 240, 44, INK, 26); break;
        case 'stomp': this.text('踏', 965, 250, 120, INK, 44); this.rings.push({ x: 640, y: 300, l: 16, m: 16, r: 220, c: INK }); this.ink(640, 300, 18, 14); this.doShake(16); this.kick = { x: 0, y: 70, a: 0.3 }; break;
        case 'enemyBreak': this.text('崩', 965, 250, 160, INK, 60); this.rings.push({ x: 640, y: 340, l: 26, m: 26, r: 460, c: GOLD }); this.sparks(640, 340, 60, 24, GOLD, 36); this.ink(640, 340, 24, 18); this.doShake(24); this.doFlash(0.6); this.danger = 0; break;
        case 'playerBreak': this.text('失衡', 640, 430, 90, INK, 60); this.doShake(24); this.doFlash(0.4, INK); this.sparks(700, 540, 30, 16, '#8d8778', 24); break;
        case 'deathblow': this.slash = 78; this.danger = 0; break;
        case 'phase': this.hatT = 1; if (this.foe === 'kensei' && sim.e.phase > 1) this.kit = KITS.dual;
          this.text(['', '貳', '參'][sim.e.phase], 965, 250, 150, INK, 70); this.ghostE = 1; break;
      }
    }

    // ── 每個模擬格更新姿勢 ──
    tick(sim) {
      this.t++;
      const e = sim.e, p = sim.p, h = sim.hit();
      const { pose: EP, wind: EW, strike: ES } = this.kit;
      let T = EP.idle, k = 0.16;
      const br = Math.sin(this.t * 0.05);
      this.spin = 0;
      let dir = [0, 0];
      const turn = (d) => (this.kit.dual ? TURN_DUAL : TURN)[d] || [0, 0];
      if (e.st === 'move') {
        const w = sim.windup(), left = w - e.t, sf = sim.stanceFrames();
        // 第一刀直接從架勢揮出；後續的刀用各方向的起手
        const st = sf ? this.stancePose(sim.stance(), Math.min(1, e.t / sf)) : null, from = st || EW[h.d];
        if (st && e.t <= sf) { T = st; k = 0.3; }
        else if (h.feint && left <= 7) { // 作勢要砍
          T = {}; for (const q in from) T[q] = lerp(from[q], q === 'a' ? aim(from.a, ES[h.d].a, turn(h.d)[0]) : q === 'a2' ? aim(from.a2, ES[h.d].a2, turn(h.d)[1]) : ES[h.d][q], 0.3);
          k = 0.3;
        } else if (left > 4) {
          T = h.feint ? from : this.coil(from, turn(h.d), (e.t - sf) / (w - 4 - sf), left);
          k = !h.feint && left < 19 ? 0.42 : e.hi ? 0.38 : 0.3;
        } else { T = ES[h.d]; dir = turn(h.d); k = 0.62; } // 蓄久、揮快
      } else if (e.st === 'recover' && e.move) {
        // 餘勢：停在揮完的位置撐住，最後才回到待機
        const d = e.move.hits[e.hi].d, F = ES[d], tr = turn(d);
        if (e.t < e.dur * 0.62) { T = Object.assign({}, F, { a: F.a + tr[0] * 0.3, a2: F.a2 + tr[1] * 0.3, z: 1.05, crouch: F.crouch + 22 }); k = 0.1; }
        else { T = EP.idle; k = 0.1; }
      }
      else if (e.st === 'broken' || e.st === 'dying') { T = EP.broken; k = 0.2; }
      else if (e.guardT > 0) { T = EP.guard; k = 0.5; }
      else T = Object.assign({}, EP.idle, { x: Math.sin(this.t * 0.021) * 26, hy: EP.idle.hy + br * 5, crouch: 4 + br * 4 });
      // 刀從「朝鏡頭劈下」換到一般姿勢時，把負長度換算回來
      if (this.e.len < 0 && T.len > 0) { this.e.len = -this.e.len; this.e.a += Math.PI; }
      for (const q in T) this.e[q] = lerp(this.e[q], q === 'a' ? aim(this.e.a, T.a, dir[0]) : q === 'a2' ? aim(this.e.a2, T.a2, dir[1]) : T[q], k);

      let Q = S.idle; k = 0.24;
      if (p.st === 'guard') { Q = S.guard; k = 0.62; }
      else if (p.st === 'attack') { const s = p.side; if (p.t < 6) { Q = S['aWind' + s]; k = 0.5; } else if (p.t < 18) { Q = S['aHit' + s]; k = 0.55; } }
      else if (p.st === 'hurt' || p.st === 'deflected') { Q = S.hurt; k = 0.3; }
      else if (p.st === 'broken') { Q = S.broken; k = 0.2; }
      else if (['jump', 'step', 'stomp', 'dodge'].includes(p.st)) { Q = S.low; k = 0.4; }
      else if (p.st === 'deathblow') { Q = S.death; k = 0.35; }
      for (const q in Q) this.s[q] = lerp(this.s[q], Q[q], k);
      if (p.st === 'idle') this.s.y += Math.sin(this.t * 0.06) * 0.6;

      const jt = p.st === 'jump' ? Math.sin(clamp(p.t / P.player.jump.total) * Math.PI) * 130 : 0;
      this.jump = lerp(this.jump, jt, 0.5);
      const dg = p.st === 'dodge' ? p.dodge * Math.sin(clamp(p.t / P.player.dodge.total) * Math.PI) * 210 : 0;
      this.side = lerp(this.side, dg, 0.5);
      this.zoom = lerp(this.zoom, p.st === 'step' ? 0.13 : p.st === 'deathblow' ? 0.22 : 0, 0.16);
      for (const o of [this.kick, this.skick]) for (const q in o) o[q] *= 0.84;
      if (this.danger > 0) this.danger--;
      if (this.glint > 0) this.glint--;
      if (this.slash > 0 && --this.slash === 32) { this.doFlash(0.9); this.doShake(26); this.ink(640, 350, 60, 26); }
      if (this.hatT > 0 && this.hatT < 60) this.hatT++;
      this.night = lerp(this.night, e.phase ? 1 : 0, 0.03);
      this.snow = lerp(this.snow, e.phase > 1 ? 1 : 0, 0.03);
      this.ghostHp = Math.max(p.hp / P.player.hp, this.ghostHp - 0.006);
      this.ghostE = Math.max(e.hp / e.maxHp, this.ghostE - 0.006);
      if (e.phase > 1 && Math.random() < 0.45) this.parts.push({ k: 'snow', x: rnd(-60, W + 60), y: -10, vx: rnd(-1.4, 0.4), vy: rnd(2.2, 5), l: 230, m: 230, r: rnd(1.5, 5) });
      if (e.phase === 1 && Math.random() < 0.9) this.parts.push({ k: 'rain', x: rnd(-100, W), y: -30, vx: 5, vy: 34, l: 24, m: 24 });
      if (sim.borrowMul() > 1.6 && Math.random() < sim.p.posture / 120) {
        const f = rnd(0.1, 1), a = this.s.a;
        this.parts.push({ k: 'spark', x: this.s.x + Math.cos(a) * 540 * f, y: this.s.y + Math.sin(a) * 540 * f, vx: rnd(-1, 1), vy: rnd(-4, -1.5), l: 20, m: 26, c: GOLD, w: 2.5 });
      }
    }

    stancePose(st, q) {
      const ks = (this.kit.dual && st.dual) || st.k;
      const T = Object.assign({}, this.kit.pose.idle, ks[Math.min(ks.length - 1, Math.floor(q * ks.length))]);
      if (q >= 1) return T;
      if (st.turns) this.spin = st.turns * TAU * q * q * (3 - 2 * q);
      const e = this.e, tip = (gx, gy, a, len) => [640 + (e.x + gx + e.lean * 190 + Math.cos(a) * this.kit.len * len) * e.z, 655 + (-385 + e.crouch + gy + Math.sin(a) * this.kit.len * len) * e.z];
      if (st.fx === 'spark' && q > 0.3) {
        const tips = [tip(e.hx, e.hy, e.a, e.len)];
        if (this.kit.dual) tips.push(tip(e.gx, e.gy, e.a2, e.len2));
        for (const [x, y] of tips) for (let i = 0; i < 2; i++) this.parts.push({ k: 'spark', x, y: Math.min(y, 660), vx: rnd(-3, 3), vy: rnd(-8, -3), l: 12, m: 14, c: '#fff', w: rnd(1.5, 3) });
      }
      if (st.fx === 'dust' && !this.dusted && q > 0.6) { this.dusted = true; this.doShake(7); this.ink(640 + (e.x + e.hx) * e.z, 650, 12, 8, -Math.PI / 2); }
      if (q < 0.3) this.dusted = false;
      return T;
    }
    // 蓄勢：持續往後拉，出刀前明顯往前踏。時機看身體，不必等閃光
    coil(from, turn, q, left) {
      const T = Object.assign({}, from); q = clamp(q);
      T.hx *= 1 + 0.16 * q; T.hy -= 12 * q; T.lean *= 1 + 0.5 * q; T.crouch += 16 * q; T.z -= 0.08 * q;
      T.a -= turn[0] * 0.24 * q; T.a2 -= turn[1] * 0.24 * q; // 往揮刀的反方向拉緊
      if (left < 19) { const s = clamp((19 - left) / 9); T.z += 0.27 * s; T.crouch += 20 * s; } // 重心前踏＝要出刀了
      return T;
    }

    // 停頓中也會動的東西（粒子、文字、震動）
    tickFx() {
      for (const p of this.parts) {
        p.x += p.vx; p.y += p.vy; p.l--;
        if (p.k === 'spark') { p.vx *= 0.9; p.vy = p.vy * 0.9 + 0.35; }
        if (p.k === 'ink') { p.vx *= 0.93; p.vy = p.vy * 0.95 + 0.7; }
      }
      const alive = (o) => --o.l > 0;
      this.parts = this.parts.filter((p) => p.l > 0);
      this.arcs = this.arcs.filter((a) => (a.delay > 0 ? (a.delay--, true) : alive(a)));
      this.texts = this.texts.filter(alive); this.rings = this.rings.filter(alive);
      this.shake *= 0.86; this.flash *= 0.8; this.hurtV *= 0.95;
    }

    // ── 繪圖 ──
    draw(sim, ui) {
      const c = this.c;
      c.setTransform(1, 0, 0, 1, 0, 0);
      const sx = rnd(-1, 1) * this.shake, sy = rnd(-1, 1) * this.shake * 0.7;
      c.save(); c.translate(sx * 0.5 - clamp(this.side * 0.25, -38, 38), sy * 0.5 + this.jump * 0.35);
      // 已經完全換景的話，被蓋住的底圖就不畫
      if (this.night < 0.99) c.drawImage(this.bg[0], -40, -40);
      if (this.night > 0.01 && this.snow < 0.99) { c.globalAlpha = this.night >= 0.99 ? 1 : this.night; c.drawImage(this.bg[1], -40, -40); c.globalAlpha = 1; }
      if (this.snow > 0.01) { c.globalAlpha = this.snow >= 0.99 ? 1 : this.snow; c.drawImage(this.bg[2], -40, -40); c.globalAlpha = 1; }
      c.restore();
      if (this.jump > 1) { c.fillStyle = this.snow > 0.5 ? '#bdbab3' : this.night > 0.5 ? '#8f897d' : '#e6dfcf'; c.fillRect(0, 0, W, Math.max(0, this.jump * 0.35 - 38)); }

      c.save();
      const z = 1 + this.zoom;
      c.translate(640 + sx - this.side, 400 + sy + this.jump); c.rotate(this.side * 0.0003); c.scale(z, z); c.translate(-640, -400);
      this.drawGrass(c, 0);
      this.drawEnemy(c, sim);
      for (const a of this.arcs) if (a.who === 'e' && !a.delay) this.drawArc(c, a);
      c.restore();

      if (ui.playing) {
        c.save(); c.translate(-sx * 0.8, -sy * 0.8 + this.jump * 0.15);
        this.drawSword(c, sim);
        c.restore();
      }
      for (const a of this.arcs) if (a.who === 'p' && !a.delay) this.drawArc(c, a);
      this.drawFx(c);
      if (this.slash > 0) this.drawDeathblow(c);
      if (this.hurtV > 0.02 || (ui.playing && sim.p.hp < 30)) {
        const v = Math.max(this.hurtV * 0.8, sim.p.hp < 30 ? 0.34 + Math.sin(this.t * 0.1) * 0.06 : 0);
        const gr = c.createRadialGradient(640, 360, 300, 640, 360, 760);
        gr.addColorStop(0, 'rgba(20,18,15,0)'); gr.addColorStop(1, `rgba(20,18,15,${v})`);
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
      }
      if (this.flash > 0.01) { c.globalAlpha = clamp(this.flash); c.fillStyle = this.flashC; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      if (ui.playing) this.drawHud(c, sim, ui);
    }

    drawGrass(c) {
      c.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const side = i % 2 ? 1 : -1, x = 640 + side * (300 + ((i * 73) % 380)), y = 640 + ((i * 37) % 70);
        const len = 60 + ((i * 53) % 110), sw = Math.sin(this.t * 0.03 + i) * 12 + 14;
        c.strokeStyle = `rgba(27,25,22,${0.25 + ((i * 17) % 40) / 100})`; c.lineWidth = 2 + (i % 4);
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + sw * 0.3, y - len * 0.6, x + sw, y - len); c.stroke();
      }
    }

    poly(c, pts, fill, line) {
      c.beginPath(); c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 4) c.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
      c.closePath(); c.fillStyle = fill; c.fill();
      if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = 'round'; c.stroke(); }
    }

    blade(c, x, y, a, len, w, glow, glowC) {
      if (len < 0) { len = -len; a += Math.PI; }
      len = Math.max(len, w * 2);
      c.save(); c.translate(x, y); c.rotate(a);
      // 柄
      const v = Math.min(w, 17);
      c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = v * 1.5;
      c.beginPath(); c.moveTo(w > 25 ? 0 : -v * 4.5, v * 0.4); c.lineTo(w * 1.6, 0); c.stroke();
      if (w <= 25) {
        c.strokeStyle = '#6d675a'; c.lineWidth = v * 0.35; c.setLineDash([v * 0.5, v * 0.9]);
        c.beginPath(); c.moveTo(-v * 4.2, v * 0.4); c.lineTo(v, 0); c.stroke(); c.setLineDash([]);
      }
      // 刃：微彎，深色描邊讓明暗背景都看得到
      const path = () => {
        c.beginPath(); c.moveTo(w * 1.6, -w * 0.55);
        c.quadraticCurveTo(len * 0.55, -w * 1.5, len, -w * 0.3);
        c.quadraticCurveTo(len * 0.55, w * 0.15, w * 1.6, w * 0.55); c.closePath();
      };
      path(); c.lineJoin = 'round';
      if (glow > 0.02) { // 疊幾層半透明描邊當光暈（shadowBlur 太吃效能）
        const ga = c.globalAlpha; c.strokeStyle = glowC;
        for (const [lw, al] of [[34, 0.1], [22, 0.16], [12, 0.3]]) { c.globalAlpha = ga * al * glow; c.lineWidth = lw; c.stroke(); }
        c.globalAlpha = ga;
      }
      c.lineWidth = 5; c.strokeStyle = glow > 0.02 ? glowC : INK; c.stroke();
      c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      c.fillStyle = STEEL; c.fill();
      c.strokeStyle = 'rgba(90,86,76,.7)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(w * 2, 0); c.quadraticCurveTo(len * 0.55, -w * 0.75, len * 0.94, -w * 0.25); c.stroke();
      // 鍔
      c.fillStyle = INK; c.beginPath(); c.ellipse(w * 1.6, 0, w * 0.4, w * 1.35, 0, 0, TAU); c.fill();
      c.restore();
    }

    drawEnemy(c, sim) {
      const e = this.e, t = this.t, st = sim.e.st, kx = this.kick.x, ky = this.kick.y;
      const tense = st === 'move' && sim.framesToImpact() > 6 ? 1.4 : 0;
      const jx = rnd(-1, 1) * (tense + this.stopShake * 7), fade = st === 'dying' && sim.e.phase === sim.def.phases.length - 1 ? clamp((sim.e.dur - sim.e.t) / 34) : 1;
      if (sim.over === 'win') return;
      c.save();
      c.globalAlpha = fade;
      c.translate(640 + (e.x + kx * 0.4) * e.z + jx, 655); c.scale(e.z, e.z);
      // 影
      c.fillStyle = 'rgba(27,25,22,.28)'; c.beginPath(); c.ellipse(0, 4, 190, 20, 0, 0, TAU); c.fill();

      const cr = e.crouch, hipY = -232 + cr * 0.72, chY = -385 + cr, ln = e.lean, wv = Math.sin(t * 0.045), wv2 = Math.sin(t * 0.045 + 1.3);
      const spread = 118 + cr * 0.55;
      const shx = ln * 190 + kx * 0.3; // 肩膀隨身體傾斜偏移
      const spear = this.foe === 'spear', ken = this.foe === 'kensei', ph = sim.e.phase, dual = this.kit.dual;
      const white = ken && ph === 0; // 劍豪第一階段披白羽織
      if (ken) this.mane(c, shx * 1.25, chY - 84, wv, wv2, ph);
      // 飄動的羽織下擺（槍兵穿甲、劍豪第二階段後脫掉，都沒有）
      if (!spear && !(ken && ph > 0)) this.haori(c, shx, chY, hipY, wv, wv2, white);
      // 袴
      this.poly(c, [-56, hipY - 14, -spread * 0.86, hipY + 110, -spread, 0, -spread * 0.6, 12, -26, 2, -8, hipY + 120, 0, hipY + 74, 8, hipY + 120, 26, 2, spread * 0.6, 12, spread, 0, spread * 0.86, hipY + 110, 56, hipY - 14, 0, hipY - 30, -56, hipY - 14], INK);
      c.strokeStyle = 'rgba(160,150,130,.3)'; c.lineWidth = 2.4; c.lineCap = 'round';
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        c.beginPath(); c.moveTo(s * (16 + i * 13), hipY + 6); c.quadraticCurveTo(s * (30 + i * 24), hipY + 100, s * (42 + i * 28) * (spread / 118), -14); c.stroke();
      }
      // 軀幹
      this.poly(c, [-54, hipY, -72 + shx * 0.5, (hipY + chY) / 2, -94 + shx, chY - 14, -50 + shx, chY - 48, shx, chY - 50, 50 + shx, chY - 48, 94 + shx, chY - 14, 72 + shx * 0.5, (hipY + chY) / 2, 54, hipY, 0, hipY + 16, -54, hipY], INK);
      // 衣襟
      c.strokeStyle = '#cfc7b4'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-28 + shx, chY - 46); c.lineTo(10 + shx * 0.7, chY + 34); c.moveTo(28 + shx, chY - 46); c.lineTo(-4 + shx * 0.75, chY + 14); c.stroke();
      // 腰帶
      c.strokeStyle = '#56503f'; c.lineWidth = 15; c.beginPath(); c.moveTo(-54, hipY - 6); c.quadraticCurveTo(0, hipY + 12, 54, hipY - 6); c.stroke();
      if (white) for (const s of [-1, 1]) this.poly(c, [s * 50 + shx, chY - 47, s * 92 + shx, chY - 40, s * 97 + shx, chY - 10, s * 88 + shx * 0.6, (hipY + chY) / 2, s * 74, hipY + 4, s * 50, hipY + 6, s * 40, hipY, s * 52 + shx * 0.6, chY + 30, s * 50 + shx, chY - 47], '#cbc2ad', 4);
      if (ken && ph > 0) { // 襷：束起袖子的白帶
        c.strokeStyle = INK; c.lineWidth = 14; c.beginPath(); c.moveTo(-70 + shx, chY - 34); c.lineTo(50, hipY - 22); c.moveTo(70 + shx, chY - 34); c.lineTo(-50, hipY - 22); c.stroke();
        c.strokeStyle = '#d8d0bd'; c.lineWidth = 9; c.stroke();
      }
      if (spear) this.armor(c, hipY, chY, shx, spread);
      // 鞘（雙刀時已丟棄）
      else if (!dual) { c.strokeStyle = '#0f0e0c'; c.lineWidth = 11; c.beginPath(); c.moveTo(-34, hipY - 4); c.quadraticCurveTo(-120, hipY + 34, -196, hipY + 92); c.stroke(); }

      // 頭
      const hx = shx * 1.25, hy = chY - 84 + (st === 'broken' || st === 'dying' ? 22 : 0);
      c.fillStyle = INK; c.fillRect(hx - 15, hy + 14, 30, 36);
      c.fillStyle = '#b9ae98'; c.beginPath(); c.ellipse(hx, hy, 29, 37, ln * 0.6, 0, TAU); c.fill();
      c.fillStyle = 'rgba(27,25,22,.55)'; c.beginPath(); c.ellipse(hx, hy + 20, 25, 17, 0, 0, TAU); c.fill();
      if (ken) this.elder(c, hx, hy, wv, ph);
      else if (sim.e.phase === 0) {
        // 斗笠遮住眼睛；槍兵戴兜
        c.save(); c.translate(hx, hy - 12); c.rotate(ln * 0.7);
        if (spear) this.kabuto(c); else {
        this.poly(c, [-104, 12, -46, -30, 0, -62, 46, -30, 104, 12, 0, 34, -104, 12], '#2a261f');
        c.strokeStyle = 'rgba(190,178,150,.4)'; c.lineWidth = 1.8;
        for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(0, -58); c.lineTo(i * 23, 19 - Math.abs(i) * 1.8); c.stroke(); }
        }
        c.restore();
      } else {
        // 斗笠被斬落，露出頭髮與眼神
        c.fillStyle = INK; c.beginPath(); c.ellipse(hx, hy - 17, 33, 27, 0, Math.PI * 0.95, TAU * 1.03); c.fill();
        c.strokeStyle = INK; c.lineWidth = 13; c.beginPath(); c.moveTo(hx + 4, hy - 38); c.quadraticCurveTo(hx + 50, hy - 66 + wv * 10, hx + 92, hy - 22 + wv * 24); c.stroke();
        c.lineWidth = 5; c.beginPath(); c.moveTo(hx - 20, hy - 28); c.quadraticCurveTo(hx - 34, hy, hx - 26, hy + 26 + wv * 4); c.moveTo(hx + 18, hy - 28); c.quadraticCurveTo(hx + 32, hy - 4, hx + 27, hy + 20); c.stroke();
        c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(hx - 18, hy - 5); c.lineTo(hx - 6, hy - 1); c.moveTo(hx + 18, hy - 5); c.lineTo(hx + 6, hy - 1); c.stroke();
      }
      if (this.hatT > 1 && this.hatT < 60) {
        const q = this.hatT;
        c.save(); c.globalAlpha = 1 - q / 60; c.translate(hx + q * 6, hy - 40 - q * 5 + q * q * 0.13); c.rotate(q * 0.13);
        if (spear) this.kabuto(c);
        else if (!ken) this.poly(c, [-104, 12, -46, -30, 0, -62, 46, -30, 104, 12, 0, 34, -104, 12], '#2a261f');
        else if (ph === 1) this.poly(c, [-120, 0, -60, -70 + wv * 20, 0, -30, 80, -60, 130, 10, 70, 60, 10, 40, -70, 80, -120, 0], '#cbc2ad', 5); // 羽織飛走
        else { c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.moveTo(-90, 0); c.quadraticCurveTo(0, -22, 90, 8); c.stroke(); } // 棄鞘
        c.restore();
      }

      // 手臂與刀
      const gx = e.hx + shx + kx, gy = chY + e.hy + ky, ba = e.a + this.kick.a + (this.spin || 0);
      const g2x = e.gx + shx + (dual ? kx : 0), g2y = chY + e.gy + (dual ? ky : 0), ba2 = e.a2 + (dual ? this.kick.a - (this.spin || 0) : 0);
      const kind = sim.hitKind();
      const arm = (sxx, side, off, free = 0) => {
        const x0 = sxx + shx, y0 = chY - 18;
        const x1 = lerp(gx - Math.cos(ba) * off, g2x, free), y1 = lerp(gy - Math.sin(ba) * off, g2y, free);
        const d = Math.hypot(x1 - x0, y1 - y0), bend = Math.max(0, 190 - d) * 0.5;
        const mx = (x0 + x1) / 2 + side * bend, my = (y0 + y1) / 2 + bend * 0.55 + 10;
        // 袖
        this.poly(c, [x0 - side * 20, y0 - 24, mx + side * 34, my - 26, lerp(mx, x1, 0.55) + side * 12, lerp(my, y1, 0.55) - 16, mx + side * 20, my + 74 + wv * 8, mx - side * 14, my + 50, x0, y0 + 42, x0 - side * 20, y0 - 24], white ? '#cbc2ad' : '#24211c', white ? 4 : 0);
        c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = white ? 24 : 30; c.beginPath(); c.moveTo(white ? mx : x0, white ? my : y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
        c.strokeStyle = 'rgba(190,178,150,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 + side * 12, y0 - 14); c.quadraticCurveTo(mx + side * 18, my - 14, x1, y1 - 14); c.stroke();
        c.fillStyle = '#b9ae98'; c.beginPath(); c.arc(x1, y1, 14, 0, TAU); c.fill();
        if (free > 0.25 && !dual) this.palm(c, x1, y1, e.hs * free, kind === 'grab', t);
      };
      const red = kind && kind !== 'slash' && kind !== 'grab' ? 0.7 + Math.sin(t * 0.5) * 0.3 : 0;
      if (spear) {
        // 靠近槍尖那側的手握前面
        const front = (1 - Math.cos(ba)) / 2, sc = clamp(e.len * 1.2, 0.4, 1);
        const offL = (46 - 150 * front) * sc, offR = (46 - 150 * (1 - front)) * sc;
        const shaft = () => this.spear(c, gx, gy, ba, this.kit.len * e.len, e.w, red);
        arm(74, 1, offR);
        if (kind === 'thrust' || e.w > 20) { arm(-74, -1, offL, e.g); shaft(); } else { shaft(); arm(-74, -1, offL, e.g); }
        this.sode(c, shx, chY, ln);
      } else {
        // 危險攻擊發紅光；敵人借勢時刀泛金光
        const gold = red ? 0 : clamp((sim.foeMul() - 1.1) * 1.3), gw = red || gold, gc = red ? RED : GOLD;
        const blade = () => this.blade(c, gx, gy, ba, 330 * e.len, e.w, gw, gc);
        arm(74, 1, dual ? 0 : 34 * (1 - e.g));
        if (dual) {
          const two = () => { arm(-74, -1, 2, 1); this.blade(c, g2x, g2y, ba2, 330 * e.len2, e.w2, kind === 'thrust' ? 0 : gw, gc); };
          if (kind === 'thrust') { two(); blade(); } else { blade(); two(); }
        } else if (kind === 'thrust') { arm(-74, -1, 2, e.g); blade(); } else { blade(); arm(-74, -1, 2, e.g); } // 突刺的刀橫在胸前，不能被手遮住
      }
      // 刀身閃光
      if (this.glint > 0) {
        const v = 1 - Math.abs(this.glint - 6) / 6, far = this.kit.len * 0.8, d = sim.hit() && sim.hit().d, tips = [];
        if (kind === 'grab') tips.push([g2x, g2y]);
        else {
          if (!(dual && 'LV'.includes(d))) tips.push([gx + Math.cos(ba) * far * e.len, gy + Math.sin(ba) * far * e.len]);
          if (dual && 'LVX'.includes(d)) tips.push([g2x + Math.cos(ba2) * far * e.len2, g2y + Math.sin(ba2) * far * e.len2]);
        }
        for (const [px, py] of tips) {
          c.save(); c.translate(px, py); c.fillStyle = this.glintC; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath();
          for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.2, r = (i % 2 ? 5 : 36) * v; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          c.closePath(); c.stroke(); c.fill(); c.restore();
        }
      }
      c.restore();

      if (this.danger > 0) {
        const q = 48 - this.danger, s = q < 6 ? lerp(2.2, 1, q / 6) : 1;
        c.save(); c.translate(640 + rnd(-1, 1) * 2, 92); c.scale(s, s); c.globalAlpha = clamp(this.danger / 10);
        c.font = `bold 128px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 12; c.strokeStyle = 'rgba(27,25,22,.85)'; c.strokeText('危', 0, 0); c.fillStyle = RED; c.fillText('危', 0, 0);
        c.restore();
      }
      if (st === 'broken') {
        const r = 40 + Math.sin(t * 0.2) * 7;
        c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(640, 370, r, 0, TAU); c.stroke(); c.fill();
        this.label(c, '斬', 640, 372, 44, INK);
      }
    }

    // ── 劍客與劍豪的零件 ──
    haori(c, shx, chY, hipY, wv, wv2, white) {
      const col = white ? '#cbc2ad' : '#2c2923', ln = white ? 5 : 0;
      this.poly(c, [-60 + shx * 0.6, chY + 40, -150 + wv * 10, hipY, -172 + wv * 22, hipY + 128, -90, hipY + 100, -20, hipY + 40, 0, chY, -60 + shx * 0.6, chY + 40], col, ln);
      this.poly(c, [60 + shx * 0.6, chY + 40, 150 + wv2 * 10, hipY, 172 + wv2 * 22, hipY + 128, 90, hipY + 100, 20, hipY + 40, 0, chY, 60 + shx * 0.6, chY + 40], col, ln);
    }
    mane(c, x, y, wv, wv2, ph) { // 白髮：越後面的階段越狂亂
      const w = [1, 1.35, 1.8][ph], b = ph * 16;
      this.poly(c, [x - 26, y - 34, x - 50 * w, y - 10, x - 52 * w + wv * 8, y + 44, x - 74 * w + wv * 16, y + 84, x - 60 * w + wv * 24, y + 122 + b, x - 34, y + 100, x - 22, y + 118 + b * 0.6, x, y + 90, x + 24, y + 120 + b * 0.6, x + 36, y + 98, x + 60 * w + wv2 * 24, y + 124 + b, x + 72 * w + wv2 * 16, y + 80, x + 52 * w + wv2 * 8, y + 42, x + 50 * w, y - 10, x + 26, y - 34, x, y - 54, x - 26, y - 34], '#e9e3d4', 5);
    }
    elder(c, x, y, wv, ph) {
      const H2 = '#e9e3d4';
      // 髮際與髮髻
      this.poly(c, [x - 35, y + 6, x - 44, y - 34, x, y - 50, x + 44, y - 34, x + 35, y + 6, x + 25, y - 18, x, y - 22, x - 25, y - 18, x - 35, y + 6], H2, 4);
      if (ph < 2) { c.beginPath(); c.ellipse(x, y - 50, 14, 11, 0, 0, TAU); c.fillStyle = H2; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); }
      else for (const s of [-1, 1]) { c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 11; c.beginPath(); c.moveTo(x + s * 14, y - 30); c.quadraticCurveTo(x + s * 40, y - 6, x + s * 26, y + 30 + wv * 5); c.stroke(); c.strokeStyle = H2; c.lineWidth = 6; c.stroke(); }
      // 鬍鬚
      this.poly(c, [x - 23, y + 12, x - 30, y + 40, x - 15, y + 64, x - 6, y + 74, x + wv * 7, y + 96, x + 8, y + 74, x + 15, y + 64, x + 30, y + 40, x + 23, y + 12, x, y + 26, x - 23, y + 12], H2, 4);
      c.strokeStyle = 'rgba(27,25,22,.4)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 7, y + 30); c.lineTo(x - 4, y + 66); c.moveTo(x + 7, y + 30); c.lineTo(x + 5, y + 66); c.stroke();
      // 眉眼：一開始閉著眼，第二階段睜開
      c.lineCap = 'round';
      if (ph > 0) { c.fillStyle = 'rgba(27,25,22,.72)'; c.beginPath(); c.ellipse(x, y - 3, 26, 10, 0, 0, TAU); c.fill(); }
      c.strokeStyle = ph ? '#fff' : INK; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(x - 19, y - 5); c.lineTo(x - 6, y); c.moveTo(x + 19, y - 5); c.lineTo(x + 6, y); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(x - 25, y - 17); c.lineTo(x - 6, y - 10); c.moveTo(x + 25, y - 17); c.lineTo(x + 6, y - 10); c.stroke(); c.strokeStyle = H2; c.lineWidth = 5; c.stroke();
    }

    // ── 槍兵的零件 ──
    spear(c, x, y, a, len, w, red) {
      if (len < 0) { len = -len; a += Math.PI; }
      len = Math.max(len, w * 3);
      c.save(); c.translate(x, y); c.rotate(a);
      const back = w > 20 ? 0 : -Math.min(250, len * 0.62), head = Math.min(35 + w * 5, len * 0.75), neck = len - head;
      // 柄：靠近鏡頭的一端較粗
      c.fillStyle = INK; c.beginPath(); c.moveTo(back, -w * 0.42); c.lineTo(neck, -w * 0.62); c.lineTo(neck, w * 0.62); c.lineTo(back, w * 0.42); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(190,178,150,.45)'; c.lineWidth = Math.max(1.5, w * 0.14); c.beginPath(); c.moveTo(back + 6, -w * 0.12); c.lineTo(neck, -w * 0.2); c.stroke();
      // 槍頭
      const leaf = () => { c.beginPath(); c.moveTo(neck, -w * 0.5); c.quadraticCurveTo(neck + head * 0.3, -w * 1.25, len, 0); c.quadraticCurveTo(neck + head * 0.3, w * 1.25, neck, w * 0.5); c.closePath(); };
      leaf(); c.lineJoin = 'round';
      if (red > 0.02) {
        const ga = c.globalAlpha; c.strokeStyle = RED;
        for (const [lw, al] of [[36, 0.12], [22, 0.2], [12, 0.4]]) { c.globalAlpha = ga * al * red; c.lineWidth = lw; c.stroke(); }
        c.globalAlpha = ga;
      }
      c.lineWidth = 5; c.strokeStyle = red > 0.02 ? RED : INK; c.stroke(); c.fillStyle = STEEL; c.fill();
      c.strokeStyle = 'rgba(90,86,76,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(neck, 0); c.lineTo(len * 0.97, 0); c.stroke();
      c.strokeStyle = '#8d8778'; c.lineWidth = w * 0.7; c.beginPath(); c.moveTo(neck, -w * 0.75); c.lineTo(neck, w * 0.75); c.stroke();
      c.restore();
    }
    armor(c, hipY, chY, shx, spread) {
      // 胴的橫線
      c.strokeStyle = 'rgba(207,199,180,.34)'; c.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const y = chY + 22 + i * 30, q = i / 4, w = 74 - i * 5; c.beginPath(); c.moveTo(-w + shx * (1 - q), y); c.quadraticCurveTo(shx * (1 - q), y + 13, w + shx * (1 - q), y); c.stroke(); }
      // 草摺
      const k = spread / 118;
      for (let i = -2; i <= 2; i++) {
        const x = i * 34;
        this.poly(c, [x - 15, hipY - 2, x - 18 + i * 4 * k, hipY + 44, x - 21 + i * 9 * k, hipY + 88, x + i * 9 * k, hipY + 98, x + 21 + i * 9 * k, hipY + 88, x + 18 + i * 4 * k, hipY + 44, x + 15, hipY - 2, x, hipY - 5, x - 15, hipY - 2], '#322e27');
        c.strokeStyle = 'rgba(207,199,180,.32)'; c.lineWidth = 2.4;
        for (let n = 1; n < 4; n++) { const y = hipY + n * 23; c.beginPath(); c.moveTo(x - 15 + i * 2 * n, y); c.lineTo(x + 15 + i * 2 * n, y); c.stroke(); }
      }
    }
    sode(c, shx, chY, ln) { // 大袖（肩甲）
      for (const s of [-1, 1]) {
        c.save(); c.translate(s * 92 + shx, chY - 34); c.rotate(s * -0.2 + ln * 0.5); c.scale(s, 1);
        this.poly(c, [-26, -14, 8, -26, 42, -8, 52, 40, 48, 88, 14, 98, -20, 88, -30, 40, -26, -14], '#322e27');
        c.strokeStyle = 'rgba(207,199,180,.42)'; c.lineWidth = 2.6;
        for (let n = 0; n < 4; n++) { c.beginPath(); c.moveTo(-26, 10 + n * 21); c.quadraticCurveTo(12, 18 + n * 21, 48, 8 + n * 21); c.stroke(); }
        c.restore();
      }
    }
    kabuto(c) {
      // 錣（護頸）→ 缽 → 眉庇 → 前立
      this.poly(c, [-44, -8, -74, 18, -84, 50, -56, 46, -38, 34, 0, 22, 38, 34, 56, 46, 84, 50, 74, 18, 44, -8, 0, -20, -44, -8], '#2a261f');
      c.fillStyle = INK; c.beginPath(); c.ellipse(0, -8, 48, 46, 0, Math.PI, TAU); c.fill();
      this.poly(c, [-52, -10, 0, -26, 52, -10, 44, 12, 34, 14, 0, 2, -34, 14, -44, 12, -52, -10], '#3a352c');
      c.strokeStyle = 'rgba(207,199,180,.35)'; c.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 5, -53); c.quadraticCurveTo(i * 15, -38, i * 18, -14); c.stroke(); }
      const horn = () => { c.beginPath(); c.moveTo(0, -18); c.quadraticCurveTo(-52, -26, -66, -102); c.quadraticCurveTo(-34, -50, 0, -46); c.quadraticCurveTo(34, -50, 66, -102); c.quadraticCurveTo(52, -26, 0, -18); c.closePath(); };
      horn(); c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#d8d0bd'; c.fill();
    }
    palm(c, x, y, s, red, t) { // 張開的手掌
      c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round';
      const F = [[-22, -8, -9], [-13, -31, -4], [0, -37, 0], [13, -32, 4], [23, -20, 7]];
      const hand = (col, g2) => {
        c.strokeStyle = col; c.fillStyle = col;
        F.forEach(([fx, fy], i) => { c.lineWidth = (i ? 8.5 : 9.5) + g2; c.beginPath(); c.moveTo(fx * 0.4, fy * 0.25); c.quadraticCurveTo(fx * 0.95, fy * 0.6, fx * 0.9, fy); c.stroke(); });
        c.beginPath(); c.ellipse(0, 2, 15 + g2 / 2, 16 + g2 / 2, 0, 0, TAU); c.fill();
      };
      if (red) { const ga = c.globalAlpha, v = 0.75 + Math.sin(t * 0.5) * 0.25; for (const [g2, al] of [[26, 0.13], [16, 0.22], [9, 0.75]]) { c.globalAlpha = ga * al * v; hand(RED, g2); } c.globalAlpha = ga; }
      hand(INK, 4.5); hand('#b9ae98', 0);
      c.strokeStyle = 'rgba(27,25,22,.45)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-8, -4); c.quadraticCurveTo(0, 3, 9, -3); c.moveTo(-5, 11); c.quadraticCurveTo(-7, 2, 0, -8); c.stroke();
      c.restore();
    }

    // 筆刷狀的刀光
    drawArc(c, a) {
      const q = 1 - a.l / a.m, al = a.l / a.m;
      const D = {
        L: [250, 120, 700, 60, 960, 600], R: [1030, 120, 580, 60, 320, 600], I: [210, 440, 640, 600, 1080, 330], J: [1080, 370, 640, 590, 200, 370],
        H: [200, 360, 640, 590, 1080, 370], K: [1080, 360, 640, 590, 200, 370], U: [1010, 620, 940, 70, 270, 150], V: [270, 620, 340, 70, 1010, 150],
        O: [650, 10, 740, 300, 636, 680], S: [150, 560, 640, 730, 1130, 545], T: null, G: null, P: null, Q: null,
        p0: [1080, 230, 680, 250, 250, 560], p1: [200, 260, 640, 260, 1050, 560],
      }[a.d];
      c.save(); c.globalAlpha = al;
      const red = a.d === 'S' || a.d === 'T';
      if (!D) { // 刺擊：往外放射；抓技：往內收
        const poke = a.d === 'P' || a.d === 'Q', grab = a.d === 'G', cx = 640 + (a.d === 'P' ? -120 : a.d === 'Q' ? 120 : 0);
        c.lineCap = 'round';
        for (let i = 0; i < 14; i++) {
          const an = (i * TAU) / 14 + 0.3, r0 = grab ? 90 + al * 330 : 70 + q * (poke ? 200 : 260), r1 = r0 + (poke ? 80 : 130);
          c.beginPath(); c.moveTo(cx + Math.cos(an) * r0, 420 + Math.sin(an) * r0 * 0.8); c.lineTo(cx + Math.cos(an) * r1, 420 + Math.sin(an) * r1 * 0.8);
          c.strokeStyle = poke ? INK : RED; c.lineWidth = (poke ? 5 : 7) * al; c.stroke();
        }
        c.restore(); return;
      }
      const w = (a.who === 'p' ? 46 : 66) * (1 - q * 0.5), [x0, y0, cx, cy, x1, y1] = D;
      const nx = -(y1 - y0), ny = x1 - x0, n = Math.hypot(nx, ny), ox = (nx / n) * w, oy = (ny / n) * w;
      const crescent = (k, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx + ox * k, cy + oy * k, x1, y1); c.quadraticCurveTo(cx - ox * k, cy - oy * k, x0, y0); c.fill(); };
      crescent(1.7, red ? 'rgba(195,32,28,.8)' : 'rgba(27,25,22,.72)');
      crescent(0.75, a.who === 'p' ? 'rgba(255,252,240,.95)' : 'rgba(246,242,230,.9)');
      c.restore();
    }

    drawSword(c, sim) {
      const s = this.s, k = this.skick, pr = sim.p.posture / P.player.posture;
      const x = s.x + k.x, y = s.y + k.y, a = s.a + k.a, glow = P.borrow.on ? clamp((pr - 0.15) * 1.2) : 0;
      const shake = sim.p.posture > 75 ? rnd(-2, 2) : 0;
      // 袖與手
      const bx = x + 150, by = H + 130;
      const hx = x - Math.cos(a) * 52, hy = y - Math.sin(a) * 52;
      this.poly(c, [hx - 44, hy + 12, x - 60, y + 190, bx - 250, by, bx, by + 40, bx + 190, by, x + 180, y + 120, hx + 38, hy - 10, hx, hy - 26, hx - 44, hy + 12], '#26231d');
      c.strokeStyle = 'rgba(207,199,180,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(hx - 40, hy + 14); c.quadraticCurveTo(hx, hy + 40, hx + 38, hy - 4); c.stroke();
      this.blade(c, x + shake, y + shake, a, 560 * s.len, 17, glow, GOLD);
      c.fillStyle = '#b9ae98'; c.strokeStyle = INK; c.lineWidth = 4;
      for (const o of [14, 58]) { c.beginPath(); c.ellipse(x - Math.cos(a) * o, y - Math.sin(a) * o, 25, 21, a, 0, TAU); c.stroke(); c.fill(); }
    }

    drawFx(c) {
      for (const r of this.rings) {
        const q = 1 - r.l / r.m, R = r.r * (1 - Math.pow(1 - q, 3));
        c.globalAlpha = 1 - q; c.beginPath(); c.arc(r.x, r.y, R, 0, TAU);
        if (r.fill) { c.fillStyle = r.c; c.fill(); } else { c.lineWidth = 16 * (1 - q) + 1; c.strokeStyle = r.c; c.stroke(); }
      }
      c.lineCap = 'round';
      for (const p of this.parts) {
        c.globalAlpha = clamp((p.l / p.m) * 1.6);
        if (p.k === 'spark') {
          const dx = p.vx * 2.4, dy = p.vy * 2.4;
          c.strokeStyle = 'rgba(27,25,22,.6)'; c.lineWidth = p.w + 2.5; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - dx, p.y - dy); c.stroke();
          c.strokeStyle = p.c; c.lineWidth = p.w; c.stroke();
        } else if (p.k === 'ink') { c.fillStyle = INK; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.7, Math.atan2(p.vy, p.vx), 0, TAU); c.fill(); }
        else if (p.k === 'snow') { if (p.y > H) continue; c.globalAlpha = 0.95; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(27,25,22,.3)'; c.lineWidth = 1; c.beginPath(); c.arc(p.x + Math.sin(p.l * 0.05) * 9, p.y, p.r, 0, TAU); c.fill(); c.stroke(); }
        else { c.globalAlpha = 0.22; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 7, p.y - 46); c.stroke(); }
      }
      c.globalAlpha = 1;
      for (const t of this.texts) {
        const q = t.m - t.l, s = q < 5 ? lerp(1.7, 1, q / 5) : 1;
        c.globalAlpha = clamp(t.l / 12); this.label(c, t.s, t.x, t.y - q * 0.4, t.size * s, t.c, true); c.globalAlpha = 1;
      }
    }

    drawDeathblow(c) {
      const q = 78 - this.slash;
      if (q > 18 && q < 46) { // 反白的一刀
        c.fillStyle = '#12100e'; c.fillRect(0, 0, W, H);
        const g2 = clamp((q - 18) / 5);
        c.save(); c.translate(640, 360); c.rotate(-0.42); c.fillStyle = '#fff';
        const L = 900 * g2, w = 26 * (1 - (q - 18) / 34);
        c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(0, -w, L, 0); c.quadraticCurveTo(0, w, -L, 0); c.fill(); c.restore();
        c.globalAlpha = clamp((q - 22) / 6); this.label(c, '斬', 640, 360, 250, '#fff'); c.globalAlpha = 1;
      }
    }

    label(c, s, x, y, size, color, outline, align = 'center') {
      c.font = `bold ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
      if (outline) { c.lineJoin = 'round'; c.lineWidth = Math.max(4, size * 0.13); c.strokeStyle = color === INK ? 'rgba(240,235,222,.9)' : 'rgba(27,25,22,.85)'; c.strokeText(s, x, y); }
      c.fillStyle = color; c.fillText(s, x, y);
    }

    bar(c, x, y, w, h, v, ghost, col) {
      c.fillStyle = 'rgba(27,25,22,.82)'; c.fillRect(x - 3, y - 3, w + 6, h + 6);
      c.fillStyle = '#847c6a'; c.fillRect(x, y, w * clamp(ghost), h);
      c.fillStyle = col; c.fillRect(x, y, w * clamp(v), h);
    }
    // 體幹條從中央往兩側長
    postureBar(c, y, w, h, v, hot) {
      const full = v > 0.8, pulse = full ? Math.sin(this.t * 0.35) * 0.5 + 0.5 : 0;
      c.fillStyle = 'rgba(27,25,22,.82)'; c.fillRect(640 - w / 2 - 3, y - 3, w + 6, h + 6);
      const ww = w * clamp(v);
      c.fillStyle = hot; c.globalAlpha = 0.55 + 0.45 * v; c.fillRect(640 - ww / 2, y, ww, h); c.globalAlpha = 1;
      if (full) { c.fillStyle = `rgba(255,255,255,${pulse * 0.65})`; c.fillRect(640 - ww / 2, y, ww, h); }
      c.fillStyle = STEEL; c.fillRect(638, y - 6, 4, h + 12);
    }

    drawHud(c, sim, ui) {
      const p = sim.p, e = sim.e;
      // 敵人：體幹在上方中央、血量在左上
      this.postureBar(c, 24, 520, 11, e.posture / e.maxPosture, '#f0c766');
      this.bar(c, 44, 48, 270, 9, e.hp / e.maxHp, this.ghostE, '#e9e2d0');
      this.label(c, sim.def.name, 44, 26, 24, INK, true, 'left');
      for (let i = 0; i < sim.def.phases.length; i++) {
        c.beginPath(); c.arc((sim.def.name.length > 2 ? 170 : 120) + i * 26, 25, 8, 0, TAU); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
        if (i >= e.phase) { c.fillStyle = GOLD; c.fill(); }
      }
      const fm = sim.foeMul();
      if (sim.phase().borrow && P.borrow.on) this.label(c, `勢 ×${fm.toFixed(1)}`, 918, 30, 22 + (fm - 1) * 11, fm > 1.05 ? GOLD : '#cfc7b4', true, 'left');
      // 自己：體幹在下方中央、血量在左下
      this.bar(c, 44, 676, 300, 13, p.hp / P.player.hp, this.ghostHp, '#e9e2d0');
      this.label(c, '體力', 44, 652, 22, INK, true, 'left');
      this.postureBar(c, 684, 460, 13, p.posture / P.player.posture, GOLD);
      const m = sim.borrowMul();
      if (P.borrow.on) this.label(c, `勢 ×${m.toFixed(1)}`, 640, 658, 22 + (m - 1) * 11, m > 1.05 ? GOLD : '#cfc7b4', true);

      if (ui.hint) {
        c.fillStyle = 'rgba(27,25,22,.86)'; c.fillRect(350, 556, 580, 62);
        this.label(c, ui.hint, 640, 588, 32, '#fff');
      }
    }

    overlay(alpha) { const c = this.c; c.fillStyle = `rgba(221,213,195,${alpha})`; c.fillRect(0, 0, W, H); }
  }

  Renderer.KITS = KITS;
  g.Renderer = Renderer;
  g.UI = { INK, PAPER, RED, GOLD, W, H };
})(window);
