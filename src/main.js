// 主迴圈、選單、停頓、調整面板。
(function (g) {
  const P = g.PARAMS, { INK, GOLD, RED } = g.UI;
  const canvas = document.getElementById('game');
  const R = new g.Renderer(canvas), I = g.Input, A = g.Sound;
  const learned = {}; // 成功應對過的招式，這次開啟期間都記得
  let foe = 0; // P.foes 的索引
  let store = null;
  try { store = g.localStorage; } catch (e) { /* 瀏覽器不給存就只在記憶體裡記 */ }
  const rec = g.Records.open(store || { getItem: () => null, setItem() { throw new Error('no storage'); } });
  let diff = rec.difficulty === null || !P.difficulties[rec.difficulty] ? 1 : rec.difficulty; // P.difficulties 的索引
  g.setDifficulty(diff);
  const D = () => P.difficulties[diff];
  let tainted = false, streak = 0, result = null; // tainted=這一戰調過手感；streak=連續敗給同一個對手
  let run = { on: false, deaths: 0, frames: 0 };  // 從第一戰連續打到最後
  const newSim = () => new g.Sim({ learned, foe: P.foes[foe] });
  let sim = newSim(), scene = 'title', sceneT = 0, stop = 0, stopMax = 1, acc = 0, last = 0;

  const STOP = { guard: 'guard', hit: 'hit', block: 'block', deflect: 'deflect', hurt: 'hurt', mikiri: 'mikiri', stomp: 'stomp', evade: 'evade', enemyBreak: 'break', playerBreak: 'break' };
  const SND = { guard: 'guard', hit: 'hit', block: 'block', deflect: 'deflect', hurt: 'hurt', swing: 'swing', enemySwing: 'enemySwing', raise: 'raise', feint: 'raise', glint: 'glint', jump: 'jump', step: 'step', dodge: 'dodge', evade: 'evade', mikiri: 'mikiri', stomp: 'stomp', enemyBreak: 'break', playerBreak: 'break', deathblow: 'deathblow', dead: 'dead', win: 'win' };

  const SEAL = 66; // 勝利後幾格蓋上評價印
  const sec = (f) => { const t = f / 60; return t < 60 ? t.toFixed(1) + ' 秒' : `${Math.floor(t / 60)} 分 ${(t % 60).toFixed(1)} 秒`; };
  const offerEasier = () => streak >= 5 && diff > 0;
  function setScene(s) { scene = s; sceneT = 0; }
  function start() {
    if (scene === 'title') { run = { on: foe === 0, deaths: 0, frames: 0 }; streak = 0; }
    if (scene === 'pause') run.frames += sim.frame;
    tainted = isCustom(); result = null;
    sim = newSim(); R.reset(P.foes[foe]); I.clear(); stop = 0; acc = 0; tip = { kind: null, until: 0 }; notice = { text: '', until: 0 };
    setScene('play');
  }

  function changeDifficulty(d) {
    const i = Math.max(0, Math.min(P.difficulties.length - 1, diff + d));
    if (i === diff) return;
    diff = i; rec.difficulty = i; g.setDifficulty(i); refreshPanel(); A.play('ui');
  }
  function toTitle() { sim = newSim(); R.reset(P.foes[foe]); I.clear(); stop = 0; setScene('title'); }
  function finish() { // 勝利：結算評價與紀錄
    if (tainted) run.on = false;
    run.frames += sim.frame;
    result = g.Records.rate(sim.stats);
    if (!tainted) result.record = rec.submitFight(D().id, P.foes[foe], result.score, sim.frame);
    if (!P.foes[foe + 1] && run.on) result.run = rec.submitRun(D().id, run.deaths, run.frames);
    streak = 0;
  }

  function pick(d) { // 標題畫面換對手
    foe = (foe + d + P.foes.length) % P.foes.length;
    sim = newSim(); R.reset(P.foes[foe]); A.play('ui');
  }

  function handle(ev) {
    R.onEvent(ev, sim);
    let s = STOP[ev.type] ? P.feel.stop[STOP[ev.type]] : 0;
    if (ev.type === 'parry') { s = P.feel.stop.parry + P.feel.stop.parryBorrow * ((ev.mul - 1) / 1.5); A.play('parry', ev.mul); }
    if (ev.type === 'phase' && sim.phase().notice) { notice = { text: sim.phase().notice, until: sim.frame + 200 }; A.play('gong'); }
    if (ev.type === 'danger') A.play('danger');
    if (ev.type === 'windup' && ev.stance) A.play(ev.stance.snd);
    if (SND[ev.type]) A.play(SND[ev.type]);
    if (ev.type === 'hurt' && ev.kind === 'grab') A.play('grabbed');
    if (s) { stop = Math.max(stop, Math.round(s * P.feel.hitstop)); stopMax = Math.max(1, stop); }
    if (ev.type === 'dead') { run.deaths++; run.frames += sim.frame; if (tainted) run.on = false; streak++; setScene('dead'); }
    if (ev.type === 'win') { finish(); setScene('win'); }
  }

  // 跑一格（1/60 秒）。input 只在測試時傳入。
  function tick(input) {
    R.tickFx(); sceneT++;
    if (scene === 'win' && sceneT === SEAL) { A.play('stomp'); R.doShake(8); }
    R.stopShake = stop > 0 ? stop / stopMax : 0;
    if (scene === 'play') {
      if (stop > 0) { stop--; return; }
      sim.step(input || I.take()).forEach(handle);
    }
    R.tick(sim);
  }

  // 教學只給文字，戰鬥永遠全速：放慢會打亂彈刀的節奏，看起來也像卡頓。
  let tip = { kind: null, until: 0 }, notice = { text: '', until: 0 };
  function hint() {
    if (scene !== 'play') return '';
    if (sim.e.st === 'broken') return `處決！按 ${I.label('attack')}`;
    if (sim.p.st === 'jump' && sim.p.followUp > 0) return `踏擊！按 ${I.label('attack')}`;
    const k = sim.lessonKind();
    if (k && k !== 'slash') tip = { kind: k, until: sim.frame + 80 }; // 出招後再留一會兒，讓人讀得完
    if (tip.kind && !learned[tip.kind] && sim.frame < tip.until) {
      return { thrust: `突刺 → ${I.label('step')} 踏步`, sweep: `下段 → ${I.label('jump')} 跳起`, grab: `抓技 → ${I.label('dodge')} 側閃` }[tip.kind];
    }
    if (sim.frame < notice.until) return notice.text;
    const h = sim.hit();
    if (h && !learned.feint && sim.e.move.hits[0].feint && sim.e.hi < 2) return P.feel.glint ? '刀沒有閃光＝虛招，等真正的一刀' : '有些起手是虛招，等刀真的落下';
    if (h && 'PQ'.includes(h.d) && !learned.poke) return `沒有紅光的刺擊 → ${I.label('guard')} 彈刀`;
    return learned.slash ? '' : `刀落下的瞬間 → ${I.label('guard')} 彈刀`; // 開場就顯示，直到成功一次
  }

  const CAUSE = {
    slash: '斬擊：刀落下的瞬間再架刀，太早只是硬擋',
    thrust: '突刺：看到「危」且刀收在身側，踏步看破',
    sweep: '下段：看到「危」且身體壓低，跳起再踏擊',
    grab: '抓技：看到「危」且空手張開，往旁邊側閃',
    broken: '失衡：體幹快滿時別硬擋，要彈刀，或趁空檔按住防禦調息',
  };

  function draw() {
    R.draw(sim, { playing: scene !== 'title' && scene !== 'win', hint: hint() });
    const c = R.c, L = (...a) => R.label(c, ...a);
    if (scene === 'title') {
      L('借', 235, 140, 190, INK, true); L('勢', 235, 335, 190, INK, true);
      L('退到懸崖邊的刀，最重', 235, 470, 25, INK, true);
      const rows = [['攻擊', 'attack', ''], ['防禦', 'guard', '抓準瞬間＝彈刀'], ['跳躍', 'jump', '對付下段'], ['踏步', 'step', '對付突刺'], ['側閃', 'dodge', '對付抓技']];
      rows.forEach(([t, k, d], i) => {
        const y = 106 + i * 78;
        L(t, 945, y, 32, INK, true, 'left'); L(I.label(k), 1030, y, 28, INK, true, 'left');
        if (d) L(d, 1030, y + 32, 20, INK, true, 'left');
      });
      const f = rec.fight(D().id, P.foes[foe]), all = rec.run(D().id), W = '#efe8d8', dim = '#b9ae98';
      c.fillStyle = 'rgba(27,25,22,.88)'; c.fillRect(0, 520, 1280, 200);
      L(`◀　第${'一二三四五'[foe]}戰　${sim.def.name}　▶`, 420, 556, 32, W);
      L(f ? `最佳　${g.Records.rankOf(f.score)} ${f.score} 分　　最快　${sec(f.frames)}` : '尚無紀錄', 420, 600, 23, f ? GOLD : dim);
      L(`▲　難度：${D().name}　▼`, 900, 556, 32, W);
      L(D().desc, 900, 600, 21, dim);
      L(all ? `三戰連破　敗 ${all.deaths} 次　${sec(all.frames)}` : '三戰連破　尚未達成', 900, 634, 21, all ? GOLD : dim);
      if (isCustom()) L('已調整手感，不列入紀錄', 420, 634, 21, dim);
      if (Math.floor(sceneT / 32) % 2 === 0) L('按攻擊鍵開始', 640, 668, 28, W);
      L('A／D 換對手　W／S 換難度　T 調整手感　M 靜音　Esc 暫停', 640, 702, 18, dim);
    } else if (scene === 'dead') {
      const a = Math.min(1, sceneT / 20);
      c.fillStyle = `rgba(18,16,14,${a * 0.82})`; c.fillRect(0, 0, 1280, 720);
      c.globalAlpha = a; L('敗', 640, 230, 200, '#efe8d8');
      if (sim.killer) L(`敗於「${sim.killer.name}」　${sim.killer.tell}`, 640, 380, 30, '#efe8d8');
      L(CAUSE[sim.cause] || '', 640, 428, 24, '#b9ae98');
      L(`按攻擊鍵再戰　　${D().name}　第 ${run.deaths} 敗`, 640, 510, 28, '#efe8d8');
      if (offerEasier()) L(`想先把招式看熟？按 S 換成「${P.difficulties[diff - 1].name}」再戰`, 640, 566, 24, GOLD);
      L('Q 回標題', 640, 640, 20, '#b9ae98'); c.globalAlpha = 1;
    } else if (scene === 'win' && sceneT > 30 && result) {
      const a = Math.min(1, (sceneT - 30) / 30), q = result, rc = q.record, x = 640;
      c.globalAlpha = a; R.overlay(0.62); L('勝', 460, 170, 210, INK, true);
      // 評價印
      if (sceneT >= SEAL) {
        const k = 1 + Math.max(0, SEAL + 7 - sceneT) * 0.13;
        c.save(); c.translate(800, 170); c.rotate(-0.05); c.scale(k, k);
        c.fillStyle = INK; c.fillRect(-72, -112, 144, 224); c.fillStyle = GOLD; c.fillRect(-64, -104, 128, 208);
        L(q.rank[0], 0, -48, 92, INK); L(q.rank[1], 0, 52, 92, INK); c.restore();
      }
      L(`${q.score} 分`, x, 338, 52, INK, true);
      if (q.next) L(`離${q.next.name}還差 ${q.next.need} 分`, x, 384, 22, INK, true);
      const rows = [['應對', q.parts.answer, 50, `成功 ${Math.round(q.answer * 100)}%`], ['護身', q.parts.safe, 30, `受傷 ${sim.stats.damage}`], ['借勢', q.parts.borrow, 20, `平均 ×${q.avg.toFixed(2)}`]];
      rows.forEach(([t, v, max, d], i) => {
        const y = 432 + i * 40;
        L(t, 370, y, 26, INK, true, 'left'); c.fillStyle = 'rgba(27,25,22,.82)'; c.fillRect(440, y - 8, 306, 16); c.fillStyle = GOLD; c.fillRect(443, y - 5, 300 * (v / max), 10);
        L(`${v}／${max}`, 766, y, 24, INK, true, 'left'); L(d, 868, y, 22, INK, true, 'left');
      });
      const fresh = rc && !rc.first ? [rc.newScore && '最高分', rc.newTime && '最快'].filter(Boolean).join('、') : '';
      L(`${D().name}　用時 ${sec(sim.frame)}${fresh ? `　　新紀錄：${fresh}！` : ''}`, x, 560, 26, INK, true);
      if (!rc) L('調整過手感，不列入紀錄', x, 594, 20, INK, true);
      else if (!rc.saved) L('瀏覽器不允許儲存，關掉頁面後紀錄會消失', x, 594, 20, INK, true);
      if (q.run) L(`三戰連破！　敗 ${run.deaths} 次　共 ${sec(run.frames)}${q.run.better ? '　　最佳連戰' : ''}`, x, 626, 26, INK, true);
      L(P.foes[foe + 1] ? `按攻擊鍵，下一戰：${P.enemies[P.foes[foe + 1]].name}　　R 再打一次　　Q 回標題` : '按攻擊鍵回到標題　　R 再打一次', x, 676, 24, INK, true); c.globalAlpha = 1;
    } else if (scene === 'pause') {
      const x = panel.hidden ? 640 : 400; // 讓開右邊的面板
      R.overlay(0.6); L('暫停', x, 300, 110, INK, true);
      L('Esc 繼續　　R 重新開始　　T 調整手感　　Q 回標題', x, 420, 26, INK, true);
      L(`難度：${D().name}${tainted ? '（調整過手感，不列入紀錄）' : ''}`, x, 470, 22, INK, true);
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    I.pollPad();
    let dt = Math.min(100, now - last); last = now;
    if (scene !== 'pause') {
      acc += (dt / 1000) * 60;
      while (acc >= 1) { acc--; tick(); }
      if (scene === 'play') A.pulse(now, sim.e.phase, sim.p.posture / P.player.posture);
    }
    draw();
  }

  // 選單操作；回傳 true 表示這次按鍵已用掉
  function any(act) {
    A.init();
    if (scene === 'play') return false;
    if (scene === 'pause') return true;
    const wait = scene === 'title' ? 0 : scene === 'dead' ? 18 : 60; // 短暫鎖定，避免連打誤觸
    if (scene === 'title' && (act === 'dodgeL' || act === 'dodgeR')) pick(act === 'dodgeL' ? -1 : 1);
    if (act === 'attack' && sceneT >= wait) {
      A.play('ui');
      if (scene !== 'win') start();
      else if (P.foes[foe + 1]) { foe++; start(); }
      else { pick(1); setScene('title'); }
    }
    return true;
  }
  function key(code) {
    if (code === 'KeyT') { togglePanel(); return true; }
    if (code === 'KeyM') { A.toggle(); return true; }
    if (code === 'Escape' || code === 'KeyP') {
      if (scene === 'play') setScene('pause'); else if (scene === 'pause') { I.clear(); setScene('play'); }
      return true;
    }
    if (scene === 'title' && ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(code)) { A.init(); changeDifficulty(code === 'KeyW' || code === 'ArrowUp' ? 1 : -1); return true; }
    if (scene === 'dead' && (code === 'KeyS' || code === 'ArrowDown') && offerEasier() && sceneT > 18) { changeDifficulty(-1); streak = 0; start(); return true; }
    if (code === 'KeyR' && (scene === 'pause' || (scene === 'win' && sceneT > 60))) { if (scene === 'win') run.on = false; start(); return true; }
    if (code === 'KeyQ' && (scene === 'pause' || scene === 'dead' || (scene === 'win' && sceneT > 60))) { toTitle(); return true; }
    return false;
  }
  addEventListener('blur', () => { if (scene === 'play') setScene('pause'); });

  // ── 調整面板：改了立刻生效 ──
  const panel = document.getElementById('panel');
  const allPhases = Object.values(P.enemies).flatMap((d) => d.phases), baseHp = allPhases.map((x) => x.posture);
  const BASE = { k: P.borrow.k, parry: P.enemy.parryPosture };
  const FIELDS = [
    ['反應時間（起手長度倍率）', 0.8, 1.6, 0.05, () => P.feel.windup, (v) => { P.feel.windup = v; }],
    ['彈刀判定（格，60 格＝1 秒）', 4, 24, 1, () => P.player.parryWindow[0], (v) => { P.player.parryWindow = D().parry.map((b) => Math.max(2, Math.round((b * v) / D().parry[0]))); }],
    ['借勢倍率（0＝關閉，純隻狼規則）', 0, 4, 0.1, () => (P.borrow.on ? P.borrow.k : 0), (v) => { P.borrow.k = v; P.borrow.on = v > 0; }],
    ['彈刀打出的基本體幹', 2, 24, 1, () => P.enemy.parryPosture, (v) => { P.enemy.parryPosture = v; }],
    ['敵人體幹上限（下一階段或重來後生效）', 0.3, 2, 0.1, () => allPhases[0].posture / baseHp[0], (v) => allPhases.forEach((x, i) => { x.posture = baseHp[i] * v; })],
    ['停頓力道', 0, 2.5, 0.1, () => P.feel.hitstop, (v) => { P.feel.hitstop = v; }],
    ['畫面震動', 0, 2, 0.1, () => P.feel.shake, (v) => { P.feel.shake = v; }],
    ['出刀前閃光（0 關／1 開）', 0, 1, 1, () => (P.feel.glint ? 1 : 0), (v) => { P.feel.glint = v > 0; }],
  ];
  // 停頓與震動只影響演出，不算調整難度
  function isCustom() {
    return P.feel.windup !== D().windup || P.player.parryWindow[0] !== D().parry[0] || P.feel.glint !== D().glint
      || !P.borrow.on || P.borrow.k !== BASE.k || P.enemy.parryPosture !== BASE.parry || allPhases.some((x, i) => x.posture !== baseHp[i]);
  }
  const refresh = [];
  function refreshPanel() { refresh.forEach((f) => f()); }
  for (const [name, min, max, step, get, set] of FIELDS) {
    const row = document.createElement('label'), val = document.createElement('b'), inp = document.createElement('input');
    row.textContent = name; Object.assign(inp, { type: 'range', min, max, step, value: get() });
    const show = () => { val.textContent = String(Math.round(get() * 100) / 100); }; show();
    inp.addEventListener('input', () => { set(+inp.value); show(); if (isCustom()) tainted = true; });
    refresh.push(() => { inp.value = get(); show(); });
    row.append(val, inp); panel.append(row);
  }
  function togglePanel() {
    panel.hidden = !panel.hidden;
    if (!panel.hidden && scene === 'play') setScene('pause');
    if (panel.hidden && document.activeElement) document.activeElement.blur();
  }

  I.attach(canvas, any, key);
  g.__game = { tick, draw, start, setScene, get sim() { return sim; }, get scene() { return scene; }, get run() { return run; }, get result() { return result; }, get diff() { return diff; }, R, learned, rec }; // 測試用
  requestAnimationFrame(loop);
})(window);
