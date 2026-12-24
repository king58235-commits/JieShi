// 用假畫布跑過每一招的畫面程式，確認不會當掉、姿勢數值不會壞掉
const test = require('node:test');
const assert = require('node:assert');
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => ((t[k] = v), true) });
const canvas = () => ({ width: 0, height: 0, getContext: () => ctx });
globalThis.window = globalThis;
globalThis.document = { createElement: canvas };
for (const f of ['params', 'stances', 'sim', 'render']) require(`../src/${f}.js`);
const { Sim, Renderer, STANCES, PARAMS: P } = globalThis;

test('每個敵人、每個階段、每一招都能從頭畫到尾', () => {
  const R = new Renderer(canvas());
  for (const foe of P.foes) {
    P.enemies[foe].phases.forEach((_, ph) => {
      for (const [id, m] of Object.entries(P.enemies[foe].moves)) {
        if (!m.p.includes(ph) && id !== 'counter') continue;
        for (const parry of [true, false]) {
          const s = new Sim({ foe, learned: {} });
          R.reset(foe);
          for (let i = 1; i <= ph; i++) { s.loadPhase(i); R.onEvent({ type: 'phase' }, s); }
          s.toIdle(); s.startMove(id);
          for (let i = 0; i < 700 && s.e.st !== 'idle' && !s.over; i++) {
            s.p.hp = 100;
            const n = s.framesToImpact() - 1;
            s.step(parry ? { held: n <= 5, guard: n === 5 } : {}).forEach((e) => R.onEvent(e, s));
            R.tickFx(); R.tick(s); R.draw(s, { playing: true, hint: '' });
            for (const [k, v] of Object.entries(R.e)) assert.ok(Number.isFinite(v), `${foe}.${id} 的 ${k} 變成 ${v}`);
          }
        }
      }
    });
  }
});

// 櫻井 #223：動作軌跡對不上就會崩。架勢的最後姿勢必須在第一刀的出發位置
const tip = (p, len, two) => {
  const a = two ? p.a2 : p.a, l = (two ? p.len2 : p.len) * len;
  return { x: (two ? p.gx : p.hx) + Math.cos(a) * l, y: (two ? p.gy : p.hy) + Math.sin(a) * l };
};
const START = {
  L: (t) => t.x < -100 && t.y < 0, R: (t) => t.x > 100 && t.y < 0, O: (t) => t.y < -300,
  U: (t) => t.x > 100 && t.y > 150, V: (t) => t.x < -100 && t.y > 150,
  H: (t) => t.x < -200 && Math.abs(t.y) < 130, K: (t) => t.x > 200 && Math.abs(t.y) < 130,
  S: (t) => t.x < -200 && t.y > 60, I: (t, p) => p.hx < 0 && p.len < 0.5,
  P: (t, p) => p.hx > 100, Q: (t, p) => p.hx < -100, T: (t, p) => p.hx > 100, G: (t, p) => p.g === 1 && p.gx < -150,
};
test('架勢的最後姿勢，就是第一刀的出發位置', () => {
  for (const foe of P.foes) for (const [id, st] of Object.entries(STANCES[foe])) {
    const m = P.enemies[foe].moves[id], d = m.hits[0].d;
    for (const ph of m.p) {
      const kit = foe === 'kensei' && ph === 2 ? Renderer.KITS.dual : Renderer.KITS[foe];
      const k = (kit.dual && st.dual) || st.k, p = Object.assign({}, kit.pose.idle, k.at(-1));
      const main = tip(p, kit.len), left = tip(p, kit.len, true), label = `${foe}.${id}（${d}）第 ${ph + 1} 階段`;
      if (d === 'X') assert.ok(main.y < -50 && left.y < -50, label);
      else assert.ok(START[d](kit.dual && 'LV'.includes(d) ? left : main, p), label + JSON.stringify(main));
    }
  }
});

test('連段的下一刀，從上一刀停下的那一側出發', () => {
  const from = { L: 'l', V: 'l', H: 'l', I: 'l', S: 'l', R: 'r', U: 'r', K: 'r', J: 'r', T: 'r' };
  const to = { L: 'r', V: 'r', H: 'r', I: 'r', R: 'l', U: 'l', K: 'l', J: 'l' };
  for (const foe of P.foes) for (const [id, m] of Object.entries(P.enemies[foe].moves)) {
    if (m.p.includes(2)) continue; // 雙刀各走各的
    for (let i = 1; i < m.hits.length; i++) {
      const a = m.hits[i - 1], b = m.hits[i], end = a.feint ? from[a.d] : to[a.d];
      if (end && from[b.d]) assert.equal(from[b.d], end, `${foe}.${id} 第 ${i} → ${i + 1} 刀`);
    }
  }
});
