// マギモンアドベンチャー: ルールと当たり判定 (画面には触らない)
// 1マス=16ドット。P.x は体の中心、P.y は足もと。毎秒120回 step() を呼ぶ。
// 世界 w はただのデータなので cloneWorld() で丸ごと写せる (自動検証で使う)。
(function (root) {
  const S = 16, HW = 6, HH = 28, DT = 1 / 120;
  const T = {
    run: 142, accel: 1500, airAccel: 900, stop: 1900, gravity: 900, jump: 318, fallMax: 350, cut: .45,
    coyote: .08, buffer: .1, apex: 42, throwSpeed: 430, castGap: .16, appear: .1, inv: 1.3,
  };
  // 系統ごとの陣の性質。f=床 w=壁 c=天井 / len=のび life=続く秒 sp=のびる速さ
  const SK = {
    hino: { st: 92, f: { len: 58, life: .65, sp: 420, dmg: 2 }, w: { len: 50, life: .65, sp: 420, dmg: 2 }, c: { len: 240, life: 1, sp: 420, dmg: 2 } },
    fuka: { st: 92, f: { len: 104, life: 2.6, sp: 430, dmg: 1 }, w: { len: 180, life: 2, sp: 430, dmg: 1 }, c: { len: 260, life: 2, sp: 430, dmg: 1 } },
    kuro: { st: 92, f: { len: 56, life: 7, sp: 260, dmg: 1 }, w: { len: 50, life: 7, sp: 260, dmg: 1 }, c: { len: 104, life: 7, sp: 260, dmg: 1 } },
    kaze: { st: 150, f: { len: 176, life: 3.4, sp: 520, dmg: 1 }, w: { len: 270, life: 2.4, sp: 620, dmg: 1 }, c: { len: 260, life: 1.4, sp: 620, dmg: 2 } },
    teke: { st: 92, f: { len: 12, life: 8, sp: 90, dmg: 0 }, w: { len: 14, life: 9, sp: 90, dmg: 0 }, c: { len: 260, life: 1.6, sp: 300, dmg: 1 } },
    tate: { st: 150, f: { len: 40, life: 8, sp: 400, dmg: 2 }, w: { len: 14, life: 8, sp: 200, dmg: 1 }, c: { len: 44, life: 8, sp: 300, dmg: 1 } },
    aya: { st: 240, f: { len: 24, life: 10, sp: 200, dmg: 1 }, w: { len: 24, life: 10, sp: 200, dmg: 1 }, c: { len: 24, life: 10, sp: 200, dmg: 1 } },
    guta: { st: 210, f: { len: 32, life: 6, sp: 300, dmg: 2 }, w: { len: 24, life: .8, sp: 400, dmg: 2 }, c: { len: 320, life: 4, sp: 420, dmg: 5 } },
    mina: { st: 92, f: { len: 30, life: 2.2, sp: 200, dmg: 1 }, w: { len: 26, life: 6, sp: 200, dmg: 1 }, c: { len: 60, life: 2.2, sp: 200, dmg: 0 } },
    itu: { st: 150, f: { len: 46, life: 7, sp: 300, dmg: 1 }, w: { len: 130, life: 1.3, sp: 420, dmg: 1 }, c: { len: 280, life: 1.2, sp: 480, dmg: 3 } },
    kado: { st: 260, f: { len: 20, life: .55, sp: 300, dmg: 3 }, w: { len: 20, life: .55, sp: 300, dmg: 3 }, c: { len: 20, life: .55, sp: 300, dmg: 3 } },
  };
  const FAMS = Object.keys(SK), THROW = { kado: 620 };
  // かさなると現れる姿
  const KASANE = [
    { k: 'ayame', a: 'kuro', b: 'aya' }, { k: 'kamado', a: 'hino', b: 'guta' }, { k: 'wada', a: 'fuka', b: 'mina' },
    { k: 'fubuki', a: 'kaze', b: 'itu' }, { k: 'kadomori', a: 'tate', b: 'kado' }, { k: 'kagami', a: 'teke', b: 'teke' }];
  // 敵: hw=半分の幅 hh=高さ hp=体力 fly=浮く
  const FOE = {
    rat: { hw: 9, hh: 20, hp: 2 }, zomb: { hw: 9, hh: 26, hp: 3 }, ghoul: { hw: 10, hh: 27, hp: 4 }, snake: { hw: 9, hh: 27, hp: 3 },
    migo: { hw: 11, hh: 22, hp: 3, fly: 1 }, byak: { hw: 11, hh: 20, hp: 2, fly: 1 }, moon: { hw: 11, hh: 20, hp: 4 }, hunt: { hw: 10, hh: 24, hp: 4, fly: 1, ghost: 1 },
    shan: { hw: 11, hh: 26, hp: 5 }, tcho: { hw: 9, hh: 27, hp: 4 }, gaunt: { hw: 10, hh: 24, hp: 4, fly: 1 }, hound: { hw: 14, hh: 24, hp: 999, fly: 1, ghost: 1 },
  };
  const C = c => c.charCodeAt(0), DOT = C('.'), SOL = new Uint8Array(256);
  for (const c of 'STCKNI') SOL[C(c)] = 1; for (let i = 0; i < 10; i++) SOL[48 + i] = 2;
  const near = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const over = (a, x0, y0, x1, y1) => a[0] < x1 && a[2] > x0 && a[1] < y1 && a[3] > y0;

  // ---------- 世界を作る / 写す ----------
  function createWorld(st, o = {}) {
    const party = (o.party || st.need || ['hino']).slice(0, 4);
    const w = {
      st, g: st.g, shared: true, W: st.w, H: st.h, time: 0, playT: 0, rnd: o.seed || 7, nid: 1, party, cur: 0, know: o.know ? o.know.slice() : party.slice(), form: o.form || {}, tier: o.tier || {},
      diff: o.diff ?? 1, maxHp: o.maxHp || 5, hp: 0, bond: o.bond || 0, bondRate: o.bondRate || 1, ringMax: o.ringMax || 2, gapMul: o.gapMul || 1,
      P: null, rings: [], shots: [], bul: [], haz: [], thr: [], tasks: [], ev: [], foes: [], ch: {}, fl: (st.fluids || []).map(f => ({ ...f, to: f.lv })),
      dev: (st.dev || []).map((d, i) => ({ ...d, i, ...(d.k === 'chest' ? { bit: 1 << st.dev.slice(0, i).filter(q => q.k === 'chest').length } : {}) })), shard: st.shards.map(() => 0), chest: 0, cp: 0, done: false, over: 0, kas: null, boss: null, bossOn: false, trig: {}, known: {}, lock: null,
      stats: { cast: 0, fall: 0, shard: 0, hurt: 0, ko: 0, dead: 0, kas: 0 }, bubble: 0, healCd: 0, body: [], plat: [], gust: 0, goal: st.goal || null,
    };
    w.hp = w.maxHp;
    w.P = { x: st.start[0] * S, y: st.start[1] * S, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buffer: 0, jumping: false, launch: 0, castT: 9, castDir: null, plat: 0, climb: 0, stick: 0, pull: null, water: 0, swim: 0, wind: 0, dead: 0, stepT: 0, inv: 0, hurt: 0, drop: 0, sx: st.start[0] * S, sy: st.start[1] * S, safeT: 0, climbMove: 0 };
    spawnFoes(w); solids(w);
    for (const k of o.seenJoin || []) w.known[k] = 1;
    return w;
  }
  function spawnFoes(w) { w.foes = w.st.foes.map((f, i) => mkFoe(w, f.k, f.x * S, f.y * S, { o: i, dir: f.d || -1 })); }
  function mkFoe(w, k, x, y, o = {}) { const F = FOE[k], hp = F.hp; w.rnd = lcg(w.rnd); return { id: w.nid++, k, x, y, hx: x, hy: y, vx: 0, vy: 0, hp, mh: hp, s: 0, fz: 0, bb: 0, st: 0, fl: 0, dir: -1, g: true, ko: 0, ...o, t: (rand(w) * 1.5) }; }
  const lcg = r => (r * 48271) % 2147483647, rand = w => (w.rnd = lcg(w.rnd)) / 2147483647;
  function deep(o) { if (o === null || typeof o !== 'object') return o; if (Array.isArray(o)) { const a = new Array(o.length); for (let i = 0; i < o.length; i++) a[i] = deep(o[i]); return a; } const r = {}; for (const k in o) r[k] = deep(o[k]); return r; }
  function cloneWorld(w) { const r = {}; for (const k in w) r[k] = k === 'st' || k === 'g' ? w[k] : deep(w[k]); w.shared = r.shared = true; return r; }
  function setTile(w, x, y, c) { if (w.shared) { w.g = w.g.slice(); w.shared = false; } w.g[y * w.W + x] = c; }
  const emit = (w, type, o) => { w.ev.push({ type, ...o }); };
  const later = (w, t, k, o) => w.tasks.push({ t, k, ...o });

  // ---------- 地形 ----------
  function tile(w, tx, ty) { if (tx < 0 || tx >= w.W) return 83; if (ty >= w.H) return DOT; if (ty < 0) ty = 0; return w.g[ty * w.W + tx]; }
  function solT(w, tx, ty, shot) { const c = tile(w, tx, ty), s = SOL[c]; if (!s) return false; if (s === 2) return !(w.ch['h' + (c - 48)] > 0); if (shot && c === 78) return false; return true; }
  const solid = (w, x, y, shot) => solT(w, Math.floor(x / S), Math.floor(y / S), shot);
  function tilesHit(w, x0, y0, x1, y1) {
    for (let ty = Math.floor(y0 / S); ty <= Math.floor((y1 - .01) / S); ty++) for (let tx = Math.floor(x0 / S); tx <= Math.floor((x1 - .01) / S); tx++) if (solT(w, tx, ty)) return true;
    return false;
  }
  function boxHit(w, x, y) {
    if (tilesHit(w, x - HW, y - HH, x + HW, y)) return true;
    for (const b of w.body) if (!b.skip && b.x0 < x + HW && b.x1 > x - HW && b.y0 < y - .01 && b.y1 > y - HH) return true;
    return false;
  }
  function spiked(w, x, y) { for (const [a, b] of [[-4, -3], [4, -3], [-4, -HH + 5], [4, -HH + 5]]) if (tile(w, Math.floor((x + a) / S), Math.floor((y + b) / S)) === 94) return true; return false; }
  // 動く足場、体、つるなどを毎回まとめる
  function solids(w) {
    const B = [], L = [];
    for (const r of w.rings) {
      if (r.fire < 0 || r.gone) continue; const k = r.kind;
      if (k === 'kuro' && r.ny <= 0) { const b = leafBox(r); L.push({ id: r.id, x0: b[0], x1: b[1], y: b[2], dx: 0, dy: 0 }); }
      else if (k === 'tate' && r.ny < 0) B.push({ id: r.id, x0: r.x - 14, x1: r.x + 14, y0: r.y - r.len, y1: r.y });
      else if (k === 'tate' && r.ny > 0) L.push({ id: r.id, x0: r.x - 32, x1: r.x + 32, y: r.y + r.len, dx: 0, dy: 0 });
      else if (k === 'itu' && r.ny < 0 && !r.floe) B.push({ id: r.id, x0: r.x - 16, x1: r.x + 16, y0: r.y - r.len, y1: r.y, ice: 1 });
      else if (k === 'itu' && r.floe) L.push({ id: r.id, x0: r.x - 34, x1: r.x + 34, y: r.y, dx: 0, dy: 0, ice: 1 });
      else if (k === 'guta' && (r.ny < 0 || (r.ny > 0 && r.hit))) L.push({ id: r.id, x0: r.x - 18, x1: r.x + 18, y: (r.ny < 0 ? r.y : r.gy) - 26 * Math.min(1, r.len / 26), dx: 0, dy: 0 });
      else if (k === 'mina' && r.nx) for (let i = 0; i < 3; i++) { const p = bub(r, i); if (p) L.push({ id: r.id + i / 10 + .01, x0: p[0] - 13, x1: p[0] + 13, y: p[1] - 10, dx: 0, dy: -26 }); }
      else if (k === 'teke' && r.ny < 0) L.push({ id: r.id, x0: r.x - 22, x1: r.x + 22, y: r.y - Math.min(10, r.len), dx: 0, dy: 0, bounce: 1 });
    }
    for (const t of w.thr) if (Math.abs(t.b[1] - t.a[1]) <= Math.abs(t.b[0] - t.a[0]) * 1.3) L.push({ id: t.id, x0: t.a[0], x1: t.b[0], ya: t.a[1], yb: t.b[1], y: Math.min(t.a[1], t.b[1]), slope: 1, dx: 0, dy: 0, web: 1 });
    for (const d of w.dev) {
      if (d.k === 'mover') { const p = moverPos(d, w.time), q = moverPos(d, w.time - DT); d.cx = p[0]; d.cy = p[1]; L.push({ id: 1e5 + d.i, x0: p[0] - d.w / 2, x1: p[0] + d.w / 2, y: p[1], dx: (p[0] - q[0]) / DT, dy: (p[1] - q[1]) / DT }); }
      else if (d.k === 'fall' && !(d.off > 0)) L.push({ id: 1e5 + d.i, x0: d.x - d.w / 2, x1: d.x + d.w / 2, y: d.y, dx: 0, dy: 0 });
      else if (d.k === 'box') B.push({ id: 1e5 + d.i, x0: d.x - 12, x1: d.x + 12, y0: d.y - 24, y1: d.y });
      else if (d.k === 'conv') L.push({ id: 1e5 + d.i, x0: d.x, x1: d.x + d.w, y: d.y, dx: d.v, dy: 0, belt: 1 });
    }
    for (const f of w.foes) if ((f.fz > 0 || f.bb > 0) && !f.ko) { const F = FOE[f.k]; L.push({ id: 2e5 + f.id, x0: f.x - F.hw - 3, x1: f.x + F.hw + 3, y: f.y - F.hh, dx: 0, dy: f.bb > 0 ? -14 : 0, bounce: f.bb > 0 ? 1 : 0, ice: f.fz > 0 ? 1 : 0 }); }
    if (w.kas && w.kas.k === 'ayame') for (const q of w.kas.pl) L.push({ id: 3e5 + q.i, x0: q.x - 40, x1: q.x + 40, y: q.y, dx: 0, dy: 0, web: 1 });
    w.body = B; w.plat = L;
  }
  const moverPos = (d, t) => { const n = d.path.length; if (n < 2) return d.path[0]; const u = Math.max(0, t) / d.sec + (d.ph || 0), i = Math.floor(u), f = u - i, e = f < .1 ? 0 : f > .9 ? 1 : (f - .1) / .8, s = e * e * (3 - 2 * e), a = d.path[i % n], b = d.path[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; };
  const bub = (r, i) => { const t = r.fire - i * .7; if (t < 0 || t > 4.2) return null; return [r.x + r.nx * (16 + i * 25), r.y + 18 - t * 26]; };
  function leafBox(r) { return r.nx ? [Math.min(r.x, r.x + r.nx * Math.min(r.max, r.len)), Math.max(r.x, r.x + r.nx * Math.min(r.max, r.len)), r.y] : [r.x - 25, r.x + 25, r.y - r.len]; }
  const py = (p, x) => p.slope ? p.ya + (p.yb - p.ya) * clamp((x - p.x0) / (p.x1 - p.x0 || 1), 0, 1) : p.y;

  // ---------- 陣を投げる ----------
  function aim(w, inp) { const h = (inp.r ? 1 : 0) - (inp.l ? 1 : 0); if (inp.u) return [h, -1]; if (inp.d) return [0, 1]; return [h || w.P.face, 0]; }
  const tierOf = (w, k) => w.tier[k] || 1;
  function cast(w, inp) {
    const P = w.P, k = w.party[w.cur]; if (!k || P.castT < (T.castGap + (tierOf(w, k) - 1) * .1) * w.gapMul || P.pull) return;
    if (w.kas && w.kas.k === 'kadomori') { const d = aim(w, inp), n = Math.hypot(...d); P.dash = { t: .26, x: d[0] / n, y: d[1] / n }; P.castT = 0; if (d[0]) P.face = Math.sign(d[0]); emit(w, 'dash', { x: P.x, y: P.y - 14 }); return; }
    const d = aim(w, inp), n = Math.hypot(d[0], d[1]); if (d[0]) P.face = d[0];
    P.castT = 0; P.castDir = d; w.stats.cast++; const v = THROW[k] || T.throwSpeed;
    w.shots.push({ kind: k, x: P.x, y: P.y - 17, vx: d[0] / n * v, vy: d[1] / n * v, flat: !d[1], far: 0, max: (inp.l || inp.r || k === 'kado') ? SK[k].st : 44, t: 0, dir: P.face });
    if (w.kas && w.kas.k === 'kagami') w.shots.push({ kind: k, x: w.kas.x, y: P.y - 17, vx: -d[0] / n * v, vy: d[1] / n * v, flat: !d[1], far: 0, max: SK[k].st, t: 0, dir: -P.face, twin: 1 });
    emit(w, 'throw', { x: P.x, y: P.y - 17 });
  }
  function fluidAt(w, x, y) { for (const f of w.fl) if (x > f.x0 && x < f.x1 && y > f.lv && y < f.y1 && y > f.y0) return f; return null; }
  function stepShot(w, s, dt) {
    s.t += dt; if (s.flat && s.far > s.max) { s.vy = Math.min(420, s.vy + 2600 * dt); s.vx = near(s.vx, 0, 900 * dt); }
    if (s.vx && s.flat && s.kind !== 'aya' && s.kind !== 'kado') {   // 相手に当たったら、その足もとへ落ちる
      for (const f of w.foes) { const F = FOE[f.k]; if (!f.ko && !F.fly && Math.abs(f.x - s.x) < F.hw + 3 && s.y > f.y - F.hh - 4 && s.y < f.y) { s.x = f.x; s.vx = 0; s.vy = 420; s.flat = false; } }
      for (const d of w.dev) if ((d.k === 'dummy' || (d.k === 'torch' && !d.lit && s.kind === 'hino')) && Math.abs(d.x - s.x) < 9 && s.y > d.y - 34 && s.y < d.y) { s.x = d.x; s.vx = 0; s.vy = 420; s.flat = false; }
    }
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(s.vx), Math.abs(s.vy)) * dt / 2));
    for (let i = 0; i < n; i++) {
      const dx = s.vx * dt / n, dy = s.vy * dt / n; s.far += Math.abs(dx);
      if (solid(w, s.x + dx, s.y, 1)) { land(w, s, s.x + dx, s.y, dx > 0 ? -1 : 1, 0); return true; }
      s.x += dx;
      if (solid(w, s.x, s.y + dy, 1)) { land(w, s, s.x, s.y + dy, 0, dy > 0 ? -1 : 1); return true; }
      if (s.kind === 'itu' && dy > 0) { const f = fluidAt(w, s.x, s.y + dy + 1); if (f && s.y <= f.lv + 2) { s.y = f.lv; ring(w, s, Math.round(clamp(s.x, f.x0 + 20, f.x1 - 20)), Math.round(f.lv), 0, -1, 1); return true; } }
      s.y += dy;
    }
    const A = w.bossOn && w.lock; if (A && (s.x < A[0] + 1 || s.x > A[2] - 1)) { emit(w, 'fizzle', { x: s.x, y: s.y }); return true; }   // ボスの部屋の外へは飛ばせない
    if (s.t > 1.15 || s.y > w.H * S + 20 || s.y < -260) { emit(w, 'fizzle', { x: s.x, y: s.y }); return true; }
    return false;
  }
  function land(w, s, hx, hy, nx, ny) {
    const tx = Math.floor(hx / S), ty = Math.floor(hy / S);
    let x = nx ? (nx > 0 ? (tx + 1) * S : tx * S) : s.x, y = ny ? (ny > 0 ? (ty + 1) * S : ty * S) : s.y;
    const okx = X => solid(w, X, y - ny * 2, 1) && !solid(w, X, y + ny * 2, 1), oky = Y => solid(w, x - nx * 2, Y, 1) && !solid(w, x + nx * 2, Y, 1);
    for (let i = 0; i < 12; i++) {   // 角からはみ出さないように、面の内側へ寄せる
      if (ny) { const a = okx(x - 12), b = okx(x + 12); if (a && !b) x--; else if (b && !a) x++; }
      else { const a = oky(y - 12), b = oky(y + 12); if (a && !b) y--; else if (b && !a) y++; }
    }
    ring(w, s, Math.round(x), Math.round(y), nx, ny, 0);
  }
  function ring(w, s, x, y, nx, ny, floe) {
    if (y < 6) { emit(w, 'fizzle', { x, y }); return; }   // 画面の上へはみ出した所には置けない
    const lim = w.ringMax + (w.kas && w.kas.k === 'kagami' ? 2 : 0);
    while (w.rings.filter(r => !r.gone).length >= lim) { const o = w.rings.find(r => !r.gone); if (o.life - o.fire > .4) emit(w, 'limit', { x: o.x, y: o.y }); end(w, o); }
    const r = { id: w.nid++, kind: s.kind, x, y, nx, ny, t: 0, fire: -1, gone: false, len: 0, max: 0, life: 0, dir: s.dir, floe, hits: {}, n: 0 };
    w.rings.push(r); emit(w, 'land', { kind: r.kind, id: r.id, x, y, nx, ny });
  }
  function end(w, r) { if (!r || r.gone) return; r.gone = true; if (w.P.climb === r.id) w.P.climb = 0; if (w.P.stick === r.id) w.P.stick = 0; emit(w, 'end', { kind: r.kind, x: r.x, y: r.y }); }
  const free = (w, x, y, dx, dy, max) => { let l = 0; while (l < max && !solid(w, x + dx * (l + 1), y + dy * (l + 1))) l += 2; return Math.min(l, max); };
  function area(r) {   // 技の当たり範囲 [左, 上, 右, 下]
    const l = r.len, W = { hino: r.nx ? 22 : 18, fuka: 15, kaze: r.nx ? 24 : 24, kuro: 14, teke: 22, tate: 18, aya: 26, guta: 20, mina: 22, itu: r.nx ? 22 : 16, kado: 24 }[r.kind];
    if (r.nx) return [Math.min(r.x, r.x + r.nx * l), r.y - W, Math.max(r.x, r.x + r.nx * l), r.y + W];
    return [r.x - W, Math.min(r.y, r.y + r.ny * l), r.x + W, Math.max(r.y, r.y + r.ny * l)];
  }
  const sf = r => r.nx ? 'w' : r.ny < 0 ? 'f' : 'c';
  function burst(w, r) {   // マギモンが出た瞬間
    const P = w.P, q = SK[r.kind][sf(r)], tr = tierOf(w, r.kind); r.fire = 0; r.max = q.len * (1 + (tr - 1) * .16); r.life = q.life * (1 + (tr - 1) * .12); r.dmg = q.dmg * (1 + (tr - 1) * .5);
    if (!r.floe) r.max = free(w, r.x + r.nx * 2, r.y + r.ny * 2, r.nx, r.ny, r.max); else r.max = 8;
    emit(w, 'burst', { kind: r.kind, x: r.x, y: r.y, nx: r.nx, ny: r.ny, id: r.id });
    const inr = (x0, y0, x1, y1) => over([x0, y0, x1, y1], P.x - HW, P.y - HH, P.x + HW, P.y);
    if (r.kind === 'hino' && r.nx) {
      if (inr(Math.min(r.x, r.x + r.nx * 50), r.y - 26, Math.max(r.x, r.x + r.nx * 50), r.y + 26)) { P.vx = r.nx * 300; P.vy = -235; P.launch = .32; P.ground = false; P.jumping = false; P.climb = P.plat = P.stick = 0; emit(w, 'launch', { x: P.x, y: P.y }); }
      crackAt(w, Math.floor((r.x - r.nx * 4) / S), r.y, 'C');
    }
    if (r.kind === 'aya') { const m = w.rings.filter(q => q !== r && q.kind === 'aya' && !q.gone && q.fire >= 0).pop(); if (m) { w.thr = w.thr.filter(t => !t.own); const a = [m.x + m.nx * 3, m.y + m.ny * 3], b = [r.x + r.nx * 3, r.y + r.ny * 3], sw = a[0] <= b[0]; w.thr.push({ id: w.nid++, a: sw ? a : b, b: sw ? b : a, t: 0, life: 11, own: 1 }); emit(w, 'thread', { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }); } }
    if (r.kind === 'guta' && r.nx) { P.pull = { x: r.x + r.nx * (HW + 1), y: r.y + 13, t: 0 }; P.climb = P.plat = P.stick = 0; P.ground = false; emit(w, 'pull', { x: P.x, y: P.y }); }
    if (r.kind === 'mina' && !r.nx) {
      const f = w.fl.filter(f => f.k === 'w' && f.hi !== f.lo && r.x > f.x0 - 48 && r.x < f.x1 + 48 && r.y > Math.min(f.hi, f.y0) - 130 && r.y < f.y1 + 48)[0]; if (f) { f.to = r.ny < 0 ? f.hi : f.lo; emit(w, 'tide', { x: r.x, y: r.y, up: r.ny < 0 }); }
      if (r.ny < 0) { w.bubble = 9; emit(w, 'bubble', { x: P.x, y: P.y }); } else if (w.healCd <= 0 && w.hp < w.maxHp && Math.abs(P.x - r.x) < 60) { w.healCd = 22; heal(w, 1); emit(w, 'drop', { x: P.x, y: P.y }); }
    }
    if (r.kind === 'kado') warp(w, r);
    if (r.kind !== 'hino' && !r.floe) { const c = tile(w, Math.floor((r.x - r.nx * 4) / S), Math.floor((r.y - r.ny * 4) / S)); if (c === 67 || c === 84) emit(w, 'hard', { c, x: r.x, y: r.y }); }   // こわせない相手に当てた
    if (r.kind === 'itu' && r.floe) r.life = 7;
    checkKasane(w, r);
  }
  function warp(w, r) {   // カドイヌ: 陣のところへ角とび
    const P = w.P, ox = P.x, oy = P.y; let nx = r.x + r.nx * (HW + 1), ny = r.nx ? r.y + 14 : r.ny < 0 ? r.y : r.y + HH + 1, ok = false;
    for (const [a, b] of [[0, 0], [0, -8], [0, 8], [0, -14], [0, 14], [-6, 0], [6, 0], [0, -20]]) if (!boxHit(w, nx + a, ny + b)) { nx += a; ny += b; ok = true; break; }
    if (!ok) return; P.x = nx; P.y = ny; P.vx *= .4; P.vy = r.ny < 0 ? 0 : -120; P.plat = P.climb = P.stick = 0; P.pull = null; P.ground = r.ny < 0; P.coyote = T.coyote; emit(w, 'warp', { x: ox, y: oy - 14, tx: nx, ty: ny - 14 });
    const n = 14; for (let i = 0; i <= n; i++) zone(w, [ox + (nx - ox) * i / n - 12, oy + (ny - oy) * i / n - 30, ox + (nx - ox) * i / n + 12, oy + (ny - oy) * i / n], r.dmg, 'kado', r, 9);
  }
  function crackAt(w, tx, y, ch, gap = .025) { for (let q = -1; q <= 1; q++) if (tile(w, tx, Math.floor((y + q * 12) / S)) === C(ch)) { crumble(w, tx, Math.floor((y + q * 12) / S), ch, gap); return; } }
  function crumble(w, tx, ty, ch, gap) {   // つながっているマスを順にこわす
    const c = C(ch), q = [[tx, ty, 0]], seen = { [tx + ',' + ty]: 1 }; if (tile(w, tx, ty) !== c || w.tasks.some(t => t.k === 'brk' && t.x === tx && t.y === ty)) return;
    while (q.length) { const [x, y, n] = q.shift(); if (y < 0 || tile(w, x, y) !== c) continue; later(w, n * gap, 'brk', { x, y, c: ch }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + a) + ',' + (y + b); if (!seen[k]) { seen[k] = 1; q.push([x + a, y + b, n + 1]); } } }
    emit(w, 'smash', { c: ch, x: tx * S, y: ty * S });
  }
  function heal(w, n) { if (w.hp >= w.maxHp) return; w.hp = Math.min(w.maxHp, w.hp + n); emit(w, 'heal', { x: w.P.x, y: w.P.y }); }
  function bond(w, n) { if (w.kas) return; const o = w.bond; w.bond = Math.min(100, w.bond + n * w.bondRate); if (o < 100 && w.bond >= 100) emit(w, 'bond', {}); }

  // ---------- 攻撃が当たる ----------
  function hitFoe(w, f, dmg, kind, r, x) {
    const F = FOE[f.k]; if (f.ko || f.inv > 0 || f.k === 'hound') return false;
    if (f.k === 'tcho' && r && !r.ny && f.fz <= 0 && f.st <= 0 && Math.sign(r.x - f.x) === f.dir && kind !== 'kado') { emit(w, 'guard', { x: f.x, y: f.y - 14, k: f.k }); return false; }
    f.hp -= dmg; f.fl = .18; if (f.fz > 0 && dmg > 1) { f.fz = 0; f.hp -= 1; emit(w, 'shatter', { x: f.x, y: f.y - 12 }); }
    if (f.hp <= 0) { f.ko = .001; f.vy = -160; f.vx = (f.x < (x ?? w.P.x) ? -1 : 1) * 60; f.burn = kind === 'hino'; w.stats.ko++; bond(w, 9); emit(w, 'ko', { x: f.x, y: f.y - F.hh / 2, k: f.k, kind }); if (rand(w) < .16 && w.hp < w.maxHp) w.dev.push({ k: 'heart', x: f.x, y: f.y - 8, i: w.dev.length, tmp: 1 }); }
    else { bond(w, 3); if (!F.ghost && f.k !== 'shan') { f.vx = (f.x < (r ? r.x : w.P.x) ? -1 : 1) * 70; f.st = Math.max(f.st, .22); } emit(w, 'hit', { x: f.x, y: f.y - F.hh / 2, kind }); }
    return true;
  }
  // 範囲 b に入っている相手すべてに当てる。gap=同じ陣が同じ相手にもう一度当たるまでの秒
  function zone(w, b, dmg, kind, r, gap = .4) {
    let n = 0;
    for (const f of w.foes) { const F = FOE[f.k]; if (f.ko) continue; if (over(b, f.x - F.hw, f.y - F.hh, f.x + F.hw, f.y)) { const k = 'f' + f.id; if (r && r.hits[k] > w.time) continue; if (r) r.hits[k] = w.time + gap; if (dmg > 0) hitFoe(w, f, dmg, kind, r); n++; } }
    const B = w.boss; if (B && w.bossOn && !B.dead && dmg > 0) for (const p of B.parts) if (over(b, p[0], p[1], p[2], p[3])) { const k = 'b'; if (r && r.hits[k] > w.time) break; if (r) r.hits[k] = w.time + gap; hitBoss(w, dmg * (p[4] ?? 1), kind, (Math.max(b[0], p[0]) + Math.min(b[2], p[2])) / 2, (Math.max(b[1], p[1]) + Math.min(b[3], p[3])) / 2); n++; break; }
    for (const d of w.dev) {
      if (d.k === 'dummy' && over(b, d.x - 9, d.y - 32, d.x + 9, d.y)) { const k = 'd' + d.i; if (r && r.hits[k] > w.time) continue; if (r) r.hits[k] = w.time + 9; d.t = 0; d.n = (d.n || 0) + 1; d.dir = r && r.nx || (r && d.x < r.x ? -1 : 1); emit(w, 'hit', { x: d.x, y: d.y - 20, kind }); bond(w, 5); }
      if (d.k === 'bell' && !d.on && over(b, d.x - 9, d.y - 24, d.x + 9, d.y)) { d.on = 1; emit(w, 'bell', { x: d.x, y: d.y - 14 }); chan(w, d.ch); }
    }
    return n;
  }
  function hitBoss(w, dmg, kind, x, y) { const B = w.boss; if (B.inv > 0 || B.guard > 0) { emit(w, 'guard', { x, y }); if (B.guard > 0) B.gh = (B.gh || 0) + 1; return; } if (B.s === 'stun') dmg *= 1.25; B.hp -= dmg; B.fl = .12; bond(w, 2.2); emit(w, 'bhit', { x, y, kind, dmg }); if (B.hp <= 0 && !B.dead) { B.dead = .001; B.hp = 0; w.haz = []; w.bul = []; w.foes.forEach(f => { if (!f.ko) { f.ko = .001; f.vy = -120; } }); emit(w, 'bdead', { x: B.x, y: B.y - 40 }); } }
  // 同じ番号の仕掛けが全部そろったら、その番号の門が開く
  function chan(w, ch) {
    if (ch == null) return; const same = w.dev.filter(d => d.ch === ch && ['torch', 'wheel', 'bell', 'lens'].includes(d.k)); if (same.some(d => !(d.lit || d.on))) return; if (w.ch['h' + ch]) return;
    const m = w.dev.filter(d => d.ch === ch); w.ch['h' + ch] = 1; emit(w, 'gate', { ch, x: m[0].x, y: m[0].y });
  }
  function hurt(w, n, sx, kind) {
    const P = w.P; if (P.inv > 0 || P.dead > 0 || w.done || w.over > 0 || (w.boss && w.boss.dead)) return; if (w.kas || P.dash) return;
    if (w.bubble > 0) { w.bubble = 0; P.inv = .9; emit(w, 'pop', { x: P.x, y: P.y - 14 }); return; }
    w.hp -= n; w.stats.hurt++; P.inv = T.inv; P.hurt = .28; P.vx = (P.x < sx ? -1 : 1) * 130; P.vy = -170; P.ground = false; P.climb = P.stick = P.plat = 0; P.pull = null; P.jumping = false; P.launch = 0; emit(w, 'hurt', { x: P.x, y: P.y - 14, kind });
    if (w.hp <= 0) { w.hp = 0; w.over = .001; w.stats.dead++; emit(w, 'over', { x: P.x, y: P.y }); }
  }

  // ---------- カサネ ----------
  function checkKasane(w, r) {
    if (w.bond < 100 || w.kas) return;
    for (const K of KASANE) {
      let q = null; if (K.k === 'kagami') { if (r.kind === 'teke' && r.ny < 0 && Math.abs(r.x - w.P.x) < 14 && Math.abs(r.y - w.P.y) < 16) q = r; }
      else if (r.kind === K.a || r.kind === K.b) q = w.rings.find(o => o !== r && !o.gone && o.kind === (r.kind === K.a ? K.b : K.a) && Math.hypot(o.x - r.x, o.y - r.y) < 52);
      if (!q) continue;
      w.bond = 0; w.stats.kas++; const P = w.P; w.kas = { k: K.k, t: 0, life: 12, x: r.x, y: r.y - 20, dir: P.face, cd: 0, n: 0, pl: [] };
      if (K.k === 'ayame') for (let i = 0; i < 7; i++) { const x = P.x + (i - 3) * 78, y = P.y - 6 - (i % 3) * 52 - (i % 2) * 8; w.kas.pl.push({ i, x, y }); }
      if (K.k !== 'kagami') { for (const o of [r, q]) end(w, o); }
      emit(w, 'kasane', { k: K.k, x: r.x, y: r.y }); return;
    }
  }
  function stepKasane(w, inp, dt) {
    const K = w.kas, P = w.P; if (!K) return; K.t += dt; K.cd -= dt;
    const vis = [P.x - 300, P.y - 190, P.x + 300, P.y + 150];
    if (K.k === 'ayame') { K.x = near(K.x, P.x, 60 * dt); K.y = near(K.y, P.y - 62, 60 * dt); if (K.cd <= 0) { K.cd = .8; zone(w, vis, 2, 'aya', null); for (const f of w.foes) if (!f.ko && over(vis, f.x, f.y - 10, f.x, f.y)) f.st = 1.2; w.bul = []; emit(w, 'kpulse', { x: P.x, y: P.y - 20, k: K.k }); } }
    else if (K.k === 'kamado') {
      K.x = near(K.x, P.x - P.face * 34, 260 * dt); K.y = near(K.y, P.y - 16, 220 * dt);
      for (const b of w.bul) { const d = Math.hypot(b.x - K.x, b.y - K.y); if (d < 120) { b.vx += (K.x - b.x) * 9 * dt; b.vy += (K.y - b.y) * 9 * dt; if (d < 24) { b.gone = 1; K.n++; } } }
      if (K.cd <= 0) { K.cd = .75; w.bul.push({ x: K.x, y: K.y - 14, vx: P.face * 250, vy: -20, r: 15 + Math.min(8, K.n * 2), own: 1, dmg: 5 + Math.min(5, K.n), k: 'sun', t: 0, pierce: 1 }); K.n = 0; emit(w, 'kfire', { x: K.x, y: K.y - 14 }); }
    } else if (K.k === 'wada') { K.x = P.x; K.y = P.y; zone(w, [P.x - 40, P.y - 60, P.x + 40, P.y + 14], 3, 'fuka', K.h || (K.h = { hits: {}, x: P.x, ny: 1 }), .35); }
    else if (K.k === 'fubuki') { K.x = near(K.x, P.x, 120 * dt); K.y = near(K.y, P.y - 58, 120 * dt); for (const f of w.foes) if (!f.ko && over(vis, f.x, f.y - 10, f.x, f.y) && FOE[f.k].hp < 900) f.fz = Math.max(f.fz, .3); w.bul = w.bul.filter(b => b.own); if (K.cd <= 0) { K.cd = .7; zone(w, vis, 0, 'itu', null); if (w.boss && w.bossOn && !w.boss.dead) hitBoss(w, 3, 'itu', w.boss.x, w.boss.y - 40); emit(w, 'kpulse', { x: P.x, y: P.y - 20, k: K.k }); } }
    else if (K.k === 'kadomori') { K.x = P.x; K.y = P.y; }
    else if (K.k === 'kagami') { if (K.ox == null) K.ox = P.x; K.x = 2 * K.ox - P.x; K.y = P.y; if (K.cd <= 0) { K.cd = .6; zone(w, [K.x - 30, P.y - 50, K.x + 30, P.y + 4], 2, 'teke', null); } if (Math.abs(K.x - P.x) > 420) K.ox = P.x; }
    if (K.t > K.life) { emit(w, 'kend', { x: K.x, y: K.y, k: K.k }); w.kas = null; w.P.inv = Math.max(w.P.inv, 1); }
  }

  // ---------- 陣が動いている間 ----------
  function stepRing(w, r, dt, hold) {
    r.t += dt; const P = w.P;
    if (r.fire < 0) { if (r.t >= T.appear && !(hold && r === w.rings[w.rings.length - 1])) burst(w, r); return; }
    r.fire += dt; const old = r.len, k = r.kind, s = sf(r), q = SK[k][s]; r.len = Math.min(r.max, r.len + q.sp * dt);
    if ((k === 'kuro' && r.ny <= 0) || (k === 'itu' && r.ny < 0 && !r.floe) || (k === 'tate' && r.ny < 0)) {   // のびる間は乗っている人を運ぶ
      const hw = k === 'kuro' ? 25 : k === 'itu' ? 16 : 14, y0 = r.ny < 0 ? r.y - old : r.y, y1 = r.ny < 0 ? r.y - r.len : r.y;
      if (r.ny < 0 && y1 < y0 && P.vy >= 0 && P.x + HW > r.x - hw && P.x - HW < r.x + hw && P.y >= y1 - .5 && P.y <= y0 + 3) { if (!tilesHit(w, P.x - HW, y1 - HH, P.x + HW, y1)) { P.y = y1; P.vy = 0; P.plat = k === 'kuro' ? r.id : 0; P.ground = true; P.climb = 0; } }
    }
    const b = area(r);
    if (k === 'hino') {
      if (r.fire < .5) {
        zone(w, b, r.dmg, k, r, .3);
        for (const t of w.dev) if (t.k === 'torch' && !t.lit && over(b, t.x - 9, t.y - 36, t.x + 9, t.y)) { t.lit = 1; emit(w, 'torch', { x: t.x, y: t.y - 26 }); chan(w, t.ch); }
        if (!r.burnt) for (let ty = Math.floor((b[1] - 6) / S); ty <= Math.floor((b[3] + 6) / S) && !r.burnt; ty++) for (let tx = Math.floor((b[0] - 6) / S); tx <= Math.floor((b[2] + 6) / S); tx++) if (tile(w, tx, ty) === 84) { r.burnt = true; crumble(w, tx, ty, 'T', .055); break; }
      }
    } else if (k === 'fuka') {
      zone(w, b, r.dmg, k, r, .55);
      for (const d of w.dev) {
        if (d.k === 'wheel' && over(b, d.x - 20, d.y - 20, d.x + 20, d.y + 20)) { d.spin = Math.min(9, (d.spin || 0) + 26 * dt); if (!d.on) { d.on = 1; emit(w, 'wheel', { x: d.x, y: d.y }); later(w, .6, 'chan', { ch: d.ch }); } }
        if (d.k === 'jet' && over(b, ...jetBox(d))) { if (!(d.off > .2)) emit(w, 'steam', { x: d.x, y: d.y }); d.off = 5; }
        if (d.k === 'box' && r.nx && over(b, d.x - 12, d.y - 24, d.x + 12, d.y)) d.vx = near(d.vx || 0, r.nx * 95, 500 * dt);
      }
      if (r.nx) for (const f of w.foes) if (!f.ko && !FOE[f.k].ghost && over(b, f.x - 9, f.y - 20, f.x + 9, f.y)) { f.vx = r.nx * 170; f.st = Math.max(f.st, .15); }
      for (const u of w.bul) if (!u.own && over(b, u.x - 3, u.y - 3, u.x + 3, u.y + 3)) { u.gone = 1; emit(w, 'pop', { x: u.x, y: u.y }); }
    } else if (k === 'kuro') { if (r.fire < .35) zone(w, r.nx ? b : [r.x - 24, b[1], r.x + 24, b[3]], r.dmg, k, r, 9); }
    else if (k === 'kaze') {
      zone(w, b, r.dmg, k, r, r.ny > 0 ? 9 : 1.1);
      for (const f of w.foes) if (!f.ko && !FOE[f.k].ghost && over(b, f.x - 9, f.y - 20, f.x + 9, f.y)) { if (r.nx) { f.vx = r.nx * 200; f.st = Math.max(f.st, .2); } else if (r.ny > 0) { f.vy = 320; f.st = Math.max(f.st, 1.4); if (!f.g && !solid(w, f.x, f.y + 4)) f.y += 260 * dt; } else { f.vy = -150; f.st = Math.max(f.st, .2); } }
      for (const u of w.bul) if (!u.own && over(b, u.x - 3, u.y - 3, u.x + 3, u.y + 3)) { u.vx += r.nx * 900 * dt; u.vy += r.ny * 900 * dt; }
    } else if (k === 'teke') { if (r.ny > 0) { const i = Math.floor(r.fire / .3); if (i > r.n - 1 && r.n < 5) { r.n++; w.bul.push({ x: r.x + ((r.n * 13) % 40 - 20), y: r.y + 6, vx: 0, vy: 90, g: 420, r: 6, own: 1, dmg: r.dmg, k: 'goo', t: 0 }); } } else if (r.ny < 0 && r.fire < .3) for (const f of w.foes) if (!f.ko && over([r.x - 22, r.y - 24, r.x + 22, r.y], f.x - 8, f.y - 20, f.x + 8, f.y)) f.st = 1.5; }
    else if (k === 'tate') {
      if (r.fire < .25) zone(w, s === 'f' ? [r.x - 22, r.y - r.len, r.x + 22, r.y] : b, r.dmg, k, r, 9);
      const B = s === 'f' ? [r.x - 15, r.y - r.len, r.x + 15, r.y] : s === 'w' ? [Math.min(r.x, r.x + r.nx * 14), r.y - 26, Math.max(r.x, r.x + r.nx * 14), r.y + 26] : [r.x - 32, r.y + r.len - 4, r.x + 32, r.y + r.len + 6];
      for (const u of w.bul) if (!u.own && over(B, u.x - 4, u.y - 4, u.x + 4, u.y + 4)) { if (s === 'c') { u.gone = 1; emit(w, 'guard', { x: u.x, y: u.y }); } else { u.vx = -u.vx * 1.6; u.vy = s === 'f' ? -Math.abs(u.vy) * .4 : -u.vy; u.own = 1; u.dmg = 3; bond(w, 6); emit(w, 'reflect', { x: u.x, y: u.y }); } }
      for (const h of w.haz) if (h.fallable && h.y > B[1] - 8 && h.y < B[3] + 8 && h.x > B[0] - 6 && h.x < B[2] + 6) { h.t = 99; emit(w, 'guard', { x: h.x, y: h.y }); }
    } else if (k === 'aya') { zone(w, b, r.dmg, k, r, 2.5); for (const f of w.foes) if (!f.ko && !FOE[f.k].ghost && over(b, f.x - 8, f.y - 20, f.x + 8, f.y)) f.st = Math.max(f.st, 1.6); }
    else if (k === 'guta') {
      if (r.ny > 0) { if (!r.hit) { r.vy = (r.vy || 60) + 900 * dt; r.gy = (r.gy || r.y + 26) + r.vy * dt; zone(w, [r.x - 20, r.gy - 30, r.x + 20, r.gy], r.dmg, k, r, 9); const ty = Math.floor(r.gy / S); let hit = false; for (const ox of [-14, 0, 14]) { const tx = Math.floor((r.x + ox) / S); if (tile(w, tx, ty) === 75) { crumble(w, tx, ty, 'K', .03); hit = true; } else if (tile(w, tx, ty) === 67) { crumble(w, tx, ty, 'C', .03); hit = true; } } if (hit) { r.vy = 40; r.gy = ty * S - 1; } else if (solid(w, r.x, r.gy)) { r.gy = ty * S; r.hit = 1; r.fire = Math.min(r.fire, .3); emit(w, 'slam', { x: r.x, y: r.gy }); zone(w, [r.x - 44, r.gy - 20, r.x + 44, r.gy], r.dmg * .5, k, { hits: {}, x: r.x, ny: 1 }, 9); } if (r.gy > w.H * S + 40) end(w, r); } }
      else if (r.ny < 0) { const m = [r.x - 34, r.y - 40, r.x + 34, r.y]; for (const f of w.foes) if (!f.ko && FOE[f.k].hp <= 5 && over(m, f.x - 6, f.y - 18, f.x + 6, f.y)) { f.ko = 9; w.stats.ko++; bond(w, 12); emit(w, 'gulp', { x: f.x, y: f.y - 10, k: f.k }); } for (const u of w.bul) if (!u.own && Math.hypot(u.x - r.x, u.y - r.y + 14) < 40) { u.gone = 1; bond(w, 3); emit(w, 'gulp', { x: u.x, y: u.y }); } }
      if (r.ny > 0 && r.hit) r.len = 26;
    } else if (k === 'mina') { if (r.nx) { for (let i = 0; i < 3; i++) { const p = bub(r, i); if (p) zone(w, [p[0] - 12, p[1] - 10, p[0] + 12, p[1] + 12], r.dmg, k, r, 1.5); } } }
    else if (k === 'itu') {
      if (r.nx || r.ny > 0) { if (r.fire < 1) zone(w, b, r.dmg, k, r, r.ny > 0 ? 9 : .7); }
      const z = r.nx ? b : [r.x - 24, r.y - r.len - 4, r.x + 24, r.y]; if ((r.nx && r.fire < 1) || (r.ny < 0 && r.fire < .3)) { for (const f of w.foes) if (!f.ko && f.k !== 'hound' && over(z, f.x - 9, f.y - 20, f.x + 9, f.y) && f.fz <= 0) { f.fz = 4.5; f.vx = 0; emit(w, 'freeze', { x: f.x, y: f.y - 12 }); } for (const u of w.bul) if (!u.own && over(z, u.x - 4, u.y - 4, u.x + 4, u.y + 4)) { u.gone = 1; emit(w, 'pop', { x: u.x, y: u.y }); } for (const d of w.dev) if (d.k === 'jet' && over(z, ...jetBox(d))) d.off = 5; }
    } else if (k === 'kado') { if (r.fire < .3) zone(w, [r.x - 26, r.y - 26, r.x + 26, r.y + 26], r.dmg, k, r, 9); }
    if (r.fire > r.life) end(w, r);
  }
  const jetBox = d => d.dx ? [Math.min(d.x, d.x + d.dx * d.len), d.y - 7, Math.max(d.x, d.x + d.dx * d.len), d.y + 7] : [d.x - 7, Math.min(d.y, d.y + d.dy * d.len), d.x + 7, Math.max(d.y, d.y + d.dy * d.len)];
  const jetOn = (d, t) => !(d.off > 0) && (d.per ? ((t + (d.ph || 0)) % d.per) < d.per * .5 : true);

  // ---------- 主人公 ----------
  function moveX(w, dx) {
    const P = w.P, n = Math.ceil(Math.abs(dx) / 2) || 1;
    for (let i = 0; i < n; i++) {
      if (boxHit(w, P.x + dx / n, P.y)) {
        let up = 0; if (!P.ground && P.vy >= 0) for (const k of [3, 6, 9]) if (!boxHit(w, P.x + dx / n, P.y - k) && !boxHit(w, P.x, P.y - k)) { up = k; break; }   // ほんの少し届かない着地は助ける
        if (up) P.y -= up; else { P.vx = 0; return false; }
      } P.x += dx / n;
    } return true;
  }
  function onto(w, y, id) { const P = w.P; P.y = y; P.plat = id; }
  function moveY(w, dy) {
    const P = w.P, n = Math.ceil(Math.abs(dy) / 2) || 1, d = dy / n;
    for (let i = 0; i < n; i++) {
      if (boxHit(w, P.x, P.y + d)) {
        if (d > 0) { let y = P.y; const ty = Math.floor((P.y + d) / S) * S; y = tilesHit(w, P.x - HW, ty - .5, P.x + HW, ty + 1) && ty >= P.y - 1 ? ty : P.y; for (const b of w.body) if (b.x0 < P.x + HW && b.x1 > P.x - HW && b.y0 >= P.y - 1 && b.y0 <= P.y + d + 1) y = Math.min(b.y0, y === P.y ? b.y0 : y); P.y = y; touchDown(w); return; }
        for (const k of [2, -2, 4, -4, 6, -6]) if (!boxHit(w, P.x + k, P.y + d)) { P.x += k; P.y += d; return; }   // 頭が角に当たったら、よける
        P.vy = 0; return;
      }
      if (d > 0 && !(P.drop > 0)) {
        for (const p of w.plat) if (P.x + HW > p.x0 && P.x - HW < p.x1) { const y = py(p, P.x); if (P.y <= y + (p.slope ? 3 : .01) && P.y + d >= y) { if (p.bounce) { const v = P.vy; P.y = y; P.vy = -(P.hold ? 520 : 420); P.jumping = false; P.ground = false; P.plat = 0; emit(w, 'boing', { x: P.x, y: P.y, v }); return; } onto(w, y, p.id); touchDown(w); return; } }
        const ty = Math.floor((P.y + d) / S); if (Math.floor(P.y / S - .001) < ty) for (const ox of [-HW + 1, HW - 1]) if (tile(w, Math.floor((P.x + ox) / S), ty) === 61) { P.y = ty * S; P.plat = 0; touchDown(w); return; }
      }
      P.y += d;
    }
  }
  function touchDown(w) { const P = w.P; if (!P.ground && P.vy > 60) emit(w, 'ground', { x: P.x, y: P.y, v: P.vy }); P.vy = 0; P.ground = true; P.jumping = false; P.launch = 0; P.air2 = 0; }
  function respawn(w, x, y) { Object.assign(w.P, { x, y, vx: 0, vy: 0, ground: true, launch: 0, climb: 0, stick: 0, plat: 0, pull: null, hurt: 0, dash: null, inv: 1.2, water: 0, swim: 0 }); emit(w, 'back', { x, y }); }
  // やり直すときに、飛んでいるものとボスの部屋を元にもどす。水位と突風も残さない
  function calm(w) {
    w.woke = 0; w.shots = []; w.rings = w.rings.filter(r => !r.gone); w.thr = []; w.bul = []; w.haz = []; w.gust = 0; if (!(w.boss && w.bossOn) || w.boss.dead) return;
    w.bossOn = false; w.boss = null; w.lock = null; w.trig.boss = 0; w.fl.forEach((f, i) => { f.to = w.st.fluids[i].lv; }); emit(w, 'breset', {});
  }
  // メニューの「チェックポイントから」
  function retry(w) {
    const c = w.st.cps[w.cp]; w.rings.forEach(r => end(w, r)); w.P.dead = 0; respawn(w, c[0] * S, c[1] * S); w.hp = Math.max(w.hp, Math.min(3, w.maxHp)); for (const f of w.foes) if (f.k === 'hound') { f.s = 0; f.t = 0; f.y = -999; } if (w.boss && w.bossOn && !w.boss.dead) w.foes = w.foes.filter(f => f.o != null); calm(w);
  }
  // 途中から再開するための記録。地形が変わっていたら (m がちがったら) 使わない
  const mapId = st => { if (!st.mid) { let h = 2166136261; for (let i = 0; i < st.g.length; i++) h = Math.imul(h ^ st.g[i], 16777619); for (const d of st.dev) h = Math.imul(h ^ (d.x * 31 + d.y), 16777619); st.mid = (h >>> 0).toString(36); } return st.mid; };
  function snap(w) {
    const b = [], d = []; if (!w.shared || w.g !== w.st.g) for (let i = 0; i < w.g.length; i++) if (w.g[i] !== w.st.g[i]) b.push(i);
    for (const q of w.dev) { const o = {}; for (const k of ['lit', 'on', 'got']) if (q[k]) o[k] = 1; if (q.k === 'box' && Math.abs(q.x - w.st.dev[q.i].x) + Math.abs(q.y - w.st.dev[q.i].y) > 1) { o.x = Math.round(q.x); o.y = Math.round(q.y); } if (Object.keys(o).length) d.push([q.i, o]); }
    return { m: mapId(w.st), cp: w.cp, ch: Object.keys(w.ch).filter(k => w.ch[k] > 0), tr: Object.keys(w.trig).filter(k => w.trig[k] && k !== 'boss'), b, d, p: w.party.slice(), c: w.cur, t: Math.round(w.playT * 10) / 10, s: { ...w.stats }, sh: w.shard.map((v, i) => v ? i : -1).filter(i => i >= 0), bo: Math.round(w.bond), bg: w.bgm || '' };
  }
  function restore(w, s) {
    const c = s && s.m === mapId(w.st) && w.st.cps[s.cp]; if (!c) return false; w.cp = s.cp; for (const k of s.ch) w.ch[k] = 1; for (const k of s.tr) w.trig[k] = 1; for (const i of s.b) setTile(w, i % w.W, Math.floor(i / w.W), DOT);
    for (const [i, o] of s.d) if (w.dev[i]) Object.assign(w.dev[i], o); if (s.p.length) { w.party = s.p.slice(0, 4); for (const k of w.party) if (!w.know.includes(k)) w.know.push(k); w.cur = Math.min(s.c, w.party.length - 1); } w.playT = s.t; Object.assign(w.stats, s.s); for (const i of s.sh) w.shard[i] = 1; w.bond = s.bo || 0; w.bgm = s.bg || '';
    const t = w.st.trigs.find(t => t.hound); if (t && w.trig[t.id] && !w.st.trigs.some(z => z.calm && w.trig[z.id])) w.foes.push(mkFoe(w, 'hound', c[0] * S, -999, { hx: 0, hy: 0 }));
    Object.assign(w.P, { x: c[0] * S, y: c[1] * S, sx: c[0] * S, sy: c[1] * S }); solids(w); return true;
  }
  function stepPlayer(w, inp, dt) {
    const P = w.P; if (P.inv > 0) P.inv -= dt; if (w.bubble > 0) w.bubble -= dt; if (w.healCd > 0) w.healCd -= dt;
    if (w.over > 0) { P.vy = Math.min(300, P.vy + 700 * dt); if (!boxHit(w, P.x, P.y + P.vy * dt)) P.y += P.vy * dt; w.over += dt; if (w.over > 1.7) { w.over = 0; const c = w.st.cps[w.cp]; w.hp = w.maxHp; w.rings.forEach(r => end(w, r)); const hd = w.foes.some(f => f.k === 'hound'); w.foes = []; spawnFoes(w); if (hd) w.foes.push(mkFoe(w, 'hound', c[0] * S, -999, { hx: 0, hy: 0 })); respawn(w, c[0] * S, c[1] * S); calm(w); } return; }
    if (P.dead > 0) { P.dead -= dt; if (P.dead <= 0) respawn(w, P.sx, P.sy); return; }
    P.hold = inp.jump; let h = (inp.r ? 1 : 0) - (inp.l ? 1 : 0); P.castT += dt; P.buffer -= dt; P.coyote -= dt; P.launch -= dt; P.drop -= dt; if (P.hurt > 0) { P.hurt -= dt; h = 0; }
    if (inp.jumpP) P.buffer = T.buffer; if (h && P.castT > .12) P.face = h;
    if (P.dash) { const D = P.dash; D.t -= dt; P.vx = D.x * 520; P.vy = D.y * 520; moveX(w, P.vx * dt); moveY(w, P.vy * dt); zone(w, [P.x - 26, P.y - 40, P.x + 26, P.y + 6], 4, 'kado', D.h || (D.h = { hits: {}, x: P.x, ny: 1 }), 9); if (D.t <= 0) { P.dash = null; P.vx *= .3; P.vy *= .2; P.ground = false; } return; }
    if (P.pull) {   // グウタロウの舌で引っぱられる
      const q = P.pull, dx = q.x - P.x, dy = q.y - P.y, d = Math.hypot(dx, dy); q.t += dt; if (d < 5 || q.t > 1.2) { P.pull = null; P.vx = 0; P.vy = -190; P.coyote = .15; P.buffer = 0; } else { const v = 430 * dt, ox = P.x, oy = P.y; for (let i = 0; i < 2; i++) { const sx = dx / d * v / 2, sy = dy / d * v / 2; if (!boxHit(w, P.x + sx, P.y)) P.x += sx; if (!boxHit(w, P.x, P.y + sy)) P.y += sy; } if (Math.hypot(P.x - ox, P.y - oy) < .3) { P.pull = null; P.vy = -190; P.coyote = .15; } P.vy = P.pull ? 0 : P.vy; } P.ground = false; return hazards(w, dt);
    }
    // つると、たての糸を登る
    const vines = w.rings.filter(r => r.kind === 'kuro' && r.ny > 0 && r.fire >= 0 && !r.gone).map(r => ({ id: r.id, x: r.x, y0: r.y, y1: r.y + r.len })).concat(w.thr.filter(t => Math.abs(t.b[1] - t.a[1]) > Math.abs(t.b[0] - t.a[0]) * 1.3).map(t => { const a = t.a[1] < t.b[1] ? t.a : t.b, b = a === t.a ? t.b : t.a, k = clamp((P.y - 14 - a[1]) / (b[1] - a[1]), 0, 1); return { id: t.id, x: a[0] + (b[0] - a[0]) * k, y0: a[1], y1: b[1] }; }));
    if (!P.climb && inp.u && P.castT > .2 && P.vy > -120 && P.hurt <= 0) { const v = vines.find(v => Math.abs(v.x - P.x) < 11 && P.y - 26 < v.y1 && P.y - HH + 4 > v.y0 - 4); if (v) { P.climb = v.id; P.vx = P.vy = 0; P.plat = P.stick = 0; emit(w, 'grab', { x: P.x, y: P.y }); } }
    if (P.climb) {
      const v = vines.find(v => v.id === P.climb); P.ground = false; P.plat = 0; if (!v) P.climb = 0; else {
        const nx = near(P.x, v.x, 160 * dt); if (!boxHit(w, nx, P.y)) P.x = nx; P.climbMove = inp.u ? -1 : inp.d ? 1 : 0;
        const ny = P.y + P.climbMove * (inp.d ? 130 : 95) * dt; if (P.climbMove && !boxHit(w, P.x, ny) && ny - HH > v.y0) P.y = ny; else if (P.climbMove > 0 && boxHit(w, P.x, ny)) P.climb = 0;
        if (P.y - 27 > v.y1) P.climb = 0;
        if (P.buffer > 0) { P.climb = 0; P.buffer = 0; P.vx = h * T.run; P.vy = -T.jump * .92; P.jumping = true; emit(w, 'jump', { x: P.x, y: P.y }); P.castT = Math.min(P.castT, .05); }
        return hazards(w, dt);
      }
    }
    // テケリのねばねば壁
    if (!P.ground && P.hurt <= 0) { const r = w.rings.find(r => r.kind === 'teke' && r.nx && r.fire >= 0 && !r.gone && Math.abs(P.x - r.x) < 16 && P.y > r.y - 34 && P.y - HH < r.y + 40 && h === -r.nx); if (r && P.stick !== r.id && P.launch <= 0) { P.stick = r.id; P.vx = P.vy = 0; emit(w, 'stick', { x: P.x, y: P.y }); } }
    if (P.stick) {
      const r = w.rings.find(r => r.id === P.stick && !r.gone); if (!r || P.ground) P.stick = 0; else {
        P.vy = inp.u ? -70 : inp.d ? 90 : 0; const ny = P.y + P.vy * dt; if (!boxHit(w, P.x, ny) && ny > r.y - 36 && ny - HH < r.y + 42) P.y = ny; P.face = -r.nx;
        if (P.buffer > 0) { P.stick = 0; P.buffer = 0; P.vx = r.nx * 150; P.vy = -T.jump * 1.08; P.jumping = true; P.launch = .14; emit(w, 'jump', { x: P.x, y: P.y }); } else if (h === r.nx) P.stick = 0; else return hazards(w, dt);
      }
    }
    // 水柱、流れ、風
    let col = null, str = null, up = null, gale = null;
    for (const r of w.rings) if (r.fire >= 0 && !r.gone) {
      if (r.kind === 'fuka') { if (r.ny < 0 && Math.abs(P.x - r.x) < 17 && P.y > r.y - r.len - 5 && P.y <= r.y + 4) col = r; if (r.nx && Math.abs(P.y - 14 - r.y) < 26 && (P.x + HW > Math.min(r.x, r.x + r.nx * r.len) && P.x - HW < Math.max(r.x, r.x + r.nx * r.len))) str = r; }
      if (r.kind === 'kaze') { if (r.ny < 0 && Math.abs(P.x - r.x) < 26 && P.y > r.y - r.len - 8 && P.y <= r.y + 4) up = r; if (r.nx && Math.abs(P.y - 14 - r.y) < 34 && P.x + HW > Math.min(r.x, r.x + r.nx * r.len) && P.x - HW < Math.max(r.x, r.x + r.nx * r.len)) gale = r; if (r.ny > 0 && Math.abs(P.x - r.x) < 24 && P.y > r.y && P.y < r.y + r.len) P.vy = Math.min(330, P.vy + 900 * dt); }
    }
    const fl = fluidAt(w, P.x, P.y - 10), swim = fl && fl.k === 'w' && !(w.kas && w.kas.k === 'wada'); if (!!swim !== !!P.swim) emit(w, 'splash', { x: P.x, y: fl ? fl.lv : P.y - 10 }); P.swim = swim ? 1 : 0;
    P.water = !!(col || str); P.wind = !!(up || gale); const rising = P.jumping && P.vy < -90, wave = w.kas && w.kas.k === 'wada';
    // 横の動き
    let push = 0; for (const z of w.st.winds || []) if (P.x > z.x0 && P.x < z.x1 && P.y > z.y0 && P.y - HH < z.y1) { const on = z.per ? ((w.time + (z.ph || 0)) % z.per) < z.per * .6 : 1; if (on) { const sh = w.rings.some(r => r.kind === 'tate' && r.ny < 0 && r.fire >= 0 && !r.gone && Math.abs(P.y - r.y) < 40 && (P.x - r.x) * Math.sign(z.ax) > 0 && Math.abs(P.x - r.x) < 60); if (!sh) { push += z.ax || 0; if (z.ay) P.vy += z.ay * dt; } } }
    push += w.gust || 0;
    if (wave) { P.vx = near(P.vx, (h || P.face) * 260, 900 * dt); }
    else if (str) P.vx = near(P.vx, str.nx * 250 + h * 30, 1700 * dt);
    else if (gale) P.vx = near(P.vx, gale.nx * 300 + h * 30, 1500 * dt);
    else {
      const max = T.run * (swim ? .72 : 1), air = !P.ground, pl = P.plat && w.plat.find(p => p.id === P.plat), ice = P.ground && (pl ? pl.ice : tile(w, Math.floor(P.x / S), Math.floor((P.y + 2) / S)) === 73), to = h * max + push * (P.ground ? .55 : 1);
      if (P.hurt > 0) P.vx = near(P.vx, 0, 300 * dt);
      else if (P.launch > 0 || (air && Math.abs(P.vx) > max && h !== -Math.sign(P.vx))) P.vx = near(P.vx, to, 160 * dt);   // 勢いを残す
      else P.vx = near(P.vx, to, (h || push ? (air ? T.airAccel : ice ? 420 : T.accel) : (air ? 700 : ice ? 130 : T.stop)) * dt * (col ? .8 : 1));
    }
    // 縦の動き
    if (wave) { let gy = null; for (let k = 0; k < 90; k += 4) if (solid(w, P.x, P.y + k)) { gy = Math.floor((P.y + k) / S) * S; break; } const ahead = tilesHit(w, P.x + P.face * 10, P.y - 24, P.x + P.face * 26, P.y - 2); if (inp.jump || ahead) P.vy = near(P.vy, -240, 1500 * dt); else P.vy = near(P.vy, gy != null ? (gy - 6 - P.y) * 6 : inp.d ? 120 : 6, 1200 * dt); P.coyote = .1; P.buffer = 0; }
    else if (col && !rising) {
      const top = col.y - col.len; P.jumping = false; if (P.y > top + 3) { P.vy = near(P.vy, -330, 3600 * dt); P.ground = false; } else { P.vy = (top - P.y) * 12; P.ground = true; P.plat = 0; } P.coyote = T.coyote;
    } else if (up && !rising) { const top = up.y - up.len; P.jumping = false; P.vy = P.y > top + 4 ? near(P.vy, inp.d ? 40 : -175, 1500 * dt) : near(P.vy, (top - P.y) * 5, 1200 * dt); P.ground = false; P.coyote = T.coyote; }
    else if (str && !rising) { P.vy = near(P.vy, (str.y + 14 - P.y) * 9, 2600 * dt); P.coyote = T.coyote; if (P.vy < 0) P.ground = false; }
    else if (gale && !rising) { P.vy = near(P.vy, (gale.y + 14 - P.y) * 5, 1600 * dt); P.coyote = T.coyote; if (P.vy < 0) P.ground = false; }
    else if (swim) { P.vy = Math.min(inp.d ? 150 : 70, P.vy + (inp.d ? 420 : 230) * dt); if (P.vy < -210) P.vy = near(P.vy, -210, 900 * dt); P.coyote = P.y - 22 < fl.lv ? T.coyote : 0; if (P.buffer > 0 && P.y - 22 >= fl.lv) { P.vy = -175; P.buffer = 0; P.ground = false; P.plat = 0; emit(w, 'swim', { x: P.x, y: P.y }); } }
    else {
      const g = T.gravity * (Math.abs(P.vy) < T.apex && inp.jump ? .5 : 1); P.vy = Math.min(T.fallMax, P.vy + g * dt);
      if (P.jumping && !inp.jump && P.vy < -60) { P.vy *= T.cut; P.jumping = false; }
    }
    if (P.ground) P.coyote = T.coyote;
    if (P.buffer > 0 && P.coyote > 0 && P.hurt <= 0) {
      const pl = P.plat && w.plat.find(p => p.id === P.plat), one = pl && !pl.belt || tile(w, Math.floor(P.x / S), Math.floor((P.y + 2) / S)) === 61;
      if (one && inp.d) { P.drop = .16; P.plat = 0; P.ground = false; P.coyote = 0; }
      else { P.vy = -T.jump * (col ? 1.04 : pl && pl.web ? 1.28 : 1); if (pl && pl.belt) P.vx += pl.dx; P.jumping = true; P.ground = false; P.coyote = 0; P.plat = 0; emit(w, pl && pl.web ? 'boing' : 'jump', { x: P.x, y: P.y, v: 0 }); }
      P.buffer = 0;
    }
    moveX(w, P.vx * dt);
    if (P.plat) { const p = w.plat.find(p => p.id === P.plat); if (!p || P.x + HW <= p.x0 || P.x - HW >= p.x1) { P.plat = 0; P.ground = false; } else { if (p.dx) { const nx = P.x + p.dx * dt; if (!boxHit(w, nx, P.y)) P.x = nx; } const y = py(p, P.x); if (tilesHit(w, P.x - HW, y - HH, P.x + HW, y) && y < P.y) { P.plat = 0; } else { P.y = y; P.vy = 0; P.ground = true; } } }
    if (!P.plat) { const was = P.ground, keep = col && !rising; P.ground = keep && was; moveY(w, P.vy * dt); if (was && !P.ground && P.vy > 0 && !keep) P.vy = Math.min(P.vy, 20); }
    if (P.ground && Math.abs(P.vx) > 30) { P.stepT += dt * Math.abs(P.vx) / T.run; if (P.stepT > .21) { P.stepT = 0; emit(w, 'step', { x: P.x, y: P.y }); } } else P.stepT = .15;
    // もどる場所をおぼえる
    if (P.ground && !P.plat && !col && P.hurt <= 0) { P.safeT += dt; if (P.safeT > .25 && solid(w, P.x - 14, P.y + 4) && solid(w, P.x + 14, P.y + 4) && !w.haz.length && !w.fl.some(f => P.x > f.x0 - 8 && P.x < f.x1 + 8 && P.y > f.hi - 4 && P.y - 8 < f.y1) && !spiked(w, P.x - 16, P.y) && !spiked(w, P.x + 16, P.y)) { P.sx = P.x; P.sy = P.y; P.safeT = 0; } } else P.safeT = 0;
    hazards(w, dt);
  }
  function fallOut(w, kind) { const P = w.P; if (P.dead > 0) return; P.dead = .5; w.stats.fall++; P.climb = P.stick = P.plat = 0; P.pull = null; P.dash = null; w.rings.forEach(r => end(w, r)); emit(w, 'fall', { x: P.x, y: Math.min(P.y, w.H * S), kind }); if (w.diff > 0) { w.hp--; if (w.hp <= 0) { w.hp = 0; P.dead = 0; w.over = .001; w.stats.dead++; emit(w, 'over', { x: P.x, y: P.y }); } } }
  function hazards(w, dt) {
    const P = w.P; if (P.y > w.H * S + 40) return fallOut(w, 'pit');
    if (w.kas && w.kas.k === 'wada') return; const safe = P.inv > 0 || w.kas;
    if (spiked(w, P.x, P.y)) { if (!w.kas) return fallOut(w, 'spike'); }
    const f = fluidAt(w, P.x, P.y - 4); if (f && f.k === 'l') { if (w.kas) { P.vy = -300; } else return fallOut(w, 'lava'); }
    if (safe) return; const b = [P.x - HW + 1, P.y - HH + 3, P.x + HW - 1, P.y - 2];
    for (const d of w.dev) if (d.k === 'jet' && jetOn(d, w.time) && over(b, ...jetBox(d))) { hurt(w, 1, d.x, 'fire'); return; }
    for (const h of w.haz) if (h.t >= h.tel && h.t < h.tel + h.act) { const q = hazBox(h); if (q && over(b, ...q)) { hurt(w, 1, h.x, h.k); return; } }
    for (const e of w.foes) if (!e.ko && e.fz <= 0 && e.bb <= 0 && e.st <= 0 && !(e.s === 9)) { const F = FOE[e.k]; if (over(b, e.x - F.hw + 2, e.y - F.hh + 3, e.x + F.hw - 2, e.y)) { hurt(w, 1, e.x, e.k); return; } }
    const B = w.boss; if (B && w.bossOn && !B.dead && !B.soft) for (const p of B.parts) if (p[5] !== 0 && over(b, p[0] + 5, p[1] + 5, p[2] - 5, p[3] - 3)) { hurt(w, 1, (p[0] + p[2]) / 2, 'boss'); return; }
  }
  // 予告つきの攻撃。tel 秒の予告のあと act 秒だけ当たる
  function hazBox(h) {
    if (h.k === 'root' || h.k === 'vent') { const u = Math.min(1, (h.t - h.tel) / .12); return [h.x - h.w / 2, h.y - h.h * u, h.x + h.w / 2, h.y]; }
    if (h.k === 'slam' || h.k === 'pillar') return [h.x - h.w / 2, h.y, h.x + h.w / 2, h.y + h.h];
    if (h.k === 'beam') return h.dx ? [Math.min(h.x, h.x + h.dx * h.len), h.y - h.w / 2, Math.max(h.x, h.x + h.dx * h.len), h.y + h.w / 2] : [h.x - h.w / 2, h.y, h.x + h.w / 2, h.y + h.len];
    if (h.k === 'icicle' || h.k === 'rock') return [h.x - 6, h.y - 12, h.x + 6, h.y];
    return null;
  }
  function stepHaz(w, dt) {
    for (const h of w.haz) { h.t += dt; if (h.fallable && h.t > h.tel) { h.vy = Math.min(300, (h.vy || 0) + 600 * dt); h.y += h.vy * dt; if (solid(w, h.x, h.y)) { h.t = 99; emit(w, 'crash', { x: h.x, y: h.y, k: h.k }); } } if (!h.on && h.t >= h.tel && h.t < 90) { h.on = 1; emit(w, 'haz', { k: h.k, x: h.x, y: h.y }); } }
    w.haz = w.haz.filter(h => h.t < h.tel + h.act);
  }
  function stepBul(w, dt) {
    const P = w.P;
    for (const b of w.bul) {
      b.t += dt; if (b.g) b.vy += b.g * dt; if (b.home && b.t < b.home) { const a = Math.atan2(P.y - 14 - b.y, P.x - b.x), v = Math.hypot(b.vx, b.vy); b.vx = near(b.vx, Math.cos(a) * v, 160 * dt); b.vy = near(b.vy, Math.sin(a) * v, 160 * dt); } if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0 && b.aim) { const a = Math.atan2(P.y - 14 - b.y, P.x - b.x); b.vx = Math.cos(a) * b.aim; b.vy = Math.sin(a) * b.aim; emit(w, 'shoot', { x: b.x, y: b.y }); } continue; }
      if (b.back) { b.vx -= b.back * dt; if (b.t > 2.2) b.gone = 1; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.roll) { if (solid(w, b.x, b.y + b.r)) { b.y = Math.floor((b.y + b.r) / S) * S - b.r; b.vy = 0; } if (solid(w, b.x + Math.sign(b.vx) * b.r, b.y - 2)) { b.gone = 1; emit(w, 'crash', { x: b.x, y: b.y, k: 'gear' }); } for (const o of w.body) if (b.x + b.r > o.x0 && b.x - b.r < o.x1 && b.y + b.r > o.y0 + 4 && b.y < o.y1) { b.gone = 1; emit(w, 'crash', { x: b.x, y: b.y, k: 'gear' }); } }
      else if (!b.ghost && solid(w, b.x, b.y, 1)) { b.gone = 1; emit(w, 'pop', { x: b.x, y: b.y, k: b.k }); }
      if (!b.ghost && !b.roll && !b.own) for (const o of w.body) if (b.x > o.x0 && b.x < o.x1 && b.y > o.y0 && b.y < o.y1) { b.gone = 1; emit(w, 'pop', { x: b.x, y: b.y }); }
      const r = b.r || 4;
      if (b.own) { const H = b.h || (b.h = { hits: {}, x: b.x, ny: 1 }); if (zone(w, [b.x - r, b.y - r, b.x + r, b.y + r], b.dmg, b.k === 'goo' ? 'teke' : b.k === 'sun' ? 'hino' : 'tate', H, 9) && !b.pierce) { b.gone = 1; } if (b.k === 'goo') for (const f of w.foes) if (!f.ko && f.k !== 'hound' && Math.abs(f.x - b.x) < 14 && b.y > f.y - 30 && b.y < f.y + 4 && f.bb <= 0) { f.bb = 4.5; f.fz = 0; b.gone = 1; emit(w, 'bubbled', { x: f.x, y: f.y - 12 }); } }
      else if (P.inv <= 0 && Math.abs(b.x - P.x) < HW + r - 1 && b.y > P.y - HH - r + 4 && b.y < P.y + r - 2) { hurt(w, 1, b.x, b.k); if (!b.roll) b.gone = 1; }
      if (b.t > (b.life || 6) || b.y > w.H * S + 30) b.gone = 1;
    }
    w.bul = w.bul.filter(b => !b.gone);
  }
  const shoot = (w, x, y, a, v, o = {}) => w.bul.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4, k: 'orb', t: 0, ...o });

  // ---------- 敵 ----------
  function foeWalk(w, f, v, dt, edge = true) {   // 歩く。壁や崖で向きを変える
    const F = FOE[f.k], nx = f.x + v * dt, sd = Math.sign(v); if (tilesHit(w, nx - F.hw, f.y - F.hh, nx + F.hw, f.y) || (edge && f.g && !solid(w, nx + sd * F.hw, f.y + 6))) return false;
    for (const b of w.body) if (b.x0 < nx + F.hw && b.x1 > nx - F.hw && b.y0 < f.y - 2 && b.y1 > f.y - F.hh) return false; f.x = nx; return true;
  }
  function foeFall(w, f, dt) { const F = FOE[f.k]; f.vy = Math.min(330, f.vy + 800 * dt); const ny = f.y + f.vy * dt; if (f.vy >= 0 && tilesHit(w, f.x - F.hw + 2, f.y - 2, f.x + F.hw - 2, ny)) { f.y = Math.floor(ny / S) * S; f.g = true; f.vy = 0; } else if (f.vy < 0 && tilesHit(w, f.x - F.hw + 2, ny - F.hh, f.x + F.hw - 2, f.y - 4)) f.vy = 0; else { f.y = ny; f.g = false; } if (f.y > w.H * S + 60) f.ko = 9; }
  // 飛ぶ敵が、壁の中へ入らないようにする (壁をすり抜けるカリタテは別)
  const flyOk = (w, f, x, y) => { const F = FOE[f.k]; return !tilesHit(w, x - F.hw + 2, y - F.hh + 2, x + F.hw - 2, y - 2) || tilesHit(w, f.x - F.hw + 2, f.y - F.hh + 2, f.x + F.hw - 2, f.y - 2); };
  function flyX(w, f, x) { if (flyOk(w, f, x, f.y)) f.x = x; }
  function flyY(w, f, y) { if (flyOk(w, f, f.x, y)) f.y = y; }
  function stepFoe(w, f, dt) {
    if (!w.woke) { if (!FOE[f.k].fly) foeFall(w, f, dt); return; }
    const F = FOE[f.k], P = w.P; if (f.fl > 0) f.fl -= dt;
    if (f.ko) { if (f.ko > 8) return; f.ko += dt; if (f.k === 'zomb' && !f.burn && !f.again) { foeFall(w, f, dt); if (f.ko > 3.2) { f.ko = 0; f.again = 1; f.hp = 2; f.st = .6; emit(w, 'revive', { x: f.x, y: f.y - 12 }); } } else { f.vy += 700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.ko > .5) f.ko = 9; } return; }
    const dx = P.x - f.x, dy = P.y - f.y, adx = Math.abs(dx); if (f.k !== 'hound' && (adx > 400 || Math.abs(dy) > 300)) return; f.t += dt; const sp = w.diff > 1 ? 1.25 : w.diff < 1 ? .8 : 1;
    if (f.fz > 0) { f.fz -= dt; if (!F.fly) foeFall(w, f, dt); return; }
    if (f.bb > 0) { f.bb -= dt; if (!tilesHit(w, f.x - F.hw, f.y - F.hh - 1, f.x + F.hw, f.y)) f.y -= 14 * dt; return; }
    if (f.st > 0) { f.st -= dt; if (Math.abs(f.vx) > 4) { foeWalk(w, f, f.vx, dt, false) || (f.vx = 0); f.vx = near(f.vx, 0, 260 * dt); } if (!F.fly) foeFall(w, f, dt); return; }
    const face = () => { f.dir = dx > 0 ? 1 : -1; }, tel = n => { f.s = n; f.t = 0; emit(w, 'tell', { x: f.x, y: f.y - F.hh - 6, id: f.id }); };
    if (!F.fly) foeFall(w, f, dt);
    switch (f.k) {
      case 'rat': if (f.s === 0) { if (!foeWalk(w, f, f.dir * 50 * sp, dt)) f.dir *= -1; if (adx < 110 && Math.abs(dy) < 26 && f.t > .8 && Math.sign(dx) === f.dir) tel(1); } else if (f.s === 1) { if (f.t > .32) { f.s = 2; f.t = 0; f.vy = -120; } } else { if (!foeWalk(w, f, f.dir * 165 * sp, dt) || f.t > .9) { f.s = 0; f.t = 0; } } break;
      case 'zomb': if (!foeWalk(w, f, f.dir * 22 * sp, dt)) f.dir *= -1; if (adx < 90 && Math.abs(dy) < 30 && f.t > 1.4) { face(); f.t = 0; } break;
      case 'ghoul': if (f.s === 0) { if (!foeWalk(w, f, f.dir * 38 * sp, dt)) f.dir *= -1; if (adx < 84 && Math.abs(dy) < 40 && f.t > 1) { face(); tel(1); } } else if (f.s === 1) { if (f.t > .42) { f.s = 2; f.t = 0; f.vy = -230; f.g = false; f.vx = f.dir * 135; } } else { foeWalk(w, f, f.vx, dt, false); if (f.g && f.t > .1) { f.s = 0; f.t = 0; f.vx = 0; } } break;
      case 'snake': face(); if (f.s === 0) { if (f.t > 2 / sp && adx < 230) tel(1); } else if (f.t > .5) { f.s = 0; f.t = 0; shoot(w, f.x + f.dir * 10, f.y - 17, Math.atan2(P.y - 14 - f.y + 17, dx), 118 * sp, { k: 'bolt' }); emit(w, 'shoot', { x: f.x, y: f.y - 17 }); } break;
      case 'migo': flyX(w, f, near(f.x, clamp(P.x, f.hx - 90, f.hx + 90), 34 * sp * dt)); flyY(w, f, f.hy + Math.sin(f.t * 2.2) * 12); face(); f.c = (f.c || 0) + dt; if (f.c > 2.3 && adx < 140) { if (f.s !== 1) { f.s = 1; emit(w, 'tell', { x: f.x, y: f.y - 28, id: f.id }); } if (f.c > 2.8) { f.c = 0; f.s = 0; w.bul.push({ x: f.x, y: f.y, vx: 0, vy: 30, g: 200, r: 5, k: 'spore', t: 0 }); emit(w, 'shoot', { x: f.x, y: f.y }); } } break;
      case 'byak': face(); if (f.s === 0) { f.y = f.hy + Math.sin(f.t * 3) * 4; if (adx < 130 && dy > 10 && dy < 170 && f.t > 1.2) tel(1); } else if (f.s === 1) { f.y -= 20 * dt; if (f.t > .4) { f.s = 2; f.t = 0; f.ax = P.x; f.ay = P.y - 8; f.bx = f.x; f.by = f.y; } } else if (f.s === 2) { const u = f.t / .75 * sp, sg = Math.sign(f.ax - f.bx) || 1; const X = f.bx + (f.ax - f.bx + sg * 60) * u, Y = f.by + (f.ay - f.by) * Math.sin(Math.min(1, u) * Math.PI), hit = !flyOk(w, f, X, Y); if (!hit) { f.x = X; f.y = Y; } if (hit || u >= 1) { f.s = 3; f.t = 0; } } else { const X = near(f.x, f.hx, 70 * dt), Y = near(f.y, f.hy, 70 * dt); if (Y !== f.y && !flyOk(w, f, X, Y) && flyOk(w, f, f.x, Y)) f.y = Y; else if (X !== f.x && !flyOk(w, f, X, Y) && flyOk(w, f, X, f.y)) f.x = X; else if (flyOk(w, f, X, Y)) { f.x = X; f.y = Y; } else { f.hx = f.x; f.hy = f.y; } if (Math.abs(f.x - f.hx) < 2 && Math.abs(f.y - f.hy) < 6) { f.s = 0; f.t = 0; } } break;
      case 'moon': if (f.g) { if (f.t > 1 / sp) { face(); f.vy = -250; f.g = false; f.t = 0; f.vx = f.dir * (adx < 150 ? 72 : 30); emit(w, 'hop', { x: f.x, y: f.y }); } } else foeWalk(w, f, f.vx, dt, false); break;
      case 'hunt': { const lit = w.rings.find(r => !r.gone && Math.hypot(r.x - f.x, r.y - f.y) < 54), a = lit ? Math.atan2(f.y - lit.y, f.x - lit.x) : Math.atan2(P.y - 6 - f.y, dx), v = (lit ? 90 : 46) * sp; face(); if (adx < 230) { f.vx = near(f.vx, Math.cos(a) * v, 120 * dt); f.vy = near(f.vy, Math.sin(a) * v, 120 * dt); } else f.vx = f.vy = 0; f.x += f.vx * dt; f.y += f.vy * dt + Math.sin(f.t * 5) * .15; break; }
      case 'shan': if (f.s === 0) { if (!foeWalk(w, f, f.dir * 26, dt)) f.dir *= -1; if (adx < 170 && Math.abs(dy) < 26 && f.t > 1) { face(); tel(1); } } else if (f.s === 1) { if (f.t > .6) { f.s = 2; f.t = 0; } } else { const e = !foeWalk(w, f, f.dir * 215 * sp, dt); if (e || f.t > 1.3) { f.s = 0; f.t = 0; if (e && tilesHit(w, f.x + f.dir * 12 - 2, f.y - 20, f.x + f.dir * 12 + 2, f.y - 4)) { f.st = 1; emit(w, 'crash', { x: f.x, y: f.y - 14, k: 'rock' }); } } } break;
      case 'tcho': if (f.t > 1.1 && Math.sign(dx) !== f.dir && f.s === 0) { face(); f.t = .3; } if (f.s === 0) { if (adx > 60) foeWalk(w, f, f.dir * 26 * sp, dt); if (f.t > 2.2 && adx < 180) tel(1); } else if (f.t > .45) { f.s = 0; f.t = 0; w.bul.push({ x: f.x + f.dir * 10, y: f.y - 14, vx: f.dir * 190, vy: 0, back: f.dir * 190, r: 5, k: 'star', t: 0 }); emit(w, 'shoot', { x: f.x, y: f.y - 14 }); } break;
      case 'gaunt': face(); if (f.s === 0) { flyX(w, f, near(f.x, clamp(P.x, f.hx - 130, f.hx + 130), 74 * sp * dt)); flyY(w, f, near(f.y, f.hy + Math.sin(f.t * 3) * 6, 60 * dt)); if (Math.abs(P.x - f.x) < 14 && dy > 20 && f.t > 1.2) tel(1); } else if (f.s === 1) { if (f.t > .36) { f.s = 2; f.t = 0; f.vy = 60; } } else { f.vy = Math.min(300, f.vy + 900 * dt); const ny = f.y + f.vy * dt; if (tilesHit(w, f.x - F.hw + 2, f.y - 4, f.x + F.hw - 2, ny) || f.t > .9) { f.s = 0; f.t = 0; emit(w, 'crash', { x: f.x, y: f.y, k: 'dust' }); } else f.y = ny; } break;
      case 'hound': houndAI(w, f, dt); break;
    }
  }
  function houndAI(w, f, dt) {   // カドイヌ: 角から出て追ってくる。丸いもの (陣) の中には入れない
    const P = w.P, safe = w.rings.some(r => !r.gone && Math.hypot(r.x - P.x, r.y - P.y + 8) < 40) || w.bubble > 0;
    if (f.s === 0) { f.y = -999; if (f.t > (w.diff < 1 ? 2.6 : 1.9)) { const c = corner(w, P); if (c) { f.x = c[0]; f.y = c[1]; f.s = 1; f.t = 0; f.dir = P.x > f.x ? 1 : -1; emit(w, 'corner', { x: f.x, y: f.y - 10 }); } } }
    else if (f.s === 1) { if (f.t > .75) { const a = Math.atan2(P.y - 4 - f.y, P.x - f.x); f.vx = Math.cos(a) * 270; f.vy = Math.sin(a) * 270; f.s = 2; f.t = 0; f.dir = f.vx > 0 ? 1 : -1; emit(w, 'dash', { x: f.x, y: f.y - 10 }); } }
    else if (f.s === 2) { f.x += f.vx * dt; f.y += f.vy * dt; if (safe && Math.hypot(f.x - P.x, f.y - P.y) < 46) { f.s = 3; f.t = 0; f.vx *= -.6; f.vy = -120; w.houndN = (w.houndN || 0) + 1; emit(w, 'repel', { x: f.x, y: f.y - 10 }); } else if (f.t > .9) { f.s = 0; f.t = 0; } }
    else if (f.s === 3) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.t > .5) { f.s = 0; f.t = -1.2; } }
  }
  function corner(w, P) { const cx = Math.floor(P.x / S), cy = Math.floor(P.y / S); let best = null, bd = 1e9; for (let y = cy - 9; y < cy + 4; y++) for (let x = cx - 12; x <= cx + 12; x++) { if (y < 1 || solT(w, x, y)) continue; const v = solT(w, x, y - 1) || solT(w, x, y + 1), h = solT(w, x - 1, y) || solT(w, x + 1, y); if (!v || !h) continue; const d = Math.abs(Math.hypot((x - cx) * S, (y - cy) * S) - 110); if (d < bd) { bd = d; best = [x * S + 8, y * S + 16]; } } return best; }

  // ---------- しかけ ----------
  function stepDev(w, dt) {
    const P = w.P;
    for (const d of w.dev) {
      if (d.off > 0) d.off -= dt;
      switch (d.k) {
        case 'dummy': d.t = (d.t ?? 9) + dt; break;
        case 'wheel': d.a = (d.a || 0) + (d.spin || 0) * dt; d.spin = Math.max(0, (d.spin || 0) - 2.4 * dt); break;
        case 'plate': { let on = !d.heavy && P.ground && Math.abs(P.x - d.x) < 16 && Math.abs(P.y - d.y) < 6; for (const r of w.rings) if (r.kind === 'guta' && !r.gone && r.fire >= .1 && !r.nx && Math.abs(r.x - d.x) < 28 && Math.abs((r.ny < 0 ? r.y : (r.hit ? r.gy : -999)) - d.y) < 8) on = true; for (const b of w.dev) if (b.k === 'box' && Math.abs(b.x - d.x) < 20 && Math.abs(b.y - d.y) < 6) on = true; if (!d.heavy) for (const f of w.foes) if (!f.ko && Math.abs(f.x - d.x) < 14 && Math.abs(f.y - d.y) < 6) on = true; const was = d.down; d.down = on ? 1 : 0; if (on && !was) emit(w, 'plate', { x: d.x, y: d.y }); if (on) { d.hold = d.keep || 0; if (!w.ch['h' + d.ch]) emit(w, 'gate', { ch: d.ch, x: d.x, y: d.y }); w.ch['h' + d.ch] = 1; } else if (d.stay) { } else if (w.ch['h' + d.ch]) { d.hold -= dt; if (d.hold <= 0 && !gateBusy(w, d.ch)) { w.ch['h' + d.ch] = 0; for (const f of w.foes) unstick(w, f); emit(w, 'shut', { ch: d.ch }); } } break; }
        case 'box': { d.vx = near(d.vx || 0, 0, 260 * dt); d.vy = Math.min(320, (d.vy || 0) + 800 * dt); const nx = d.x + d.vx * dt; if (Math.abs(d.vx) > 1 && !tilesHit(w, nx - 12, d.y - 24, nx + 12, d.y - 1)) { const inP = P.y > d.y - 23 && P.y - HH < d.y && Math.abs(P.x - nx) < 18; if (!inP) d.x = nx; else if (!tilesHit(w, P.x + d.vx * dt - HW, P.y - HH, P.x + d.vx * dt + HW, P.y)) { P.x += d.vx * dt; d.x = nx; } } const ny = d.y + d.vy * dt; if (tilesHit(w, d.x - 11, d.y - 2, d.x + 11, ny)) { if (d.vy > 100) emit(w, 'crash', { x: d.x, y: d.y, k: 'rock' }); d.y = Math.floor(ny / S) * S; d.vy = 0; } else d.y = ny; if (d.y > w.H * S + 60) { d.x = w.st.dev[d.i].x; d.y = w.st.dev[d.i].y; d.vx = d.vy = 0; } break; }
        case 'fall': if (P.plat === 1e5 + d.i && !d.tr) { d.tr = .001; emit(w, 'creak', { x: d.x, y: d.y }); } if (d.tr) { d.tr += dt; if (d.tr > .55 && !(d.off > 0) && !d.fell) { d.off = 2.6; d.fell = 1; emit(w, 'crash', { x: d.x, y: d.y, k: 'dust' }); } if (d.fell && !(d.off > 0)) { d.fell = d.tr = 0; } } break;
        case 'drip': d.t = (d.t || 0) + dt; if (d.t > (d.cd || 0) && Math.abs(P.x - d.x) < 26 && P.y > d.y && P.y < d.y + 230) { d.t = 0; d.cd = 2.4; w.haz.push({ k: 'icicle', x: d.x, y: d.y + 12, t: 0, tel: .38, act: 3, fallable: 1 }); emit(w, 'creak', { x: d.x, y: d.y }); } break;
        case 'lamp': break;
        case 'heart': if (!d.got && Math.abs(P.x - d.x) < 14 && Math.abs(P.y - 12 - d.y) < 22 && (w.hp < w.maxHp || !d.tmp)) { d.got = 1; w.hp < w.maxHp ? heal(w, 1) : bond(w, 10); } break;
        case 'orb': if (!d.got && Math.abs(P.x - d.x) < 16 && Math.abs(P.y - 14 - d.y) < 24) { d.got = 1; bond(w, 100); emit(w, 'orb', { x: d.x, y: d.y }); } break;
        case 'chest': if (!(w.chest & d.bit) && Math.abs(P.x - d.x) < 14 && Math.abs(P.y - d.y) < 14) { w.chest |= d.bit; emit(w, 'chest', { x: d.x, y: d.y, item: d.item, bit: d.bit }); } break;
        case 'light': beam(w, d); break;
        case 'door': if (d.cd > 0) d.cd -= dt; else if (Math.abs(P.x - d.x) < 9 && Math.abs(P.y - d.y) < 10 && P.inv <= 9) { const o = w.dev.find(q => q.k === 'door' && q.id === d.id && q !== d); if (o) { emit(w, 'warp', { x: P.x, y: P.y - 14, tx: o.x, ty: o.y - 14 }); P.x = o.x; P.y = o.y; P.vx = P.vy = 0; P.plat = 0; o.cd = 1.2; d.cd = 1.2; } } break;
      }
    }
    for (const t of w.st.trigs || []) if (!w.trig[t.id] && (!t.need || w.trig[t.need]) && P.x > t.x0 * S && P.x < t.x1 * S && P.y > (t.y0 || 0) * S && P.y - 4 < (t.y1 || 999) * S && P.dead <= 0 && !w.over && (!t.ground || P.ground)) { w.trig[t.id] = 1; const old = t.join && w.known[t.join]; if (t.join) { if (!old) join(w, t.join, t.out); else if (!w.party.includes(t.join)) { slot(w, t.join, t.out); emit(w, 'party', {}); } }   // 2回目からは、だまって入れかわる
      if (t.boss) startBoss(w, t); if (t.hound) w.foes.push(mkFoe(w, 'hound', P.x, -999, { hx: 0, hy: 0 })); if (t.calm) w.foes = w.foes.filter(f => f.k !== 'hound'); if (t.party) { w.party = t.party.slice(); w.cur = 0; emit(w, 'party', {}); } if (t.bgm) { w.bgm = t.bgm; emit(w, 'bgm', { k: t.bgm }); } if (!old) emit(w, 'trig', { id: t.id, scene: t.scene }); }
    for (const f of w.fl) if (f.lv !== f.to) { const o = f.lv; f.lv = near(f.lv, f.to, 42 * dt); if (f.lv === f.to) emit(w, 'tideend', {}); for (const r of w.rings) if (r.floe && Math.abs(r.y - o) < 3 && r.x > f.x0 && r.x < f.x1) r.y = f.lv; }
    for (const f of w.fl) if (f.wave) { f.to = f.lv = f.base + Math.sin(w.time / f.wave * 2 * Math.PI) * f.amp; }
  }
  // 閉まった門にはさまった敵を、近い側の外へ出す
  function unstick(w, f) { const F = FOE[f.k], hit = x => tilesHit(w, x - F.hw + 1, f.y - F.hh + 1, x + F.hw - 1, f.y - 2); if (f.ko || F.ghost || !hit(f.x)) return; for (let k = 2; k <= 48; k += 2) for (const x of [f.x - k, f.x + k]) if (!hit(x)) { f.x = x; return; } }
  function gateBusy(w, ch) { const P = w.P; for (let ty = Math.floor((P.y - HH) / S); ty <= Math.floor((P.y - 1) / S); ty++) for (let tx = Math.floor((P.x - HW - 2) / S); tx <= Math.floor((P.x + HW + 2) / S); tx++) if (tile(w, tx, ty) === 48 + +ch) return true; return false; }
  // 4体そろっていたら out と、いなければ、このステージにいらない相手と入れかわる
  function slot(w, k, out) { if (w.party.length < 4) { w.party.push(k); return; } let j = w.party.indexOf(out); if (j < 0) for (let i = 0; i < 4; i++) if (!w.st.need.includes(w.party[i]) && !(w.st.joins || []).includes(w.party[i])) j = i; w.party[j < 0 ? 3 : j] = k; }
  function join(w, k, out) { if (!w.know.includes(k)) w.know.push(k); if (!w.party.includes(k)) slot(w, k, out); w.cur = w.party.indexOf(k); emit(w, 'join', { k, x: w.P.x, y: w.P.y - 20 }); }
  function beam(w, d) {   // 光: タテノコの盾で曲がる。床の盾は上へ、上からの光は投げた向きへ
    let x = d.x, y = d.y, dx = d.dx, dy = d.dy, pts = [[x, y]]; const used = {};
    for (let i = 0; i < 260; i++) {
      x += dx * 4; y += dy * 4; if (solid(w, x, y, 1)) break; let turned = false;
      for (const r of w.rings) if (r.kind === 'tate' && r.fire >= 0 && !r.gone && !used[r.id]) { const B = r.ny < 0 ? [r.x - 14, r.y - r.len, r.x + 14, r.y] : r.nx ? [Math.min(r.x, r.x + r.nx * 14), r.y - 26, Math.max(r.x, r.x + r.nx * 14), r.y + 26] : [r.x - 32, r.y + r.len - 4, r.x + 32, r.y + r.len + 4]; if (x >= B[0] && x <= B[2] && y >= B[1] && y <= B[3]) { used[r.id] = 1; if (dx && !r.nx) x = r.x; if (dy && r.ny) y = clamp(y, B[1], B[3]); pts.push([x, y]); if (dx) { dx = 0; dy = r.ny > 0 ? 1 : -1; } else { dy = 0; dx = r.nx || r.dir; } turned = true; break; } }
      if (turned) continue;
      for (const l of w.dev) if (l.k === 'lens' && Math.abs(l.x - x) < 10 && Math.abs(l.y - y) < 10 && !l.on) { l.on = 1; emit(w, 'lens', { x: l.x, y: l.y }); chan(w, l.ch); }
      if (dy > 0 || dx) for (const f of w.foes) if (f.k === 'hunt' && !f.ko && Math.abs(f.x - x) < 10 && Math.abs(f.y - 12 - y) < 12) hitFoe(w, f, 9, 'tate');
    }
    pts.push([x, y]); d.pts = pts;
  }

  // ---------- 進行 ----------
  function startBoss(w, t) { const A = t.arena; w.lock = [A[0] * S, A[1] * S, A[2] * S, A[3] * S]; root.BOSS && root.BOSS.start(w, t.boss, w.lock); w.bossOn = true; }
  function step(w, inp, dt = DT) {
    w.time += dt; if (!w.done) w.playT += dt; const P = w.P; if (!w.woke && (inp.l || inp.r || inp.u || inp.d || inp.jump || inp.cast)) w.woke = 1;   // 最初の操作までは、敵が待ってくれる
    if (inp.sel != null && inp.sel < w.party.length) { w.cur = inp.sel; emit(w, 'swap', {}); }
    if (inp.swap && w.party.length) { w.cur = (w.cur + inp.swap + w.party.length) % w.party.length; emit(w, 'swap', {}); }
    const act = P.dead <= 0 && w.over <= 0 && P.hurt <= 0; if (inp.castP && act) cast(w, inp);
    solids(w); stepPlayer(w, inp, dt);
    if (P.y < 2 && !P.dead) { P.y = 2; if (P.vy < 0) P.vy = 0; }   // 画面の上へは出られない
    if (!P.dead && !P.dash && !(w.over > 0) && boxHit(w, P.x, P.y)) {   // 壁や動く箱にはさまったら、近くの空いた所へ出す
      P.bury = (P.bury || 0) + dt; if (P.bury > .12) { let ok = false; for (let k = 2; k <= 30 && !ok; k += 2) for (const [a, b] of [[0, -k], [-k, 0], [k, 0], [0, k], [-k, -k], [k, -k]]) if (!boxHit(w, P.x + a, P.y + b)) { P.x += a; P.y += b; ok = true; break; } if (!ok) { P.x = P.sx; P.y = P.sy; } P.bury = 0; P.plat = P.climb = P.stick = 0; P.pull = null; }
    } else P.bury = 0;
    if (w.lock && w.bossOn) { P.x = clamp(P.x, w.lock[0] + HW, w.lock[2] - HW); if (P.y < w.lock[1] - 60 || P.y > w.lock[3] + 60) { P.x = (w.lock[0] + w.lock[2]) / 2; P.y = w.lock[3]; P.vx = P.vy = 0; P.plat = P.climb = P.stick = 0; P.pull = P.dash = null; } }
    const wait = inp.cast; w.shots = w.shots.filter(s => !stepShot(w, s, dt));
    for (const r of w.rings.slice()) if (!r.gone) stepRing(w, r, dt, wait); w.rings = w.rings.filter(r => !r.gone);
    for (const t of w.thr) t.t += dt; w.thr = w.thr.filter(t => t.t < t.life);
    stepKasane(w, inp, dt);
    if (w.tasks.length) { for (const t of w.tasks) t.t -= dt; const due = w.tasks.filter(t => t.t <= 0); if (due.length) { w.tasks = w.tasks.filter(t => t.t > 0); for (const t of due) { if (t.k === 'brk') { if (tile(w, t.x, t.y) === C(t.c)) { setTile(w, t.x, t.y, DOT); emit(w, 'break', { c: t.c, x: t.x * S + 8, y: t.y * S + 8 }); } } else if (t.k === 'chan') chan(w, t.ch); else if (t.k === 'haz') w.haz.push(t.h); } } }
    for (const f of w.foes) stepFoe(w, f, dt); w.foes = w.foes.filter(f => f.ko < 8.5);
    stepHaz(w, dt); if (w.boss && w.bossOn) root.BOSS.step(w, dt); stepBul(w, dt); stepDev(w, dt);
    if (P.dead <= 0 && !w.over) {
      w.st.shards.forEach((s, i) => { if (!w.shard[i] && Math.abs(s[0] * S + 8 - P.x) < 15 && Math.abs(s[1] * S - (P.y - 14)) < 22) { w.shard[i] = 1; w.stats.shard++; bond(w, 6); emit(w, 'shard', { x: s[0] * S + 8, y: s[1] * S }); } });
      w.st.cps.forEach((c, i) => { if (i !== w.cp && (i > w.cp || w.st.vertical) && Math.abs(P.x - c[0] * S) < 20 && Math.abs(P.y - c[1] * S) < 20 && P.ground) { w.cp = i; if (w.hp < w.maxHp) heal(w, 2); emit(w, 'check', { x: c[0] * S, y: c[1] * S }); } });
      if (!w.goal && w.boss && w.boss.dead > 3) { const n = w.st.rush && w.st.rush[w.st.rush.indexOf(w.boss.k) + 1]; if (n) { root.BOSS.start(w, n, w.lock); heal(w, 2); } else { w.goal = w.st.bossGoal; w.lock = null; emit(w, 'goalopen', { x: w.goal[0] * S, y: w.goal[1] * S }); } }
      const g = w.goal; if (g && !w.done && Math.abs(P.x - g[0] * S) < 14 && Math.abs(P.y - g[1] * S) < 20 && P.ground) { w.done = true; emit(w, 'goal', { x: g[0] * S, y: g[1] * S }); }
    }
  }
  root.CORE = { S, HW, HH, T, SK, FAMS, FOE, KASANE, createWorld, cloneWorld, step, solid, solT, tile, tilesHit, boxHit, leafBox, bub, area, jetBox, jetOn, hazBox, moverPos, emit, shoot, near, clamp, rand, hurt, mkFoe, hitBoss, later, heal, join, fluidAt, py, retry, snap, restore };
})(typeof window !== 'undefined' ? window : globalThis);
