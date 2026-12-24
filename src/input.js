// 鍵盤、滑鼠、手把 → { held, guard, attack, jump, step, dodgeL, dodgeR }
(function (g) {
  const KEY = { KeyJ: 'attack', KeyK: 'guard', Space: 'jump', KeyW: 'jump', KeyL: 'step', KeyE: 'step', KeyA: 'dodgeL', KeyD: 'dodgeR', ArrowLeft: 'dodgeL', ArrowRight: 'dodgeR' };
  const PAD = { 5: 'attack', 2: 'attack', 4: 'guard', 6: 'guard', 0: 'jump', 1: 'step', 14: 'dodgeL', 15: 'dodgeR' };
  const MOUSE = { 0: 'attack', 2: 'guard' };
  const down = new Set(), pressed = {};
  let padPrev = {}, onAny = () => {}, onKey = () => {};

  function press(src, act) {
    if (down.has(src)) return;
    down.add(src);
    if (act) pressed[act] = true;
  }
  const guardSrc = new Set(['KeyK', 'm2', 'p4', 'p6']);

  g.Input = {
    usingPad: false,
    attach(canvas, any, key) {
      onAny = any; onKey = key;
      addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' && e.code !== 'KeyT') return;
        if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
        if (e.repeat) return;
        g.Input.usingPad = false;
        if (onKey(e.code)) return;
        if (!onAny(KEY[e.code])) press(e.code, KEY[e.code]);
      });
      addEventListener('keyup', (e) => down.delete(e.code));
      canvas.addEventListener('mousedown', (e) => {
        e.preventDefault(); g.Input.usingPad = false;
        if (document.activeElement) document.activeElement.blur();
        if (!onAny(MOUSE[e.button])) press('m' + e.button, MOUSE[e.button]);
      });
      addEventListener('mouseup', (e) => down.delete('m' + e.button));
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      addEventListener('blur', () => down.clear());
    },
    pollPad() {
      const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
      if (!pad) return;
      pad.buttons.forEach((b, i) => {
        if (b.pressed && !padPrev[i]) {
          g.Input.usingPad = true;
          if (!({ 9: 1, 8: 1, 12: 1, 13: 1 }[i] && onKey({ 9: 'Escape', 8: 'KeyQ', 12: 'ArrowUp', 13: 'ArrowDown' }[i])) && !onAny(PAD[i])) press('p' + i, PAD[i]);
        }
        if (!b.pressed && padPrev[i]) down.delete('p' + i);
        padPrev[i] = b.pressed;
      });
      // 左搖桿往左右撥＝側閃；回到中間才能再撥
      const x = pad.axes[0] || 0, dir = x < -0.6 ? 'dodgeL' : x > 0.6 ? 'dodgeR' : null;
      if (dir && !padPrev.stick) { g.Input.usingPad = true; if (!onAny(dir)) press('stick', dir); }
      if (dir) padPrev.stick = true;
      else if (Math.abs(x) < 0.35 && padPrev.stick) { padPrev.stick = false; down.delete('stick'); }
    },
    // 每個模擬格取用一次；停頓期間按的鍵會留到下一格
    take() {
      const r = { held: [...down].some((s) => guardSrc.has(s)) };
      for (const k in pressed) { r[k] = true; delete pressed[k]; }
      return r;
    },
    clear() { for (const k in pressed) delete pressed[k]; },
    label(act) {
      return (g.Input.usingPad
        ? { attack: 'RB', guard: 'LB', jump: 'A', step: 'B', dodge: '左搖桿 ←→' }
        : { attack: 'J／左鍵', guard: 'K／右鍵', jump: '空白鍵', step: 'L／E', dodge: 'A／D' })[act];
    },
  };
})(window);
