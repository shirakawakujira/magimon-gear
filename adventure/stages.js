// 全ステージの地形。B は左から右へ地面をのばしていく道具。数字はマス (16ドット)
(function (root) {
  const DOTC = 46;
  class B {
    constructor(o) { Object.assign(this, { H: 40, gy: 28, ceil: null, cols: [], ops: [], sx: 0, foes: [], dev: [], shards: [], cps: [], hints: [], fluids: [], winds: [], trigs: [], deco: [], rooms: [], darks: [], ice: 0 }, o); this.cave = this.ceil != null; this.solid(2); }
    get x() { return this.cols.length; }
    solid(n) { this.sx = this.x; for (let i = 0; i < n; i++) this.cols.push({ t: 1 }); return this; }
    // 地面。ceil=天井の下端の行 (null なら空)
    top(o) { return o.h != null ? this.gy - o.h - 1 : 'ceil' in o ? o.ceil : this.ceil; }
    flat(n, o = {}) { this.sx = this.x; const c = this.top(o); for (let i = 0; i < n; i++) this.cols.push({ g: this.gy, c, i: o.ice ?? this.ice }); return this; }
    // 洞くつ (ceil つきで作った面) は、地面といっしょに天井も動く
    up(k) { this.gy -= k; if (this.cave) this.ceil -= k; return this; } down(k) { return this.up(-k); }
    // 途中から洞くつにする。h=天井までの高さ
    roof(h) { this.cave = true; this.ceil = this.gy - h - 1; return this; } open() { this.cave = false; this.ceil = null; return this; }
    // ここから暗くする、明るくもどす
    dark(on = 1) { if (on) this.darks.push([this.x, 1e4]); else this.darks[this.darks.length - 1][1] = this.x; return this; }
    // 地面の下や上の部屋にたまる水と溶岩。u0=水面 (床の高さ)、u1=底
    lake(x0, x1, u0, u1, k = 'l', o = {}) { this.put('.', x0, u0, x1, u1 + 1); const s = this.sx, g = this.gy, lv = (g - u0 + .4) * 16; this.fluids.push({ x0: (s + x0) * 16, x1: (s + x1 + 1) * 16, y0: (g - u0 - 5) * 16, y1: (g - u1) * 16, k, lv, hi: lv, lo: lv, ...o }); return this; }
    // 仲間が加わる所
    friend(k, x, u = 0, o = {}, t = {}) { return this.npc(k, x, u, { join: k, ...o }).trig('join_' + k, x - 3, { join: k, scene: 'join_' + k, ...t }); }
    // 屋内として、奥の壁をぬる所
    inside(x0, u0, x1, u1) { const s = this.sx, g = this.gy; this.rooms.push([s + x0, g - u1, s + x1, g - u0 - 1]); return this; }
    say(id, x) { return this.trig(id, x, { scene: id }); } music(k, x) { return this.trig('bgm_' + k + this.trigs.length, x, { bgm: k }); }
    // 格子の部屋。カドイヌの角とびでだけ入れる
    vault(x, u, item) { return this.put('S', x, u, x + 4, u).put('S', x, u + 4, x + 4, u + 4).put('S', x + 4, u + 1, x + 4, u + 3).put('N', x, u + 1, x, u + 3).chest(x + 2.5, u + 0, item); }
    steps(n, k, w = 4) { for (let i = 0; i < n; i++) { this.up(k); this.flat(w); } return this; }
    pit(n, o = {}) { this.sx = this.x; const c = this.top(o); for (let i = 0; i < n; i++) this.cols.push({ g: this.H + 1, c }); return this; }
    spikes(n, d = 3) { this.sx = this.x; for (let i = 0; i < n; i++) this.cols.push({ g: this.gy + d, c: this.ceil, s: 1 }); return this; }
    // 水や溶岩のたまり。lv=地面から何マス下が水面か
    pool(n, d, k = 'w', o = {}) { this.sx = this.x; const x0 = this.x, c = this.top(o); for (let i = 0; i < n; i++) this.cols.push({ g: this.gy + d, c }); const lv = (this.gy + (o.lv ?? .4)) * 16; this.fluids.push({ x0: x0 * 16, x1: this.x * 16, y0: (this.gy - (o.tu ?? 14)) * 16, y1: (this.gy + d) * 16, k, lv, hi: o.hi != null ? (this.gy - o.hi) * 16 : lv, lo: o.lo != null ? (this.gy + o.lo) * 16 : lv, ...(o.wave ? { wave: o.wave, base: lv, amp: o.amp || 8 } : {}) }); return this; }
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
    cp(x, u = 0) { this.cps.push(this.P(x, u)); return this; }
    hint(t, x = 2, w = 7, u = 0) { const p = this.P(x, u), [a, b] = [].concat(t); this.hints.push({ x: p[0], y: p[1], t: a, ...(b ? { tt: b } : {}), w }); return this; }   // t は文か、[文, タッチのときの文]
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
      const gs = this.cols.filter(c => !c.t && c.g < 200 && c.g <= this.H).map(c => c.g).concat(this.cps.map(c => c[1])), fl = this.fluids.map(f => f.y1 / 16).concat(this.ops.filter(o => o[0] === '.').map(o => o[4] + 1)), top = Math.min(...gs, ...this.ops.map(o => Math.min(o[4], o[2] + 3))), o = 14 - top, H = Math.max(...gs, ...fl) + o + 9; if (!o && H === this.H) return;
      for (const c of this.cols) if (!c.t) { c.g = c.g > this.H ? H + 1 : c.g + o; if (c.c != null) c.c += o; } for (const p of this.ops) { p[2] += o; p[4] += o; }
      const px = o * 16; for (const l of [this.foes, this.hints, this.deco]) for (const f of l) f.y += o; for (const d of this.dev) { d.y += px; if (d.path) d.path.forEach(p => { p[1] += px; }); } for (const l of [this.shards, this.cps]) for (const p of l) p[1] += o;
      for (const f of this.fluids) for (const k of ['y0', 'y1', 'lv', 'hi', 'lo', 'base']) if (f[k] != null) f[k] += px; for (const z of this.winds) { z.y0 += px; z.y1 += px; } for (const t of this.trigs) { if (t.y0 != null) { t.y0 += o; t.y1 += o; } if (t.arena) { t.arena[1] += o; t.arena[3] += o; } }
      for (const r of this.rooms) { r[1] += o; r[3] += o; } for (const k of ['goal', 'bossGoal']) if (this[k]) this[k][1] += o; if (this.arenaAt) { this.arenaAt[1] += o; this.arenaAt[3] += o; } this.H = H;
    }
    done(meta) {
      this.flat(3); this.solid(3); if (!this.vertical) this.shift(); const W = this.x, H = this.H, g = new Uint8Array(W * H).fill(83);
      this.cols.forEach((c, x) => { if (c.t) return; for (let y = 0; y < H; y++) { let v = 83; if ((c.c == null || y > c.c) && y < c.g) v = DOTC; else if (y === c.g && c.i) v = 73; if (c.s && y === c.g - 1) v = 94; g[y * W + x] = v; } });
      for (const [c, x0, y0, x1, y1] of this.ops) for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) g[y * W + x] = c.charCodeAt(0);
      const o = { g, w: W, h: H }; for (const k of ['foes', 'dev', 'shards', 'cps', 'hints', 'fluids', 'winds', 'trigs', 'deco', 'rooms', 'darks', 'goal', 'bossGoal', 'vertical', 'rush', 'arenaAt']) o[k] = this[k];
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

  // ---------- 1 はじまりの陣 ----------
  def('S1', { n: 1, area: 0, theme: 'forest', name: 'はじまりの陣', need: [], joins: ['hino', 'fuka', 'kuro'], boss: 'kaka', bgm: 'forest' }, m => {
    const L = root.LEVEL0, W0 = 206, W = 254, H = L.h, g = new Uint8Array(W * H).fill(83), cut = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) g.fill(DOTC, y * W + x0, y * W + x1 + 1); };
    L.rows.forEach((r, y) => { for (let x = 0; x < W0; x++) g[y * W + x] = { G: 48, F: 49 }[r[x]] || r.charCodeAt(x); }); cut(206, 19, 217, 24); cut(218, 11, 246, 24);
    const y = { ledge: 19, vine: 10, wheel: 14, stream: 19 }, T = {
      move: '{mv} で走る。{j} でジャンプ。長く押すと高く跳ぶよ', cast: '{c} で魔法陣を投げる。かかしに当ててみよう', far: '{far} で投げると、もっと遠くへ届く。奥のかかしをねらおう', thorn: 'いばらは、火で燃やせる', crack: 'ひび割れた壁に当てると、爆風で壊せる。近くにいると自分も飛ばされるから、少し離れて投げよう',
      column: '{down} で足もとへ。フカキモンの水柱で、がけの上へ', stream: '石の柱に、右側から陣を投げよう。水の流れに乗れば谷を越えられる', ledge: 'クロキメェの葉は足場になる。がけの壁へ、ジャンプの途中で陣を投げてつぎつぎ登ろう', vine: '{upc} で天井へ。のびたつるは {up} で登れる', wheel: '水車を回すと門が開く。呼ぶマギモンは {sw} で切り替え', plaza: '松明を3つともすと、奥の門が開く' };
    return Object.assign({
      g, w: W, h: H, start: L.start, cps: L.cps.concat([[209, 25]]), goal: null, bossGoal: [231, 25], arenaAt: [218, 11, 245, 25], darks: [], shards: L.shards.slice(0, 10).concat([[198, 21.5], [204, 21.5]]), foes: [], fluids: [], winds: [], deco: L.mons.map(q => ({ k: q.k, x: q.x, y: q.y, join: q.k })), rooms: [[104, 2, 115, 9], [116, 2, 127, 13], [128, 5, 149, 13], [162, 22, 166, 24], [190, 19, 217, 24], [218, 11, 246, 24]],
      dev: [...L.dummies.map(q => ({ k: 'dummy', x: q[0] * 16, y: q[1] * 16 })), ...L.torches.map(q => ({ k: 'torch', x: q[0] * 16, y: q[1] * 16, ch: 1 })), { k: 'wheel', x: L.wheel[0] * 16, y: L.wheel[1] * 16, ch: 0 }, { k: 'chest', x: 165.6 * 16, y: 25 * 16, item: 'h_ribbon' }, { k: 'heart', x: 213 * 16, y: 24 * 16 }],
      trigs: L.mons.map(q => ({ id: 'join_' + q.k, x0: q.x - 1.5, x1: q.x + 1.5, y0: q.y - 7, y1: q.y + 1, join: q.k, scene: 'join_' + q.k })).concat([{ id: 'open', x0: 3, x1: 9, scene: 'p_start' }, { id: 'boss', x0: 221, x1: 227, y0: 11, y1: 26, boss: 'kaka', scene: 'boss_kaka', arena: [218, 11, 245, 25] }]),
      hints: L.hints.filter(h => h[1] !== 'goal').concat([[28, 'far']]).sort((a, b) => a[0] - b[0]).map(([x, k]) => ({ x: x + 2.5, y: y[k] || 25, t: T[k], w: 9, bare: k === 'far' })).filter(h => h.t),
    }, m);
  });

  // ---------- 2 黒い母の広場 ----------
  def('S2', { n: 2, area: 1, theme: 'forest', name: '黒い母の広場', need: HFK, joins: ['aya'], boss: 'haha', bgm: 'forest', drop: 't_horn' }, m => new B({ gy: 28 })
    // 敵とのたたかい方、細い足場、がけ
    .flat(14).cp(4).hint('敵には陣をぶつけよう。火柱はとくに強いよ', 9, 6).foe('rat', 13)
    .flat(10).foe('rat', 5).foe('rat', 8).shard(5, 3)
    .pit(4).shard(1.5, 3).flat(5).up(3).flat(9).foe('moon', 6)
    .down(3).flat(12).plat(3, 4, 6).plat(8, 7, 11).foe('byak', 7, 9).shard(9.5, 8.5).foe('rat', 9).hint('細い足場は、下から跳んで乗れる。{drop} で下りられるよ', 1, 11)
    .block('T').flat(7).cp(3).foe('moon', 5)
    .up(7).flat(9).foe('rat', 7).hint('高いがけは、水柱でも葉でも登れる。好きなほうでいこう', -4, 6)
    // アヤトリの糸: 横、たて
    .flat(15).cp(3).friend('aya', 9)
    .flat(10).hint('{down} で足もとに陣。つぎに正面の壁へ投げると、2つの陣のあいだに糸がかかる', 5, 8).pit(12).shard(6, 3).up(3).flat(11).foe('moon', 7).cp(8)
    .pit(9).up(4).flat(4).pit(9).shard(4, 2).up(1).flat(9).foe('byak', 5, 7).hint('{down} のつぎに {upc}。まっすぐ上にかけた糸は、登れる', 6, 6)
    .up(12).flat(9).put('S', -9, 11, 8, 12).cp(3).foe('ghoul', 6).shard(6, 1.5)
    // 大きな木の中。右へ左へと登る
    .flat(4).say('s_tree', 1).flat(30, { h: 42 }).inside(0, 0, 29, 42).put('S', 0, 42, 1, 8).hint('大きな木の中を、上へ上へと登っていこう', 5, 7).cp(4).foe('rat', 14).foe('byak', 20, 8)
    .put('S', 24, 4, 29, 1).put('S', 2, 11, 18, 10).plat(20, 8, 23).cp(15, 11).foe('ghoul', 9, 11).foe('snake', 5, 11).shard(12, 13)
    .put('S', 8, 22, 29, 21).plat(3, 15, 5).plat(5, 19, 7).cp(11, 22).foe('zomb', 17, 22).d('wheel', 15.5, 27, { ch: 1 }).put('1', 20, 31, 21, 23).shard(25, 24).foe('gaunt', 14, 29)
    .put('S', 2, 33, 21, 32).plat(23, 26, 25).plat(26, 29, 28).shard(12, 35).chest(4.5, 33, 't_scroll').foe('moon', 9, 33).put('T', 14, 41, 15, 34)
    .up(33).flat(12).cp(3).hint('上の道は、木のこずえを糸でわたる。落ちても、下の道に出るだけだよ', 3, 8)
    // 分かれ道: 上はこずえ、下は森の底
    .down(20).flat(16).put('S', 11, 23, 16, 20).put('S', 28, 26, 33, 23).put('S', 45, 23, 50, 20).shard(8, 23).shard(22, 25).shard(30.5, 28).shard(39, 24).chest(47.5, 23, 'h_flower').foe('byak', 22, 28).foe('gaunt', 39, 28).foe('moon', 14, 23)
    .foe('snake', 10).foe('rat', 13)
    .spikes(11, 4).shard(5, 5).plat(4, 2, 6).flat(18).cp(2).foe('zomb', 7).put('S', 10, 12, 13, 7).put('C', 11, 6, 12, 1).shard(16, 1.5)
    .flat(11).foe('ghoul', 5).foe('rat', 8)
    // 習った技のしあげ
    .flat(8).cp(3).up(5).flat(8).foe('byak', 4, 8).pit(13).shard(6, 4).up(2).flat(10).foe('snake', 7)
    .block('C').flat(6).put('.', 1, 12, 4, 8).put('S', 0, 7, 5, 7).chest(3, 7, 't_shroom').down(4).flat(5).foe('moon', 3).spikes(5).shard(2, 4).flat(5).spikes(5).shard(2, 4)
    .flat(11).cp(4).d('heart', 8, 1).arena('haha').done(m));

  // ---------- 3 時きざむ炉 ----------
  def('S3', { n: 3, area: 2, theme: 'fire', name: '時きざむ炉', need: HFK, joins: ['guta'], boss: 'tick', bgm: 'fire', drop: 't_gear' }, m => new B({ gy: 28 })
    // 灰のふもと: 溶岩、突進、炎のふんすい
    .flat(12).cp(4).foe('ghoul', 11).pool(5, 4, 'l').shard(2, 3).flat(8).foe('shan', 6).hint('馬の敵は、まっすぐ突進してくる。跳んでかわすか、葉の上へ', 1, 7)
    .pool(5, 4, 'l').flat(3).pool(5, 4, 'l').shard(2, 4).flat(8).foe('rat', 4).foe('rat', 6)
    .room(16, 7).jet(4, 0, 0, -1, 112).jet(9, 0, 0, -1, 112, 2.4).shard(7, 4).jet(12, 0, 0, -1, 112).hint('炎のふんすいは、水をかけるとしばらく止まる', -3, 6)
    .flat(8).cp(3).up(6).flat(6).foe('moon', 2).pool(16, 5, 'l').mover(2, .5, 7, .5, 3).mover(9, .5, 14, .5, 3, 48, .5).shard(8, 3).flat(8).foe('ghoul', 5)
    .up(8).flat(7).cp(3).foe('byak', 3, 7).put('S', -6, 11, -3, 11).chest(-4, 11, 't_vase').shard(-6.5, 12.5)
    // グウタロウ: 舌、重し、寝わな、天井落ち
    .room(18, 9).friend('guta', 11).foe('tcho', 3)
    .room(16, 9).hint('壁に向かって投げると、グウタロウの舌が引っぱってくれる', 1, 7).pool(16, 6, 'l', { h: 9 }).shard(8, 4).up(3).flat(9).cp(4).foe('ghoul', 7)
    .room(18, 8).d('plate', 6, 0, { ch: 1, heavy: 1, keep: 1.2 }).hint('重いスイッチ。{down} でグウタロウをすわらせよう', 2, 6).gate(1, 13, 8).foe('zomb', 9)
    .music('mine', 1).say('s_mine', 1).flat(10).cp(2).foe('rat', 5).foe('moon', 8).shard(8, 3.5).hint('敵の通り道で {down}。寝ているグウタロウは、近づいた敵を飲みこむよ', 0, 6).hint('ひび割れた床の上で {upc}。天井からグウタロウが落ちてくる。下は溶岩の道、上は歯車の道', 9, 8)
    // 分かれ道: ひびの床の下は、溶岩の抜け道。上は歯車の坑道
    .roof(12).flat(14).put('K', 4, 0, 8, -1).put('.', 2, -2, 12, -19).inside(2, -20, 12, 0)
    .pool(14, 4, 'l').d('conv', 0, 0, { w: 224, v: -62 }).shard(7, 2.5).foe('byak', 8, 8).flat(8).cp(3).foe('tcho', 6)
    .pool(22, 4, 'l').d('conv', 1, 0, { w: 80, v: 70 }).d('conv', 9, 2, { w: 80, v: -70 }).d('conv', 16, 0, { w: 80, v: 70 }).put('S', 7, 14, 8, 10).put('S', 14, 14, 15, 10).jet(8, 9, 0, 1, 190, 2.4).jet(15, 9, 0, 1, 190, 2.4, 1.2).shard(11, 5)
    .put('.', -34, -12, 27, -19).put('.', 23, -1, 27, -12).put('=', 23, 0, 27, 0).inside(-34, -20, 27, -11).inside(23, -12, 27, 0)
    .lake(-22, -14, -20, -23).lake(-8, 6, -20, -24).lake(11, 18, -20, -23).fall(-20, -19).fall(-16, -18).fall(-5, -19).fall(-.5, -17).fall(4, -19).shard(-24, -18.5).shard(-18, -16).shard(-.5, -14.5).shard(14.5, -16.5).mover(14.5, -19, 14.5, -16, 2, 40).foe('zomb', -11, -20).foe('hunt', 2, -15).foe('snake', 9, -20).cp(-27, -20).chest(8.5, -20, 'h_cat').jet(-11, -12, 0, 1, 128, 2.6).mover(25, -20, 25, .5, 4, 48)
    .flat(12).cp(9).foe('zomb', 7)
    // しあげ: 石と重し、エレベーター
    .flat(18).d('box', 4, 0).d('plate', 13, 0, { ch: 2 }).put('S', 1, 3, 2, 1).gate(2, 16, 12).hint('柱に陣を投げて水の流れを出すと、石を押せる', 3, 7).shard(8, 5)
    .flat(8).cp(3).foe('ghoul', 6).mover(10, 0, 10, 9, 3.4, 56).pit(5).inside(0, -40, 4, 0).up(9).flat(9).shard(4, 1.5).foe('snake', 7)
    .flat(14, { h: 7 }).put('K', 5, 0, 9, -1).put('.', 2, -2, 12, -9).inside(2, -10, 12, 0).put('S', 2, -10, 12, -10).chest(10.5, -10, 't_lamp').shard(4, -7).plat(3, -6, 5).plat(9, -4, 11)
    .flat(5).foe('tcho', 3).pool(15, 6, 'l').fall(3, 0).mover(7, 0, 7, 4, 2).fall(11.5, 2).shard(11.5, 5).open().flat(8).foe('rat', 6).shard(4, 3)
    .flat(11).cp(4).d('heart', 8, 1).arena('tick').plat(3, 5, 6).plat(20, 5, 23).done(m));

  // ---------- 4 大いなる寝所 ----------
  def('S4', { n: 4, area: 3, theme: 'sea', name: '大いなる寝所', need: HFK, joins: ['mina'], boss: 'cthu', bgm: 'sea', drop: 't_pearl' }, m => { const b = new B({ gy: 28 })
    // しおさいの回廊: 泳ぐ、水車
    .flat(12).cp(4).foe('snake', 11).pool(14, 7).shard(7, -4).foe('migo', 8, 4).hint('水の中では {j} でおよげる。何度でも押せるよ', -3, 7).flat(8).foe('rat', 6)
    .up(3).flat(7).pool(12, 9).put('S', 4, 6, 7, -5).shard(5.5, -7.5).flat(8).foe('snake', 6).cp(3)
    .room(20, 9).d('wheel', 9, 5, { ch: 1 }).gate(1, 16, 9).foe('migo', 12, 6).shard(5, 6)
    // ミナモリ: 水かさを上げる、下げる
    .flat(16).cp(3).friend('mina', 11)
    .flat(6).hint('水べで {down}。ミナモリが水かさを上げてくれる。{upc} なら下がる', 1, 8).pool(16, 7, 'w', { lv: 5, hi: 8, lo: 5, tu: 16 }).shard(8, 4).foe('migo', 8, 9).up(8).flat(9).cp(3).foe('tcho', 7).shard(5, 1.5)
    .pool(18, 14, 'w', { lv: 1, hi: -1, lo: 12, tu: 2 }).put('S', 7, 5, 10, -9).put('S', 7, -13, 10, -14).shard(8.5, -10.8).foe('migo', 4, 5).flat(8).cp(3).foe('snake', 6)
    // 分かれ道: 水の上の足場か、とげの水道か
    .flat(6).hint('水の底に、細い抜け道がある。とげが多いけど、宝物のにおいがする', 0, 7).pool(46, 16, 'w', { lv: .6 })
    .put('S', 6, -4, 40, -8).put('S', 10, -8, 13, -10).put('S', 24, -8, 27, -10).put('S', 17, -13, 20, -15).put('S', 32, -13, 35, -15).put('^', 14, -9, 23, -9).put('^', 21, -15, 31, -15).put('^', 28, -9, 36, -9)
    .shard(12, -12.5).shard(18.5, -11).shard(26, -12.5).shard(34, -11).foe('hunt', 30, -12).chest(43, -16, 't_shell')
    .put('S', 8, 1, 11, 0).put('S', 16, 3, 18, 2).put('S', 23, 1, 26, 0).put('S', 31, 4, 33, 3).put('S', 38, 1, 40, 0).shard(17, 5).shard(32, 6).foe('snake', 25, 1).foe('byak', 13, 9).foe('migo', 28, 8).foe('migo', 36, 9)
    .flat(8).cp(3).foe('ghoul', 6)
    // しあげ: 水の中へ石を落とす、暗い部屋、水ぬき
    .flat(20).d('box', 5, 0).put('S', 1, 3, 2, 1).pool(8, 3, 'w', { lv: .5 }).d('plate', 4, -3, { ch: 2 }).flat(9).gate(2, 5, 14).put('S', 4, 30, 7, 15).shard(2, 4).foe('zomb', 9)
    .room(20, 8).cp(1).say('s_deep', 2).d('torch', 4, 0, { ch: 3 }).d('torch', 9.5, 5, { ch: 3 }).put('S', 8, 5, 10, 5).d('torch', 14, 0, { ch: 3 }).gate(3, 17, 8).foe('hunt', 12, 4).shard(9, 6.6)
    .flat(6).shard(3, 3).pool(12, 12, 'w', { lv: 1, hi: -.6, lo: 11, tu: 0 }).put('S', 4, 9, 7, -7).chest(5.5, -12, 'h_top').shard(2, -9).flat(8).cp(3).foe('snake', 6)
    .up(5).flat(8).foe('byak', 4, 8).pit(12).put('S', -3, 3, -2, 1).shard(6, 3).flat(8).foe('ghoul', 5).shard(4, 1.5)
    .flat(11).cp(4).d('heart', 8, 1).chest(1, 0, 'h_star').arena('cthu').plat(4, 4, 7).plat(19, 4, 22).plat(12, 7, 15);
    const A = b.arenaAt; b.fluids.push({ x0: A[0] * 16, x1: A[2] * 16 + 32, y0: A[1] * 16, y1: A[3] * 16, k: 'w', lv: A[3] * 16 + 6, lo: A[3] * 16 + 6, hi: (A[3] - 7) * 16 }); return b.done(m);
  });

  // ---------- 5 名もなき玉座 ----------
  def('S5', { n: 5, area: 4, theme: 'ice', name: '名もなき玉座', need: HFK, joins: ['kaze', 'itu'], boss: 'hast', bgm: 'ice', drop: 't_mask' }, m => new B({ gy: 28 })
    // ふぶきの尾根: 氷、カゼノコの風
    .flat(12).cp(4).foe('rat', 11).pit(5).flat(10, { ice: 1 }).foe('byak', 6, 7).shard(5, 1.5).hint('氷の上は、よくすべる', 1, 6)
    .flat(16).cp(3).friend('kaze', 11, 2, { fly: 1 })
    .flat(6).hint('{down} で上昇気流。がけより高く浮かべる', 1, 6).up(11).flat(9).cp(3).foe('gaunt', 6, 7).shard(4, 1.5).put('S', -7, 11, -4, 11).chest(-5, 11, 't_shard')
    .flat(5).put('S', 0, 3, 1, 1).hint('石の柱に右側から投げて、追い風に乗ろう。水の流れより遠くまで行ける', 2, 7).pit(17).shard(6, 3).shard(12, 3).flat(8).foe('rat', 6).cp(3)
    .flat(24).wind(1, 12, 23, 0, -95, 4).foe('rat', 14).shard(13, 3.5).put('S', 9, 2, 10, 1).put('S', 18, 2, 19, 1).hint('強い向かい風。やんでいるあいだに進もう', 0, 6)
    .pit(5).flat(4, { ice: 1 }).shard(2, 4).pit(5)
    // 氷の洞: 暗い道、イツツボシの氷
    .music('cave', 1).say('s_cave', 1).roof(13).dark().flat(12).cp(3).foe('zomb', 8).d('drip', 10, 13).spikes(5).shard(2, 3.5)
    .flat(16).cp(2).friend('itu', 10, 0, { frozen: 1 }, { out: 'fuka' })
    .flat(5).hint('水面に {down}。イツツボシが水を凍らせて、道を作ってくれる', 2, 7).pool(16, 6, 'w', { lv: .6 }).put('^', 0, -5, 15, -5).shard(8, 2.5).foe('hunt', 10, 6).flat(8).cp(3).foe('moon', 6)
    .flat(12).put('S', 8, 5, 11, 1).foe('byak', 4, 8).shard(9.5, 7).foe('ghoul', 5).hint('凍らせた敵は、足場にもなる', 2, 6)
    .room(18, 8).d('torch', 5, 0, { ch: 1 }).d('torch', 12.5, 5, { ch: 1 }).put('S', 11, 5, 13, 5).gate(1, 15, 8).foe('hunt', 9, 4).shard(12, 7)
    .flat(5).music('ice', 3).open().dark(0)
    // 分かれ道: 外は風のふく岩山、中は氷の抜け道
    .flat(9).say('s_tower', 3).cp(3).hint('外は風のふく岩山、中は氷の抜け道。高い所ほど、いい物があるよ', 1, 8)
    .flat(42).put('S', 6, 12, 39, 9).put('S', 14, 21, 39, 13).put('S', 22, 30, 33, 22).put('I', 6, 12, 13, 12).put('I', 14, 21, 21, 21).put('I', 22, 30, 33, 30).inside(6, 0, 39, 8)
    .wind(5, 21, 14, 12, -80, 4).wind(5, 30, 22, 21, -80, 4, 2).shard(10, 14).shard(18, 23).shard(24, 32).shard(36.5, 23).chest(30, 30, 'h_halo').foe('gaunt', 17, 29).foe('byak', 27, 38).foe('tcho', 28, 30)
    .lake(14, 25, 0, -6, 'w').put('^', 14, -5, 25, -5).shard(19.5, 2.5).foe('zomb', 11).d('drip', 9, 8).d('drip', 30, 8).put('T', 33, 8, 34, 1).foe('snake', 29).shard(37, 1.5)
    .flat(8).cp(3).foe('moon', 4)
    // しあげ: 長い谷を、風で渡る
    .pit(24).put('S', 9, 0, 12, -2).put('S', 9, 3, 9, 1).shard(18, 3).shard(5, 4).put('S', -2, 3, -1, 1).foe('gaunt', 14, 8).flat(8).foe('ghoul', 6).put('S', 2, 9, 5, 9).chest(4, 9, 'h_crown')
    .flat(11).cp(4).d('heart', 8, 1).arena('hast').plat(5, 5, 8).plat(18, 5, 21).done(m));

  // ---------- 6 すべての門 ----------
  def('S6', { n: 6, area: 5, theme: 'star', name: 'すべての門', need: ['hino', 'kuro', 'kaze'], joins: ['tate', 'kado'], boss: 'tob', bgm: 'star', drop: 't_prism' }, m => new B({ gy: 28 })
    // 星の門前: タテノコの盾、光、屋根
    .flat(12).cp(4).foe('tcho', 11).pit(5).flat(9).foe('snake', 6).shard(4, 1.5).up(3).flat(7).foe('snake', 5)
    .flat(16).cp(3).friend('tate', 11)
    .flat(14).foe('snake', 9).foe('snake', 12).hint('床や壁の盾は、敵の弾をはね返す。敵の弾が来るまで待ってみよう', 2, 7).shard(11, 3)
    .room(22, 9).d('light', 1, 1.2, { dx: 1, dy: 0 }).d('lens', 11, 8.2, { ch: 1 }).gate(1, 18, 9).put('S', 16, 4, 16, 1).hint('光が盾に当たると、まっすぐ上へ曲がる。まるいレンズに当てよう', 5, 8).shard(7, 5)
    .flat(8).cp(2).foe('zomb', 4).pit(16).put('S', -3, 3, -2, 1).shard(8, 3).flat(8).foe('byak', 4, 8).up(9).flat(6).cp(3).foe('tcho', 5).put('S', -6, 11, -3, 11).chest(-4, 11, 't_orb')
    .flat(15).d('drip', 5, 11).d('drip', 8, 11).d('drip', 11, 11).put('S', 3, 12, 13, 12).hint('上から石が落ちてくる。天井の盾は、屋根になる', 0, 6).shard(8, 2)
    // 角の回廊: 追いかけてくる影
    .roof(11).dark().flat(8).cp(3).trig('hound', 6, { hound: 1, scene: 'hound', bgm: 'chase' })
    .flat(12).shard(7, 4).put('S', 6, 3, 8, 1).pit(5).flat(10).put('S', 4, 11, 6, 6).up(3).flat(8).shard(4, 5).cp(2)
    .spikes(6).plat(2, 1, 3).shard(2.5, 3.5).flat(9).put('S', 3, 2, 5, 1).up(4).flat(8).cp(3).block('T', 2, 6).flat(5).pit(14).put('S', -3, 3, -2, 1).shard(7, 3).flat(8).cp(3)
    // カドイヌ: 角とび、格子
    .flat(18).trig('calm', 9, { calm: 1, bgm: 'star' }).friend('kado', 13, 0, {}, { out: 'kuro' }).open().dark(0)
    .flat(6).hint('カドイヌの陣は、投げた先へ自分が跳ぶ。格子もすりぬける', 1, 7).room(12, 10).put('N', 5, 10, 6, 1).shard(9.5, 1.5).pit(15).shard(8, 4).put('S', 9, 11, 14, 7).up(2).flat(8).cp(3).foe('tcho', 6)
    .room(24, 12).say('s_light', 1).d('light', 1, 1.2, { dx: 1, dy: 0 }).d('lens', 12, 11.2, { ch: 2 }).put('N', 8, 12, 8, 1).put('S', 16, 4, 16, 1).gate(2, 20, 12).shard(12, 5).foe('hunt', 17, 6)
    // 分かれ道: 上は宙にうく岩、下は神殿の床
    .flat(8).cp(3).hint('上の岩へは、角とびで。いちばん上の格子の中に、何かある', 2, 7)
    .flat(14).put('S', 5, 9, 8, 8).put('S', 15, 14, 18, 13).put('S', 25, 18, 29, 18).vault(25, 18, 'h_flame').shard(6.5, 11).shard(11.5, 13).shard(16.5, 16).shard(22, 18).foe('gaunt', 12, 18).foe('byak', 20, 22).foe('snake', 7).foe('snake', 11)
    .spikes(8, 3).plat(3, 1, 5).shard(4, 3.5).flat(12).foe('shan', 9)
    .up(8).flat(10).vault(4, 4, 'h_orbit').shard(2, 1.5).foe('tcho', 8)
    .flat(11).cp(4).d('heart', 8, 1).arena('tob').plat(4, 4, 7).plat(19, 4, 22).done(m));

  // ---------- 7 仮面の下 ----------
  def('S7', { n: 7, area: 6, theme: 'void', name: '仮面の下', need: ['hino', 'fuka', 'kuro', 'aya'], joins: ['teke'], boss: 'kao', bgm: 'void', drop: 't_lantern', script: 1 }, m => new B({ gy: 28 })
    // これまでの技、テケリの床と壁
    .flat(14).cp(4).foe('ghoul', 9).foe('byak', 11, 7).block('T').flat(5).pit(13).shard(6, 4).up(3).flat(8).cp(3).foe('snake', 6).up(9).flat(8).shard(4, 1.5).foe('moon', 5)
    .flat(16).cp(3).friend('teke', 11, 0, {}, { out: 'aya' })
    .flat(6).hint('{down} でテケリがぷるぷるの床になる。落ちるだけで、高く弾むよ', 1, 7).up(7).flat(8).foe('moon', 6).shard(4, 1.5).cp(3)
    .flat(8).hint('壁に投げると、ねばねばになる。貼りついて、{j} で跳ぼう', 2, 7).put('S', 7, 22, 9, 4).up(13).flat(10).cp(6).foe('gaunt', 8, 6).shard(8, 1.5)
    .put('S', 2, 13, 5, 13).chest(4, 13, 'h_horn').pit(18).put('S', 8, 1, 10, 0).shard(9, 4).foe('hunt', 12, 6).flat(5)
    .room(20, 9).cp(1).d('torch', 4.5, 5, { ch: 1 }).put('S', 3, 5, 5, 5).d('wheel', 11, 5, { ch: 1 }).gate(1, 17, 9).foe('zomb', 8).foe('hunt', 14, 5).shard(7, 6.6)
    // なかまの交代1: グウタロウ、ミナモリ、カゼノコ、イツツボシ
    .flat(10).cp(4).trig('pA', 6, { party: ['guta', 'mina', 'kaze', 'itu'], scene: 'setA' })
    .pit(17).put('S', -3, 3, -2, 1).shard(9, 3).flat(8).cp(2).foe('gaunt', 5, 7).flat(16).d('plate', 5, 0, { ch: 2, heavy: 1, keep: 1.4 }).gate(2, 12, 10).put('S', 11, 24, 14, 11).foe('zomb', 8).shard(9, 3)
    .flat(4).pool(18, 10, 'w', { lv: 8, hi: 6, lo: 8, tu: 6 }).put('^', 0, -9, 17, -9).put('S', 8, 0, 10, -8).shard(9, 3).foe('migo', 9, 8).up(6).flat(9).cp(3).foe('tcho', 6).shard(5, 1.5)
    .down(3).flat(4).pool(19, 6, 'l', { lv: .6 }).put('S', 8, 0, 10, -6).shard(9, 3).foe('hunt', 9, 9).flat(8).foe('ghoul', 5)
    // なかまの交代2: タテノコ、カドイヌ、テケリ、ヒノセイ。このまま最後の敵へ
    .flat(9).cp(2).trig('pB', 5, { party: ['tate', 'kado', 'teke', 'hino'], scene: 'setB' })
    .room(24, 10).d('light', 1, 1.2, { dx: 1, dy: 0 }).put('N', 6, 10, 6, 1).d('lens', 12, 9.2, { ch: 3 }).put('S', 16, 4, 16, 1).gate(3, 20, 10).foe('snake', 14).shard(14, 6)
    .flat(8).cp(3).hint('柱に貼りついて登るか、下をかけぬけるか', 2, 6)
    .flat(12).put('S', 5, 18, 7, 5).put('S', 15, 18, 19, 17).put('S', 26, 21, 30, 21).vault(26, 21, 'h_witch').shard(6, 20).shard(11, 20).shard(17, 20).shard(22.5, 21).foe('gaunt', 13, 25).foe('byak', 21, 27).foe('shan', 9)
    .spikes(9, 3).plat(3, 1, 5).flat(12).foe('snake', 5).foe('hunt', 9, 4)
    .up(6).flat(6).shard(3, 1.5).pit(14).put('S', 8, 14, 12, 3).shard(5, 4).flat(6).foe('ghoul', 4)
    .flat(13).cp(3).d('orb', 7, 1.5).d('heart', 10, 1).arena('kao', 28, 14).plat(4, 4, 7).plat(21, 4, 24).done(m));

  // ---------- クリアのあと ----------
  def('SX', { n: 0, area: 6, theme: 'void', name: 'ゆめの連戦', need: ['hino', 'fuka', 'tate', 'kado'], joins: [], boss: 'haha', rush: ['haha', 'tick', 'cthu', 'hast', 'tob', 'kao'], bgm: 'void', drop: 'h_master' }, m => { const b = new B({ gy: 28, rush: ['haha', 'tick', 'cthu', 'hast', 'tob', 'kao'] }); b.flat(12).cp(4).d('orb', 8, 1.5).arena('haha', 28, 14).plat(4, 4, 7).plat(21, 4, 24); return b.done(m); });

  root.STAGE_BOX = { boxes, hits }; root.STAGES = ST; root.STAGE_ORDER = Object.keys(ST);
})(typeof window !== 'undefined' ? window : globalThis);
