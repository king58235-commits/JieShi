// 所有可調數值。時間單位一律是「格」（60 格 = 1 秒）。
// 遊戲中按 T 可以開調整面板，即時改其中幾項。
(function (g) {
  g.PARAMS = {
    // 難度只改「有多少餘裕」，招式和節奏的順序都一樣。正傳＝基準值
    difficulties: [
      { id: 'easy', name: '見習', desc: '判定寬、傷害低，起手更長，適合先認招式', windup: 1.25, parry: [16, 12, 8, 5], damage: 0.65, glint: true },
      { id: 'normal', name: '正傳', desc: '標準：看架勢認招，抓瞬間彈刀', windup: 1.15, parry: [12, 8, 5, 3], damage: 1, glint: true },
      { id: 'hard', name: '修羅', desc: '沒有閃光、判定窄、傷害高，全靠讀招', windup: 1, parry: [9, 6, 4, 2], damage: 1.35, glint: false },
    ],
    player: {
      hp: 100,
      damageMul: 1,               // 受到的傷害倍率（由難度決定）
      posture: 100,
      parryWindow: [12, 8, 5, 3], // 彈刀判定：連打時依序變短
      parrySpamGap: 30,           // 幾格內重按算連打（彈刀成功會重置）
      parryLate: 3,               // 晚按幾格仍算彈刀
      parrySelfPosture: 6,        // 彈刀自己增加的體幹（不會因此失衡）
      hurtPosture: 8,
      hurtTime: 28,
      hurtGuardFrom: 10,          // 受傷後幾格可以重新架刀
      brokenTime: 80,
      regenDelay: 70,
      regenIdle: 8,               // 每秒
      regenGuard: 24,             // 按住防禦時每秒
      attack: { hit: 9, cancelEarly: 5, cancelLate: 13, chain: 18, total: 26, hp: 6, armorHp: 3, posture: 4, blocked: 5 },
      deflectedTime: 24,          // 被敵人彈開
      deflectedGuardFrom: 8,
      deflectedPosture: 12,
      jump: { total: 34, safeFrom: 3, safeTo: 30, followUp: 24 },
      step: { total: 28, window: 16 },
      dodge: { total: 26, window: 18 },   // 側閃，只對抓技有效
      deathblowHeal: 50,
    },
    borrow: { on: true, k: 1.5 }, // 借勢：彈刀體幹傷害 × (1 + k × 自己的體幹比例)
    enemy: {
      parryPosture: 8,
      mikiriPosture: 28,
      stompPosture: 24,
      evadePosture: 10,
      evadeOpening: 84,           // 抓空後的破綻
      regenDelay: 100,
      regen: 13,                  // 滿血時每秒
      regenLowHp: 0.15,           // 血量歸零時剩幾成恢復速度
      brokenTime: 170,
      brokenRecoverTo: 0.55,
      parriedOpening: 14,         // 最後一刀被彈開時多露出的破綻
    },
    // ── 對手 ──
    // d: L=畫面左上劈下 R=右上劈下 O=正上方 I/J=居合左右 P/Q=右／左側刺擊（可以彈）
    //    U=右下往上撩 V=左下往上撩 H=由左橫斬 K=由右橫斬 X=雙刀交叉 T=危・突刺 S=危・下段 G=危・抓技
    // w: 起手到命中, r: 收招, hp: 傷害, gp: 普通防禦時增加的體幹
    // feint: 虛招，不會真的打下來，刀也不會閃光
    // phases.borrow: 敵人也借勢，他的體幹越高，你防禦時增加的體幹越多
    // lessons: 這些都成功過一次之前，照 lessonOrder 出招
    foes: ['ronin', 'spear', 'kensei'], // 連戰順序
    enemies: {
      ronin: {
        name: '無名劍客',
        lessons: ['slash', 'thrust', 'sweep'],
        lessonOrder: ['kesa', 'kesa', 'two', 'thrust', 'sweep', 'three'],
        phases: [
          { hp: 170, posture: 210, wait: [30, 62], blocks: [2, 4] },
          { hp: 220, posture: 300, wait: [18, 44], blocks: [2, 3] },
        ],
        moves: {
          kesa:   { p: [0, 1], weight: 2, hits: [{ d: 'L', w: 38, r: 46, hp: 18, gp: 22 }] },
          two:    { p: [0, 1], weight: 3, hits: [{ d: 'H', w: 34, hp: 15, gp: 18 }, { d: 'K', w: 25, r: 48, hp: 15, gp: 20 }] },
          three:  { p: [0, 1], weight: 3, hits: [{ d: 'U', w: 34, hp: 14, gp: 17 }, { d: 'L', w: 23, hp: 14, gp: 17 }, { d: 'O', w: 40, r: 54, hp: 22, gp: 28 }] },
          thrust: { p: [0, 1], weight: 2, hits: [{ d: 'T', w: 50, r: 56, hp: 30 }] },
          sweep:  { p: [0, 1], weight: 2, hits: [{ d: 'S', w: 48, r: 52, hp: 26 }] },
          five:   { p: [1], weight: 3, hits: [{ d: 'L', w: 32, hp: 12, gp: 14 }, { d: 'R', w: 19, hp: 12, gp: 14 }, { d: 'L', w: 19, hp: 12, gp: 14 }, { d: 'R', w: 19, hp: 12, gp: 14 }, { d: 'O', w: 42, r: 58, hp: 22, gp: 28 }] },
          delay:  { p: [1], weight: 2, hits: [{ d: 'O', w: 68, r: 50, hp: 26, gp: 30 }] },
          twoT:   { p: [1], weight: 2, hits: [{ d: 'K', w: 30, hp: 14, gp: 16 }, { d: 'H', w: 22, hp: 14, gp: 16 }, { d: 'T', w: 44, r: 56, hp: 30 }] },
          twoS:   { p: [1], weight: 2, hits: [{ d: 'V', w: 30, hp: 14, gp: 16 }, { d: 'R', w: 22, hp: 14, gp: 16 }, { d: 'S', w: 44, r: 52, hp: 26 }] },
          iai:    { p: [1], weight: 2, hits: [{ d: 'I', w: 62, hp: 18, gp: 22 }, { d: 'J', w: 17, r: 60, hp: 18, gp: 22 }] },
          counter:{ p: [], weight: 0, hits: [{ d: 'R', w: 32, hp: 14, gp: 17 }, { d: 'L', w: 25, r: 46, hp: 14, gp: 18 }] }, // 彈開玩家後的反擊
        },
      },
      spear: {
        name: '無名槍兵',
        mixUp: 0.5, // 彈開玩家後，改出其他招式的機率（不設＝永遠固定反擊）
        lessons: ['slash', 'grab', 'thrust', 'sweep'],
        lessonOrder: ['poke', 'grab', 'whirl', 'thrust', 'pokes', 'sweep'],
        phases: [
          { hp: 190, posture: 230, wait: [28, 58], blocks: [2, 3] },
          { hp: 240, posture: 320, wait: [16, 40], blocks: [1, 3] },
        ],
        moves: {
          poke:   { p: [0], weight: 2, hits: [{ d: 'P', w: 36, r: 46, hp: 18, gp: 22 }] },
          pokes:  { p: [0, 1], weight: 3, hits: [{ d: 'Q', w: 34, hp: 13, gp: 15 }, { d: 'P', w: 20, hp: 13, gp: 15 }, { d: 'Q', w: 20, r: 50, hp: 15, gp: 18 }] },
          whirl:  { p: [0], weight: 3, hits: [{ d: 'L', w: 38, hp: 15, gp: 18 }, { d: 'R', w: 28, hp: 15, gp: 18 }, { d: 'L', w: 28, r: 50, hp: 15, gp: 20 }] },
          slam:   { p: [0, 1], weight: 2, hits: [{ d: 'O', w: 56, r: 54, hp: 26, gp: 34 }] },
          grab:   { p: [0, 1], weight: 2, hits: [{ d: 'G', w: 48, r: 50, hp: 34 }] },
          thrust: { p: [0, 1], weight: 2, hits: [{ d: 'T', w: 48, r: 56, hp: 32 }] },
          sweep:  { p: [0, 1], weight: 2, hits: [{ d: 'S', w: 46, r: 52, hp: 26 }] },
          storm:  { p: [1], weight: 3, hits: [{ d: 'P', w: 32, hp: 11, gp: 12 }, { d: 'Q', w: 18, hp: 11, gp: 12 }, { d: 'P', w: 18, hp: 11, gp: 12 }, { d: 'Q', w: 18, hp: 11, gp: 12 }, { d: 'O', w: 46, r: 58, hp: 24, gp: 30 }] },
          gyre:   { p: [1], weight: 3, hits: [{ d: 'L', w: 36, hp: 13, gp: 15 }, { d: 'R', w: 28, hp: 13, gp: 15 }, { d: 'L', w: 22, hp: 13, gp: 15 }, { d: 'R', w: 17, r: 56, hp: 13, gp: 18 }] }, // 越轉越快
          pokeG:  { p: [1], weight: 2, hits: [{ d: 'P', w: 32, hp: 13, gp: 15 }, { d: 'Q', w: 20, hp: 13, gp: 15 }, { d: 'G', w: 42, r: 50, hp: 34 }] },
          slamS:  { p: [1], weight: 2, hits: [{ d: 'O', w: 50, hp: 22, gp: 28 }, { d: 'S', w: 42, r: 52, hp: 26 }] },
          counter:{ p: [], weight: 0, hits: [{ d: 'P', w: 32, hp: 14, gp: 17 }, { d: 'Q', w: 20, r: 46, hp: 14, gp: 18 }] },
        },
      },
      kensei: {
        name: '劍豪',
        mixUp: 0.55,
        lessons: ['slash', 'thrust', 'sweep', 'grab'],
        lessonOrder: ['turn', 'thrust', 'iai', 'sweep', 'calm', 'grab'],
        phases: [
          { hp: 200, posture: 240, wait: [26, 54], blocks: [2, 4] },
          { hp: 230, posture: 300, wait: [18, 42], blocks: [2, 3], borrow: 1, notice: '他也會借勢：他的體幹越高，硬擋越傷' },
          { hp: 240, posture: 340, wait: [14, 34], blocks: [1, 3], borrow: 1, notice: '棄鞘，雙刀：跟上節奏，連續彈開' },
        ],
        moves: {
          // 壹・正刀：快慢刀與三種危險攻擊
          turn:   { p: [0], weight: 3, hits: [{ d: 'U', w: 34, hp: 14, gp: 16 }, { d: 'L', w: 20, hp: 14, gp: 16 }, { d: 'R', w: 36, r: 50, hp: 17, gp: 21 }] },
          calm:   { p: [0], weight: 2, hits: [{ d: 'O', w: 64, r: 50, hp: 27, gp: 32 }] },
          iai:    { p: [0, 1], weight: 2, hits: [{ d: 'I', w: 58, hp: 18, gp: 22 }, { d: 'J', w: 16, r: 58, hp: 18, gp: 22 }] },
          thrust: { p: [0, 1, 2], weight: 2, hits: [{ d: 'T', w: 46, r: 56, hp: 32 }] },
          sweep:  { p: [0, 1, 2], weight: 2, hits: [{ d: 'S', w: 46, r: 52, hp: 28 }] },
          grab:   { p: [0], weight: 2, hits: [{ d: 'G', w: 46, r: 50, hp: 34 }] },
          // 貳・借勢：加入虛招
          fakeO:  { p: [1], weight: 3, hits: [{ d: 'O', w: 32, feint: true }, { d: 'L', w: 26, r: 52, hp: 19, gp: 22 }] },
          fakeL:  { p: [1], weight: 3, hits: [{ d: 'L', w: 28, feint: true }, { d: 'L', w: 24, hp: 15, gp: 17 }, { d: 'R', w: 18, r: 52, hp: 15, gp: 17 }] },
          fakeG:  { p: [1], weight: 2, hits: [{ d: 'O', w: 32, feint: true }, { d: 'G', w: 42, r: 50, hp: 34 }] },
          chain:  { p: [1], weight: 3, hits: [{ d: 'L', w: 30, hp: 12, gp: 13 }, { d: 'R', w: 18, hp: 12, gp: 13 }, { d: 'L', w: 18, hp: 12, gp: 13 }, { d: 'O', w: 40, r: 56, hp: 22, gp: 26 }] },
          chainS: { p: [1], weight: 2, hits: [{ d: 'V', w: 30, hp: 13, gp: 15 }, { d: 'R', w: 20, hp: 13, gp: 15 }, { d: 'S', w: 42, r: 52, hp: 28 }] },
          // 參・雙刀
          rush:   { p: [2], weight: 3, hits: [{ d: 'V', w: 30, hp: 9, gp: 9 }, { d: 'U', w: 14, hp: 9, gp: 9 }, { d: 'L', w: 14, hp: 9, gp: 9 }, { d: 'R', w: 14, hp: 9, gp: 9 }, { d: 'X', w: 44, r: 60, hp: 26, gp: 30 }] },
          spiral: { p: [2], weight: 3, hits: [{ d: 'R', w: 34, hp: 11, gp: 12 }, { d: 'L', w: 28, hp: 11, gp: 12 }, { d: 'R', w: 22, hp: 11, gp: 12 }, { d: 'L', w: 17, hp: 11, gp: 12 }, { d: 'R', w: 14, r: 56, hp: 11, gp: 14 }] }, // 越來越快
          cross:  { p: [2], weight: 2, hits: [{ d: 'X', w: 52, r: 54, hp: 28, gp: 34 }] },
          fakeX:  { p: [2], weight: 2, hits: [{ d: 'X', w: 32, feint: true }, { d: 'L', w: 24, hp: 13, gp: 14 }, { d: 'R', w: 14, r: 52, hp: 13, gp: 14 }] },
          crossT: { p: [2], weight: 2, hits: [{ d: 'X', w: 46, hp: 22, gp: 26 }, { d: 'T', w: 42, r: 56, hp: 32 }] },
          fakeS:  { p: [2], weight: 2, hits: [{ d: 'X', w: 32, feint: true }, { d: 'S', w: 42, r: 52, hp: 28 }] },
          counter:{ p: [], weight: 0, hits: [{ d: 'R', w: 32, hp: 13, gp: 16 }, { d: 'L', w: 18, r: 46, hp: 13, gp: 17 }] },
        },
      },
    },
    feel: {
      windup: 1.15,    // 起手長度倍率：越大越有時間反應。只拉長起手，揮刀速度不變
      hitstop: 1,      // 整體倍率
      shake: 1,
      glint: true,     // 出刀前刀身閃光
      glintLead: 23,   // 命中前幾格閃光；看到再按大約要 15 格
      stop: { parry: 7, parryBorrow: 6, guard: 3, hit: 5, block: 3, deflect: 8, hurt: 10, mikiri: 18, stomp: 14, evade: 7, break: 26, deathblow: 34 },
    },
  };

  g.setDifficulty = (i) => {
    const P = g.PARAMS, d = P.difficulties[i];
    P.player.parryWindow = d.parry.slice(); P.player.damageMul = d.damage;
    P.feel.windup = d.windup; P.feel.glint = d.glint;
    return d;
  };
})(typeof window === 'undefined' ? globalThis : window);
