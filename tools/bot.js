// 測試用機器人：acc=應對成功率 attack=會進攻 greedy=起手時搶刀 turtle=只按住防禦
const { Sim } = globalThis;
function rng(seed) { // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const learned = () => ({ slash: true, thrust: true, sweep: true, grab: true });

function play(seed, skill, foe, max = 60 * 240) {
  const r = rng(seed), s = new Sim({ rng: r, learned: learned(), foe });
  let key = '', lead = 0, act = null, hold = 0;
  while (!s.over && s.frame < max) {
    const inp = {};
    const h = s.hit(), n = s.framesToImpact() - 1;
    if (h) {
      const k = s.e.moveId + s.e.hi + '/' + (s.frame - s.e.t);
      if (k !== key) {
        key = k;
        const good = r() < skill.acc;
        const kind = s.hitKind();
        act = kind === 'slash' ? 'guard' : { thrust: 'step', sweep: 'jump', grab: 'dodgeL' }[kind];
        lead = good ? 5 : act === 'guard' ? (r() < 0.6 ? 14 : -20) : -20;
      }
      if (skill.greedy && n > 24 && s.frame % 6 === 0) inp.attack = true;
      if (n === lead) { inp[act] = true; if (act === 'guard') hold = lead + 2; }
    } else if (s.p.followUp > 0) inp.attack = true;
    else if (skill.attack && s.frame % 12 === 0) inp.attack = true;
    if (skill.turtle) { inp.attack = s.e.st === 'broken'; hold = 1; if (act === 'guard') inp.guard = false; }
    if (hold > 0) { inp.held = true; hold--; }
    s.step(inp);
  }
  return s;
}
function rate(skill, foe, n = 200) {
  let win = 0, t = 0;
  for (let i = 1; i <= n; i++) { const s = play(i * 977, skill, foe); if (s.over === 'win') { win++; t += s.frame / 60; } }
  return { win: win / n, sec: win ? t / win : null };
}

module.exports = { rng, learned, play, rate };
