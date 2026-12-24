// 戰鬥規則。不碰畫面與聲音，只吐出事件（events），所以能用 Node 直接測試。
(function (g) {
  const P = g.PARAMS;
  const lerp = (a, b, t) => a + (b - a) * t;
  const KIND = { T: 'thrust', S: 'sweep', G: 'grab' };
  const kindOf = (hit) => KIND[hit.d] || 'slash';

  class Sim {
    constructor(opt = {}) {
      this.rng = opt.rng || Math.random;
      this.foe = opt.foe || 'ronin';
      this.def = P.enemies[this.foe];
      this.learned = opt.learned || {}; // 成功應對過的招式，重來時保留
      this.reset();
    }

    reset() {
      this.frame = 0;
      this.events = [];
      this.over = null; // 'win' | 'dead'
      this.cause = null;
      this.stats = { parry: 0, guard: 0, hurt: 0, mikiri: 0, jumped: 0, evade: 0, damage: 0, borrowSum: 0, best: 1 };
      this.p = {
        hp: P.player.hp, posture: 0, st: 'idle', t: 0, held: false,
        parryAge: 999, window: 0, lastPress: -999, spam: 0,
        sincePosture: 999, buf: null, bufT: 0, guardBuf: 0, side: 0, dodge: 1, followUp: 0, struck: false,
      };
      this.e = { phase: 0, st: 'intro', t: 0, move: null, moveId: null, hi: 0, blocks: 0, limit: 3, sincePosture: 999, last: null, dur: 0 };
      this.loadPhase(0);
      this.lessonI = 0;
      this.e.wait = 40;
    }

    loadPhase(i) {
      const ph = this.def.phases[i];
      Object.assign(this.e, { phase: i, hp: ph.hp, maxHp: ph.hp, posture: 0, maxPosture: ph.posture });
      this.newLimit();
    }

    emit(type, data) { this.events.push(Object.assign({ type }, data)); }
    phase() { return this.def.phases[this.e.phase]; }
    range([a, b]) { return Math.floor(lerp(a, b + 1, this.rng())); }
    newLimit() { this.e.blocks = 0; this.e.limit = this.range(this.phase().blocks); }
    borrowMul() { return P.borrow.on ? 1 + P.borrow.k * (this.p.posture / P.player.posture) : 1; }
    // 敵人借勢：放大玩家防禦與彈刀時增加的體幹
    foeMul() { const k = this.phase().borrow; return k && P.borrow.on ? 1 + k * (this.e.posture / this.e.maxPosture) : 1; }
    hit() { return this.e.st === 'move' ? this.e.move.hits[this.e.hi] : null; }
    hitKind() { const h = this.hit(); return h && kindOf(h); }
    stance() { return (g.STANCES[this.foe] || {})[this.e.moveId]; }
    stanceFrames() { const s = this.e.hi === 0 && this.stance(); return s ? Math.round(s.pre * P.feel.windup) : 0; } // 出招前的專屬架勢
    windup() { return this.stanceFrames() + Math.round(this.hit().w * P.feel.windup); } // 起手到命中的格數，含架勢
    framesToImpact() { const h = this.hit(); return h && !h.feint ? this.windup() - this.e.t : Infinity; } // 虛招永遠不會命中
    lessonKind() { const k = this.hitKind(); return k && !this.learned[k] ? k : null; }

    // input: { held, guard, attack, jump, step, dodgeL, dodgeR }，held 以外只在按下的那一格為 true
    step(input) {
      this.events = [];
      if (this.over) return this.events;
      this.frame++;
      this.updatePlayer(input);
      this.updateEnemy();
      this.regen();
      return this.events;
    }

    setP(st) { this.p.st = st; this.p.t = 0; }
    setE(st, dur) { this.e.st = st; this.e.t = 0; this.e.dur = dur || 0; }

    canGuard() {
      const p = this.p, a = P.player.attack;
      switch (p.st) {
        case 'idle': case 'guard': return true;
        case 'attack': return p.t < a.cancelEarly || p.t >= a.cancelLate;
        case 'hurt': return p.t >= P.player.hurtGuardFrom;
        case 'deflected': return p.t >= P.player.deflectedGuardFrom;
        default: return false;
      }
    }
    canAct() {
      const p = this.p;
      return p.st === 'idle' || p.st === 'guard' || (p.st === 'attack' && p.t >= P.player.attack.chain);
    }

    updatePlayer(input) {
      const p = this.p, C = P.player;
      p.t++; p.parryAge++;
      p.held = !!input.held;
      for (const k of ['attack', 'jump', 'step', 'dodgeL', 'dodgeR']) if (input[k]) { p.buf = k; p.bufT = 10; }
      if (input.guard) p.guardBuf = 10;

      if (p.st === 'deathblow') return;

      // 處決優先
      if (p.buf === 'attack' && this.e.st === 'broken' && !['hurt', 'broken'].includes(p.st)) {
        p.buf = null;
        this.setP('deathblow');
        this.setE('dying', 78);
        this.emit('deathblow', { last: this.e.phase === this.def.phases.length - 1 });
        return;
      }

      // 防禦：按下的瞬間開始計算彈刀判定
      if (p.guardBuf > 0 && this.canGuard()) {
        p.guardBuf = 0;
        p.spam = this.frame - p.lastPress < C.parrySpamGap ? Math.min(p.spam + 1, C.parryWindow.length - 1) : 0;
        p.lastPress = this.frame;
        p.window = C.parryWindow[p.spam];
        p.parryAge = 0;
        this.setP('guard');
        this.emit('raise');
      } else if (p.held && p.st !== 'guard' && this.canGuard() && !p.buf && p.st !== 'attack') {
        this.setP('guard'); // 一直按著：只有普通防禦
      }
      if (p.guardBuf > 0) p.guardBuf--;

      // 跳起後的踏擊
      if (p.st === 'jump' && p.followUp > 0) {
        p.followUp--;
        if (p.buf === 'attack') {
          p.buf = null; p.followUp = 0;
          this.setP('stomp');
          this.emit('stomp');
          this.hurtEnemyPosture(P.enemy.stompPosture);
          if (this.e.st !== 'broken') this.setE('recover', 58);
          return;
        }
      }

      if (p.buf && this.canAct()) {
        const act = p.buf; p.buf = null;
        if (act === 'attack') { p.side ^= 1; p.struck = false; this.setP('attack'); this.emit('swing', { side: p.side }); }
        if (act === 'jump') { p.followUp = 0; this.setP('jump'); this.emit('jump'); }
        if (act === 'step') { this.setP('step'); this.emit('step'); }
        if (act === 'dodgeL' || act === 'dodgeR') { p.dodge = act === 'dodgeL' ? -1 : 1; this.setP('dodge'); this.emit('dodge'); }
      } else if (p.buf && --p.bufT <= 0) p.buf = null;

      const end = { attack: C.attack.total, hurt: C.hurtTime, deflected: C.deflectedTime, jump: C.jump.total, step: C.step.total, dodge: C.dodge.total, broken: C.brokenTime, stomp: 26 }[p.st];
      if (p.st === 'attack' && !p.struck && p.t >= C.attack.hit) { p.struck = true; this.playerStrike(); }
      if (end && p.t >= end) {
        if (p.st === 'broken') p.posture = 0;
        this.setP(p.held ? 'guard' : 'idle');
      }
      if (p.st === 'guard' && !p.held && p.parryAge >= p.window) this.setP('idle');
    }

    playerStrike() {
      const e = this.e, p = this.p, a = P.player.attack;
      if (['intro', 'dying', 'phase', 'broken'].includes(e.st)) return;
      if (e.st === 'idle') {
        e.blocks++;
        if (e.blocks >= e.limit) { // 敵人彈開，輪到他攻
          this.newLimit();
          p.posture = Math.min(99, p.posture + P.player.deflectedPosture * this.foeMul());
          p.sincePosture = 0;
          this.setP('deflected');
          this.emit('deflect');
          // 有 mixUp 的敵人不一定用固定反擊，否則玩家一直搶攻就永遠看不到其他招式
          const mix = this.def.mixUp && this.rng() < this.def.mixUp;
          this.startMove(mix ? this.chooseMove() : 'counter');
        } else {
          e.wait = Math.max(e.wait, 16);
          e.guardT = 16;
          this.emit('block', { side: p.side });
          this.hurtEnemyPosture(a.blocked);
        }
        return;
      }
      e.hp = Math.max(0, e.hp - (e.st === 'move' ? a.armorHp : a.hp)); // 搶在他出招時砍：傷害減半
      this.emit('hit', { side: p.side, armor: e.st === 'move' });
      this.hurtEnemyPosture(a.posture);
      if (e.hp <= 0 && e.st !== 'broken') this.breakEnemy();
    }

    hurtEnemyPosture(v) {
      const e = this.e;
      e.posture = Math.min(e.maxPosture, e.posture + v);
      e.sincePosture = 0;
      if (e.posture >= e.maxPosture && e.st !== 'broken') this.breakEnemy();
    }
    breakEnemy() {
      this.e.posture = this.e.maxPosture;
      this.setE('broken', P.enemy.brokenTime);
      this.emit('enemyBreak');
    }

    startMove(id) {
      const e = this.e;
      e.moveId = id; e.last = id; e.move = this.def.moves[id]; e.hi = 0;
      this.setE('move');
      this.emit('windup', { hit: e.move.hits[0], kind: kindOf(e.move.hits[0]), first: true, stance: this.stance() });
    }

    chooseMove() {
      const L = this.learned, e = this.e;
      if (this.def.lessons.some((k) => !L[k]) && e.phase === 0) {
        for (let n = 0; n < this.def.lessonOrder.length; n++) {
          const id = this.def.lessonOrder[this.lessonI++ % this.def.lessonOrder.length];
          const k = kindOf(this.def.moves[id].hits[0]);
          if (k === 'slash' || !L[k]) return id;
        }
      }
      const pool = Object.keys(this.def.moves).filter((id) => this.def.moves[id].p.includes(e.phase) && id !== e.last);
      let r = this.rng() * pool.reduce((s, id) => s + this.def.moves[id].weight, 0);
      for (const id of pool) if ((r -= this.def.moves[id].weight) < 0) return id;
      return pool[0];
    }

    updateEnemy() {
      const e = this.e;
      e.t++;
      if (e.guardT > 0) e.guardT--;
      switch (e.st) {
        case 'intro': if (e.t >= 50) this.toIdle(); break;
        case 'idle': if (--e.wait <= 0) this.startMove(this.chooseMove()); break;
        case 'move': this.updateMove(); break;
        case 'recover': if (e.t >= e.dur) this.toIdle(); break;
        case 'broken':
          if (e.t >= e.dur) {
            e.posture = e.maxPosture * P.enemy.brokenRecoverTo;
            e.hp = Math.max(e.hp, e.maxHp * 0.15);
            this.emit('enemyRecover');
            this.toIdle();
          }
          break;
        case 'dying':
          if (e.t >= e.dur) {
            if (e.phase + 1 >= this.def.phases.length) { this.over = 'win'; this.emit('win'); break; }
            this.loadPhase(e.phase + 1);
            this.p.hp = Math.min(P.player.hp, this.p.hp + P.player.deathblowHeal);
            this.p.posture = 0;
            this.setP('idle');
            this.setE('phase', 80);
            this.emit('phase');
          }
          break;
        case 'phase': if (e.t >= e.dur) this.toIdle(); break;
      }
    }
    toIdle() { this.setE('idle'); this.e.wait = this.range(this.phase().wait); }

    updateMove() {
      const e = this.e, h = this.hit(), p = this.p, C = P.player, w = this.windup();
      if (h.feint) {
        if (e.t >= w) { this.emit('feint', { fooled: p.parryAge < 26 }); this.nextHit(); }
        return;
      }
      if (kindOf(h) !== 'slash' && e.t === Math.max(1, w - 50)) this.emit('danger', { kind: kindOf(h) }); // 架勢擺完才亮「危」
      // 快刀的起手比閃光還短，就在起手第一格閃：真的一刀一定會閃
      if (P.feel.glint && e.t === Math.max(1, w - P.feel.glintLead)) this.emit('glint', { kind: kindOf(h) });
      if (e.t === w - 6) this.emit('enemySwing', { hit: h });
      if (e.t < w) return;

      const kind = kindOf(h), late = e.t - w;
      let result = null;
      if (kind === 'thrust') {
        if (p.st === 'step' && p.t <= C.step.window) result = 'mikiri';
      } else if (kind === 'sweep') {
        if (p.st === 'stomp' || (p.st === 'jump' && p.t >= C.jump.safeFrom && p.t <= C.jump.safeTo)) result = 'jumped';
      } else if (kind === 'grab') {
        if (p.st === 'dodge' && p.t <= C.dodge.window) result = 'evade';
      } else if (p.st === 'guard') {
        if (p.parryAge < p.window) result = 'parry';
        else if (p.held) result = 'guard';
      }
      // 還沒架刀的話，等幾格讓「稍微按晚」也能成功
      if (!result && late < C.parryLate && !['hurt', 'broken'].includes(p.st)) return;
      this.resolve(result || 'hurt', h, kind);
    }

    resolve(result, h, kind) {
      const e = this.e, p = this.p, C = P.player;
      const lastHit = e.hi === e.move.hits.length - 1;
      let opening = h.r || 0;
      if (result === 'parry') {
        const mul = this.borrowMul();
        this.stats.parry++;
        this.stats.borrowSum += mul;
        this.stats.best = Math.max(this.stats.best, mul);
        this.learned.slash = true;
        if (h.d === 'P' || h.d === 'Q') this.learned.poke = true;
        if (e.hi && e.move.hits[e.hi - 1].feint) this.learned.feint = true;
        p.posture = Math.min(C.posture - 1, p.posture + C.parrySelfPosture * this.foeMul());
        p.sincePosture = 0;
        p.lastPress = -999; p.spam = 0;
        this.emit('parry', { mul, hit: h });
        if (lastHit) opening += P.enemy.parriedOpening;
        this.hurtEnemyPosture(P.enemy.parryPosture * mul);
      } else if (result === 'guard') {
        this.stats.guard++;
        p.posture += h.gp * this.foeMul(); p.sincePosture = 0;
        this.emit('guard', { hit: h });
        if (p.posture >= C.posture) {
          p.posture = C.posture;
          this.setP('broken');
          this.emit('playerBreak');
        }
      } else if (result === 'mikiri') {
        this.learned.thrust = true; this.stats.mikiri++;
        this.emit('mikiri');
        opening = 72;
        this.hurtEnemyPosture(P.enemy.mikiriPosture);
        this.setP('idle');
      } else if (result === 'evade') {
        this.learned.grab = true; this.stats.evade++;
        this.emit('evade', { dir: p.dodge });
        opening = P.enemy.evadeOpening;
        this.hurtEnemyPosture(P.enemy.evadePosture);
        this.setP('idle');
      } else if (result === 'jumped') {
        this.learned.sweep = true; this.stats.jumped++;
        if (p.st === 'jump') { p.t = Math.min(p.t, C.jump.total - C.jump.followUp); p.followUp = C.jump.followUp; }
        this.emit('jumped');
      } else {
        this.stats.hurt++;
        const dmg = Math.min(p.hp, Math.round(h.hp * C.damageMul));
        p.hp -= dmg; this.stats.damage += dmg;
        const wasBroken = p.st === 'broken';
        if (!wasBroken) {
          p.posture = Math.min(C.posture - 1, p.posture + C.hurtPosture);
          p.sincePosture = 0;
          this.setP('hurt');
        }
        p.buf = null;
        this.emit('hurt', { hit: h, kind });
        if (p.hp <= 0) {
          this.cause = wasBroken ? 'broken' : kind;
          this.killer = this.stance();
          this.over = 'dead';
          this.emit('dead');
          return;
        }
      }
      if (e.st !== 'move') return; // 體幹已崩
      if (lastHit) this.setE('recover', opening);
      else this.nextHit();
    }

    nextHit() {
      const e = this.e;
      e.hi++; e.t = 0;
      const n = e.move.hits[e.hi];
      this.emit('windup', { hit: n, kind: kindOf(n), first: false });
    }

    regen() {
      const p = this.p, e = this.e, C = P.player;
      p.sincePosture++; e.sincePosture++;
      if (p.sincePosture > C.regenDelay && ['idle', 'guard'].includes(p.st)) {
        const rate = p.st === 'guard' ? C.regenGuard : C.regenIdle;
        p.posture = Math.max(0, p.posture - (rate / 60) * lerp(0.5, 1, p.hp / C.hp));
      }
      if (e.sincePosture > P.enemy.regenDelay && !['broken', 'dying', 'phase'].includes(e.st)) {
        e.posture = Math.max(0, e.posture - (P.enemy.regen / 60) * lerp(P.enemy.regenLowHp, 1, e.hp / e.maxHp));
      }
    }
  }

  g.Sim = Sim;
})(typeof window === 'undefined' ? globalThis : window);
