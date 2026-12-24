const test = require('node:test');
const assert = require('node:assert');
for (const f of ['params', 'stances', 'sim', 'records']) require(`../src/${f}.js`);
const { PARAMS: P, Records, setDifficulty } = globalThis;
const { play, rate } = require('../tools/bot.js');
const mem = (init) => { const m = { ...init }; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }; };

test('正傳就是原本的手感', () => {
  const before = JSON.stringify([P.player.parryWindow, P.feel.windup, P.feel.glint, P.player.damageMul]);
  setDifficulty(1);
  assert.equal(JSON.stringify([P.player.parryWindow, P.feel.windup, P.feel.glint, P.player.damageMul]), before);
});

test('難度順序正確：見習最寬容、修羅最嚴', () => {
  const out = {};
  P.difficulties.forEach((d, i) => { setDifficulty(i); out[d.name] = {}; for (const f of P.foes) out[d.name][f] = rate({ acc: 0.7, attack: true }, f, 150).win; });
  setDifficulty(1); console.log('應對成功率 70% 的勝率'); console.table(out);
  for (const f of P.foes) { assert.ok(out['見習'][f] > out['正傳'][f]); assert.ok(out['正傳'][f] > out['修羅'][f]); }
});

test('評價：越會應對分數越高，完美應對拿得到皆傳', () => {
  setDifficulty(1);
  const out = {}, mean = {};
  for (const acc of [1, 0.95, 0.9, 0.8, 0.7, 0.55]) {
    out[acc] = {};
    for (const foe of P.foes) {
      const c = {}, v = [];
      for (let i = 1; i <= 150; i++) { const s = play(i * 613, { acc, attack: true }, foe); if (s.over !== 'win') continue; const q = Records.rate(s.stats); v.push(q.score); c[q.rank] = (c[q.rank] || 0) + 1; }
      out[acc][foe] = Math.round(v.reduce((a, b) => a + b, 0) / v.length) + ' ' + Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => k + Math.round((n / v.length) * 100) + '%').join(' ');
      mean[acc + foe] = v.reduce((a, b) => a + b, 0) / v.length;
    }
  }
  console.table(out);
  for (const foe of P.foes) { assert.ok(mean['1' + foe] >= 90, foe); assert.ok(mean['1' + foe] > mean['0.8' + foe] && mean['0.8' + foe] > mean['0.55' + foe]); }
});

test('紀錄：分數與時間各留最好的，不同難度分開', () => {
  const st = mem(), r = Records.open(st);
  assert.equal(r.fight('normal', 'ronin'), null);
  assert.deepEqual(r.submitFight('normal', 'ronin', 80, 3000), { newScore: true, newTime: true, first: true, saved: true });
  const b = r.submitFight('normal', 'ronin', 70, 2500);
  assert.equal(b.newScore, false); assert.equal(b.newTime, true);
  assert.deepEqual(Records.open(st).fight('normal', 'ronin'), { score: 80, frames: 2500 });
  assert.equal(r.fight('hard', 'ronin'), null);
  r.submitRun('normal', 3, 9000);
  assert.equal(r.submitRun('normal', 4, 100).better, false);
  assert.equal(r.submitRun('normal', 3, 8000).better, true);
});

test('紀錄檔壞掉或不能儲存時照常能玩', () => {
  for (const bad of ['{壞掉', '[]', '3', 'null', '{"fights":5}']) assert.equal(Records.open(mem({ 'jieshi.records.v1': bad })).fight('normal', 'ronin'), null);
  const r = Records.open({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } });
  assert.equal(r.submitFight('normal', 'ronin', 80, 3000).saved, false);
  assert.equal(r.fight('normal', 'ronin').score, 80);
});
