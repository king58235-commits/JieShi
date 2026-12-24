// 評價與最佳紀錄。純計算，儲存媒介由外面傳入，方便測試。
(function (g) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  // 劍術流派的傳承階段
  const RANKS = [{ min: 90, name: '皆傳' }, { min: 75, name: '免許' }, { min: 55, name: '目錄' }, { min: 0, name: '切紙' }];

  // 滿分 100：應對 50（彈刀、看破、跳起、側閃的比例）、護身 30（少受傷）、借勢 20（敢在體幹高時彈刀）
  // 時間不計分，只當紀錄：不想逼人搶快而放棄讀招
  function rate(s) {
    const good = s.parry + s.mikiri + s.jumped + s.evade, all = good + s.guard + s.hurt;
    const answer = all ? (good + s.guard * 0.35) / all : 0, avg = s.parry ? s.borrowSum / s.parry : 1;
    const parts = {
      answer: Math.round(50 * clamp(answer)),
      safe: Math.round(30 * clamp(1 - s.damage / 120)),
      borrow: Math.round(20 * clamp((avg - 1) / 0.5)),
    };
    const score = parts.answer + parts.safe + parts.borrow, i = RANKS.findIndex((r) => score >= r.min);
    return { score, parts, answer, avg, rank: RANKS[i].name, next: i ? { name: RANKS[i - 1].name, need: RANKS[i - 1].min - score } : null };
  }
  const rankOf = (score) => RANKS.find((r) => score >= r.min).name;

  const KEY = 'jieshi.records.v1';
  function open(storage) {
    let d = {};
    try { d = JSON.parse(storage.getItem(KEY)) || {}; } catch (e) { d = {}; } // 壞掉或不能存就當作沒有紀錄
    if (typeof d !== 'object' || Array.isArray(d)) d = {};
    for (const k of ['fights', 'runs']) if (!d[k] || typeof d[k] !== 'object') d[k] = {};
    const save = () => { try { storage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
    return {
      get difficulty() { return Number.isInteger(d.difficulty) ? d.difficulty : null; },
      set difficulty(v) { d.difficulty = v; save(); },
      fight: (diff, foe) => d.fights[diff + '/' + foe] || null,
      run: (diff) => d.runs[diff] || null,
      // 分數與時間各自留最好的一次
      submitFight(diff, foe, score, frames) {
        const k = diff + '/' + foe, old = d.fights[k];
        const r = { newScore: !old || score > old.score, newTime: !old || frames < old.frames, first: !old };
        d.fights[k] = { score: old ? Math.max(old.score, score) : score, frames: old ? Math.min(old.frames, frames) : frames };
        r.saved = save();
        return r;
      },
      // 連戰：敗場少優先，同敗場比時間
      submitRun(diff, deaths, frames) {
        const old = d.runs[diff], better = !old || deaths < old.deaths || (deaths === old.deaths && frames < old.frames);
        if (better) d.runs[diff] = { deaths, frames };
        return { better, saved: save() };
      },
    };
  }
  g.Records = { rate, rankOf, open, RANKS };
})(typeof window === 'undefined' ? globalThis : window);
