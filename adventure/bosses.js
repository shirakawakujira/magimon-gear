// ボス7体の動き。攻撃はすべて予告を見せてから出す
(function (root) {
  const { emit, shoot, near, clamp, rand, mkFoe } = root.CORE, PI = Math.PI;
  const INFO = {
    kaka: { hp: 66, w: 56, h: 88, name: 'オオカカシ', title: '力だめしの かかし大将' },
    haha: { hp: 150, w: 96, h: 92, name: 'モリノオオハハ', title: '霧の森をつつむ 黒い母' },
    tick: { hp: 165, w: 92, h: 96, name: 'ハグルマン', title: '火の山の時をきざむもの' },
    cthu: { hp: 185, w: 104, h: 104, name: 'シズミガミ', title: '沈んだ都に眠る 大いなる影' },
    hast: { hp: 185, w: 80, h: 108, name: 'ナノラヌオウ', title: '名を名のらぬ 風の王' },
    tob: { hp: 210, w: 84, h: 84, name: 'スベテノトビラ', title: 'すべての時と場所につながる門' },
    kao: { hp: 300, w: 72, h: 100, name: 'クラヤミノカオ', title: '仮面の下に 顔のないもの' },
  };
  function start(w, k, A) {
    const I = INFO[k], hp = I.hp * (w.diff < 1 ? .7 : w.diff > 1 ? 1.3 : 1);
    w.boss = { k, x: A[2] - 90, y: A[3], hp, mh: hp, t: 0, at: 0, s: 'intro', n: 0, ph: 1, dir: -1, parts: [], fl: 0, vx: 0, vy: 0, guard: 0, A, last: '', soft: 0, dead: 0, orb: k === 'tob' ? [1, 1, 1, 1, 1, 1, 1, 1] : null };
    if (k === 'tob' || k === 'kao') { w.boss.x = (A[0] + A[2]) / 2; w.boss.y = A[3] - 70; }
    if (k === 'tick') { w.boss.x = (A[0] + A[2]) / 2; w.boss.y = A[3] - 64; } if (k === 'hast') w.boss.y = A[3] - 60;
    emit(w, 'boss', { k }); parts(w, w.boss);
  }
  function parts(w, B) {
    const x = B.x, y = B.y, d = B.dir;
    B.parts = B.k === 'kaka' ? [[x - 22, y - 92, x + 22, y - 48, 1.2], [x - 24, y - 50, x + 24, y, 1]] : B.k === 'haha' ? [[x - 40, y - 66, x + 40, y, 1], [x + d * 20 - 20, y - 88, x + d * 20 + 20, y - 58, 1.6]]
      : B.k === 'tick' ? [[x - 30, y - 92, x + 30, y - 36, 1.3], [x - 36, y - 40, x + 36, y, 1]]
      : B.k === 'cthu' ? [[x - 34, y - 100, x + 34, y - 44, 1.2], [x - 40, y - 50, x + 40, y, 1]]
      : B.k === 'hast' ? [[x - 24, y - 104, x + 24, y - 20, 1]]
      : B.k === 'tob' ? [[x - 28, y - 56, x + 28, y, 1]] : [[x - 24, y - 96, x + 24, y - 4, 1]];
  }
  // 選ぶ攻撃。同じものを続けて出さない
  function pick(w, B, list) { let k; do k = list[Math.floor(rand(w) * list.length)]; while (list.length > 1 && k === B.last); B.last = k; B.s = k; B.at = 0; B.n = 0; emit(w, 'btell', { k, x: B.x, y: B.y - 60 }); }
  const rest = (B, t) => { B.s = 'rest'; B.at = 0; B.rt = t; };
  const every = (B, dt, a, gap, n) => { if (B.n < n && B.at >= a + B.n * gap) { B.n++; return true; } return false; };
  const haz = (w, h) => w.haz.push({ t: 0, ...h });
  const wave = (w, x, y, dir, v = 170) => w.bul.push({ x, y: y - 9, vx: dir * v, vy: 0, r: 8, k: 'wave', t: 0, ghost: 1, life: 2.6 });
  function step(w, dt) {
    const B = w.boss, P = w.P, A = B.A, gy = A[3], cx = (A[0] + A[2]) / 2; B.t += dt; if (B.fl > 0) B.fl -= dt;
    if (B.dead) { B.dead += dt; w.gust = 0; if (B.k !== 'tob' && B.y < gy) B.y = Math.min(gy, B.y + 40 * dt); if (B.dead > 1.9 && !w.st.rush) B.x = near(B.x, B.x < cx ? cx - 120 : cx + 120, 80 * dt); B.fk = B.dr = null; return; }   // 倒したあとは正気にもどり、まんなかをあける
    if (w.over > 0) return; B.at += dt; const hard = w.diff > 1 ? .8 : w.diff < 1 ? 1.25 : 1, fast = (B.ph > 1 ? .72 : 1) * hard;
    if (B.s === 'stun') { stunned(w, B, dt, gy); parts(w, B); return; } if (react(w, B, A, gy)) { parts(w, B); return; }
    if (B.s === 'intro') { if (B.at > 1.1) rest(B, .5); parts(w, B); return; }
    if (B.ph === 1 && B.hp < B.mh * .5) { B.ph = 2; B.soft = B.guard = B.gh = 0; B.fk = B.dr = null; emit(w, 'bphase', { k: B.k, x: B.x, y: B.y - 50 }); w.bul = []; if (B.k === 'kao') { B.s = 'change'; B.at = 0; B.inv = 2; } else rest(B, 1.2); }
    if (B.inv > 0) B.inv -= dt;
    ({ kaka, haha, tick, cthu, hast, tob, kao })[B.k](w, B, P, A, gy, cx, dt, fast); parts(w, B);
  }
  // 道中で覚えた技がきくすき。決まった場面で当てると、しばらく動けなくなる
  function stun(w, B, t, why) { B.s = 'stun'; B.at = 0; B.st = t; B.soft = 1; B.cd = B.t + 9; B.guard = B.gh = 0; B.fk = B.dr = null; B.vx = B.vy = 0; w.gust = 0; emit(w, 'bbreak', { x: B.x, y: B.y - 50 }); emit(w, 'bstun', { k: B.k, why, x: B.x, y: B.y - 50 }); return true; }
  function stunned(w, B, dt, gy) { if (B.k !== 'tob' && B.k !== 'cthu') { B.vy = Math.min(420, B.vy + 1100 * dt); if (B.y < gy) { B.y = Math.min(gy, B.y + B.vy * dt); if (B.y >= gy) emit(w, 'bslam', { x: B.x, y: gy }); } } else if (B.k === 'cthu') B.y = near(B.y, gy, 200 * dt); if (B.at > B.st) { B.soft = 0; rest(B, .6); } }
  const lake = (w, B) => w.fl.find(f => f.k === 'w' && f.x0 < B.A[0] + 8 && f.x1 > B.A[2] - 8);   // ボスの部屋の水
  const on = (r, k) => r.kind === k && r.fire >= 0 && !r.gone, touch = (B, x0, y0, x1, y1) => B.parts.some(p => x0 < p[2] && x1 > p[0] && y0 < p[3] && y1 > p[1]);
  function react(w, B, A, gy) {
    if (B.inv > 0 || B.s === 'intro' || B.s === 'change' || B.soft || B.t < (B.cd || 0)) return false; const R = w.rings;
    if (B.k === 'haha' && B.s === 'jump' && B.n === 1) { for (const t of w.thr) for (let i = 0; i <= 12; i++) { const x = t.a[0] + (t.b[0] - t.a[0]) * i / 12, y = t.a[1] + (t.b[1] - t.a[1]) * i / 12; if (touch(B, x - 4, y - 4, x + 4, y + 4)) { t.t = t.life; return stun(w, B, 2.8, 'aya'); } } }   // とんだところを、糸でからめる
    if (B.k === 'tick' && B.y < gy - 20 && B.s !== 'drop') for (const r of R) if (on(r, 'guta') && r.ny > 0 && !r.hit && r.gy && touch(B, r.x - 20, r.gy - 30, r.x + 20, r.gy)) return stun(w, B, 2.6, 'guta');   // 天井から落ちて、たたき落とす
    if (B.k === 'cthu') { const f = lake(w, B); if (f) { if (B.s === 'tide' || !B.wet) B.wet = f.to === f.hi && f.lv < f.lo - 40; else if (f.to === f.lo) { B.wet = false; if (B.s !== 'dive') return stun(w, B, 2.8, 'mina'); } } }   // 高い水をぬかれると、うちあげられる
    if (B.k === 'hast') for (const r of R) { if (on(r, 'kaze') && r.ny > 0 && r.fire < 1.2 && B.s !== 'swoop' && Math.abs(r.x - B.x) < 34) return stun(w, B, 2.2, 'kaze'); if (on(r, 'itu') && r.ny < 0 && !r.floe && r.len > 20 && B.s === 'swoop' && B.n === 1 && touch(B, r.x - 14, r.y - r.len, r.x + 14, r.y)) { r.fire = r.life; return stun(w, B, 2.8, 'itu'); } }   // 天井の風でおさえる、氷の柱にぶつける
    if (B.k === 'tob') { if (B.dr && w.P.dash) for (const d of B.dr) if (Math.hypot(w.P.x - d[0], w.P.y - 14 - d[1]) < 34) return stun(w, B, 2.6, 'kado');   // 開いた門へ、角とびで飛びこむ
      for (const h of w.haz) if (h.k === 'beam' && h.t >= h.tel && !h.rf) for (const r of R) if (on(r, 'tate') && (h.dy ? Math.abs(h.x - r.x) < 26 : Math.abs(h.y - r.y + (r.ny < 0 ? r.len / 2 : 0)) < 30)) { h.rf = 1; h.t = 99; B.cd = B.t + 1; emit(w, 'reflect', { x: r.x, y: r.y - 10 }); root.CORE.hitBoss(w, 6, 'tate', B.x, B.y - 28); break; } }   // 光を盾ではね返す
    if (B.k === 'kao' && B.s === 'blink' && B.n > 0) for (const r of R) if (on(r, 'teke') && r.ny < 0 && Math.abs(r.x - B.x) < 40) return stun(w, B, 2.6, 'teke');   // あらわれた先の、ねばねばを踏む
    return false;
  }
  const face = (B, P) => { B.dir = P.x < B.x ? -1 : 1; };

  function kaka(w, B, P, A, gy, cx, dt, fast) {   // とびはね、回転体当たり、たねまき。3つの技のおさらい
    const L = A[0] + 44, R = A[2] - 44;
    if (B.s === 'rest') { face(B, P); if (B.at > B.rt * fast) pick(w, B, ['hop', 'spin', 'seeds']); }
    else if (B.s === 'hop') { if (B.n % 2 === 0 && B.n < (B.ph > 1 ? 4 : 2) && B.at > .6 * fast) { B.n++; B.vy = -360; B.vx = (clamp(P.x, L, R) - B.x) / .8; } if (B.n % 2 === 1) { B.vy += 900 * dt; B.x = clamp(B.x + B.vx * dt, L, R); B.y += B.vy * dt; if (B.y >= gy && B.vy > 0) { B.y = gy; B.n++; B.at = 0; emit(w, 'bslam', { x: B.x, y: gy }); wave(w, B.x - 24, gy, -1, 125); wave(w, B.x + 24, gy, 1, 125); } } if (B.n >= (B.ph > 1 ? 4 : 2) && B.at > .7) rest(B, 1.2); }
    else if (B.s === 'spin') { if (B.n === 0) { if (B.at < .1) B.dir = P.x < B.x ? -1 : 1; if (B.at > 1.05 * fast) { B.n = 1; B.at = 0; emit(w, 'dash', { x: B.x, y: B.y - 30 }); } } else { B.x += B.dir * (B.ph > 1 ? 225 : 185) * dt; if (B.x < L || B.x > R) { B.x = clamp(B.x, L, R); emit(w, 'bslam', { x: B.x + B.dir * 30, y: gy }); B.s = 'dizzy'; B.at = 0; B.soft = 1; } } }
    else if (B.s === 'dizzy') { if (B.at > (B.ph > 1 ? 2.2 : 2.8)) { B.soft = 0; rest(B, .5); } }
    else if (B.s === 'seeds') { if (every(B, dt, .6, .42 * fast, B.ph > 1 ? 5 : 3)) { const v = .95, dx = P.x + (B.n - 2) * 34 - B.x; w.bul.push({ x: B.x, y: B.y - 84, vx: dx / v, vy: -190, g: 520, r: 6, k: 'spore', t: 0 }); emit(w, 'shoot', { x: B.x, y: B.y - 84 }); } if (B.at > 2.6) rest(B, 1.1); }
  }
  function haha(w, B, P, A, gy, cx, dt, fast) {   // 根、子どもたち、花粉、とびはね
    if (B.s === 'rest') { face(B, P); if (B.at > B.rt * fast) pick(w, B, B.ph > 1 ? ['root', 'spawn', 'pollen', 'jump', 'lull'] : ['root', 'pollen', 'jump', 'spawn']); }
    else if (B.s === 'root') { if (every(B, dt, .3, .38 * fast, B.ph > 1 ? 6 : 4)) haz(w, { k: 'root', x: clamp(P.x + P.vx * .25, A[0] + 12, A[2] - 12), y: gy, w: 26, h: 74, tel: .7 * fast, act: .5 }); if (B.at > (B.ph > 1 ? 3.4 : 2.7)) rest(B, 1); }
    else if (B.s === 'spawn') { if (every(B, dt, .6, .4, 2) && w.foes.filter(f => !f.ko).length < 3) { const f = mkFoe(w, B.ph > 1 && B.n === 1 ? 'moon' : 'rat', B.x + B.dir * 30, B.y - 40, { dir: B.dir }); f.vy = -200; w.foes.push(f); emit(w, 'spawn', { x: f.x, y: f.y }); } if (B.at > 1.6) rest(B, 1); }
    else if (B.s === 'pollen') { if (every(B, dt, .6, .5 * fast, B.ph > 1 ? 3 : 2)) { const a = Math.atan2(P.y - 20 - (B.y - 74), P.x - B.x); for (let i = -2; i <= 2; i++) shoot(w, B.x + B.dir * 20, B.y - 72, a + i * .26, 105, { k: 'pollen', r: 5, ghost: 1, life: 4 }); emit(w, 'shoot', { x: B.x, y: B.y - 72 }); } if (B.at > 2.2) rest(B, 1.1); }
    else if (B.s === 'jump') {
      if (B.n === 0 && B.at > .55) { B.n = 1; B.vy = -430; B.tx = clamp(P.x, A[0] + 50, A[2] - 50); B.vx = (B.tx - B.x) / .95; }
      if (B.n === 1) { B.vy += 900 * dt; B.x += B.vx * dt; B.y += B.vy * dt; if (B.y >= gy && B.vy > 0) { B.y = gy; B.n = 2; B.at = 0; emit(w, 'bslam', { x: B.x, y: gy }); wave(w, B.x - 30, gy, -1); wave(w, B.x + 30, gy, 1); } }
      if (B.n === 2 && B.at > .8) rest(B, 1.1);
    } else if (B.s === 'lull') { B.guard = 1; B.gh = B.gh || 0; if (B.at > .4) { B.hp = Math.min(B.mh * .5, B.hp + 3.2 * dt); if (Math.floor(B.at * 3) !== Math.floor((B.at - dt) * 3)) emit(w, 'bheal', { x: B.x, y: B.y - 50 }); } if (B.gh >= 3 || B.at > 4) { if (B.gh >= 3) { emit(w, 'bbreak', { x: B.x, y: B.y - 50 }); rest(B, 2.6); } else rest(B, .8); B.guard = 0; B.gh = 0; } }
  }
  function tick(w, B, P, A, gy, cx, dt, fast) {   // 歯車、蒸気、時計の針、落下
    const home = gy - 64; if (B.s !== 'drop') { B.y = near(B.y, home + Math.sin(B.t * 1.6) * 8, 120 * dt); }
    if (B.s === 'rest') { B.x = near(B.x, cx + Math.sin(B.t * .5) * 110, 60 * dt); if (B.at > B.rt * fast) pick(w, B, B.ph > 1 ? ['gears', 'vents', 'hand', 'drop', 'drop'] : ['gears', 'vents', 'drop', 'hand']); }
    else if (B.s === 'gears') { if (every(B, dt, .5, .95 * fast, B.ph > 1 ? 4 : 3)) { const L = B.n % 2 ? 1 : -1; w.bul.push({ x: L > 0 ? A[0] + 14 : A[2] - 14, y: gy - 60, vx: L * (B.ph > 1 ? 165 : 130), vy: 0, g: 700, r: 11, k: 'gear', roll: 1, t: 0, life: 7 }); emit(w, 'shoot', { x: L > 0 ? A[0] + 14 : A[2] - 14, y: gy - 60, k: 'gear' }); } if (B.at > 3.6) rest(B, .9); }
    else if (B.s === 'vents') { if (B.n === 0 && B.at > .2) { B.n = 1; const o = rand(w) * 60; for (let i = 0; i < 7; i++) if (i % 2 === 0) haz(w, { k: 'vent', x: A[0] + 24 + o + i * 64, y: gy, w: 34, h: 150, tel: 1 * fast, act: .8 }); } if (B.n === 1 && B.ph > 1 && B.at > 1.7) { B.n = 2; for (let i = 1; i < 7; i += 2) haz(w, { k: 'vent', x: A[0] + 24 + i * 64, y: gy, w: 34, h: 150, tel: .9 * fast, act: .8 }); } if (B.at > (B.ph > 1 ? 3.4 : 2.3)) rest(B, .8); }
    else if (B.s === 'hand') { if (every(B, dt, .3, .55 * fast, B.ph > 1 ? 5 : 3)) haz(w, { k: 'slam', x: clamp(P.x, A[0] + 16, A[2] - 16), y: A[1], w: 26, h: gy - A[1], tel: .75 * fast, act: .28 }); if (B.at > 3.1) rest(B, .8); }
    else if (B.s === 'drop') { if (B.n === 0) { B.y = near(B.y, gy - 150, 260 * dt); B.x = near(B.x, clamp(P.x, A[0] + 50, A[2] - 50), 210 * dt); if (B.at > 1 * fast) { B.n = 1; B.vy = 60; emit(w, 'btell', { k: 'drop2', x: B.x, y: B.y }); B.at = 0; } } else if (B.n === 1) { if (B.at > .25) { B.vy += 1300 * dt; B.y += B.vy * dt; if (B.y >= gy) { B.y = gy; B.n = 2; B.at = 0; emit(w, 'bslam', { x: B.x, y: gy }); wave(w, B.x - 30, gy, -1, 190); wave(w, B.x + 30, gy, 1, 190); } } } else { B.soft = 1; if (B.at > 2.3) { B.soft = 0; rest(B, .6); } } }
  }
  function cthu(w, B, P, A, gy, cx, dt, fast) {   // 水位、触手、あわ、大波
    const f = lake(w, B); if (B.s !== 'dive') B.y = gy + Math.sin(B.t * 1.2) * 4;
    if (B.s === 'rest') { face(B, P); if (B.at > B.rt * fast) pick(w, B, B.ph > 1 ? ['arms', 'bub', 'tide', 'dive', 'surge'] : ['arms', 'bub', 'dive', 'tide']); }
    else if (B.s === 'arms') { if (every(B, dt, .3, .6 * fast, B.ph > 1 ? 6 : 4)) { haz(w, { k: 'pillar', x: clamp(P.x, A[0] + 16, A[2] - 16), y: A[1], w: 34, h: gy - A[1], tel: .8 * fast, act: .4 }); if (B.ph > 1) haz(w, { k: 'pillar', x: A[0] + 30 + rand(w) * (A[2] - A[0] - 60), y: A[1], w: 34, h: gy - A[1], tel: .8 * fast, act: .4 }); } if (B.at > 3.8) rest(B, 1); }
    else if (B.s === 'bub') { if (every(B, dt, .5, .42 * fast, B.ph > 1 ? 7 : 5)) { const a = Math.atan2(P.y - 14 - (B.y - 70), P.x - B.x) + (rand(w) - .5) * .7; shoot(w, B.x + B.dir * 26, B.y - 70, a, 84, { k: 'bub', r: 8, home: 1.6, ghost: 1, life: 5 }); emit(w, 'shoot', { x: B.x, y: B.y - 70, k: 'bub' }); } if (B.at > 3.3) rest(B, .9); }
    else if (B.s === 'tide') { if (f && B.n === 0 && B.at > .5) { B.n = 1; f.to = f.to === f.hi ? f.lo : f.hi; emit(w, 'tide', { x: cx, y: f.lv, up: f.to === f.hi }); } if (B.at > 1.8) rest(B, .5); }
    else if (B.s === 'dive') { if (B.n === 0) { B.y += 130 * dt; if (B.y > gy + 120) { B.n = 1; B.at = 0; B.x = clamp(P.x + (P.x > cx ? -130 : 130), A[0] + 56, A[2] - 56); emit(w, 'btell', { k: 'rise', x: B.x, y: gy - 10 }); haz(w, { k: 'root', x: B.x, y: gy, w: 84, h: 90, tel: .9, act: .3, water: 1 }); } } else { if (B.at > .8) B.y = Math.max(gy, B.y - 380 * dt); if (B.at > 1.5) { face(B, P); if (B.ph > 1) for (let i = 0; i < 8; i++) shoot(w, B.x, B.y - 60, i * PI / 4, 95, { k: 'bub', r: 6, ghost: 1, life: 4 }); rest(B, 1.1); } } }
    else if (B.s === 'surge') { if (every(B, dt, .7, .8, 2)) { const d = B.x > cx ? -1 : 1; w.bul.push({ x: d > 0 ? A[0] : A[2], y: gy - 18, vx: d * 190, vy: 0, r: 17, k: 'surge', t: 0, ghost: 1, life: 3 }); emit(w, 'shoot', { x: B.x, y: gy - 20, k: 'surge' }); } if (B.at > 2.8) rest(B, 1); }
  }
  function hast(w, B, P, A, gy, cx, dt, fast) {   // 突風、羽、分身、急降下
    if (B.s !== 'swoop') B.y = near(B.y, gy - 66 + Math.sin(B.t * 1.8) * 12, 160 * dt); w.gust = near(w.gust || 0, 0, 400 * dt);
    if (B.s === 'rest') { face(B, P); B.x = near(B.x, P.x < cx ? A[2] - 90 : A[0] + 90, 95 * dt); if (B.at > B.rt * fast) pick(w, B, B.ph > 1 ? ['gale', 'feather', 'fake', 'swoop', 'hail'] : ['gale', 'feather', 'swoop', 'hail']); }
    else if (B.s === 'gale') { if (B.at > .6 && B.at < 3) { w.gust = -Math.sign(B.x - P.x || 1) * (B.ph > 1 ? 105 : 85); if (every(B, dt, .8, .45, 5)) w.bul.push({ x: B.x > cx ? A[2] - 6 : A[0] + 6, y: gy - 14 - Math.floor(rand(w) * 3) * 26, vx: B.x > cx ? -180 : 180, vy: 0, r: 5, k: 'snow', t: 0, ghost: 1, life: 4 }); } if (B.at > 3.2) rest(B, .8); }
    else if (B.s === 'feather') { if (every(B, dt, .4, .12, B.ph > 1 ? 9 : 6)) { const a = -PI / 2 + (B.n - 4) * .34; w.bul.push({ x: B.x + Math.cos(a) * 46, y: B.y - 60 + Math.sin(a) * 46, vx: 0, vy: 0, r: 5, k: 'feather', t: 0, wait: .7 + B.n * .16 * fast, aim: 230, ghost: 1, life: 5 }); } if (B.at > 3.4) rest(B, .9); }
    else if (B.s === 'swoop') { if (B.n === 0) { B.y = near(B.y, gy - 120, 200 * dt); if (B.at > .8 * fast) { B.n = 1; B.at = 0; face(B, P); B.vx = B.dir * 330; B.bx = B.x; emit(w, 'dash', { x: B.x, y: B.y - 50 }); } } else if (B.n === 1) { B.x += B.vx * dt; const u = Math.min(1, B.at / .8); B.y = gy - 120 + Math.sin(u * PI) * 118; if (B.x < A[0] + 40 || B.x > A[2] - 40 || u >= 1) { B.x = clamp(B.x, A[0] + 40, A[2] - 40); B.n = 2; B.at = 0; } } else { B.soft = 1; B.y = near(B.y, gy - 4, 300 * dt); if (B.at > (B.ph > 1 ? 1.3 : 1.9)) { B.soft = 0; rest(B, .5); } } }
    else if (B.s === 'hail') { if (every(B, dt, .4, .24 * fast, B.ph > 1 ? 11 : 8)) haz(w, { k: 'icicle', x: clamp(P.x + (rand(w) - .5) * 190, A[0] + 10, A[2] - 10), y: A[1] + 18, tel: .55, act: 3, fallable: 1 }); if (B.at > 3.2) rest(B, .8); }
    else if (B.s === 'fake') { if (B.n === 0) { B.n = 1; const q = Math.floor(rand(w) * 3), o = [q, (q + 1) % 3, (q + 2) % 3], xs = [A[0] + 80, cx, A[2] - 80]; B.fk = [xs[o[1]], xs[o[2]]]; B.x = xs[o[0]]; emit(w, 'bfake', { x: B.x, y: B.y - 50 }); } if (B.at > 1.1 && B.n === 1) { B.n = 2; for (const x of [B.x, ...B.fk]) { shoot(w, x, B.y - 50, Math.atan2(P.y - 14 - B.y + 50, P.x - x), 150, { k: 'feather', r: 5, ghost: 1 }); } emit(w, 'shoot', { x: B.x, y: B.y - 50 }); } if (B.at > 2.4) { B.fk = null; rest(B, .6); } }
  }
  function tob(w, B, P, A, gy, cx, dt, fast) {   // 8つの光の玉と門
    B.y = near(B.y, gy - 62 + Math.sin(B.t * 1.1) * 16, 90 * dt); B.x = near(B.x, B.tx ?? cx, 80 * dt);
    if (B.s === 'rest') { if (B.at > B.rt * fast) { B.tx = cx + (rand(w) - .5) * 200; pick(w, B, B.ph > 1 ? ['ringshot', 'cross', 'doors', 'rush', 'cross'] : ['ringshot', 'cross', 'doors']); } }
    else if (B.s === 'ringshot') { if (every(B, dt, .5, .55 * fast, B.ph > 1 ? 4 : 3)) { const n = 8, o = B.n * .39; for (let i = 0; i < n; i++) shoot(w, B.x, B.y - 28, i * 2 * PI / n + o, 88, { k: 'star8', r: 5, ghost: 1, life: 5, c: i }); emit(w, 'shoot', { x: B.x, y: B.y - 28 }); } if (B.at > 2.8) rest(B, 1); }
    else if (B.s === 'cross') { if (every(B, dt, .3, .8 * fast, B.ph > 1 ? 4 : 2)) { const v = B.n % 2; if (v) { for (const o of [-70, 0, 70]) haz(w, { k: 'beam', x: clamp(P.x + o, A[0] + 8, A[2] - 8), y: A[1], dy: 1, len: gy - A[1], w: 14, tel: .85 * fast, act: .35 }); } else haz(w, { k: 'beam', x: A[0], y: P.y - 12, dx: 1, len: A[2] - A[0], w: 14, tel: .85 * fast, act: .35 }); } if (B.at > (B.ph > 1 ? 4.2 : 2.6)) rest(B, 1); }
    else if (B.s === 'doors') { if (B.n === 0 && B.at > .2) { B.n = 1; B.dr = [[clamp(P.x - 100, A[0] + 24, A[2] - 24), gy - 70], [clamp(P.x + 100, A[0] + 24, A[2] - 24), gy - 70]]; emit(w, 'bdoor', { a: B.dr[0], b: B.dr[1] }); } if (B.at > 1 && B.n < 9 && B.at > 1 + (B.n - 1) * .24 * fast) { const d = B.dr[B.n % 2]; B.n++; shoot(w, d[0], d[1], Math.atan2(P.y - 14 - d[1], P.x - d[0]), 150, { k: 'star8', r: 5, ghost: 1, life: 4, c: B.n }); emit(w, 'shoot', { x: d[0], y: d[1] }); } if (B.at > 3.5) { B.dr = null; rest(B, 1.1); } }
    else if (B.s === 'rush') { if (B.n === 0 && B.at > .7) { B.n = 1; B.a0 = Math.atan2(P.y - 20 - (B.y - 28), P.x - B.x); B.vx = Math.cos(B.a0) * 330; B.vy = Math.sin(B.a0) * 330; emit(w, 'dash', { x: B.x, y: B.y - 28 }); } if (B.n >= 1) { B.x += B.vx * dt; B.y += B.vy * dt; if (B.x < A[0] + 34 || B.x > A[2] - 34) { B.vx *= -1; B.x = clamp(B.x, A[0] + 34, A[2] - 34); B.n++; } if (B.y > gy || B.y < A[1] + 66) { B.vy *= -1; B.y = clamp(B.y, A[1] + 66, gy); B.n++; emit(w, 'bslam', { x: B.x, y: B.y }); } if (B.n > 6 || B.at > 3.4) { B.tx = B.x; rest(B, 1.4); } } }
  }
  function kao(w, B, P, A, gy, cx, dt, fast) {   // これまでのボスのわざを、だましを交えて使う
    if (B.s !== 'fall') B.y = near(B.y, gy - 34 + Math.sin(B.t * 1.5) * 10, 110 * dt); w.gust = near(w.gust || 0, 0, 400 * dt);
    if (B.s === 'change') { B.x = near(B.x, cx, 160 * dt); if (B.at > 2.2) rest(B, .6); return; }
    if (B.s === 'rest') { face(B, P); B.x = near(B.x, B.tx ?? cx, 120 * dt); if (B.at > B.rt * fast) { B.tx = clamp(P.x + (rand(w) < .5 ? -130 : 130), A[0] + 50, A[2] - 50); pick(w, B, B.ph > 1 ? ['flames', 'roots', 'gears', 'arms', 'beams', 'feather', 'blink'] : ['flames', 'blink', 'roots', 'beams']); } }
    else if (B.s === 'flames') { if (every(B, dt, .7, .5 * fast, B.ph > 1 ? 4 : 3)) { const a = Math.atan2(P.y - 14 - (B.y - 60), P.x - B.x); for (const o of [-.3, 0, .3]) shoot(w, B.x, B.y - 60, a + o, B.n % 2 ? 125 : 85, { k: 'dark', r: 6, ghost: 1, life: 5 }); emit(w, 'shoot', { x: B.x, y: B.y - 60 }); } if (B.at > 2.9) rest(B, .9); }
    else if (B.s === 'blink') { if (B.n < 3 && B.at > .45 + B.n * .8 * fast) { B.n++; const ox = B.x; B.x = clamp(P.x + (B.n % 2 ? 90 : -90) * (rand(w) < .5 ? 1 : -1), A[0] + 36, A[2] - 36); emit(w, 'bfake', { x: B.x, y: B.y - 50, ox }); if (B.n === 3) haz(w, { k: 'slam', x: B.x, y: A[1], w: 70, h: gy - A[1], tel: .6 * fast, act: .3 }); else w.ev.push({ type: 'tell', x: B.x, y: B.y - 110, id: -1 }); } if (B.at > 3) rest(B, 1.3); }
    else if (B.s === 'roots') { if (every(B, dt, .3, .3 * fast, 6)) haz(w, { k: 'root', x: clamp(P.x + P.vx * .3, A[0] + 12, A[2] - 12), y: gy, w: 26, h: 74, tel: .7 * fast, act: .45 }); if (B.at > 3) rest(B, .8); }
    else if (B.s === 'gears') { if (every(B, dt, .5, .8 * fast, 4)) { const L = B.n % 2 ? 1 : -1; w.bul.push({ x: L > 0 ? A[0] + 14 : A[2] - 14, y: gy - 60, vx: L * 160, vy: 0, g: 700, r: 11, k: 'gear', roll: 1, t: 0, life: 7 }); } if (B.at > 3.4) rest(B, .8); }
    else if (B.s === 'arms') { if (every(B, dt, .3, .55 * fast, 5)) haz(w, { k: 'pillar', x: clamp(P.x, A[0] + 16, A[2] - 16), y: A[1], w: 34, h: gy - A[1], tel: .8 * fast, act: .4 }); if (B.at > 3.4) rest(B, .8); }
    else if (B.s === 'beams') { if (every(B, dt, .3, .75 * fast, B.ph > 1 ? 4 : 2)) { if (B.n % 2) for (const o of [-80, 0, 80]) haz(w, { k: 'beam', x: clamp(P.x + o, A[0] + 8, A[2] - 8), y: A[1], dy: 1, len: gy - A[1], w: 14, tel: .85 * fast, act: .35 }); else haz(w, { k: 'beam', x: A[0], y: gy - 12, dx: 1, len: A[2] - A[0], w: 16, tel: .85 * fast, act: .35 }); } if (B.at > 3.4) rest(B, .9); }
    else if (B.s === 'feather') { if (every(B, dt, .4, .12, 8)) { const a = -PI / 2 + (B.n - 4) * .34; w.bul.push({ x: B.x + Math.cos(a) * 46, y: B.y - 60 + Math.sin(a) * 46, vx: 0, vy: 0, r: 5, k: 'dark', t: 0, wait: .7 + B.n * .15, aim: 210, ghost: 1, life: 5 }); } if (B.at > 3.2) rest(B, .8); }
  }
  root.BOSS = { INFO, start, step };
})(typeof window !== 'undefined' ? window : globalThis);
