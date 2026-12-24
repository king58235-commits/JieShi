// 執行：node --test
const test = require('node:test');
const assert = require('node:assert');
require('../src/params.js');
require('../src/stances.js');
require('../src/sim.js');
const { Sim, PARAMS: P, STANCES } = globalThis;

const { rng, learned, rate } = require('../tools/bot.js');

// 把敵人直接放進某個招式
function setup(moveId, foe = 'ronin') {
  const s = new Sim({ rng: rng(1), learned: learned(), foe });
  s.toIdle(); s.startMove(moveId);
  return s;
}
// act(剩餘格數) 回傳輸入；跑到第一擊有結果為止
function until(s, act, types) {
  for (let i = 0; i < 400; i++) {
    const ev = s.step(act(s.framesToImpact() - 1, s) || {});
    const hit = ev.find((x) => types.includes(x.type));
    if (hit) return hit;
  }
  return null;
}
const RESULT = ['parry', 'guard', 'mikiri', 'jumped', 'evade', 'hurt'];

test('判定內按下防禦是彈刀，太早是普通防禦', () => {
  for (let lead = 0; lead < 30; lead++) {
    const s = setup('kesa');
    const r = until(s, (n) => ({ held: n <= lead, guard: n === lead }), RESULT);
    assert.equal(r.type, lead < P.player.parryWindow[0] ? 'parry' : 'guard', `提前 ${lead} 格`);
  }
});

test('稍微按晚仍算彈刀，再晚就受傷', () => {
  for (const [late, want] of [[2, 'parry'], [6, 'hurt']]) {
    const s = setup('kesa');
    const at = s.windup() + late;
    const r = until(s, () => ({ held: s.e.t + 1 >= at, guard: s.e.t + 1 === at }), RESULT);
    assert.equal(r.type, want);
  }
});

test('連打會縮短判定', () => {
  const s = setup('kesa');
  const r = until(s, (n) => ({ held: n <= 9, guard: n === 25 || n === 17 || n === 9 }), RESULT);
  assert.equal(r.type, 'guard');
});

test('危險攻擊擋不住，各有解法', () => {
  const guard = (n) => ({ held: n <= 5, guard: n === 5 });
  assert.equal(until(setup('thrust'), guard, RESULT).type, 'hurt');
  assert.equal(until(setup('sweep'), guard, RESULT).type, 'hurt');
  assert.equal(until(setup('thrust'), (n) => ({ step: n === 6 }), RESULT).type, 'mikiri');
  assert.equal(until(setup('sweep'), (n) => ({ jump: n === 10 }), RESULT).type, 'jumped');
  assert.equal(until(setup('thrust'), (n) => ({ jump: n === 10 }), RESULT).type, 'hurt');
  assert.equal(until(setup('sweep'), (n) => ({ step: n === 6 }), RESULT).type, 'hurt');
});

test('抓技只能側閃，側閃也只對抓技有效', () => {
  const at = (key, n0) => (n) => ({ held: key === 'guard' && n <= n0, [key]: n === n0 });
  for (const key of ['dodgeL', 'dodgeR']) assert.equal(until(setup('grab', 'spear'), at(key, 8), RESULT).type, 'evade');
  for (const key of ['guard', 'jump', 'step']) assert.equal(until(setup('grab', 'spear'), at(key, 8), RESULT).type, 'hurt');
  for (const id of ['poke', 'thrust', 'sweep']) assert.equal(until(setup(id, 'spear'), at('dodgeL', 8), RESULT).type, 'hurt');
  assert.equal(until(setup('poke', 'spear'), at('guard', 5), RESULT).type, 'parry');
});

test('招式表只引用存在的招式，方向都有定義', () => {
  for (const def of Object.values(P.enemies)) {
    for (const id of def.lessonOrder) assert.ok(def.moves[id], id);
    for (const [id, m] of Object.entries(def.moves)) {
      assert.ok(m.hits.at(-1).r > 0 && !m.hits.at(-1).feint, id);
      for (const h of m.hits) assert.match(h.d, /^[LROIJPQXTSGHKUV]$/, id);
    }
    for (const k of def.lessons) assert.ok(def.lessonOrder.some((id) => ({ T: 'thrust', S: 'sweep', G: 'grab' }[def.moves[id].hits[0].d] || 'slash') === k), k);
  }
});

test('借勢：體幹越高，彈刀傷害越高；彈刀本身不會讓自己失衡', () => {
  const dmg = (posture) => {
    const s = setup('kesa');
    s.p.posture = posture; s.p.sincePosture = -999;
    until(s, (n) => ({ held: n <= 4, guard: n === 4 }), ['parry']);
    assert.notEqual(s.p.st, 'broken');
    return s.e.posture;
  };
  assert.equal(dmg(0), P.enemy.parryPosture);
  assert.ok(dmg(50) > dmg(0));
  assert.ok(dmg(99) > dmg(50));
});

test('普通防禦到體幹滿會失衡', () => {
  const s = setup('kesa');
  s.p.posture = 90; s.p.sincePosture = -999;
  assert.ok(until(s, () => ({ held: true }), ['playerBreak']));
  assert.equal(s.p.st, 'broken');
});

