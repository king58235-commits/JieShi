// 每一招專屬的架勢：玩家靠這個認出「接下來是哪一招」。
// 原則（櫻井 #036 #049 #148 #223）：架勢就是蓄力。最後一個姿勢必須在第一刀的出發位置，
// 立刻擺到極端、撐久一點，然後一口氣揮出。中途不換位置。test/render.test.js 會檢查。
// name=招名 tell=敗北時告訴玩家怎麼認 pre=架勢長度（格，加在第一刀起手之前）
// k=依序擺出的姿勢（沒寫的欄位沿用待機姿勢，欄位意義見 render.js） dual=雙刀階段改用的姿勢
// turns=兵器轉幾圈，方向要和第一刀相同 fx=spark 拖地火星／dust 踏地 snd=架勢音效
(function (g) {
  const RAISE = [{ hx: 6, hy: -40, a: -1.55, z: 0.9 }, { hx: 4, hy: -196, a: -1.55, len: 1.1, z: 0.86, crouch: -10 }];
  const LOW_RIGHT = [{ hx: 136, hy: 130, a: 0.62, lean: 0.3, crouch: 62, x: 34 }];
  const DRAG_LEFT = [{ hx: -132, hy: 140, a: 2.5, lean: -0.28, crouch: 66, x: -34 }];
  const FACE_THRUST = [{ z: 0.78, hx: 150, hy: -60, a: 2.98, len: 1.05, crouch: 34, lean: 0.2, x: 30 }];
  const CROUCH_LEFT = [{ crouch: 140, hx: -150, hy: 104, a: 3.1, len: 1.12, lean: -0.24, x: -20 }];
  const SHEATHE = [{ hx: -30, hy: 66, a: 2.1, len: 0.8, crouch: 34 }, { hx: -78, hy: 98, a: 2.5, len: 0.3, crouch: 80, lean: -0.12, x: -10 }];
  const SPIN_LEFT = [{ hx: -112, hy: -30, a: -2.3, z: 0.93, lean: -0.1, x: -14 }];
  const DUAL_THRUST = [Object.assign({}, FACE_THRUST[0], { gx: -118, gy: 104, a2: 2.3 })];
  const DUAL_SWEEP = [{ crouch: 134, hx: -96, hy: 134, a: 3.08, lean: -0.24, x: -20, gx: -150, gy: 84, a2: 2.94, len2: 1.05 }];

  g.STANCES = {
    ronin: {
      kesa:   { name: '袈裟斬', tell: '刀扛在左肩 → 由左上劈下，一刀', pre: 24, snd: 'cloth', k: [{ hx: -96, hy: -62, a: -2.8, x: -18, lean: -0.16, crouch: 6 }] },
      two:    { name: '二連橫斬', tell: '刀在左腰外側放平 → 左右橫斬，兩刀', pre: 24, snd: 'step', k: [{ hx: -140, hy: 40, a: 3.2, z: 1, crouch: 34, lean: -0.22, x: -22 }] },
      three:  { name: '三連斬', tell: '刀垂在右後方、身體右傾 → 往上撩起，兩快一慢', pre: 26, snd: 'cloth', k: LOW_RIGHT },
      thrust: { name: '突刺', tell: '後退一大步、刀橫舉到臉旁 → 踏步看破', pre: 24, snd: 'step', k: FACE_THRUST },
      sweep:  { name: '下段掃', tell: '整個人蹲低、刀藏到左側 → 跳起', pre: 24, snd: 'cloth', k: CROUCH_LEFT },
      five:   { name: '五連斬', tell: '刀在左上方轉一圈 → 順勢劈下，四快一慢', pre: 34, snd: 'twirl', turns: 1, k: SPIN_LEFT },
      delay:  { name: '慢刀', tell: '後退、刀緩緩舉到最高 → 停很久才劈', pre: 24, snd: 'cloth', k: RAISE },
      twoT:   { name: '二連突刺', tell: '後退、刀平伸向右側 → 左右橫斬，再接突刺', pre: 28, snd: 'step', k: [{ z: 0.82, hx: 140, hy: 30, a: -0.04, len: 1.05, crouch: 26, lean: 0.16, x: 20 }] },
      twoS:   { name: '二連下段', tell: '刀尖在左側拖地、冒火星 → 往上撩起，兩刀接下段', pre: 28, snd: 'scrape', fx: 'spark', k: DRAG_LEFT },
      iai:    { name: '居合', tell: '收刀入鞘 → 拔刀橫斬，快速兩刀', pre: 24, snd: 'sheathe', k: SHEATHE },
    },
    spear: {
      poke:   { name: '單刺', tell: '站直、整支槍橫在身前往右慢慢拉 → 一刺，可以彈', pre: 22, snd: 'cloth', k: [{ hx: 150, hy: 44, a: 3.12, len: 1, crouch: 20, lean: 0.1, x: 30, z: 0.92 }] },
      pokes:  { name: '三連刺', tell: '槍換到左腰、前後抽動三下 → 連刺三下', pre: 32, snd: 'tap', k: [{ hx: -140, hy: 76, a: 0.22, len: 0.82, x: -20 }, { hx: -56, hy: 56, a: 0.3, len: 0.82, z: 1.03 }, { hx: -140, hy: 76, a: 0.22, len: 0.82, x: -20 }, { hx: -56, hy: 56, a: 0.3, len: 0.82, z: 1.03 }, { hx: -140, hy: 76, a: 0.22, len: 0.82, x: -20 }, { hx: -56, hy: 56, a: 0.3, len: 0.82, z: 1.03 }, { hx: -146, hy: 78, a: 0.24, len: 0.82, crouch: 38, lean: -0.14, x: -28, z: 0.94 }] },
      whirl:  { name: '迴旋槍', tell: '槍在左上方轉一圈 → 順勢橫掃，三下等速', pre: 32, snd: 'twirl', turns: 1, k: [{ hx: -86, hy: -16, a: -2.5, len: 0.86, z: 0.93, lean: -0.1 }] },
      slam:   { name: '劈槍', tell: '槍尾重重頓地、再高舉過頭 → 劈下', pre: 34, snd: 'stamp', fx: 'dust', k: [{ hx: 40, hy: -30, a: -1.57, len: 0.9 }, { hx: 40, hy: 92, a: -1.57, len: 0.9, crouch: 30 }, { hx: 0, hy: -176, a: -1.62, len: 0.95, crouch: -8, z: 0.95 }] },
      grab:   { name: '擒拿', tell: '槍收到背後、空手往外張開 → 側閃', pre: 24, snd: 'cloth', k: [{ hx: 140, hy: 30, a: -0.6, g: 1, gx: -204, gy: 0, hs: 1.6, z: 0.9, crouch: 34, lean: -0.12 }] },
      thrust: { name: '突刺', tell: '後退一大步、槍扛過右肩 → 踏步看破', pre: 24, snd: 'step', k: [{ z: 0.77, hx: 140, hy: -96, a: 2.88, len: 0.9, crouch: 34, lean: 0.24, x: 36 }] },
      sweep:  { name: '下段掃', tell: '蹲低、槍貼地伸向左側 → 跳起', pre: 24, snd: 'cloth', k: [{ crouch: 144, hx: -120, hy: 122, a: 3.06, lean: -0.24, x: -20 }] },
      storm:  { name: '亂刺', tell: '退後、整個人伏到最低、槍尖貼地 → 四下快刺接劈', pre: 32, snd: 'stamp', fx: 'dust', k: [{ z: 0.78, hx: 156, hy: 84, a: 2.86, len: 0.95, crouch: 146, lean: 0.3, x: 40 }] },
      gyre:   { name: '疾風迴旋', tell: '槍在左上方快轉兩圈 → 四下，越來越快', pre: 38, snd: 'twirl', turns: 2, k: [{ hx: -86, hy: -16, a: -2.5, len: 0.86, z: 0.9, lean: -0.1 }] },
      pokeG:  { name: '虛刺擒拿', tell: '單手平持長槍、左手已經張開 → 兩刺接擒拿', pre: 28, snd: 'cloth', k: [{ hx: 134, hy: 88, a: -2.85, len: 0.95, g: 1, gx: -196, gy: 64, hs: 1.6, lean: 0.06, crouch: 22, z: 0.95 }] },
      slamS:  { name: '劈掃', tell: '單膝跪下、槍高舉過頭 → 劈下接下段', pre: 30, snd: 'stamp', k: [{ hx: -8, hy: -168, a: -1.7, len: 0.95, crouch: 112, lean: -0.06 }] },
    },
    kensei: {
      // 壹
      turn:   { name: '逆袈裟', tell: '刀垂在右後方、身體右傾 → 往上撩起，快、快、慢', pre: 26, snd: 'cloth', k: LOW_RIGHT },
      calm:   { name: '靜心一刀', tell: '後退、刀緩緩舉到最高 → 停很久才劈', pre: 28, snd: 'cloth', k: RAISE },
      iai:    { name: '居合', tell: '收刀入鞘 → 拔刀橫斬，快速兩刀', pre: 24, snd: 'sheathe', k: SHEATHE },
      thrust: { name: '突刺', tell: '後退一大步、刀橫舉到臉旁 → 踏步看破', pre: 24, snd: 'step', k: FACE_THRUST, dual: DUAL_THRUST },
      sweep:  { name: '下段掃', tell: '整個人蹲低、刀藏到左側 → 跳起', pre: 24, snd: 'cloth', k: CROUCH_LEFT, dual: DUAL_SWEEP },
      grab:   { name: '擒拿', tell: '刀收到右後、空出左手張開 → 側閃', pre: 24, snd: 'cloth', k: [{ hx: 132, hy: 112, a: 0.55, g: 1, gx: -184, gy: -6, hs: 1.5, z: 0.9, crouch: 34, lean: -0.12 }] },
      // 貳：虛招都站得筆直、不蓄力
      fakeO:  { name: '虛・上段', tell: '雙手舉刀過頭、但站得筆直 → 假劈，再從左上斬', pre: 26, snd: 'cloth', k: [{ hx: 22, hy: -176, a: -1.2, crouch: -14, lean: 0.03 }] },
      fakeL:  { name: '虛・袈裟', tell: '刀扛在左肩、但站得筆直 → 假斬，再兩刀', pre: 28, snd: 'cloth', k: [{ hx: -84, hy: -66, a: -2.85, crouch: -14, lean: -0.04 }] },
      fakeG:  { name: '虛・擒拿', tell: '單手舉刀、左手離開刀柄 → 假劈，再擒拿', pre: 28, snd: 'cloth', k: [{ hx: 66, hy: -120, a: -1.4, g: 1, gx: -120, gy: 70, hs: 1.3, crouch: -12 }] },
      chain:  { name: '連環斬', tell: '刀在左上方轉一圈 → 順勢劈下，三快一慢', pre: 34, snd: 'twirl', turns: 1, k: SPIN_LEFT },
      chainS: { name: '連斬下段', tell: '刀尖在左側拖地、冒火星 → 往上撩起，兩刀接下段', pre: 28, snd: 'scrape', fx: 'spark', k: DRAG_LEFT },
      // 參
      rush:   { name: '雙刀連斬', tell: '雙刀一起拖地、冒火星 → 左右撩起，四快一重', pre: 30, snd: 'scrape', fx: 'spark', k: [{ hx: 134, hy: 142, a: 0.6, gx: -134, gy: 142, a2: 2.54, crouch: 80, len: 0.98, len2: 0.98, z: 0.95 }] },
      spiral: { name: '螺旋', tell: '雙刀舉在兩側轉圈 → 五下，越來越快', pre: 36, snd: 'twirl', turns: -2, k: [{ hx: 128, hy: -44, a: -0.9, len: 0.9, gx: -128, gy: -44, a2: -2.24, len2: 0.9, z: 0.92 }] },
      cross:  { name: '十字斬', tell: '雙刀像翅膀往兩側展開 → 一記重斬', pre: 26, snd: 'cloth', k: [{ hx: 160, hy: -72, a: -0.34, len: 1.05, gx: -160, gy: -72, a2: -2.8, len2: 1.05, z: 0.9, crouch: 16 }] },
      fakeX:  { name: '虛・十字', tell: '雙刀筆直朝天、站得筆直 → 假劈，再兩刀', pre: 26, snd: 'cloth', k: [{ hx: 74, hy: -120, a: -1.54, gx: -74, gy: -120, a2: -1.6, len2: 1, crouch: -14 }] },
      crossT: { name: '十字突刺', tell: '後退一大步、雙刀舉成 V 字 → 重斬接突刺', pre: 30, snd: 'step', k: [{ z: 0.78, hx: 122, hy: -128, a: -1.0, gx: -122, gy: -128, a2: -2.14, len2: 1, crouch: 10 }] },
      fakeS:  { name: '虛・下段', tell: '單膝跪下、雙刀在頭上交叉 → 假劈，再下段', pre: 30, snd: 'cloth', k: [{ hx: 40, hy: -104, a: -2.15, gx: -40, gy: -104, a2: -0.99, len2: 1, crouch: 110 }] },
    },
  };
})(typeof window === 'undefined' ? globalThis : window);
