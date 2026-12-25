// 全ステージの地形。B は左から右へ地面をのばしていく道具。数字はマス (16ドット)
(function (root) {
  const DOTC = 46;
  class B {
    constructor(o) { Object.assign(this, { H: 40, gy: 28, ceil: null, cols: [], ops: [], sx: 0, foes: [], dev: [], shards: [], cps: [], hints: [], fluids: [], winds: [], trigs: [], deco: [], rooms: [], ice: 0 }, o); this.cave = this.ceil != null; this.solid(2); }
    get x() { return this.cols.length; }
    solid(n) { this.sx = this.x; for (let i = 0; i < n; i++) this.cols.push({ t: 1 }); return this; }
    // 地面。ceil=天井の下端の行 (null なら空)
    flat(n, o = {}) { this.sx = this.x; const c = 'ceil' in o ? o.ceil : this.ceil; for (let i = 0; i < n; i++) this.cols.push({ g: this.gy, c, i: o.ice ?? this.ice }); return this; }
    // 洞くつ (ceil つきで作った面) は、地面といっしょに天井も動く
    up(k) { this.gy -= k; if (this.cave) this.ceil -= k; return this; } down(k) { return this.up(-k); }
    // 格子の部屋。カドイヌの角とびでだけ入れる
    vault(x, u, item) { return this.put('S', x, u, x + 4, u).put('S', x, u + 4, x + 4, u + 4).put('S', x + 4, u + 1, x + 4, u + 3).put('N', x, u + 1, x, u + 3).chest(x + 2.5, u + 0, item); }
    steps(n, k, w = 4) { for (let i = 0; i < n; i++) { this.up(k); this.flat(w); } return this; }
    pit(n, o = {}) { this.sx = this.x; const c = 'ceil' in o ? o.ceil : this.ceil; for (let i = 0; i < n; i++) this.cols.push({ g: this.H + 1, c }); return this; }
    spikes(n, d = 3) { this.sx = this.x; for (let i = 0; i < n; i++) this.cols.push({ g: this.gy + d, c: this.ceil, s: 1 }); return this; }
    // 水や溶岩のたまり。lv=地面から何マス下が水面か
    pool(n, d, k = 'w', o = {}) { this.sx = this.x; const x0 = this.x, c = 'ceil' in o ? o.ceil : this.ceil; for (let i = 0; i < n; i++) this.cols.push({ g: this.gy + d, c }); const lv = (this.gy + (o.lv ?? .4)) * 16; this.fluids.push({ x0: x0 * 16, x1: this.x * 16, y0: (o.top ?? (this.gy - 14)) * 16, y1: (this.gy + d) * 16, k, lv, hi: o.hi != null ? (this.gy - o.hi) * 16 : lv, lo: o.lo != null ? (this.gy + o.lo) * 16 : lv, ...(o.wave ? { wave: o.wave, base: lv, amp: o.amp || 8 } : {}) }); return this; }
    // 上からの岩にはさまれた、ふさがった通り道
    block(c, w = 2, h = 6, side = 2) { this.sx = this.x; const g = this.gy, top = g - h; for (let i = 0; i < w + side * 2; i++) this.cols.push({ g, c: top - 1, i: this.ice }); this.put(c, side, h, side + w - 1, 1); return this; }
    room(n, h, o = {}) { const c = this.ceil; this.ceil = this.gy - h - 1; this.rooms.push([this.x, this.ceil + 1, this.x + n - 1, this.gy - 1]); this.flat(n, o); this.ceil = c; return this; }
    // 直前の区間の左端からの位置。up=地面から上へ何マス
    put(c, x0, u0, x1 = x0, u1 = u0) { const g = this.gy, s = this.sx; this.ops.push([c, s + Math.min(x0, x1), g - Math.max(u0, u1), s + Math.max(x0, x1), g - Math.min(u0, u1)]); return this; }
    abs(c, x0, y0, x1, y1) { this.ops.push([c, x0, y0, x1, y1]); return this; }
    P(x, u) { return [this.sx + x, this.gy - u]; }
    foe(k, x, u = 0, d) { const p = this.P(x, u); this.foes.push({ k, x: p[0], y: p[1], ...(d ? { d } : {}) }); return this; }
    shard(x, u = 1.5) { const p = this.P(x, u); this.shards.push(p); return this; }
    row(x, u, n, g = 1.6) { for (let i = 0; i < n; i++) this.shard(x + i * g, u); return this; }
    cp(x) { this.cps.push(this.P(x, 0)); return this; }
    hint(t, x = 2, w = 7) { const p = this.P(x, 0), [a, b] = [].concat(t); this.hints.push({ x: p[0], y: p[1], t: a, ...(b ? { tt: b } : {}), w }); return this; }   // t は文か、[文, タッチのときの文]
    d(k, x, u, o = {}) { const p = this.P(x, u); this.dev.push({ k, x: p[0] * 16, y: p[1] * 16, ...o }); return this; }
    gate(ch, x, h = 6, w = 2) { return this.put(String(ch), x, h, x + w - 1, 1); }
    chest(x, u, item) { return this.d('chest', x, u, { item }); }
    mover(x0, u0, x1, u1, sec = 3, w = 48, ph = 0) { const a = this.P(x0, u0), b = this.P(x1, u1); this.dev.push({ k: 'mover', x: a[0] * 16, y: a[1] * 16, w, sec, ph, path: [[a[0] * 16, a[1] * 16], [b[0] * 16, b[1] * 16]] }); return this; }
    fall(x, u, w = 40) { return this.d('fall', x, u, { w }); }
    jet(x, u, dx, dy, len = 48, per = 0, ph = 0) { return this.d('jet', x, u, { dx, dy, len, per, ph }); }
    wind(x0, u1, x1, u0, ax, per = 0, ph = 0) { const s = this.sx, g = this.gy; this.winds.push({ x0: (s + x0) * 16, x1: (s + x1) * 16, y0: (g - u1) * 16, y1: (g - u0) * 16, ax, per, ph }); return this; }
    trig(id, x, o = {}) { const s = this.sx + x; this.trigs.push({ id, x0: s, x1: s + (o.w || 2), ...o }); return this; }
    plat(x0, u, x1) { return this.put('=', x0, u, x1, u); }
    npc(k, x, u = 0, o = {}) { const p = this.P(x, u); this.deco.push({ k, x: p[0], y: p[1], ...o }); return this; }
    goalAt(x) { this.goal = this.P(x, 0); return this; }
    arena(k, n = 27, h = 14, o = {}) {   // ボスの部屋
      const c = this.ceil; this.flat(6).cp(3); this.ceil = this.gy - h - 1; const x0 = this.x; this.flat(n + 2); const g = this.gy; this.ceil = c; this.sx = x0;
      this.trigs.push({ id: 'boss', x0: x0 + 3, x1: x0 + 9, y0: g - h, y1: g + 1, boss: k, scene: 'boss_' + k, arena: [x0, g - h, x0 + n, g] }); this.bossGoal = [x0 + Math.floor(n / 2), g]; this.arenaAt = [x0, g - h, x0 + n, g]; return this;
    }
    shift() {   // いちばん高い地面の上に空を、低い地面の下に土を残すように、全体を上下へずらす
      const gs = this.cols.filter(c => !c.t && c.g < 200 && c.g <= this.H).map(c => c.g).concat(this.cps.map(c => c[1])), fl = this.fluids.map(f => f.y1 / 16), top = Math.min(...gs, ...this.ops.map(o => Math.min(o[4], o[2] + 3))), o = 14 - top, H = Math.max(...gs, ...fl) + o + 9; if (!o && H === this.H) return;
      for (const c of this.cols) if (!c.t) { c.g = c.g > this.H ? H + 1 : c.g + o; if (c.c != null) c.c += o; } for (const p of this.ops) { p[2] += o; p[4] += o; }
      const px = o * 16; for (const l of [this.foes, this.hints, this.deco]) for (const f of l) f.y += o; for (const d of this.dev) { d.y += px; if (d.path) d.path.forEach(p => { p[1] += px; }); } for (const l of [this.shards, this.cps]) for (const p of l) p[1] += o;
      for (const f of this.fluids) for (const k of ['y0', 'y1', 'lv', 'hi', 'lo', 'base']) if (f[k] != null) f[k] += px; for (const z of this.winds) { z.y0 += px; z.y1 += px; } for (const t of this.trigs) { if (t.y0 != null) { t.y0 += o; t.y1 += o; } if (t.arena) { t.arena[1] += o; t.arena[3] += o; } }
      for (const r of this.rooms) { r[1] += o; r[3] += o; } for (const k of ['goal', 'bossGoal']) if (this[k]) this[k][1] += o; if (this.arenaAt) { this.arenaAt[1] += o; this.arenaAt[3] += o; } this.H = H;
    }
    done(meta) {
      this.flat(3); this.solid(3); if (!this.vertical) this.shift(); const W = this.x, H = this.H, g = new Uint8Array(W * H).fill(83);
      this.cols.forEach((c, x) => { if (c.t) return; for (let y = 0; y < H; y++) { let v = 83; if ((c.c == null || y > c.c) && y < c.g) v = DOTC; else if (y === c.g && c.i) v = 73; if (c.s && y === c.g - 1) v = 94; g[y * W + x] = v; } });
      for (const [c, x0, y0, x1, y1] of this.ops) for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) g[y * W + x] = c.charCodeAt(0);
      const o = { g, w: W, h: H }; for (const k of ['foes', 'dev', 'shards', 'cps', 'hints', 'fluids', 'winds', 'trigs', 'deco', 'rooms', 'goal', 'bossGoal', 'vertical', 'rush', 'arenaAt']) o[k] = this[k];
      o.start = o.cps[0]; return Object.assign(o, meta);
    }
  }
  const HFK = ['hino', 'fuka', 'kuro'], ST = {};
  const def = (id, meta, fn) => { let c = null; ST[id] = { id, ...meta, build() { return c || (c = signs(fn({ id, ...meta }))); } }; };

  // ---------- 物の場所とり (ドット。左、上、右、下) ----------
  const BOX = { chest: [16, 28], torch: [12, 40], dummy: [14, 36], plate: [20, 14], box: [12, 24], bell: [14, 28], heart: [12, 12, 12], orb: [16, 16, 16], wheel: [24, 24, 24], lens: [14, 14, 14] };
  // かざりや看板が重なってはいけない物の一覧
  function boxes(st) {
    const L = [], add = (x, y, [w, u, d = 0]) => L.push([x - w, y - u, x + w, y + d]);
    for (const c of st.cps) add(c[0] * 16, c[1] * 16, [13, 48]); for (const d of st.deco) add(d.x * 16, d.y * 16, [26, 44]); for (const d of st.dev) if (BOX[d.k]) add(d.x, d.y, BOX[d.k]);
    for (const d of st.dev) if (d.k === 'light') { let n = 0; const wall = i => { const c = st.g[Math.floor((d.y + d.dy * i) / 16) * st.w + Math.floor((d.x + d.dx * i) / 16)]; return c === 83 || c === undefined; }; while (n < 640 && !wall(n)) n += 8; L.push([Math.min(d.x, d.x + d.dx * n) - 14, Math.min(d.y, d.y + d.dy * n) - 14, Math.max(d.x, d.x + d.dx * n) + 14, Math.max(d.y, d.y + d.dy * n) + 14]); }   // 光の通り道
    for (const g of [st.goal, st.bossGoal]) if (g) add(g[0] * 16, g[1] * 16, [46, 60]); return L;
  }
  const hits = (L, b) => L.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]);
  // 看板を、壁や物に重ならず、足もとに地面がある いちばん近い所に立てる。せまくて立てられなければ、看板なしで文字だけ出す
  function signs(st) {
    const L = boxes(st), at = (x, y) => { const X = Math.floor(x / 16), Y = Math.floor(y / 16); return X < 0 || Y < 0 || X >= st.w || Y >= st.h ? 83 : st.g[Y * st.w + X]; }, solid = c => c === 83 || c === 73;
    for (const h of st.hints) {
      h.sign = null; if (h.x <= 0 || h.bare) continue; const x0 = Math.round(h.x * 16 + 8);
      for (let i = 0; i < 56 && !h.sign; i++) {
        const x = x0 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 4; let y = Math.round(h.y) * 16; if (solid(at(x, y - 4))) continue; for (let n = 0; n < 8 && !solid(at(x, y + 4)); n++) y += 16;
        const b = [x - 10, y - 24, x + 10, y]; let ok = !hits(L, b); for (const X of [x - 10, x, x + 9]) { if (!solid(at(X, y + 4))) ok = false; for (const Y of [y - 4, y - 23]) if (at(X, Y) !== DOTC) ok = false; } if (st.fluids.some(f => x > f.x0 - 12 && x < f.x1 + 12 && y > Math.min(f.lv, f.hi ?? f.lv) && y <= f.y1)) ok = false;
        if (ok) h.sign = [x, y];
      }
      if (h.sign) L.push([h.sign[0] - 10, h.sign[1] - 24, h.sign[0] + 10, h.sign[1]]);
    }
    return st;
  }

  // ---------- 序章 ----------
  def('0-1', { area: 0, theme: 'forest', name: 'はじまりの陣', need: [], bgm: 'forest' }, m => {
    const L = root.LEVEL0, W = L.w, H = L.h, g = new Uint8Array(W * H); L.rows.forEach((r, y) => { for (let x = 0; x < W; x++) g[y * W + x] = { G: 48, F: 49 }[r[x]] || r.charCodeAt(x); });
    const y = { ledge: 19, vine: 10, wheel: 14, stream: 19 }, T = {
      move: '{mv} で走る。{j} でジャンプ。長く押すと高く跳ぶよ', cast: '{c} で魔法陣を投げる。かかしに当ててみよう', far: '{far} で投げると、もっと遠くへ届く。奥のかかしをねらおう', thorn: 'いばらは、火で燃やせる', crack: 'ひび割れた壁に当てると、爆風で壊せる。近くにいると自分も飛ばされるから、少し離れて投げよう',
      column: '{down} で足もとへ。フカキモンの水柱で、がけの上へ', stream: '石の柱に、右側から陣を投げよう。水の流れに乗れば谷を越えられる', ledge: 'クロキメェの葉は足場になる。がけの壁へ、ジャンプの途中で陣を投げてつぎつぎ登ろう', vine: '{upc} で天井へ。のびたつるは {up} で登れる', wheel: '水車を回すと門が開く。呼ぶマギモンは {sw} で切り替え', plaza: '松明を3つともすと、奥の門が開く', goal: '光る陣に入ると、ステージクリア' };
    return Object.assign({
      g, w: W, h: H, start: L.start, cps: L.cps, goal: L.goal, shards: L.shards.slice(0, 10), foes: [], fluids: [], winds: [], deco: L.mons.map(q => ({ k: q.k, x: q.x, y: q.y, join: q.k })), rooms: [[104, 2, 115, 9], [116, 2, 127, 13], [128, 5, 149, 13], [162, 22, 166, 24], [190, 19, 205, 24]],
      dev: [...L.dummies.map(q => ({ k: 'dummy', x: q[0] * 16, y: q[1] * 16 })), ...L.torches.map(q => ({ k: 'torch', x: q[0] * 16, y: q[1] * 16, ch: 1 })), { k: 'wheel', x: L.wheel[0] * 16, y: L.wheel[1] * 16, ch: 0 }, { k: 'chest', x: 165.6 * 16, y: 25 * 16, item: 'h_ribbon' }],
      trigs: L.mons.map(q => ({ id: 'join_' + q.k, x0: q.x - 1.5, x1: q.x + 1.5, y0: q.y - 7, y1: q.y + 1, join: q.k, scene: 'join_' + q.k })).concat([{ id: 'open', x0: 3, x1: 9, scene: 'p_start' }, { id: 'pend', x0: 195, x1: 200, scene: 'p_end' }]),
      hints: L.hints.concat([[28, 'far']]).sort((a, b) => a[0] - b[0]).map(([x, k]) => ({ x: x + 2.5, y: y[k] || 25, t: T[k], w: 9, bare: k === 'far' })).filter(h => h.t),
    }, m);
  });

  // ---------- 1 きりのもり ----------
  def('1-1', { area: 1, theme: 'forest', name: 'こもれびの小道', need: HFK, bgm: 'forest' }, m => new B({ gy: 28 })
    .flat(14).cp(4).hint('敵には陣をぶつけよう。火柱はとくに強いよ', 9, 6).foe('rat', 13)
    .flat(12).foe('rat', 6).foe('rat', 9).shard(5, 3)
    .pit(4).shard(1.5, 3).flat(6).up(3).flat(10).foe('moon', 6).shard(9, 1.5)
    .down(3).flat(12).plat(3, 4, 6).plat(8, 7, 11).foe('byak', 7, 9).shard(9.5, 8.5).foe('rat', 9).hint('細い足場は、下から跳んで乗れる。{drop} で下りられるよ', 1, 11)
    .block('T').flat(8).cp(3).foe('moon', 6)
    .up(7).flat(12).foe('rat', 8).shard(3, 1.5).hint('高いがけは、水柱でも葉でも登れる。好きなほうでいこう', -4, 6)
    .pit(5).flat(3).pit(5).shard(2, 3.5).flat(10).foe('byak', 4, 7).foe('ghoul', 7)
    .block('C').flat(5)
    .put('.', -9, 14, -6, 8).put('S', -9, 7, -6, 7)
    .flat(9).cp(4).hint(['{c} を押しつづけると、放すまで技が出ない。敵が陣に乗るのを待ってみよう', '陣ボタンは、指を放したときに投げる。引いて向きを決めて、敵が近づいたら放そう'], 2, 7).down(4).flat(8).foe('moon', 4).foe('rat', 6)
    .spikes(5).shard(2, 4).flat(5).spikes(5).flat(8).foe('byak', 1, 7)
    .up(6).flat(6).up(6).flat(12).shard(5, 1.5).foe('ghoul', 9)
    .room(22, 9).cp(2).d('wheel', 10, 5, { ch: 1 }).gate(1, 17, 9).foe('zomb', 13).shard(5, 7.5).chest(20.5, 0, 't_shroom').put('S', 19, 9, 19, 5)
    .down(5).flat(14).foe('rat', 5).foe('moon', 9).foe('byak', 7, 8).shard(12, 3).flat(12).cp(3).goalAt(9).done(m));

  def('1-2', { area: 1, theme: 'forest', name: '糸の谷', need: HFK, joins: 'aya', bgm: 'forest' }, m => new B({ gy: 24 })
    .flat(12).cp(4).foe('rat', 11).pit(4).flat(10).foe('byak', 6, 8).foe('rat', 7).shard(5, 1.5)
    .down(3).flat(6).spikes(6).plat(2, 1, 3).shard(2.5, 4).flat(9).foe('ghoul', 5)
    .flat(16).cp(3).npc('aya', 9, 0, { join: 'aya' }).trig('join_aya', 7, { join: 'aya', scene: 'join_aya' })
    .flat(10).hint('{down} で足もとに陣。つぎに正面の壁へ投げると、2つの陣のあいだに糸がかかる', 5, 8).pit(12).shard(6, 3).up(3).flat(12).foe('moon', 7).cp(9)
    .pit(9).up(4).flat(4).pit(9).shard(4, 2).up(1).flat(10).foe('byak', 5, 7).hint('{down} のつぎに {upc}。まっすぐ上にかけた糸は、登れる', 7, 6)
    .up(12).flat(9, { ceil: 0 }).cp(3).shard(6, 1.5).foe('ghoul', 6)
    .abs('S', 104, 0, 116, 1)
    .down(9).flat(12).foe('rat', 4).foe('rat', 7).foe('snake', 10).hint('ローブの敵は弾をうつ。すきを見て近づこう', 2, 6)
    .block('T').flat(4).spikes(12, 4).shard(6, 5).plat(5, 2, 7).flat(10).cp(4).foe('snake', 8)
    .up(5).flat(8).foe('byak', 4, 8).pit(13).shard(6, 4).up(2).flat(12).shard(8, 1.5).foe('zomb', 7)
    .block('C').flat(6).put('.', 1, 12, 4, 8).put('S', 0, 7, 5, 7).chest(3, 7, 'h_flower')
    .flat(16).cp(4).foe('moon', 9).shard(12, 3.5).goalAt(13).done(m));

  def('1-3', { area: 1, theme: 'forest', name: '霧の大樹', need: ['hino', 'fuka', 'kuro', 'aya'], bgm: 'tower', vertical: 1, dark: 0, fog: 1 }, m => {
    const b = new B({ H: 118, gy: 114, vertical: 1 }); b.flat(38); const p = (x0, y, x1, c = '=') => b.abs(c, x0, y, x1, y), r = (x0, y0, x1, y1, c = 'S') => b.abs(c, x0, y0, x1, y1), F = (k, x, y) => b.foes.push({ k, x, y }), D = (k, x, y, o) => b.dev.push({ k, x: x * 16, y: y * 16, ...o }), Q = (x, y) => b.shards.push([x, y]), C = (x, y) => b.cps.push([x, y]);
    r(2, 0, 39, 5); C(6, 114); b.hints.push({ x: 10, y: 114, t: '大きな木の中を、上へ上へと登っていこう', w: 8 });
    r(30, 109, 39, 113); r(2, 104, 12, 106); p(14, 106, 19); F('moon', 20, 114); F('rat', 34, 109); Q(24, 107);
    r(2, 104, 26, 105); C(8, 104); F('zomb', 18, 104); r(30, 97, 39, 98); Q(36, 95); p(24, 100, 28); F('byak', 20, 97);
    r(2, 92, 22, 93); C(17, 92); F('snake', 8, 92); r(2, 84, 5, 91); Q(9, 89); r(12, 80, 39, 81); p(6, 86, 9);
    r(28, 74, 39, 75); C(30, 80); F('moon', 20, 80); r(2, 68, 24, 69); Q(33, 72); F('gaunt', 27, 70); D('wheel', 14, 73, { ch: 2 }); r(2, 70, 4, 80); r(26, 76, 27, 79, '2'); 
    C(10, 68); F('ghoul', 22, 68); r(30, 62, 39, 63); p(25, 65, 28); r(2, 56, 26, 57); r(18, 58, 19, 61); r(18, 62, 19, 67, 'T'); Q(23, 60); F('byak', 34, 60);
    C(22, 56); F('snake', 8, 56); D('torch', 5, 56, { ch: 3 }); r(27, 56, 30, 57, '3'); r(31, 50, 39, 57); r(2, 44, 28, 45); p(23, 52, 26); p(26, 48, 29); Q(12, 53); F('gaunt', 14, 48);
    C(20, 44); F('zomb', 10, 44); F('moon', 14, 44); r(2, 36, 6, 43); r(10, 32, 39, 33); p(7, 38, 9); Q(4, 34); C(14, 32); F('byak', 26, 25); F('ghoul', 28, 32);
    r(34, 24, 39, 31); r(2, 20, 28, 21); p(29, 26, 31); Q(37, 22); C(24, 20); F('snake', 8, 20); F('gaunt', 16, 12); r(2, 13, 5, 19); D('chest', 3.5, 13, { item: 't_scroll' }); r(30, 12, 39, 13); p(25, 16, 28); Q(20, 14); b.goal = [36, 12]; C(32, 12);
    return b.done(m);
  });
  def('1-B', { area: 1, theme: 'forest', name: '黒い母の広場', need: ['hino', 'fuka', 'kuro', 'aya'], boss: 'haha', bgm: 'forest', drop: 't_horn' }, m => new B({ gy: 28 }).flat(14).cp(4).foe('rat', 11).d('heart', 13, 1).arena('haha').done(m));

  // ---------- 2 ひのやま ----------
  def('2-1', { area: 2, theme: 'fire', name: '灰のふもと', need: ['hino', 'fuka', 'kuro', 'aya'], bgm: 'fire' }, m => new B({ gy: 26 })
    .flat(12).cp(4).foe('ghoul', 11).pool(5, 4, 'l').shard(2, 3).flat(8).foe('shan', 6).hint('馬の敵は、まっすぐ突進してくる。跳んでかわすか、葉の上へ', 1, 7)
    .pool(5, 4, 'l').flat(3).pool(5, 4, 'l').shard(2, 4).flat(10).foe('rat', 5).foe('rat', 8)
    .room(16, 7).jet(4, 0, 0, -1, 112).jet(9, 0, 0, -1, 112, 2.4).shard(7, 4).jet(12, 0, 0, -1, 112).hint('炎のふんすいは、水をかけるとしばらく止まる', -3, 6)
    .flat(8).cp(3).up(6).flat(7).foe('moon', 2).pool(12, 5, 'l').shard(6, 3.5).put('S', -3, 3, -2, 1).flat(9).foe('ghoul', 5).shard(8, 1.5)
    .block('C').down(5).flat(12).foe('zomb', 5).foe('shan', 9).cp(2)
    .pool(18, 5, 'l').plat(3, 1, 5).plat(8, 3, 10).plat(13, 1, 15).shard(9, 5).foe('byak', 11, 8).flat(8).foe('ghoul', 6)
    .up(8).flat(6).cp(3).foe('byak', 3, 7).up(8).flat(10).shard(6, 1.5).foe('snake', 8)
    .room(20, 8).jet(5, 8, 0, 1, 128, 2.6).jet(8, 0, 0, -1, 128, 2.6, 1.3).d('torch', 14.5, 5, { ch: 1 }).put('S', 13, 5, 15, 5).gate(1, 17, 8).shard(9, 6)
    .down(6).flat(10).cp(3).foe('rat', 6).foe('rat', 8).pool(9, 4, 'l').up(6).flat(7).foe('moon', 5).put('S', 2, 9, 5, 9).chest(4, 9, 't_vase').flat(14).shard(4, 4).goalAt(10).done(m));

  def('2-2', { area: 2, theme: 'fire', name: '溶岩の川', need: HFK, joins: 'guta', bgm: 'fire' }, m => new B({ gy: 24 })
    .flat(12).cp(4).pool(16, 5, 'l').mover(2, .5, 7, .5, 3).mover(9, .5, 14, .5, 3, 48, .5).shard(8, 3).flat(9).foe('ghoul', 6)
    .pool(14, 5, 'l').fall(3, 1).fall(7, 2).fall(11, 1).shard(7, 4.5).flat(8).foe('shan', 6).cp(2)
    .room(22, 9).npc('guta', 13, 0, { join: 'guta' }).trig('join_guta', 10, { join: 'guta', scene: 'join_guta' }).foe('tcho', 4)
    .room(20, 9).hint('壁に向かって投げると、グウタロウの舌が引っぱってくれる', 1, 7).pool(16, 6, 'l', { ceil: 14 }).shard(8, 4).up(3).flat(11).cp(4).foe('ghoul', 8)
    .room(18, 8).d('plate', 6, 0, { ch: 1, heavy: 1, keep: 1.2 }).hint('重いスイッチ。{down} でグウタロウをすわらせよう', 2, 6).gate(1, 13, 8).foe('zomb', 9)
    .flat(10).foe('rat', 4).foe('moon', 7).shard(8, 3.5).hint('敵の通り道で {down}。寝ているグウタロウは、近づいた敵を飲みこむよ', 0, 6).hint('ひび割れた床の上で {upc}。天井からグウタロウが落ちてくる', 9, 7)
    .room(14, 8).put('K', 4, 0, 8, -1).put('.', 1, -2, 24, -8).put('S', 11, 0, 24, -2).cp(1)
    .down(9).solid(1).flat(11, { ceil: 26 }).foe('zomb', 6).shard(3, 1.5).pool(10, 4, 'l', { ceil: 18 }).shard(5, 3).flat(10, { ceil: 18 }).foe('tcho', 7).cp(3)
    .up(7).flat(8).foe('snake', 6).pool(20, 6, 'l', { ceil: 8 }).mover(4, 1, 4, 6, 2.4).mover(15, 6, 15, 1, 2.4).put('S', 9, 14, 10, 4).shard(10, 2).foe('gaunt', 13, 8).flat(8).cp(3).foe('shan', 7)
    .up(5).flat(9).shard(4, 1.5).put('S', 6, 13, 8, 9).chest(7.5, 13, 'h_cat').foe('ghoul', 5).flat(14).shard(2, 4).goalAt(9).done(m));

  def('2-3', { area: 2, theme: 'fire', name: '歯車の坑道', need: ['hino', 'fuka', 'kuro', 'guta'], bgm: 'mine' }, m => new B({ gy: 27, ceil: 12 })
    .flat(12).cp(4).foe('tcho', 10).pool(14, 5, 'l').d('conv', 0, 0, { w: 224, v: -62 }).shard(5, 2).shard(10, 2).foe('byak', 8, 8).flat(8)
    .flat(18).d('box', 4, 0).d('plate', 13, 0, { ch: 1 }).put('S', 1, 3, 2, 1).gate(1, 16, 14).hint('柱に陣を投げて水の流れを出すと、石を押せる', 3, 7).shard(8, 5)
    .flat(8).cp(3).foe('zomb', 6).up(4).flat(10).foe('tcho', 7).put('S', 2, 14, 3, 10).jet(3, 9, 0, 1, 144, 2.2).shard(6, 1.5)
    .pool(22, 5, 'l').d('conv', 1, 0, { w: 80, v: 70 }).d('conv', 9, 2, { w: 80, v: -70 }).d('conv', 16, 0, { w: 80, v: 70 }).put('S', 7, 14, 8, 10).put('S', 14, 14, 15, 10).jet(8, 9, 0, 1, 190, 2.4).jet(15, 9, 0, 1, 190, 2.4, 1.2).shard(11, 5).flat(8).cp(3)
    .down(4).flat(14).foe('shan', 10).foe('rat', 6).block('C').flat(12).d('plate', 5, 0, { ch: 2, heavy: 1, keep: 2 }).gate(2, 9, 14).foe('zomb', 7)
    .flat(8).cp(3).mover(10, 0, 10, 9, 3.4, 56).pit(5).up(9).flat(9).shard(4, 1.5).foe('snake', 7)
    .room(14, 7).put('K', 5, 0, 9, -1).put('.', 2, -2, 12, -9).put('S', 2, -10, 12, -10).chest(10.5, -10, 't_lamp').shard(4, -7).plat(3, -6, 5).plat(9, -4, 11)
    .flat(6).foe('ghoul', 4).pool(15, 6, 'l').fall(3, 0).mover(7, 0, 7, 4, 2).fall(11.5, 2).shard(11.5, 5).flat(8).cp(3).foe('tcho', 6)
    .up(3).flat(16).d('conv', 2, 0, { w: 160, v: -80 }).foe('rat', 13).foe('rat', 15).shard(13, 3).flat(12).goalAt(8).done(m));
  def('2-B', { area: 2, theme: 'fire', name: '時きざむ炉', need: ['hino', 'fuka', 'kuro', 'guta'], boss: 'tick', bgm: 'mine', drop: 't_gear' }, m => new B({ gy: 28 }).flat(8).cp(4).room(12, 8).jet(5, 8, 0, 1, 128, 2.4).d('heart', 9, 1).arena('tick').plat(3, 5, 6).plat(20, 5, 23).done(m));

  // ---------- 3 しずんだみやこ ----------
  def('3-1', { area: 3, theme: 'sea', name: 'しおさいの回廊', need: ['hino', 'fuka', 'kuro', 'aya'], bgm: 'sea' }, m => new B({ gy: 24 })
    .flat(12).cp(4).foe('snake', 11).pool(14, 7).shard(7, -4).foe('migo', 8, 4).hint('水の中では {j} でおよげる。何度でも押せるよ', -3, 7).flat(8).foe('rat', 6)
    .up(3).flat(8).pool(12, 9).put('S', 4, 6, 7, -5).shard(5.5, -7.5).flat(9).foe('snake', 7).cp(3)
    .room(20, 9).d('wheel', 9, 5, { ch: 1 }).gate(1, 16, 9).foe('migo', 12, 6).shard(5, 6)
    .flat(8).foe('zomb', 5).down(4).flat(6).pool(22, 10).put('S', 5, 0, 6, -6).put('S', 11, -3, 12, -10).put('S', 17, 0, 18, -6).shard(8, -8).shard(14, -2).foe('migo', 9, 5).foe('migo', 15, 5).flat(8).cp(3)
    .up(7).flat(9).foe('tcho', 4.5).shard(4, 1.5).pit(12).put('S', -3, 3, -2, 1).shard(6, 3).flat(8).foe('byak', 4, 8)
    .block('T').flat(9).cp(3).foe('snake', 6).pool(10, 6, 'w', { lv: 1.4 }).put('^', 0, -5, 9, -5).plat(3, 0, 6).shard(4.5, 3).flat(6).foe('moon', 4)
    .up(5).flat(8).up(5).flat(10).shard(5, 1.5).foe('snake', 8).cp(3)
    .down(8).flat(5).pool(16, 12).put('S', 3, 5, 15, 1).put('S', 6, 0, 9, -4).chest(1.5, -12, 't_shell').shard(8, -8).flat(9).foe('migo', 5, 6)
    .flat(12).goalAt(8).done(m));

  def('3-2', { area: 3, theme: 'sea', name: '水門の街', need: HFK, joins: 'mina', bgm: 'sea' }, m => new B({ gy: 28 })
    .flat(12).cp(4).foe('moon', 10).pool(8, 6).flat(8).foe('snake', 6).shard(4, 1.5)
    .flat(18).cp(3).npc('mina', 11, 0, { join: 'mina' }).trig('join_mina', 8, { join: 'mina', scene: 'join_mina' })
    .flat(5).hint('水べで {down}。ミナモリが水かさを上げてくれる。{upc} なら下がる', 1, 8).pool(16, 7, 'w', { lv: 5, hi: 8, lo: 5, top: 12 }).shard(8, 4).foe('migo', 8, 9).up(8).flat(10).cp(3).foe('tcho', 7)
    .pool(18, 14, 'w', { lv: 1, hi: -1, lo: 12, top: 18 }).put('S', 7, 5, 10, -9).put('S', 7, -13, 10, -14).shard(8.5, -10.8).foe('migo', 4, 5).flat(8).foe('snake', 6).cp(3)
    .down(3).flat(10).foe('ghoul', 6).block('C').flat(8).foe('moon', 5).shard(6, 3)
    .pool(24, 10, 'w', { lv: 8, hi: 9, lo: 8, top: 8 }).put('S', 6, 2, 8, -9).put('S', 15, 5, 17, -9).put('S', 10, -8, 12, -9).shard(11, 7).shard(20, -5).foe('migo', 12, 11).up(9).flat(9).cp(3).foe('tcho', 6)
    .room(18, 9).d('wheel', 8, 5, { ch: 2 }).gate(2, 14, 9).foe('zomb', 11).shard(4, 7)
    .flat(6).down(9).flat(8).foe('snake', 5).foe('byak', 4, 8).pool(14, 9, 'w', { lv: 1, hi: -.6, lo: 8, top: 20 }).put('S', 3, 7, 13, 1).put('S', 5, 0, 8, -6).put('S', 0, -9, 13, -9).chest(6.5, -9, 'h_star').shard(3, -5).flat(9).cp(3)
    .up(4).flat(8).foe('moon', 5).pit(6).flat(14).shard(4, 3).goalAt(10).done(m));

  def('3-3', { area: 3, theme: 'sea', name: '王宮の底', need: ['hino', 'fuka', 'kuro', 'mina'], bgm: 'sea' }, m => new B({ gy: 22, ceil: 6 })
    .flat(12).cp(4).foe('tcho', 9).pool(20, 15, 'w', { lv: 13, hi: 0, lo: 13, top: 8 }).put('S', 8, 9, 11, -5).shard(9.5, -10).foe('migo', 4, 5).foe('migo', 15, 4).flat(8).cp(3).foe('snake', 6)
    .flat(20).d('box', 5, 0).put('S', 1, 3, 2, 1).pool(8, 3, 'w', { lv: .5 }).d('plate', 4, -3, { ch: 1 }).flat(9).gate(1, 5, 15).shard(2, 4)
    .flat(8).cp(3).foe('ghoul', 6).down(6).flat(10).foe('zomb', 6).foe('moon', 8).jet(2, 15, 0, 1, 240, 2.6).shard(5, 1.5)
    .pool(26, 9, 'w', { lv: 7, hi: 8, lo: 7, top: 8 }).put('S', 7, 1, 9, -8).put('S', 16, 6, 18, -8).put('^', 10, -8, 15, -8).shard(12.5, 7).foe('hunt', 13, 9).up(8).flat(9).cp(3).foe('tcho', 7)
    .room(20, 8).d('torch', 4, 0, { ch: 2 }).d('torch', 9.5, 5, { ch: 2 }).put('S', 8, 5, 10, 5).d('torch', 14, 0, { ch: 2 }).gate(2, 17, 8).foe('hunt', 12, 4).shard(9, 6.6)
    .flat(8).down(6).flat(6).pool(12, 12, 'w', { lv: 1, hi: -.6, lo: 11, top: 20 }).put('S', 4, 9, 7, -7).chest(5.5, -12, 'h_top').shard(2, -9).flat(8).cp(3).foe('snake', 6)
    .up(7).flat(8).foe('migo', 4, 6).shard(3, 1.5).pit(9).put('S', -3, 3, -2, 1).flat(9).foe('ghoul', 6).flat(12).shard(1, 3).goalAt(8).done(m));
  def('3-B', { area: 3, theme: 'sea', name: '大いなる寝所', need: ['hino', 'fuka', 'kuro', 'mina'], boss: 'cthu', bgm: 'sea', drop: 't_pearl' }, m => {
    const b = new B({ gy: 28 }); b.flat(14).cp(4).foe('snake', 11).d('heart', 12, 1).arena('cthu').plat(4, 4, 7).plat(19, 4, 22).plat(12, 7, 15); const A = b.arenaAt; b.fluids.push({ x0: A[0] * 16, x1: A[2] * 16 + 32, y0: A[1] * 16, y1: A[3] * 16, k: 'w', lv: A[3] * 16 + 6, lo: A[3] * 16 + 6, hi: (A[3] - 7) * 16 }); return b.done(m);
  });

  // ---------- 4 こおりのみね ----------
  def('4-1', { area: 4, theme: 'ice', name: 'ふぶきの尾根', need: HFK, joins: 'kaze', bgm: 'ice' }, m => new B({ gy: 27 })
    .flat(12).cp(4).foe('rat', 11).pit(5).flat(10, { ice: 1 }).foe('byak', 6, 7).shard(5, 1.5).hint('氷の上は、よくすべる', 1, 6)
    .flat(18).cp(3).npc('kaze', 11, 2, { join: 'kaze', fly: 1 }).trig('join_kaze', 8, { join: 'kaze', scene: 'join_kaze' })
    .flat(6).hint('{down} で上昇気流。がけより高く浮かべる', 1, 6).up(11).flat(10).cp(3).foe('gaunt', 6, 7).shard(4, 1.5)
    .flat(5).put('S', 0, 3, 1, 1).hint('石の柱に右側から投げて、追い風に乗ろう。水の流れより遠くまで行ける', 2, 7).pit(17).shard(6, 3).shard(12, 3).flat(9).foe('rat', 6).foe('moon', 7).cp(3)
    .flat(26).wind(1, 12, 25, 0, -95, 4).foe('rat', 14).shard(13, 3.5).put('S', 9, 2, 10, 1).put('S', 18, 2, 19, 1).hint('強い向かい風。やんでいるあいだに進もう', 0, 6)
    .pit(5).flat(4, { ice: 1 }).pit(5).flat(4, { ice: 1 }).shard(2, 4).pit(5).flat(9).cp(3).foe('byak', 3, 8).foe('shan', 6)
    .up(9).flat(8).foe('tcho', 6).room(18, 9).d('wheel', 9, 5, { ch: 1 }).gate(1, 14, 9).d('drip', 5, 9).d('drip', 12, 9).shard(7, 3).foe('zomb', 11)
    .flat(6).cp(3).pit(24).put('S', 9, 0, 12, -2).put('S', 9, 3, 9, 1).shard(18, 3).shard(5, 4).put('S', -2, 3, -1, 1).foe('gaunt', 14, 8).flat(9).foe('moon', 6)
    .put('S', 2, 11, 5, 11).chest(4, 11, 't_shard').up(4).flat(14).cp(3).shard(6, 3).goalAt(10).done(m));

  def('4-2', { area: 4, theme: 'ice', name: '氷の洞', need: ['hino', 'kuro', 'kaze'], joins: 'itu', bgm: 'cave', dark: 1 }, m => new B({ gy: 27, ceil: 12, ice: 1 })
    .flat(12, { ice: 0 }).cp(4).foe('zomb', 11).d('drip', 14, 14).flat(12).d('drip', 5, 14).foe('rat', 8).shard(6, 1.5).spikes(5).flat(8).d('drip', 3, 14)
    .flat(18, { ice: 0 }).cp(3).npc('itu', 11, 0, { join: 'itu', frozen: 1 }).trig('join_itu', 8, { join: 'itu', scene: 'join_itu' })
    .flat(5).hint('水面に {down}。イツツボシが水を凍らせて、道を作ってくれる', 2, 7).pool(16, 6, 'w', { lv: .6 }).put('^', 0, -5, 15, -5).shard(8, 2.5).foe('hunt', 10, 6).flat(8).cp(3).foe('moon', 6)
    .flat(12).put('S', 8, 5, 11, 1).foe('byak', 4, 8).shard(9.5, 7).foe('ghoul', 5).hint('凍らせた敵は、足場にもなる', 2, 6)
    .up(5).flat(8).pit(6).flat(8).foe('tcho', 6).cp(3).d('drip', 3, 14).block('T').up(1).flat(6)
    .pool(22, 7, 'w', { lv: 1 }).put('^', 0, -6, 21, -6).put('S', 10, 3, 11, -5).shard(5, 2.5).shard(16, 2.5).foe('gaunt', 6, 7).foe('gaunt', 16, 7).flat(8).cp(3).foe('zomb', 6)
    .down(8).flat(12).foe('rat', 6).foe('rat', 9).foe('hunt', 6, 6).shard(10, 1.5).d('drip', 5, 14).up(12).flat(9).cp(2).foe('snake', 5)
    .put('S', 2, 8, 5, 8).chest(4, 8, 'h_crown').pit(18).put('S', -3, 3, -2, 1).shard(9, 3).flat(8).foe('moon', 5)
    .room(18, 8).d('torch', 5, 0, { ch: 1 }).d('torch', 12.5, 5, { ch: 1 }).put('S', 11, 5, 13, 5).gate(1, 15, 8).foe('hunt', 9, 4).shard(12, 7)
    .flat(12, { ice: 0 }).cp(2).goalAt(8).done(m));

  def('4-3', { area: 4, theme: 'ice', name: '風の塔', need: ['hino', 'kuro', 'kaze', 'itu'], bgm: 'tower', vertical: 1 }, m => {
    const b = new B({ H: 126, gy: 122, vertical: 1 }); b.flat(38); const p = (x0, y, x1, c = '=') => b.abs(c, x0, y, x1, y), r = (x0, y0, x1, y1, c = 'S') => b.abs(c, x0, y0, x1, y1), F = (k, x, y) => b.foes.push({ k, x, y }), D = (k, x, y, o) => b.dev.push({ k, x: x * 16, y: y * 16, ...o }), Q = (x, y) => b.shards.push([x, y]), C = (x, y) => b.cps.push([x, y]);
    const W = (x0, y0, x1, y1, ax, per, ph) => b.winds.push({ x0: x0 * 16, y0: y0 * 16, x1: x1 * 16, y1: y1 * 16, ax, per, ph });
    r(2, 0, 39, 5); C(6, 122); b.hints.push({ x: 10, y: 122, t: '風が吹き上がる塔。上昇気流と風を使って、てっぺんへ', w: 8 });
    r(14, 111, 39, 112); F('rat', 26, 111); C(20, 111); Q(7, 114); F('gaunt', 10, 113); r(2, 101, 26, 102); F('zomb', 12, 101); p(30, 106, 34); Q(36, 103); C(18, 101);
    r(2, 90, 5, 100); Q(3.5, 88); r(12, 91, 39, 92, 'I'); r(12, 92, 39, 92); W(12, 82, 39, 91, 80, 4, 0); F('shan', 28, 91); r(38, 88, 39, 90, '^'); C(16, 91);
    r(2, 80, 28, 81); D('drip', 20, 82); D('drip', 26, 82); r(33, 84, 39, 85); Q(36, 82); F('byak', 30, 78); C(24, 80); F('tcho', 12, 80);
    r(2, 69, 10, 70); r(16, 66, 39, 67); r(16, 68, 17, 73); D('torch', 34, 66, { ch: 1 }); r(11, 69, 15, 70, '1'); r(11, 69, 15, 70, '='); Q(6, 66); C(20, 66); F('moon', 28, 66);
    r(2, 56, 26, 57); r(34, 60, 39, 61); Q(37, 58); F('gaunt', 30, 58); F('hunt', 12, 60); C(22, 56); F('snake', 7, 56); W(2, 46, 39, 56, -85, 4, 1);
    r(8, 45, 39, 46); F('rat', 20, 45); F('rat', 28, 45); C(12, 45); Q(4, 48); r(2, 34, 30, 35); r(34, 40, 36, 41); Q(35, 37); F('byak', 26, 30); C(26, 34); F('tcho', 14, 34);
    r(2, 24, 6, 33); D('chest', 4, 24, { item: 'h_halo' }); r(12, 23, 39, 24); W(12, 14, 39, 23, 75, 3.4, 0); F('shan', 26, 23); C(16, 23); Q(9, 27); r(38, 20, 39, 22, '^');
    r(2, 12, 30, 13); p(32, 17, 35); Q(34, 14); F('gaunt', 20, 8); C(24, 12); b.goal = [6, 12];
    return b.done(m);
  });
  def('4-B', { area: 4, theme: 'ice', name: '名もなき玉座', need: ['hino', 'kuro', 'kaze', 'itu'], boss: 'hast', bgm: 'ice', drop: 't_mask' }, m => new B({ gy: 28 }).flat(14).cp(4).foe('gaunt', 11, 6).d('heart', 12, 1).arena('hast').plat(5, 5, 8).plat(18, 5, 21).done(m));

  // ---------- 5 ほしのしんでん ----------
  def('5-1', { area: 5, theme: 'star', name: '星の門前', need: ['hino', 'fuka', 'kaze'], joins: 'tate', bgm: 'star' }, m => new B({ gy: 26 })
    .flat(12).cp(4).foe('tcho', 11).pit(5).flat(9).foe('snake', 6).shard(4, 1.5).up(3).flat(8).foe('snake', 6)
    .flat(18).cp(3).npc('tate', 11, 0, { join: 'tate' }).trig('join_tate', 8, { join: 'tate', scene: 'join_tate' })
    .flat(14).foe('snake', 9).foe('snake', 12).hint('床や壁の盾は、敵の弾をはね返す。敵の弾が来るまで待ってみよう', 2, 7).shard(11, 3)
    .room(22, 9).d('light', 1, 1.2, { dx: 1, dy: 0 }).d('lens', 11, 8.2, { ch: 1 }).gate(1, 18, 9).put('S', 16, 4, 16, 1).hint('光が盾に当たると、まっすぐ上へ曲がる。まるいレンズに当てよう', 5, 8).shard(7, 5)
    .flat(8).cp(1).foe('zomb', 4).pit(16).put('S', -3, 3, -2, 1).shard(8, 3).flat(8).foe('byak', 4, 8).up(9).flat(8).foe('tcho', 6).shard(4, 1.5).cp(3)
    .flat(18).d('drip', 5, 11).d('drip', 8, 11).d('drip', 11, 11).d('drip', 14, 11).put('S', 3, 12, 16, 12).hint('上から石が落ちてくる。天井の盾は、屋根になる', 0, 6).shard(9, 2)
    .block('C').flat(8).cp(3).foe('snake', 6).pit(8).mover(4, 0, 4, 5, 2.2).up(5).flat(8).foe('shan', 6)
    .room(24, 10).d('light', 3, 9, { dx: 0, dy: 1 }).d('lens', 21, 1.6, { ch: 2 }).gate(2, 22, 10, 1).put('S', 10, 4, 11, 4).hint('上からの光は、盾を投げた向きへ曲がる', 1, 6).foe('hunt', 14, 5).shard(12, 7)
    .flat(7).down(6).flat(10).foe('tcho', 5).foe('snake', 8).cp(2).chest(-4, 12, 't_orb').put('S', -6, 12, -3, 12).shard(5, 3).flat(12).goalAt(8).done(m));

  def('5-2', { area: 5, theme: 'star', name: '角の回廊', need: ['hino', 'kuro', 'kaze', 'tate'], joins: 'kado', bgm: 'chase', dark: 1 }, m => new B({ gy: 26, ceil: 14 })
    .flat(14).cp(4).foe('zomb', 11).shard(8, 1.5).flat(8).cp(3).trig('hound', 6, { hound: 1, scene: 'hound' })
    .flat(14).shard(7, 4).put('S', 6, 3, 8, 1).pit(5).flat(10).put('S', 4, 11, 6, 6).up(3).flat(9).shard(4, 5).cp(2)
    .spikes(6).plat(2, 1, 3).flat(9).put('S', 3, 2, 5, 1).up(4).flat(8).shard(3, 1.5).pit(6).flat(8).cp(3).block('T', 2, 6).flat(6)
    .down(5).flat(12).put('S', 4, 3, 5, 1).put('S', 9, 5, 10, 1).shard(7, 4).pit(5).flat(3).pit(5).shard(2, 4).flat(8).cp(3).up(8).flat(10).shard(5, 1.5)
    .block('C', 2, 6).flat(8).pit(14).put('S', -3, 3, -2, 1).shard(7, 3).flat(8).cp(3)
    .flat(20).npc('kado', 14, 0, { join: 'kado' }).trig('join_kado', 9, { join: 'kado', calm: 1, scene: 'join_kado' })
    .flat(6).hint('カドイヌの陣は、投げた先へ自分が跳ぶ。格子もすりぬける', 1, 7).flat(12).put('N', 4, 11, 5, 1).shard(9, 1.5).pit(16).shard(8, 4).put('S', 10, 11, 15, 7).up(2).flat(9).cp(3).foe('tcho', 7)
    .up(8).flat(10).foe('snake', 7).shard(3, 1.5).vault(4, 4, 'h_flame').flat(12).goalAt(8).done(m));

  def('5-3', { area: 5, theme: 'star', name: '光の間', need: ['guta', 'itu', 'tate', 'kado'], bgm: 'star' }, m => new B({ gy: 26, ceil: 10 })
    .flat(12).cp(4).foe('tcho', 9).flat(16).put('N', 6, 15, 7, 1).shard(11, 1.5).foe('snake', 13).pit(12).up(3).flat(9).cp(3).shard(5, 1.5)
    .flat(24).d('light', 1, 1.2, { dx: 1, dy: 0 }).d('lens', 12, 11.2, { ch: 1 }).put('N', 8, 12, 8, 1).put('S', 16, 4, 16, 1).gate(1, 20, 12).shard(12, 5).foe('hunt', 17, 6)
    .flat(8).cp(3).pool(18, 7, 'w', { lv: .6 }).put('^', 0, -6, 17, -6).foe('migo', 9, 6).shard(9, 3).flat(8).foe('ghoul', 6)
    .flat(18).d('plate', 5, 0, { ch: 2, heavy: 1, keep: 1.6 }).put('N', 9, 12, 9, 1).gate(2, 14, 12).foe('zomb', 11).cp(2).shard(11.5, 4)
    .up(7).flat(9).foe('snake', 6).pit(15).shard(8, 3).up(3).flat(10).cp(3).foe('tcho', 7).foe('gaunt', 5, 5)
    .room(20, 8).put('K', 6, 0, 10, -1).put('.', 3, -2, 15, -9).put('S', 3, -10, 15, -10).d('bell', 13, -10, { ch: 3 }).gate(3, 17, 8).hint('この床は、もろそうだ', 1, 5).shard(5, -7).plat(3, -5, 6).plat(9, -4, 12)
    .flat(8).cp(3).foe('shan', 6).down(5).flat(12).foe('snake', 7).foe('snake', 9.5).shard(10, 4).put('N', 4, 13, 5, 1)
    .up(9).flat(8).vault(3, 4, 'h_orbit').flat(12).shard(3, 2).goalAt(8).done(m));
  def('5-B', { area: 5, theme: 'star', name: 'すべての門', need: ['hino', 'itu', 'tate', 'kado'], boss: 'tob', bgm: 'star', drop: 't_prism' }, m => new B({ gy: 28 }).flat(14).cp(4).foe('tcho', 11).d('heart', 12, 1).arena('tob').plat(4, 4, 7).plat(19, 4, 22).done(m));

  // ---------- 6 とびらのむこう ----------
  def('6-1', { area: 6, theme: 'void', name: 'さかさの庭', need: ['hino', 'fuka', 'kaze'], joins: 'teke', bgm: 'void' }, m => new B({ gy: 28 })
    .flat(12).cp(4).foe('hunt', 11, 5).pit(6).flat(8).foe('snake', 6).shard(4, 1.5)
    .flat(18).cp(3).npc('teke', 11, 0, { join: 'teke' }).trig('join_teke', 8, { join: 'teke', scene: 'join_teke' })
    .flat(6).hint('{down} でテケリがぷるぷるの床になる。落ちるだけで、高く弾むよ', 1, 7).up(7).flat(8).foe('moon', 6).shard(4, 1.5).cp(3)
    .flat(8).hint('壁に投げると、ねばねばになる。貼りついて、{j} で跳ぼう', 2, 7).put('S', 7, 22, 9, 4).up(13).flat(12).cp(6).foe('gaunt', 8, 6).shard(9, 1.5)
    .pit(18).put('S', 8, 1, 10, 0).shard(9, 4).foe('hunt', 12, 6).down(4).flat(9).foe('shan', 7).cp(3)
    .room(20, 9).d('torch', 4.5, 5, { ch: 1 }).put('S', 3, 5, 5, 5).d('wheel', 11, 5, { ch: 1 }).gate(1, 17, 9).foe('zomb', 8).foe('hunt', 14, 5).shard(7, 6)
    .flat(8).down(5).flat(8).cp(3).foe('tcho', 6).spikes(20, 4).plat(5, 1, 6).plat(12, 3, 13).shard(9, 5).shard(16, 5).foe('byak', 9, 9).flat(8).foe('ghoul', 5)
    .up(9).flat(8).cp(3).foe('snake', 6).wind(0, 14, 30, 0, -90, 4).flat(8).pit(5).flat(6).shard(2, 4).foe('rat', 4).pit(5).flat(8).foe('rat', 4).cp(5)
    .put('S', 1, 13, 4, 13).chest(3, 13, 'h_horn').flat(14).shard(5, 3).goalAt(9).done(m));

  def('6-2', { area: 6, theme: 'void', name: 'ぜんぶの道', need: ['hino', 'fuka', 'kuro', 'aya'], bgm: 'void' }, m => new B({ gy: 28 })
    .flat(14).cp(4).foe('ghoul', 9).foe('byak', 11, 7).block('T').flat(5).pit(13).shard(6, 4).up(3).flat(8).cp(3).foe('snake', 6).up(9).flat(8).shard(4, 1.5).foe('moon', 5)
    .room(18, 9).cp(2).d('wheel', 8, 5, { ch: 1 }).gate(1, 14, 9).foe('hunt', 11, 5)
    .flat(12).cp(5).trig('pA', 2, { party: ['guta', 'mina', 'kaze', 'itu'], scene: 'setA' }).shard(9.5, 4.2)
    .pit(17).put('S', -3, 3, -2, 1).shard(9, 3).flat(8).foe('gaunt', 5, 7).cp(2).flat(16).d('plate', 5, 0, { ch: 2, heavy: 1, keep: 1.4 }).gate(2, 12, 10).put('S', 11, 24, 14, 11).foe('zomb', 8)
    .flat(4).pool(18, 10, 'w', { lv: 8, hi: 6, lo: 8, top: 10 }).put('^', 0, -9, 17, -9).put('S', 8, 0, 10, -8).shard(9, 3).foe('migo', 9, 8).up(6).flat(9).cp(3).foe('tcho', 6)
    .down(3).flat(4).pool(19, 6, 'l', { lv: .6 }).put('S', 8, 0, 10, -6).shard(9, 3).foe('hunt', 9, 9).flat(8).cp(3)
    .flat(10).trig('pB', 2, { party: ['tate', 'kado', 'teke', 'hino'], scene: 'setB' }).shard(8, 3)
    .room(24, 10).d('light', 1, 1.2, { dx: 1, dy: 0 }).put('N', 6, 10, 6, 1).d('lens', 12, 9.2, { ch: 3 }).put('S', 16, 4, 16, 1).gate(3, 20, 10).foe('snake', 14).shard(14, 6)
    .flat(8).cp(3).foe('shan', 6).up(8).flat(8).foe('snake', 6).shard(3, 1.5).pit(15).put('S', 9, 14, 13, 3).flat(8).cp(3)
    .flat(8).put('S', 7, 20, 9, 4).up(11).flat(8).cp(3).foe('hunt', 5, 5).shard(5, 1.5).put('S', -10, 21, -8, 14).vault(3, 5, 'h_witch').flat(14).goalAt(9).done(m));
  def('6-B', { area: 6, theme: 'void', name: '仮面の下', need: ['hino', 'fuka', 'tate', 'kado'], boss: 'kao', bgm: 'void', drop: 't_lantern' }, m => new B({ gy: 28 }).flat(16).cp(4).d('orb', 9, 1.5).d('heart', 12, 1).arena('kao', 28, 14).plat(4, 4, 7).plat(21, 4, 24).done(m));
  def('X-1', { area: 6, theme: 'void', name: 'ゆめの連戦', need: ['hino', 'fuka', 'tate', 'kado'], boss: 'haha', rush: ['haha', 'tick', 'cthu', 'hast', 'tob', 'kao'], bgm: 'void', drop: 'h_master' }, m => { const b = new B({ gy: 28, rush: ['haha', 'tick', 'cthu', 'hast', 'tob', 'kao'] }); b.flat(12).cp(4).d('orb', 8, 1.5).arena('haha', 28, 14).plat(4, 4, 7).plat(21, 4, 24); return b.done(m); });

  root.STAGE_BOX = { boxes, hits }; root.STAGES = ST; root.STAGE_ORDER = Object.keys(ST);
})(typeof window !== 'undefined' ? window : globalThis);