// ── 用機器人打完整場，確認流程走得通、難度方向正確 ──
test('每一招都有專屬架勢，同階段內說明不重複，且看得到整套動作', () => {
  for (const foe of P.foes) {
    const def = P.enemies[foe];
    for (const id of Object.keys(STANCES[foe])) assert.ok(def.moves[id], `多餘的架勢 ${foe}.${id}`);
    def.phases.forEach((_, ph) => {
      const ids = Object.keys(def.moves).filter((id) => def.moves[id].p.includes(ph));
      for (const id of ids) {
        const s = setup(id, foe), st = STANCES[foe][id];
        assert.ok(st && st.name && st.tell && st.k.length, `${foe}.${id}`);
        assert.ok(s.windup() >= 60, `${foe}.${id} 第一刀只有 ${s.windup()} 格`); // 至少一秒
      }
      assert.equal(new Set(ids.map((id) => STANCES[foe][id].tell)).size, ids.length);
      assert.equal(new Set(ids.map((id) => JSON.stringify(STANCES[foe][id].k.at(-1)) + STANCES[foe][id].turns)).size, ids.length);
    });
  }
});

test('虛招不會命中，也不會閃光', () => {
  const s = setup('fakeO', 'kensei'), seen = [];
  while (s.e.hi === 0) seen.push(...s.step({}).map((e) => e.type));
  assert.ok(seen.includes('feint'));
  for (const t of ['hurt', 'glint', 'enemySwing']) assert.ok(!seen.includes(t), t);
  assert.equal(until(s, (n) => ({ held: n <= 5, guard: n === 5 }), RESULT).type, 'parry');
  assert.ok(s.learned.feint);
});

test('每一刀真的攻擊都會先閃光，而且來得及反應', () => {
  for (const foe of P.foes) for (const [id, m] of Object.entries(P.enemies[foe].moves)) {
    const s = setup(id, foe);
    let since = -1, real = m.hits.filter((h) => !h.feint).length, n = 0;
    for (let i = 0; i < 900 && s.e.st === 'move' && !s.over; i++) {
      s.p.hp = 100; s.p.posture = 0; s.e.posture = 0;
      if (since >= 0) since++;
      for (const e of s.step({ held: s.framesToImpact() <= 6, guard: s.framesToImpact() === 6 })) {
        if (e.type === 'glint') since = 0;
        if (RESULT.includes(e.type)) { assert.ok(since >= 14, `${foe}.${id} 第 ${n + 1} 刀只提前 ${since} 格`); since = -1; n++; }
      }
    }
    assert.equal(n, real, `${foe}.${id}`);
  }
});

test('劍豪借勢：他的體幹越高，硬擋越傷；其他敵人不會', () => {
  const gain = (foe, phase, ratio) => {
    const s = new Sim({ rng: rng(1), learned: learned(), foe });
    s.loadPhase(phase); s.toIdle(); s.startMove('counter');
    s.e.posture = s.e.maxPosture * ratio; s.e.sincePosture = -999; s.p.sincePosture = -999;
    until(s, () => ({ held: true }), ['guard']);
    return s.p.posture;
  };
  assert.ok(gain('kensei', 1, 0.8) > gain('kensei', 1, 0));
  assert.equal(gain('kensei', 0, 0.8), gain('kensei', 0, 0));
  assert.equal(gain('ronin', 1, 0.8), gain('ronin', 1, 0));
});

function dangers(foe, n = 200) { // 一路搶攻時，每場平均遇到幾次危險攻擊
  const c = { thrust: 0, sweep: 0, grab: 0 }; let none = 0;
  for (let i = 1; i <= n; i++) {
    const s = new Sim({ rng: rng(i * 31), learned: learned(), foe }); let any = 0;
    while (!s.over && s.frame < 14400) {
      const n0 = s.framesToImpact() - 1, k = s.hitKind(), inp = {};
      if (k === 'slash' && n0 <= 5 && n0 >= 0) { inp.held = true; inp.guard = n0 === 5; }
      if (n0 === 6 && k !== 'slash') inp[{ thrust: 'step', sweep: 'jump', grab: 'dodgeL' }[k]] = true;
      if (s.p.followUp > 0 || (!k && s.frame % 14 === 0)) inp.attack = true;
      for (const e of s.step(inp)) if (e.type === 'windup' && e.kind !== 'slash') { c[e.kind]++; any++; }
    }
    if (!any) none++;
  }
  for (const k in c) c[k] = +(c[k] / n).toFixed(2);
  return Object.assign(c, { 整場都沒遇到: none / n });
}
test('一路搶攻也會遇到危險攻擊', () => {
  const d = Object.fromEntries(P.foes.map((f) => [f, dangers(f)]));
  console.table(d);
  assert.ok(d.spear.grab >= 0.8);
  assert.ok(d.spear['整場都沒遇到'] < 0.05);
  assert.ok(d.kensei['整場都沒遇到'] < 0.05);
});

for (const foe of P.foes) test(`${P.enemies[foe].name}：越會彈刀勝率越高；龜守和狂砍贏不了`, () => {
  const out = {};
  for (const acc of [1, 0.9, 0.8, 0.7, 0.55]) out[acc] = rate({ acc, attack: true }, foe);
  out.turtle = rate({ acc: 0, turtle: true }, foe);
  out.masher = rate({ acc: 0, attack: true }, foe);
  out['0.8 貪刀'] = rate({ acc: 0.8, attack: true, greedy: true }, foe);
  P.borrow.on = false; out['0.8 無借勢'] = rate({ acc: 0.8, attack: true }, foe); P.borrow.on = true;
  console.log(foe); console.table(out);
  assert.equal(out[1].win, 1);
  assert.ok(out[0.9].win > out[0.55].win);
  assert.ok(out.turtle.win < 0.05);
  assert.ok(out.masher.win < 0.05);
});
