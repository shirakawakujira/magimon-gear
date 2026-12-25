// 画面: 世界 w のいまの様子を毎コマ描く。ルールには手を出さない
(function () {
  const C = window.CORE, M = window.META, D = window.DATA, TS = 16, PI = Math.PI, UP = -PI / 2, rnd = Math.random, clamp = C.clamp, TI = { forest: 0, fire: 1, sea: 2, ice: 3, star: 4, void: 5 };
  const COL = {
    hino: [0xc0381a, 0xff7a1a, 0xffc83a, 0xffffff], fuka: [0x2a6ad8, 0x5aa8f0, 0xa8e0ff, 0xffffff], kuro: [0x1f7a34, 0x3aa84a, 0x7ad86a, 0xd8f8b0], kaze: [0x6a9ae0, 0xa8d4ff, 0xd8f0ff, 0xffffff], teke: [0x2a9a88, 0x6ae0c0, 0xb0f8e0, 0xffc0f0],
    tate: [0x3a5ad0, 0xe0a030, 0xffd86a, 0xffffff], aya: [0xa02468, 0xff6ab0, 0xffb0d8, 0xffffff], guta: [0x7a4a1a, 0xc8843a, 0xf0c070, 0xfff0c8], mina: [0x1a8a80, 0x3ad0b8, 0x90f0e0, 0xffffff], itu: [0x4a7ae0, 0x8ab8ff, 0xd0e8ff, 0xffffff], kado: [0x3038a8, 0x6a7aff, 0xb0a0ff, 0xffffff],
    gold: [0xc08020, 0xffd24a, 0xfff0a0, 0xffffff], dust: [0x8a7a90, 0xb8a8b8, 0xd8d0d8], navi: [0x3a2060, 0x8a5ad0, 0xd0b0ff, 0xffffff],
  };
  const KCOL = { ayame: [COL.kuro, COL.aya], kamado: [COL.hino, COL.guta], wada: [COL.fuka, COL.mina], fubuki: [COL.kaze, COL.itu], kadomori: [COL.tate, COL.kado], kagami: [COL.teke, COL.aya] };
  const AMB = { cave: .8, mine: .34, tower: .3, chase: .3, void: .16, star: 0, sea: 0, fire: .1, ice: 0, forest: 0 };
  const DUST = { forest: [0xb8d8a8, 0x7ad86a], fire: [0xc08060, 0x8a4a38], sea: [0x8ae0d0, 0x4a9c9c], ice: [0xffffff, 0xc8dcff], star: [0xe0c8ff, 0xffe08a], void: [0xe07ac0, 0x8a4ab0] };
  const Z = 2;   // 画面は2倍の細かさで描く。景色は2×2でひとつぶ、主人公だけ1×1の細かいドット
  let sc = null, game = null, w = null, st = null;

  class Pool {
    constructor(depth, add) { this.d = depth; this.add = add; this.a = []; this.n = 0; }
    im(k, f, x, y, o) {
      let s = this.a[this.n]; if (!s) { s = sc.add.image(0, 0, 'glow').setDepth(this.d); if (this.add) s.setBlendMode('ADD'); s._t = 0xffffff; s._m = 0; s._f = null; this.a.push(s); } this.n++; o = o || E0;
      if (s._k !== k || s._f !== f) { s.setTexture(k, f); s._k = k; s._f = f; }
      if (s.isCropped) s.setCrop(); if (o.crop) s.setCrop(...o.crop);
      s.setOrigin(o.ox ?? .5, o.oy ?? .5); s.x = Math.round(x); s.y = Math.round(y); s.scaleX = (o.sx ?? o.s ?? 1); s.scaleY = (o.sy ?? o.s ?? 1); s.flipX = !!o.fx; s.flipY = !!o.fy; s.rotation = o.r || 0; s.alpha = o.a ?? 1; s.visible = true;
      const t = o.fill ?? o.tint ?? 0xffffff, m = o.fill != null ? 1 : 0; if (s._t !== t) { s.setTint(t); s._t = t; } if (s._m !== m) { s.setTintMode(m ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY); s._m = m; } return s;
    }
    end() { for (let i = this.n; i < this.a.length; i++) this.a[i].visible = false; this.n = 0; }
  }
  class TPool {
    constructor(depth, k, W) { this.d = depth; this.k = k; this.W = W; this.a = []; this.n = 0; }
    put(f, x, y, len, rot, scroll, o = E0) { let s = this.a[this.n]; if (!s) { s = sc.add.tileSprite(0, 0, this.W, 4, this.k, 0).setOrigin(.5, 1).setDepth(this.d); this.a.push(s); } this.n++; s.setFrame(f); s.setSize(this.W, Math.max(2, len)); s.setPosition(x, y).setRotation(rot).setScale(o.sx ?? 1, 1).setAlpha(o.a ?? 1); if (o.tint != null) s.setTint(o.tint); else s.clearTint(); s.tilePositionY = scroll; s.visible = true; return s; }
    end() { for (let i = this.n; i < this.a.length; i++) this.a[i].visible = false; this.n = 0; }
  }
  const E0 = {};
  let P = {}, G = {}, ps = [], fxs = [], shocks = [], amb = [], lights = [], chunks = [], stat = [], par = [];
  let skin = 'mage', chg = null, t = 0, camX = 0, camY = 0, look = 0, shake = 0, snap = true, sq = 0, blink = 0, flash = 0, flashC = 0xffffff, dark = null, darkI = null, L0 = null, gateT = {}, cpOn = {}, hold = null, zoomT = 0, npcHide = {}, bossT = 0, bossFlash = 0, thaw = 0, heroPose = null, poseT = 0, pal = null, hs = {}, dk = 0, dkIn = 0, ghost = [], act = {}, W = 480, H = 270, reduced = false;

  class Main extends Phaser.Scene {
    constructor() { super('Main'); }
    preload() {
      this.load.on('progress', v => window.UI && UI.loading && UI.loading(v)); const L = this.load; L.maxParallelDownloads = 16;
      for (const k in M.sheet) { if (/^(deco|decob|b)_/.test(k) || ['tekeko', 'hime', 'face'].includes(k)) continue; const [a, b, n] = M.sheet[k]; L.spritesheet(k, `assets/${k}.png`, { frameWidth: a, frameHeight: b }); }
      ['sign', 'dummy', 'title', 'sky_forest', 'far_forest', 'mid_forest', 'near_forest'].forEach(k => { if (!M.sheet[k]) L.image(k, `assets/${k}.png`); }); L.spritesheet('deco_forest', 'assets/deco_forest.png', { frameWidth: 24, frameHeight: 32 }); L.spritesheet('decob_forest', 'assets/decob_forest.png', { frameWidth: 80, frameHeight: 96 });
    }
    create() {
      sc = this; this.cameras.main.setBackgroundColor(0x0a0614); this.cameras.main.setRoundPixels(true).setOrigin(0, 0).setZoom(Z);
      for (const [k, d, a] of [['bk', 6.5], ['ring', 8], ['mon', 9], ['foe', 10], ['hero', 11], ['front', 12], ['top', 17]]) P[k] = new Pool(d, a); P.glow = new Pool(15, 1); P.water = new TPool(8.5, 'water', 40); P.steam = new TPool(8.4, 'steam', 40);
      for (const [k, d] of [['low', 8.2], ['mid', 11.5], ['fluid', 13], ['part', 14], ['ui', 18]]) G[k] = this.add.graphics().setDepth(d);
      G.add = this.add.graphics().setDepth(14.5); G.add.setBlendMode('ADD');
      this.flashR = this.add.rectangle(0, 0, 10, 10, 0xffffff).setOrigin(0).setScrollFactor(0).setDepth(19).setVisible(false);
      mkLight(); V.scene = this; V.ready = true; V.onReady && V.onReady();
    }
    update(_, ms) { const dt = Math.min(.05, ms / 1000); if (window.GAME) window.GAME.frame(dt); }
  }

  // ---- 明かり (暗い場所) ----
  function mkLight() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const r = Math.hypot(i - 63.5, j - 63.5) / 63.5; let v = clamp((1 - r) * 1.5, 0, 1) * 5; v = Math.floor(v + (B[(j & 3) * 4 + (i & 3)] + .5) / 16) / 5; d.data[(j * 128 + i) * 4 + 3] = Math.min(255, v * 255); } x.putImageData(d, 0, 0); L0 = c; }
  function mkDark() { const a = Math.ceil(W / 2) + 2, b = Math.ceil(H / 2) + 2; if (dark && dark.width === a && dark.height === b) return; if (sc.textures.exists('dark')) { if (darkI) darkI.destroy(); sc.textures.remove('dark'); } dark = sc.textures.createCanvas('dark', a, b); darkI = sc.add.image(0, 0, 'dark').setOrigin(0).setScrollFactor(0).setScale(2).setDepth(16); }
  const light = (x, y, r, a = 1) => lights.push([x, y, r, a]);
  const glow = (x, y, r, c, a = .5) => { if (a > .01) P.glow.im('glow', 0, x, y, { s: r / 64, tint: c, a }); };

  // ---- ステージの用意 ----
  const need = (th, boss) => { const a = []; for (const k of ['sky', 'far', 'mid', 'near']) a.push([k + '_' + th]); a.push(['deco_' + th, 24, 32], ['decob_' + th, 80, 96]); for (const b of boss) a.push(['b_' + b, 168, 152]); return a.filter(q => !sc.textures.exists(q[0])); };
  function load(s) {
    const B = s.rush ? s.rush.concat('kao2') : s.boss ? (s.boss === 'kao' ? ['kao', 'kao2'] : [s.boss]) : [], a = need(s.theme, B);
    for (const k of sc.textures.getTextureKeys()) if (/^b_/.test(k) && !B.includes(k.slice(2))) { P.foe.a.forEach(o => { if (o._k === k) { o.setTexture('glow'); o._k = 'glow'; o._f = null; } }); sc.textures.remove(k); }
    if (!a.length) return Promise.resolve();
    return new Promise(ok => { let done = 0; const fin = () => { if (!done) { done = 1; ok(); } }; sc.load.once('complete', fin); setTimeout(fin, 15000); a.forEach(q => q[1] ? sc.load.spritesheet(q[0], `assets/${q[0]}.png`, { frameWidth: q[1], frameHeight: q[2] }) : sc.load.image(q[0], `assets/${q[0]}.png`)); sc.load.start(); });
  }
  function clear() { chunks.forEach(c => { c.o.destroy(); sc.textures.remove(c.k); }); chunks = []; stat.forEach(o => o.destroy()); stat = []; par.forEach(o => o.destroy()); par = []; ps = []; fxs = []; shocks = []; amb = []; }
  function build(world) {   // 地形を塗って、かざりを置く
    clear(); w = world; st = w.st; W = game.scale.width / Z; H = game.scale.height / Z; mkDark(); const th = st.theme, p = PAINT.plan(st);
    par.push(sc.add.image(0, 0, 'sky_' + th).setOrigin(0).setScrollFactor(0).setDepth(0)); for (const [k, f, d] of [['far', .12, 1], ['mid', .3, 2], ['near', .55, 3]]) { const o = sc.add.tileSprite(0, 0, W, 320, k + '_' + th).setOrigin(0).setScrollFactor(0).setDepth(d); o.f = f; par.push(o); }
    for (let cy = 0; cy * 256 < p.ph; cy++) for (let cx = 0; cx * 256 < p.pw; cx++) { const q = PAINT.chunk(p, cx, cy); if (!q) continue; const k = `ch${cx}_${cy}`; if (sc.textures.exists(k)) sc.textures.remove(k); const T = sc.textures.createCanvas(k, q.w, q.h), im = new ImageData(new Uint8ClampedArray(q.d.buffer), q.w, q.h); T.context.putImageData(im, 0, 0); T.refresh(); chunks.push({ k, o: sc.add.image(cx * 256, cy * 256, k).setOrigin(0).setDepth(5) }); }
    // 草や石のかざり
    for (const d of PAINT.deco(st)) { const o = sc.add.image(d.x, d.y, (d.big ? 'decob_' : 'deco_') + th, d.f).setOrigin(.5, 1).setDepth(d.big ? 5.5 : 6).setFlipX(d.flip); if (d.big) o.setTint(0xb8b8c8); stat.push(o); }
    st.hints.forEach(h => { if (h.sign) stat.push(sc.add.image(h.sign[0], h.sign[1] + 1, 'sign').setOrigin(.5, 1).setDepth(6.4)); });
    for (let i = 0; i < 46; i++) amb.push({ x: rnd() * W, y: rnd() * H, s: rnd(), t: rnd() * 9, k: rnd() });
    reset();
  }
  function reset() { camX = w.P.x - W / 2; camY = w.P.y - H * .6; snap = true; shake = sq = flash = 0; gateT = {}; cpOn = { 0: 1 }; hold = null; npcHide = {}; bossFlash = 0; heroPose = chg = pal = null; hs = { land: -9, brake: -9, idle: 0, aim: 0, v: 0 }; dk = dkIn = 0; ghost = []; act = {}; ps = []; fxs = []; shocks = []; look = 0; thaw = 0; }
  function resize() { if (!sc) return; W = game.scale.width / Z; H = game.scale.height / Z; if (w) { mkDark(); par.forEach((o, i) => { if (i) o.setSize(W, 320); }); } snap = true; }

  // ---- つぶ、輪、1回だけの絵 ----
  function burst(x, y, n, cols, sp = 90, o = E0) { if (reduced) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = o.a != null ? o.a + (rnd() - .5) * (o.w || 1) : rnd() * 7, v = sp * (.35 + rnd() * .75), r = o.r || 6; ps.push({ x: x + (rnd() - .5) * r, y: y + (rnd() - .5) * (o.ry ?? r), vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v, g: o.g ?? 260, l: (o.l || .5) * (.6 + rnd() * .6), c: cols[Math.floor(rnd() * cols.length)], s: o.s || (rnd() < .35 ? 3 : 2), t: 0, d: o.d || 0 }); } if (ps.length > 520) ps.splice(0, ps.length - 520); }
  const sprite = (k, n, x, y, o = {}) => fxs.push({ k, n, x, y, t: 0, fps: 18, ...o }), shock = (x, y, r, c, l = .4, w0 = 3) => shocks.push({ x, y, r, c, l, w: w0, t: 0 });
  const doFlash = (c, a = .8) => { if (window.SAVE && !SAVE.opt.flash) a *= .25; flash = a; flashC = c; }, quake = v => { shake = Math.max(shake, v); };
  const im = (l, k, f, x, y, o) => P[l].im(k, f, x, y, o);

  // マギモン (帽子つき)。y は足もと
  function mon(l, form, f, x, y, o = {}) {
    const sm = form === 'tekeko' || form === 'hime', k = sm ? form + '_s' : form, sh = M.sheet[k]; if (!sh) return; const s = im(l, k, f, x, y, { oy: 1, ...o }), fam = D.formFam[form], hat = o.hat !== undefined ? o.hat : fam && window.SAVE && SAVE.S.hat[fam];
    if (hat && D.HEAD[form]) { const a = D.HEAD[form], ax = (sm ? a[0] / 2 : a[0]) - sh[0] / 2, ay = (sm ? a[1] / 2 : a[1]) - sh[1], sx = (o.sx ?? 1) * (o.fx ? -1 : 1), sy = o.sy ?? 1; im(l, 'items', M.items.indexOf(hat), x + ax * sx, y + ay * sy + (hat === 'h_halo' || hat === 'h_orbit' ? -3 : 1), { oy: 1, fx: o.fx, sx: o.sx, sy: o.sy, a: o.a, fill: o.fill }); }
    return s;
  }

  // ---- できごとに合わせて、音とつぶを出す ----
  const se = (...a) => window.SND && SND.se(...a), famCol = k => COL[k] || COL.gold;
  let stop = 0; const freeze = s => { stop = Math.max(stop, s); };
  function on(e) {
    const p = w.P, c = e.kind && COL[e.kind];
    switch (e.type) {
      case 'throw': se('throw', .7, .95 + rnd() * .1); break;
      case 'land': se('land', .55); burst(e.x, e.y, 10, c, 80, { g: 0, l: .3 }); shock(e.x, e.y, 22, c[1], .25, 2); break;
      case 'fizzle': se('fizzle', .5); burst(e.x, e.y, 6, [0xffffff, 0xc8a4ff], 40, { g: 0, l: .3 }); break;
      case 'burst': { const a = Math.atan2(e.ny, e.nx); se(e.kind, .85, .95 + rnd() * .1); burst(e.x, e.y, 20, c, 170, { a, w: 2, l: .45 }); shock(e.x + e.nx * 8, e.y + e.ny * 8, 34, c[2], .3, 3); if (e.kind === 'hino') quake(3); break; }
      case 'end': se('fizzle', .22, .8); burst(e.x, e.y, 8, c, 50, { g: 0, l: .35 }); break;
      case 'launch': se('dash', .7); freeze(.045); sq = .18; burst(e.x, e.y - 12, 14, COL.hino, 150); break;
      case 'thread': se('aya', .7, 1.2); burst(e.x, e.y, 16, COL.aya, 90, { g: 0, r: 40 }); break;
      case 'pull': se('dash', .6, 1.2); break;
      case 'tide': se('wave' in M.se ? 'wave' : 'swim', .9, .7); quake(2); shock(e.x, e.y, 120, 0x90f0e0, .8, 4); break;
      case 'bubble': se('pop', .7, .7); burst(e.x, e.y - 14, 12, COL.mina, 60, { g: -40 }); break;
      case 'heal': se('heal', .8); burst(e.x, e.y - 14, 18, [0xff8ab0, 0xffffff, 0xffd0e0], 60, { g: -90, r: 24, l: .8 }); shock(e.x, e.y - 14, 34, 0xff8ab0, .4); break;
      case 'bond': se('phase', .7, 1.3); shock(p.x, p.y - 14, 60, 0xffd24a, .6, 3); burst(p.x, p.y - 14, 24, COL.gold, 110, { g: 0, l: .8 }); break;
      case 'warp': se('warp', .9); sprite('rift', 8, e.x, e.y, { fps: 22 }); sprite('rift', 8, e.tx, e.ty, { fps: 22 }); for (let i = 0; i < 9; i++) ghost.push({ x: e.x + (e.tx - e.x) * i / 9, y: e.y + 14 + (e.ty - e.y) * i / 9, f: 22, t: -i * .012, c: 0x8a94ff, fx: p.face < 0 }); quake(2.5); break;
      case 'smash': freeze(.05); quake(e.c === 'T' ? 2 : 5); if (e.c === 'T') se('burn', .8); else if (/\d/.test(e.c)) se('gate', .7); else se('break', .9); break;
      case 'break': burst(e.x, e.y, 7, { T: [0xff7a1a, 0xffc83a, 0x6a2a58, 0xb04a80], C: [0x8a7a6a, 0xc4b49c, 0x4a3e3c], K: [0x9a7a5a, 0xd0a878, 0x4a342c] }[e.c] || COL.dust, e.c === 'T' ? 70 : 170, { r: 14, g: e.c === 'T' ? -60 : 420 }); if (rnd() < .5) se(e.c === 'T' ? 'burn' : 'break', .3, 1.2 + rnd() * .3, .08); break;
      case 'guard': se('guard', .8); sprite('hit', 5, e.x, e.y, { s: .7, tint: 0x9ac8ff }); burst(e.x, e.y, 6, [0xffffff, 0x9ac8ff], 90, { g: 0, l: .25 }); break;
      case 'shatter': se('freeze', .8, 1.3); burst(e.x, e.y, 18, COL.itu, 170, { g: 300 }); break;
      case 'hit': freeze(.04); quake(2.5); se('hit', .8, .95 + rnd() * .1); sprite('hit', 5, e.x, e.y, { fps: 24 }); burst(e.x, e.y, 10, [0xffffff, ...(c || COL.gold)], 160, { g: 200 }); break;
      case 'ko': freeze(.06); quake(3); se('ko', .85); sprite('hit', 5, e.x, e.y, { s: 1.3 }); burst(e.x, e.y, 22, [0xffffff, ...(c || COL.gold)], 190, { g: 180, l: .7 }); break;
      case 'bhit': freeze(e.dmg > 2 ? .05 : .03); quake(e.dmg > 2 ? 3.5 : 2); if (bossFlash < -.06) bossFlash = .07; se(e.dmg > 3 ? 'crit' : 'bhit', .85, .95 + rnd() * .1); sprite('hit', 5, e.x, e.y, { fps: 24, s: e.dmg > 3 ? 1.5 : 1 }); burst(e.x, e.y, 12, [0xffffff, ...(c || COL.gold)], 180, { g: 220 }); break;
      case 'bell': se('bell', 1); shock(e.x, e.y, 70, 0xffe08a, .7, 3); act['bell' + Math.round(e.x)] = t; break;
      case 'gate': se('gate', .9); quake(3); gateT[e.ch] = 0; shock(e.x, e.y - 10, 60, 0xffd24a, .5); break;
      case 'shut': se('gate', .5, .8); break;
      case 'pop': se('pop', .5); burst(e.x, e.y, 7, [0xffffff, 0xc8e8ff], 70, { g: 0, l: .25 }); break;
      case 'hurt': freeze(.09); quake(6); doFlash(0xff3050, .18); se('hurt', 1); burst(e.x, e.y, 16, [0xff4060, 0xffffff, 0xffb0c0], 170); break;
      case 'over': freeze(.18); quake(7); se('die', 1); doFlash(0x200010, .5); break;
      case 'kpulse': se('kpulse', .7); quake(2.5); { const K = KCOL[e.k]; shock(e.x, e.y, 260, K[1][2], .6, 5); shock(e.x, e.y, 200, K[0][2], .5, 3); burst(e.x, e.y, 24, K[0].concat(K[1]), 260, { g: 0, l: .6, r: 200 }); } break;
      case 'kfire': se('kfire', .8); quake(3); burst(e.x, e.y, 16, COL.hino, 180); break;
      case 'kasane': { const K = KCOL[e.k]; doFlash(0xffffff, .9); quake(8); shock(e.x, e.y, 220, K[0][2], .8, 6); shock(e.x, e.y, 150, K[1][2], .7, 4); burst(e.x, e.y, 60, K[0].concat(K[1]), 260, { g: 0, l: 1 }); break; }
      case 'kend': se('kend', .8); shock(e.x, e.y, 90, 0xffffff, .5); burst(e.x, e.y, 30, KCOL[e.k][0], 120, { g: -40, l: .8 }); break;
      case 'torch': freeze(.05); se('torch', .9); burst(e.x, e.y, 18, COL.hino, 110, { g: -40 }); shock(e.x, e.y, 40, 0xffc83a, .4); break;
      case 'wheel': se('wheel', .9); break; case 'steam': se('steam', .6); burst(e.x, e.y, 8, COL.dust, 60, { g: -60 }); break;
      case 'reflect': freeze(.05); se('reflect', .9); shock(e.x, e.y, 30, 0xffe08a, .3); burst(e.x, e.y, 10, COL.tate, 140, { g: 0 }); break;
      case 'slam': case 'bslam': freeze(.05); quake(e.type === 'slam' ? 5 : 9); se('bslam', e.type === 'slam' ? .6 : 1); burst(e.x, e.y, 30, DUST[st.theme], 200, { a: UP, w: 3, r: 40, ry: 2, g: 320 }); shock(e.x, e.y, 60, 0xffffff, .3); break;
      case 'gulp': se('hold', .9, .8); burst(e.x, e.y, 14, COL.guta, 90); break;
      case 'freeze': se('freeze', .8); burst(e.x, e.y, 12, COL.itu, 80, { g: 0 }); break; case 'bubbled': se('pop', .8, .8); burst(e.x, e.y, 10, COL.teke, 70, { g: -30 }); break;
      case 'lens': se('orb', .8); shock(e.x, e.y, 40, 0xffe08a, .5); burst(e.x, e.y, 16, COL.gold, 90, { g: 0 }); break;
      case 'stick': case 'grab': se('swap', .5, .8); break;
      case 'jump': se('jump', .5, .96 + rnd() * .08); sq = .14; burst(e.x, e.y, 5, DUST[st.theme], 50, { a: UP, w: 3, g: 60, l: .3 }); break;
      case 'boing': se('boing', .8, .95 + rnd() * .1); sq = .24; burst(e.x, e.y, 12, COL.teke, 90, { a: UP, w: 2.6 }); break;
      case 'splash': se('splash', .6); burst(e.x, e.y, 16, COL.fuka, 130, { a: UP, w: 1.6, g: 360, r: 14, ry: 2 }); break; case 'swim': se('swim', .5); burst(e.x, e.y - 10, 5, COL.fuka, 40, { g: -60 }); break;
      case 'ground': if (e.v > 230) hs.land = t; sq = -Math.min(.22, e.v / 1500); se('ground', Math.min(.7, e.v / 420)); burst(e.x, e.y, 6, DUST[st.theme], 60, { a: UP, w: 3, g: 100, l: .3 }); break;
      case 'step': se('step', .3, .9 + rnd() * .2); burst(e.x - p.face * 5, e.y, 2, DUST[st.theme], 30, { a: UP, w: 2, g: 80, l: .25 }); break;
      case 'fall': se('fall', .9); quake(4); burst(e.x, e.y - 8, 20, e.kind === 'lava' ? COL.hino : [0xc8a4ff, 0xffffff], 150, { a: UP, w: 1.6 }); break;
      case 'back': snap = true; burst(e.x, e.y - 14, 18, [0xc8a4ff, 0xffffff], 90, { g: 0 }); shock(e.x, e.y - 14, 34, 0xc8a4ff, .4); break;
      case 'crash': { const K = { icicle: COL.itu, gear: COL.gold, dust: DUST[st.theme], rock: COL.dust }[e.k] || COL.dust; se(e.k === 'icicle' ? 'freeze' : 'crash', .5, 1.1); quake(1.5); burst(e.x, e.y, 9, K, 110, { a: UP, w: 2.8, g: 320 }); break; }
      case 'haz': if (['pillar', 'slam', 'beam'].includes(e.k)) { quake(3); se(e.k === 'beam' ? 'reflect' : 'crash', .6, e.k === 'beam' ? .7 : .8); } else if (e.k === 'root') { quake(1.6); se('break', .35, 1.3); burst(e.x, e.y, 6, DUST[st.theme], 110, { a: UP, w: 1.6 }); } else if (e.k === 'vent') se('steam', .5); break;
      case 'shoot': se('shoot', .45, .9 + rnd() * .2); break; case 'tell': se('tell', .5); act['tell' + e.id] = { t, x: e.x, y: e.y }; break; case 'btell': se('btell', .55); break;
      case 'revive': se('tell', .4, .7); burst(e.x, e.y, 10, [0x9ae08a, 0xffffff], 60); break; case 'hop': se('boing', .16, 1.4); break; case 'corner': se('howl', .8); sprite('rift', 8, e.x, e.y, { fps: 14 }); quake(2); break;
      case 'dash': se('dash', .8); quake(2); break; case 'repel': se('reflect', .9, .8); quake(4); shock(e.x, e.y, 60, 0xffffff, .4); burst(e.x, e.y, 24, COL.kado, 180); break;
      case 'plate': se('plate', .7); break; case 'creak': se('creak', .5); break;
      case 'orb': se('orb', 1); shock(e.x, e.y, 80, 0xd0a0ff, .6); burst(e.x, e.y, 30, [0xd0a0ff, 0xffffff, 0xffd24a], 150, { g: 0 }); break;
      case 'chest': freeze(.1); se('chest', 1); burst(e.x, e.y - 14, 40, COL.gold, 190, { a: UP, w: 1.8, g: 260, l: 1 }); shock(e.x, e.y - 14, 60, 0xffe08a, .6); act.item = { t, x: e.x, y: e.y - 26, k: e.item, bit: e.bit }; break;
      case 'party': se('swap', .8); shock(p.x, p.y - 14, 70, 0xffffff, .5); break;
      case 'join': se('join', 1); burst(e.x, e.y, 40, famCol(e.k), 170, { g: 0, l: .9 }); shock(e.x, e.y, 90, famCol(e.k)[2], .7, 4); npcHide[e.k] = 1; break;
      case 'swap': se('swap', .45); act.swap = t; break;
      case 'shard': se('shard', .7, 1 + .04 * (w.stats.shard % 8)); burst(e.x, e.y, 14, COL.gold, 100, { g: 0 }); shock(e.x, e.y, 26, 0xffe08a, .3, 2); break;
      case 'check': se('check', .9); w.st.cps.forEach((q, i) => { if (Math.abs(q[0] * 16 - e.x) < 3 && Math.abs(q[1] * 16 - e.y) < 3) cpOn[i] = 1; }); burst(e.x, e.y - 34, 22, COL.gold, 90, { g: 0, l: .7 }); shock(e.x, e.y - 34, 46, 0xffe08a, .5); break;
      case 'goal': se('clear', .9); setPose('win'); burst(e.x, e.y - 10, 70, [0xffd24a, 0xffffff, 0xff8ac0, 0x6ee0e8], 230, { a: UP, w: 2.6, g: 200, l: 1.2 }); shock(e.x, e.y - 10, 160, 0xffe08a, .9, 5); break;
      case 'goalopen': se('solve', 1); shock(e.x, e.y, 120, 0xffe08a, .9, 4); burst(e.x, e.y, 50, COL.gold, 160, { a: UP, w: 2, g: -20, l: 1.2 }); break;
      case 'boss': bossT = t; break;
      case 'bphase': freeze(.25); quake(10); doFlash(0xffffff, .7); se('phase', 1); shock(e.x, e.y, 220, 0xff4a7a, .9, 6); burst(e.x, e.y, 50, [0xff4a7a, 0xffffff, 0x8a3ad0], 240, { g: 0, l: .9 }); break;
      case 'bdead': freeze(.5); quake(12); doFlash(0xffffff, 1); se('bdead', 1); act.bdead = t; break;
      case 'spawn': se('boing', .4, .8); burst(e.x, e.y, 10, DUST[st.theme], 80); break; case 'bheal': burst(e.x, e.y, 6, [0x8af08a, 0xffffff], 50, { g: -70, r: 70 }); se('heal', .25, .8, .3); break;
      case 'bbreak': freeze(.1); quake(6); se('crit', 1, .8); shock(e.x, e.y, 90, 0xffffff, .5); burst(e.x, e.y, 30, COL.kuro, 200); break;
      case 'bstun': freeze(.16); quake(8); doFlash(0xffffff, .35); se('crit', 1, .7); shock(e.x, e.y, 130, 0xffe08a, .6, 5); burst(e.x, e.y, 40, [0xffffff, ...(COL[e.why] || COL.gold)], 220, { g: 120, l: .8 }); break;
      case 'bfake': se('warp', .6); sprite('rift', 8, e.x, e.y); if (e.ox != null) burst(e.ox, e.y, 18, COL.navi, 90, { g: 0 }); break; case 'bdoor': se('warp', .8, .8); [e.a, e.b].forEach(q => shock(q[0], q[1], 40, 0xb0a0ff, .5)); break;
      case 'kasaneReady': break;
    }
  }

  // ---- 毎コマ ----
  const bulI = {}; M.bul.forEach((k, i) => { bulI[k] = i * 2; });
  function draw(dt, o = {}) {
    if (!w || !par.length) return; W = game.scale.width / Z; H = game.scale.height / Z; t += dt; const p = w.P, cam = sc.cameras.main, f8 = Math.floor(t * 14) % 8, th = st.theme; for (const k in G) G[k].clear(); lights.length = 0; reduced = o.low;
    // カメラ
    const LW = st.w * 16, LH = st.h * 16, tune = w.bgm || st.bgm, inD = st.darks.some(q => p.x > q[0] * 16 && p.x < q[1] * 16) ? 1 : 0, kd = snap ? 1 : 1 - Math.exp(-dt * 2.6); dkIn += (inD - dkIn) * kd; dk += ((inD ? .9 : tune === 'cave' && st.darks.length ? 0 : AMB[tune] || 0) - dk) * kd; let tx, ty;   // 暗い所は、ステージの一部だけのこともある
    look += ((p.face * 36 + p.vx * .13) - look) * Math.min(1, dt * 3);
    if (hold) { tx = hold.x - W / 2; ty = hold.y - H * .55; } else if (w.lock && w.bossOn) { const A = w.lock; tx = A[2] - A[0] <= W ? (A[0] + A[2]) / 2 - W / 2 : clamp(p.x - W / 2, A[0] - 8, A[2] + 8 - W); ty = clamp(p.y - H * .72, A[3] + 40 - H, A[3] + 40 - H); } else { tx = p.x + look - W / 2; ty = p.y - H * (p.climb || p.swim ? .52 : .64) + (p.vy > 250 ? 30 : 0); }
    tx = clamp(tx, 8, Math.max(8, LW - W - 8)); ty = clamp(ty, 0, Math.max(0, LH - H - 4)); const kx = snap ? 1 : 1 - Math.exp(-dt * (hold ? 4 : 8)), ky = snap ? 1 : 1 - Math.exp(-dt * (hold ? 4 : Math.abs(ty - camY) > 70 ? 8 : 5)); snap = false; camX += (tx - camX) * kx; camY += (ty - camY) * ky; shake = Math.max(0, shake - dt * 20);
    const q = SAVE.opt.shake ? Math.min(shake, 8) : 0, sx = Math.round(camX + (rnd() - .5) * q * 2), sy = Math.round(camY + (rnd() - .5) * q * 2); cam.setScroll(sx, sy); V.cam = [sx, sy];
    const vis = (x, y, m = 40) => x > sx - m && x < sx + W + m && y > sy - m && y < sy + H + m;
    par.forEach((l, i) => { if (!i) { l.y = -Math.round((320 - H) * .5 * (1 - clamp(sy / Math.max(1, LH - H), 0, 1)) * .6); return; } l.tilePositionX = Math.round(sx * l.f + (th === 'void' || th === 'star' ? t * 2 * i : 0)); const v = clamp(sy / Math.max(1, LH - H), 0, 1); l.y = Math.min(0, Math.round((H - 320) * (.35 + .65 * v) + (1 - v) * 14 * i)); });   // 上に すきまを作らない
    chunks.forEach(c => { c.o.visible = c.o.x < sx + W + 8 && c.o.x + 264 > sx && c.o.y < sy + H + 8 && c.o.y + 264 > sy; }); stat.forEach(s => { s.visible = vis(s.x, s.y, 100); });
    tiles(sx, sy, dt); devices(f8, vis, dt); if (w.goal) goal(w.goal, f8); (st.deco || []).forEach(d => npc(d, f8));
    // 風のすじ
    for (const z of st.winds || []) { const on = z.per ? ((w.time + (z.ph || 0)) % z.per) < z.per * .6 : 1; if (!on || z.x1 < sx || z.x0 > sx + W) continue; for (let i = 0; i < 16; i++) { const u = ((i * .377 + t * Math.sign(z.ax) * (.5 + (i % 3) * .16)) % 1 + 1) % 1, x = z.x0 + u * (z.x1 - z.x0), y = z.y0 + ((i * .618) % 1) * (z.y1 - z.y0); if (vis(x, y)) G.low.fillStyle(0xffffff, .34).fillRect(Math.round(x), Math.round(y), 14 + (i % 3) * 10, 1); } }
    if (Math.abs(w.gust) > 10) for (let i = 0; i < 18; i++) { const u = ((i * .377 + t * Math.sign(w.gust) * (1 + (i % 3) * .3)) % 1 + 1) % 1; G.mid.fillStyle(0xffffff, .4).fillRect(sx + u * (W + 60) - 30, sy + ((i * .618) % 1) * H, 22 + (i % 3) * 12, 1); }
    threads(); for (const r of w.rings) ring(r, f8); if (w.kas) kasane(w.kas, f8);
    for (const f of w.foes) if (f.ko < 8 && vis(f.x, f.y, 60)) foe(f); if (w.boss && w.bossOn) boss(w.boss, f8);
    if (!o.noHero) hero(dt, o); bullets(f8, vis); hazards(f8); for (const s of w.shots) shot(s); fluids(sx);
    for (const e of fxs) { e.t += dt; const f = Math.floor(e.t * e.fps); if (f >= e.n) { e.dead = 1; continue; } im('front', e.k, f, e.x, e.y, { s: e.s || 1, tint: e.tint }); } fxs = fxs.filter(e => !e.dead);
    for (const s of shocks) { s.t += dt; const u = s.t / s.l; if (u >= 1) continue; G.add.lineStyle(Math.max(1, Math.round(s.w * (1 - u))), s.c, 1 - u).strokeCircle(Math.round(s.x), Math.round(s.y), s.r * (1 - (1 - u) * (1 - u))); } shocks = shocks.filter(s => s.t < s.l);
    const keep = [], g = G.part; for (const a of ps) { a.t += dt; if (a.t >= a.l) continue; a.vy += a.g * dt; a.x += a.vx * dt; a.y += a.vy * dt; const s = a.t > a.l * .6 ? Math.max(1, a.s - 1) : a.s; if (vis(a.x, a.y, 4)) g.fillStyle(a.c).fillRect(Math.round(a.x), Math.round(a.y), s, s); keep.push(a); } ps = keep;
    ambient(dt, sx, sy); marks(p, o);
    if (act.item && t - act.item.t < 2.4) { const u = t - act.item.t, k = clamp((u - .25) / .3, 0, 1), e = k * k * (3 - 2 * k), x = act.item.x + (p.x - act.item.x) * e, y = (act.item.y - Math.min(16, u * 64)) * (1 - e) + (p.y - 60) * e; im('top', 'items', M.items.indexOf(act.item.k), x, y, { s: 2 }); glow(x, y, 40, 0xffe08a, .6); }
    // 暗さ
    const a = dk; darkI.visible = a > .01; if (a > .01) {
      light(p.x, p.y - 16, 130 - 38 * dkIn); const c = dark.context, dw = dark.width, dh = dark.height; c.globalCompositeOperation = 'copy'; c.globalAlpha = 1; c.fillStyle = `rgba(6,4,18,${a})`; c.fillRect(0, 0, dw, dh); c.globalCompositeOperation = 'destination-out';
      for (const [x, y, r, k] of lights) { const X = (x - sx) / 2, Y = (y - sy) / 2, R = r / 2 * (1 + Math.sin(t * 7 + x) * .02); if (X < -R || Y < -R || X > dw + R || Y > dh + R) continue; c.globalAlpha = k; c.imageSmoothingEnabled = false; c.drawImage(L0, Math.round(X - R), Math.round(Y - R), Math.round(R * 2), Math.round(R * 2)); } dark.refresh();
    }
    flash = Math.max(0, flash - dt * 2.6); sc.flashR.setVisible(flash > .01).setSize(W, H).setFillStyle(flashC, Math.min(1, flash)); bossFlash -= dt;
    for (const k in P) P[k].end();
  }
  function ambient(dt, sx, sy) {
    const g = G.part, th = st.theme, deep = dkIn > .5; for (const a of amb) {
      a.t += dt; let vx = 0, vy = 0, c = 0xffffff, s = 1, on = 1;
      if (th === 'forest') { vx = Math.sin(a.t * 1.3 + a.k * 9) * 9; vy = Math.cos(a.t + a.k * 5) * 6 + (a.k > .6 ? 10 : -2); c = a.k > .6 ? 0x9ad87a : 0xf0ff9a; on = a.k > .6 || Math.sin(a.t * 2.4) > -.2; s = a.k > .85 ? 2 : 1; if (a.k <= .6 && on && a.s > .6) glow(sx + a.x, sy + a.y, 9, 0xe8ff80, .35); }
      else if (th === 'fire') { vy = -16 - a.s * 34; vx = Math.sin(a.t * 2 + a.k * 9) * 12; c = a.k > .5 ? 0xffa83a : 0xff6a2a; s = a.k > .8 ? 2 : 1; on = Math.sin(a.t * 6 + a.k * 20) > -.5; }
      else if (th === 'sea') { vy = -10 - a.s * 20; vx = Math.sin(a.t * 1.6 + a.k * 9) * 7; c = a.k > .7 ? 0xd8fff8 : 0x7ad8d0; s = a.k > .85 ? 2 : 1; }
      else if (th === 'ice') { const wi = (st.winds || []).length ? 1.6 : 1; vy = 24 + a.s * 40; vx = (-14 - a.s * 22) * wi; c = 0xffffff; s = a.s > .6 ? 2 : 1; if (deep) { vy = 8; vx = 3; on = a.k > .6; } }
      else if (th === 'star') { vy = -3 - a.s * 7; c = a.k > .5 ? 0xffe08a : 0xc8b0ff; on = Math.sin(a.t * 3 + a.k * 20) > 0; }
      else { vy = -8 - a.s * 16; vx = Math.sin(a.t + a.k * 9) * 10; c = a.k > .6 ? 0xff7ac0 : 0x8a5ad0; s = a.k > .8 ? 2 : 1; }
      const par = .4 + a.s * .8; a.x += vx * dt - ((sx - (a.px ?? sx)) * par); a.y += vy * dt - ((sy - (a.py ?? sy)) * par); a.px = sx; a.py = sy; a.x = ((a.x % W) + W) % W; a.y = ((a.y % H) + H) % H; if (on) g.fillStyle(c, .4 + a.s * .5).fillRect(Math.round(sx + a.x), Math.round(sy + a.y), s, s);
    }
    if (st.fog) for (let i = 0; i < 9; i++) { const x = sx + ((i * 97 + t * (6 + i % 3 * 4)) % (W + 240)) - 120 - (sx * .3) % 1; glow(x, sy + 40 + (i * 67) % (H - 40), 90, 0x8ab8a8, .13); }
  }
  function tiles(sx, sy, dt) {
    for (const k in gateT) gateT[k] += dt; const x0 = Math.max(0, sx >> 4), x1 = Math.min(w.W - 1, (sx + W) >> 4), y0 = Math.max(0, sy >> 4), y1 = Math.min(w.H - 1, (sy + H) >> 4), g = w.g, si = 12 + TI[st.theme];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = g[y * w.W + x]; if (c === 83 || c === 46 || c === 73) continue; const X = x * 16 + 8, Y = y * 16 + 8, k = (x + y) & 1;
      if (c === 84) im('bk', 'tiles', k, X, Y); else if (c === 67) im('bk', 'tiles', 2 + k, X, Y); else if (c === 75) im('bk', 'tiles', 6 + k, X, Y); else if (c === 78) im('bk', 'tiles', 8 + k, X, Y); else if (c === 94) im('bk', 'tiles', si, X, Y); else if (c === 61) im('bk', 'tiles', 18, X, Y);
      else if (c >= 48 && c < 58) { const ch = c - 48; if (!(w.ch['h' + ch] > 0)) im('bk', 'tiles', 4 + (((x * 7 + y * 3) % 3) ? 0 : 1), X, Y); else { const u = gateT[ch] ?? 9; if (u < .6) im('bk', 'tiles', 4, X, Y - u * 30, { a: 1 - u / .6, sy: 1 - u }); } }
    }
  }
  function goal(q, f8) { const x = q[0] * 16, y = q[1] * 16; im('bk', 'ring_gold', f8, x, y - 1); for (let i = 0; i < 4; i++) G.add.fillStyle(0xffd24a, .1).fillRect(x - 34 + i * 7, y - 90 + i * 8, 68 - i * 14, 90 - i * 8); glow(x, y - 20, 90, 0xffc83a, .35 + Math.sin(t * 3) * .08); light(x, y - 20, 120); if (rnd() < .4) ps.push({ x: x + (rnd() - .5) * 60, y, vx: 0, vy: -46, g: 0, l: 1.3, t: 0, c: rnd() < .5 ? 0xffd24a : 0xfff0a0, s: 2 }); }
  function npc(d, f8) {
    if (npcHide[d.k] || (w.trig['join_' + d.k] && V.pend !== d.k) || (w.known[d.k] && w.party.includes(d.k) && V.pend !== d.k)) return; const x = d.x * 16, y = d.y * 16, f = Math.floor(t * 2.2) % 2, bob = d.fly ? Math.round(Math.sin(t * 3) * 4) - 8 : 0, form = d.k; if (!d.frozen) im('bk', 'ring_' + d.k, f8, x, y - 1);
    if (d.frozen && thaw < 1) { mon('mon', form, 2, x, y, { hat: null, tint: 0x9ac8ff }); im('front', 'ice', 0, x, y + 2, { oy: 1, s: 1.15, a: .8 - thaw * .8 }); light(x, y - 20, 60, .7); if (rnd() < .06) burst(x, y - 24, 1, COL.itu, 20, { r: 34, g: 0 }); } else mon('mon', form, d.k === 'guta' ? 2 : f, x, y + 1 + bob, { hat: null, fx: w.P.x > x === (d.k !== 'kado') ? false : true });
    glow(x, y - 16, 50, famCol(d.k)[1], .3); light(x, y - 16, 80); if (d.k === 'guta' && rnd() < .02) burst(x + 14, y - 30, 1, [0xffffff], 12, { g: -20, l: 1.4, s: 3 });
  }
  function devices(f8, vis, dt) {
    const ti = TI[st.theme];
    st.cps.forEach((c, i) => { const x = c[0] * 16, y = c[1] * 16; if (!vis(x, y, 60) || (i === 0 && !st.arenaAt && !w.st.vertical && w.time < 0)) return; const l = cpOn[i] || i === w.cp || (!st.vertical && i < w.cp); im('bk', 'lamp', l ? 1 + (Math.floor(t * 8 + i) % 4) : 0, x, y + 1, { oy: 1 }); if (l) { glow(x, y - 37, 46, 0xffc870, i === w.cp ? .55 : .3); light(x, y - 34, 84); } });
    st.shards.forEach((s, i) => { if (w.shard[i]) return; const x = s[0] * 16 + 8, y = s[1] * 16 + Math.sin(t * 2.6 + i) * 2; if (!vis(x, y)) return; const old = (V.got >> i) & 1; im('front', 'shard', Math.floor(t * 8 + i) % 6, x, y, { a: old ? .35 : 1 }); if (!old) glow(x, y, 18, 0xffd24a, .3); light(x, y, 34, .8); });
    for (const d of w.dev) {
      const x = d.x, y = d.y; if (!vis(x, y, d.k === 'light' || d.k === 'mover' || d.k === 'conv' ? 600 : 90)) continue;
      switch (d.k) {
        case 'dummy': im('mon', 'dummy', undefined, x, y + 1, { oy: 1, r: d.t < 1.2 ? d.dir * Math.sin(d.t * 22) * .42 * Math.exp(-d.t * 3.4) : 0 }); break;
        case 'torch': im('bk', 'torch', d.lit ? 1 + Math.floor(t * 9 + d.i) % 4 : 0, x, y + 1, { oy: 1 }); if (d.lit) { glow(x, y - 28, 44, 0xff9a3a, .5); light(x, y - 26, 96); } break;
        case 'wheel': im('bk', 'wheel', Math.floor(((d.a || 0) * 5) % 8), x, y); if (d.spin > 1 && rnd() < .5) burst(x, y + 20, 1, COL.fuka, 60, { r: 30 }); if (!d.on) glow(x, y, 26, 0x6ac8ff, .16 + Math.sin(t * 3) * .08); break;
        case 'bell': { const a = t - (act['bell' + Math.round(x)] ?? -9); im('bk', 'bell', a < 1.4 ? 1 + Math.floor(a * 9) % 2 : 0, x, y + 1, { oy: 1 }); if (d.on) glow(x, y - 14, 30, 0xffd86a, .35); break; }
        case 'lens': im('bk', 'lens', d.on ? 1 : 0, x, y); if (d.on) { glow(x, y, 40, 0xffe08a, .5); light(x, y, 60); } break;
        case 'plate': im('bk', 'plate', d.down ? 1 : 0, x, y + 1, { oy: 1 }); if (d.heavy && !d.down) glow(x, y - 4, 24, 0xffa04a, .2 + Math.sin(t * 3) * .1); break;
        case 'box': im('mon', 'box', 0, x, y + .5, { oy: 1 }); break;
        case 'mover': plat(d.cx ?? x, d.cy ?? y, d.w, ti * 3); if (vis(d.cx, d.cy)) G.low.fillStyle(0xffffff, .1), d.path.length > 1 && G.low.fillRect(Math.min(d.path[0][0], d.path[1][0]), Math.min(d.path[0][1], d.path[1][1]) + 6, Math.max(1, Math.abs(d.path[0][0] - d.path[1][0])), Math.max(1, Math.abs(d.path[0][1] - d.path[1][1]))); break;
        case 'fall': if (!(d.off > 0)) plat(x + (d.tr ? Math.round((rnd() - .5) * 3) : 0), y, d.w, 18); else if (d.off < .5 && Math.floor(t * 16) % 2) plat(x, y, d.w, 18, .5); break;
        case 'conv': for (let i = 0; i < d.w; i += 16) im('bk', 'conv', (Math.floor(t * 10) * (d.v > 0 ? 1 : -1) % 4 + 4) % 4, x + i + 8, y, { oy: 0, fx: d.v < 0 }); break;
        case 'jet': { const r = Math.atan2(d.dy, d.dx) + PI / 2, on = C.jetOn(d, w.time); im('bk', 'jet', 0, x, y, { oy: 1, r }); if (on) { P.steam.put(Math.floor(t * 12) % 4, x, y, d.len, r, -t * 140 % 48, { sx: .7 + Math.sin(t * 20) * .06, a: .85 }); if (rnd() < .4) burst(x + d.dx * d.len, y + d.dy * d.len, 1, [0xffffff, 0xd8d0e0], 40, { g: -40, r: 12, l: .5, s: 3 }); } else if (d.off > 0) { if (rnd() < .2) burst(x, y, 1, COL.fuka, 20); } else if (d.per && ((w.time + (d.ph || 0)) % d.per) > d.per * .82 && rnd() < .6) burst(x, y, 1, [0xffffff], 40, { a: Math.atan2(d.dy, d.dx), w: .5, g: 0, l: .3 }); break; }
        case 'drip': { const g = (d.t || 9) < 2.4 && d.cd ? clamp(d.t / 2.4, 0, 1) : 1; if (g > .15) im('bk', 'icicle', 0, x, y - 4, { oy: 0, s: g }); break; }
        case 'light': beam(d); break;
        case 'door': im('bk', 'door', Math.floor(t * 6 + d.id * 2) % 4, x, y + 1, { oy: 1 }); glow(x, y - 22, 46, 0xb07aff, .4); light(x, y - 22, 70); break;
        case 'heart': if (!d.got) { im('front', 'bigheart', Math.floor(t * 4) % 2, x, y + Math.sin(t * 3) * 2); glow(x, y, 26, 0xff6a90, .35); } break;
        case 'orb': if (!d.got) { im('front', 'orb', Math.floor(t * 8) % 4, x, y + Math.sin(t * 2.4) * 3); glow(x, y, 40, 0xc090ff, .5); light(x, y, 60); } break;
        case 'chest': { const got = w.chest & d.bit, u = act.item && act.item.bit === d.bit ? t - act.item.t : 9; im('bk', 'chest', got ? (u < .15 ? 1 : 2) : 0, x, y + 1, { oy: 1 }); if (!got) { glow(x, y - 12, 28, 0xffd24a, .2 + Math.sin(t * 2.4) * .1); light(x, y - 12, 46, .7); } break; }
      }
    }
  }
  function plat(x, y, wd, f, a = 1) { const n = Math.max(2, Math.round(wd / 16)), s = wd / (n * 16); for (let i = 0; i < n; i++) im('bk', 'plat', f + (i === 0 ? 0 : i === n - 1 ? 2 : 1), x - wd / 2 + (i + .5) * 16 * s, y, { oy: 0, a, sx: s }); }
  function beam(d) { const p = d.pts; if (!p) return; const g = G.add; im('bk', 'lens', 1, d.x, d.y, { s: .8 }); glow(d.x, d.y, 34, 0xffe08a, .6); for (const [wd, a] of [[13, .14], [7, .3], [2, .9]]) { g.lineStyle(wd, a > .8 ? 0xffffff : 0xffd86a, a * (.85 + Math.sin(t * 12) * .1)); for (let i = 1; i < p.length; i++) g.lineBetween(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); } for (let i = 1; i < p.length; i++) { const n = Math.ceil(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 70); for (let j = 0; j <= n; j++) light(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * j / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * j / n, 60, .6); glow(p[i][0], p[i][1], 22, 0xffe08a, .6); } const e = p[p.length - 1]; if (rnd() < .5) burst(e[0], e[1], 1, COL.gold, 60, { g: 0 }); }
  function threads() { const g = G.mid; for (const h of w.thr) { const [a, b] = [h.a, h.b], ln = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(ln / 10)), on = w.P.plat === h.id, fade = h.life - h.t < 1.5 && Math.floor(h.t * 12) % 2; let px = a[0], py = a[1]; const u0 = Math.min(1, h.t / .15); for (let i = 1; i <= n * u0; i++) { const u = i / n; let x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; if (on) { const q = clamp((w.P.x - a[0]) / (b[0] - a[0] || 1), 0, 1); y += 4 * (u < q ? u / (q || 1) : (1 - u) / (1 - q || 1)); } else y += Math.sin(u * PI) * Math.sin(t * 5) * 1.2; g.lineStyle(3, 0xa02468, fade ? .4 : .9).lineBetween(px, py + 1, x, y + 1); g.lineStyle(1, 0xffe0f0, fade ? .4 : 1).lineBetween(px, py, x, y); if (i % 3 === 0) g.fillStyle(0xffffff, .9).fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); px = x; py = y; } glow((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(90, ln / 2), 0xff6ab0, .18); } }
  function shot(s) { const c = COL[s.kind], g = G.mid, x = Math.round(s.x), y = Math.round(s.y), wd = Math.abs(Math.cos(s.t * 26)) * 7 + 1; g.fillStyle(c[1]).fillEllipse(x, y, wd * 2 + 3, 15); g.fillStyle(c[3]).fillEllipse(x, y, wd * 2 - 1, 11); g.fillStyle(c[2]).fillEllipse(x, y, wd, 5); glow(x, y, 26, c[1], .55); light(x, y, 60); if (rnd() < .8) ps.push({ x: s.x, y: s.y, vx: 0, vy: 0, g: 0, l: .28, t: 0, c: c[1 + Math.floor(rnd() * 2)], s: 2 }); }

  // ---- 陣とマギモン ----
  // 床や天井の陣で、マギモンが立つ側。壁に埋まる側や、足もとに地面のない側はさける。どちらもだめなら陣の上
  function place(r, sh, off, s) {
    const hw = Math.min(22, sh[0] / 2 - 4), hh = Math.min(40, sh[1] * .7), y = r.ny < 0 ? r.y : r.y + sh[1] + 2, room = q => !C.tilesHit(w, r.x + q * off - hw, y - hh, r.x + q * off + hw, y - 1), foot = q => r.ny > 0 || r.floe || C.solid(w, r.x + q * off, y + 3);
    return [s, -s].find(q => room(q) && foot(q)) ?? [s, -s].find(room) ?? 0;
  }
  function ring(r, f8) {
    const k = r.kind, c = COL[k], rot = Math.atan2(r.ny, r.nx) + PI / 2, fire = r.fire >= 0, a = Math.min(1, r.t / .12), fade = fire ? clamp((r.life - r.fire) / .18, 0, 1) : 1, x = r.x, y = r.y; if (fire && fade <= 0) return;
    im('ring', 'ring_' + k, f8, x, y, { r: rot, sx: a * Math.max(.2, fade) }); glow(x + r.nx * 10, y + r.ny * 10, 40, c[1], .35 * fade); light(x + r.nx * 14, y + r.ny * 14, 86);
    if (!fire) { if (r.t > .3) { if (rnd() < .4) burst(x, y, 1, c, 40, { g: 0, r: 30, a: Math.atan2(r.ny, r.nx), w: .6 }); glow(x, y, 30 + Math.sin(t * 20) * 6, c[2], .5); } return; }
    const form = SAVE.formOf(k), sh = M.sheet[form === 'tekeko' || form === 'hime' ? form + '_s' : form], q = Math.min(1, r.fire / .14), pop = q < 1 ? q * 1.25 : 1 + .05 * Math.sin(r.fire * 12), big = sh[0] > 40, seat = k === 'guta' || (k === 'kuro' && r.ny < 0 && !big), side = r.ny && !seat && !(k === 'teke' && r.ny < 0) && !(k === 'mina' && r.ny < 0) ? place(r, sh, big ? 32 : 24, w.P.x < x ? 1 : -1) : 0;
    let mx = r.nx ? x + r.nx * Math.max(k === 'guta' ? 20 : big ? 22 : 15, sh[0] / 2 - 3) : x + side * (big ? 32 : 24), my = r.ny < 0 ? y + 1 : r.ny > 0 ? y + sh[1] + 2 : y + (big ? 24 : 16), fr = r.fire < .5 ? (k === 'hino' || k === 'fuka' || k === 'teke' ? 4 : 3) : Math.floor(r.fire * 3) % 4 === 3 ? 3 : Math.floor(r.fire * 3) % 2, fx = r.nx ? r.nx < 0 : side > 0; if (k === 'kado') fx = !fx;
    const mo = { sx: Math.max(.1, (2 - pop) * Math.min(q * 1.6, 1) * fade), sy: Math.max(.1, pop * fade), fx }; if (r.nx || r.ny > 0) my += Math.round(Math.sin(r.fire * 6) * 2);
    let show = true, layer = 'mon';
    switch (k) {
      case 'fuka': { const len = Math.max(2, Math.round(r.len)), e = r.ny > 0 ? len - 6 : len - 4; P.water.put(f8, x, y, len, rot, Math.round(r.fire * 190) - len, { sx: Math.max(.15, fade) }); im('front', 'waterhead', f8, x + r.nx * e, y + r.ny * e, { r: rot, sx: Math.max(.2, fade), sy: r.ny > 0 ? -1 : 1 }); im('mon', 'waterhead', (f8 + 3) % 8, x + r.nx * 3, y + r.ny * 3, { r: rot, sx: fade * .9, sy: .8 }); for (let i = 20; i < len; i += 60) { glow(x + r.nx * i, y + r.ny * i, 34, 0x3a8ae0, .2); light(x + r.nx * i, y + r.ny * i, 50, .6); } if (rnd() < .7) burst(x + r.nx * e, y + r.ny * e, 1, c, 100, { r: 26, l: .4, a: r.ny > 0 ? UP : undefined, w: 2.4 }); break; }
      case 'hino': if (r.ny > 0) { for (let i = 0; i < 6; i++) { const l = r.len - i * 34 + (r.len >= r.max ? r.fire * 260 % 34 : 0); if (l < 6 || l > r.max + 4 || r.fire > .85) continue; const fx0 = x + Math.round(Math.sin(i * 2.4) * 11), fy = y + l; im('front', 'fire', (f8 + i) % 8, fx0, fy + 6, { oy: 1, s: .5 }); G.mid.fillStyle(0xff7a1a).fillCircle(fx0, fy, 6); G.mid.fillStyle(0xffc83a).fillCircle(fx0, fy, 4); G.mid.fillStyle(0xffffff).fillCircle(fx0, fy - 1, 2); glow(fx0, fy, 24, 0xff7a1a, .5); light(fx0, fy, 50, .7); } if (r.len >= r.max && rnd() < .8) burst(x, y + r.max, 2, c, 110, { a: UP, w: 2.4, r: 24, l: .35 }); }
        else { for (let i = 2; i >= 0; i--) { const s = (i ? .72 : 1) * fade, off = i ? (i === 1 ? -11 : 11) : 0; im('front', 'fire', (f8 + i * 3) % 8, x + (r.ny ? off : 0), y + (r.nx ? off : 0), { oy: 1, r: rot, sx: s, sy: s * Math.max(.1, r.len / 56) }); } glow(x + r.nx * 26, y + r.ny * 30, 62, 0xff7a1a, .55 * fade); light(x + r.nx * 26, y + r.ny * 26, 120); if (rnd() < .8) burst(x + r.nx * r.len * .7, y + r.ny * r.len * .7, 1, c, 70, { g: -120, r: 20, l: .5 }); } break;
      case 'kuro': if (r.ny > 0) { const vh = Math.max(2, r.len); for (let i = 0; i < vh; i += 104) im('mon', 'vine', 0, x, y + i, { oy: 0, sx: Math.max(.1, fade), crop: [0, 0, 20, Math.min(104, vh - i)] }); }
        else { const L = C.leafBox(r), warn = r.life - r.fire < 1.2 && Math.floor(r.fire * 12) % 2; if (r.ny) im('ring', 'vine', 0, x, L[2] + 5, { oy: 0, crop: [0, 0, 20, Math.min(104, Math.max(1, r.len - 5))] }); im('front', 'leaf', 0, (L[0] + L[1]) / 2, L[2], { oy: 0, sx: r.nx ? Math.max(.05, (L[1] - L[0]) / 50) : Math.min(1, .3 + r.len / 40), sy: Math.max(.2, fade), tint: warn ? 0xffe08a : 0xffffff }); if (r.nx) { mx = x + r.nx * 16; my = y + sh[1] + 4; } } break;
      case 'kaze': { const g = G.mid, len = r.len, n = 9; for (let i = 0; i < n; i++) { const u = ((i / n + r.fire * (r.ny ? 1.4 : 1.9)) % 1), l = u * len, o = Math.sin(u * 9 + i * 2.1) * 17, al = Math.sin(u * PI) * .8 * fade; if (r.ny) { const yy = y + r.ny * l; for (let s = -1; s < 2; s++) g.fillStyle(s ? 0xa8d4ff : 0xffffff, al).fillRect(Math.round(x + o + s * 7), Math.round(yy + s * 2), 6, s ? 1 : 2); g.fillStyle(0xffffff, al * .6).fillRect(Math.round(x + o), Math.round(yy), 1, 14); } else { const xx = x + r.nx * l; g.fillStyle(0xffffff, al).fillRect(Math.round(xx), Math.round(y + o), 20, 1); g.fillStyle(0xa8d4ff, al).fillRect(Math.round(xx + 5), Math.round(y + o + 2), 14, 1); } } glow(x + r.nx * len / 2, y + r.ny * len / 2, Math.min(100, len / 2), 0x9ac8ff, .16 * fade); if (rnd() < .5) burst(x + r.nx * len * rnd(), y + r.ny * len * rnd(), 1, c, 30, { g: 0, r: 26, vx: r.nx * 160 }); break; }
      case 'teke': if (r.ny < 0) { im('front', 'goo', w.P.vy < -300 && Math.abs(w.P.x - x) < 26 && w.P.y > y - 60 ? 1 + Math.floor(t * 14) % 3 : Math.floor(t * 5) % 4, x, y + 1, { oy: 1, sx: Math.max(.1, fade), sy: Math.min(1, r.len / 10) }); my = y - 2; layer = 'ring'; mx = x; } else if (r.nx) im('front', 'goowall', 0, x, y, { ox: 0, fx: r.nx < 0, sx: r.nx * Math.min(1, r.len / 14) * Math.max(.1, fade), sy: 1 }); else if (rnd() < .3) burst(x, y + 4, 1, c, 20, { r: 40, g: 200 }); break;
      case 'tate': { const f = Math.floor(t * 8) % 4; if (r.ny < 0) { const s = r.len / 44 * fade; im('front', 'shield', f, x, y + 2, { oy: 1, sx: .8, sy: Math.max(.05, s) }); glow(x, y - 22, 40, 0xffd86a, .3); } else if (r.nx) im('front', 'shield', f, x + r.nx * 8, y, { sx: .34, sy: fade }); else { im('front', 'roof', 0, x, y + r.len - 6, { oy: 0, sx: fade }); G.mid.fillStyle(0xffd86a, .5).fillRect(x - 1, y, 2, r.len - 4); my = y + 26; mx = x + side * 26; } break; }
      case 'aya': { const e = [x + r.nx * 3, y + r.ny * 3]; G.mid.fillStyle(0xffffff).fillCircle(e[0], e[1], 3); G.mid.fillStyle(0xff6ab0).fillCircle(e[0], e[1], 2); if (r.ny > 0) { my = y + 36 + Math.sin(t * 2) * 5; G.mid.fillStyle(0xffffff, .8).fillRect(Math.round(mx), y, 1, my - y - 32); } break; }
      case 'guta': { const z = r.ny < 0 || r.hit; if (r.ny > 0) { mx = x; my = r.hit ? r.gy + 1 : (r.gy || y + 30); fr = r.hit ? 2 : 4; layer = 'front'; if (r.hit && r.fire < .5) mo.sy = .75 + r.fire * .5, mo.sx = 1.3 - r.fire * .6; } else if (r.ny < 0) { mx = x; fr = 2; mo.sy *= 1 + Math.sin(t * 2) * .04; if (rnd() < .025) act.z = { x: x + 14, y: y - 34, t }; } else { fr = 4; my = y + 18; const p = w.P; G.mid.lineStyle(5, 0x8a2040).lineBetween(x + r.nx * 24, y + 4, p.x, p.y - 14); G.mid.lineStyle(3, 0xff7a9a).lineBetween(x + r.nx * 24, y + 4, p.x, p.y - 14); } if (z) zzz(x + 16, my - 32, r.fire); break; }
      case 'mina': if (r.nx) { for (let i = 0; i < 3; i++) { const b = C.bub(r, i); if (b) { const pt = r.fire - i * .7; im('front', 'bub', Math.floor(t * 4 + i) % 2, b[0], b[1], { s: Math.min(1, pt * 4) * (pt > 4 ? .8 : 1) }); } } } else { glow(x, y + r.ny * 20, 60, 0x3ad0b8, .4 * fade); if (rnd() < .7) burst(x, y + r.ny * 8, 1, c, 60, { r: 50, g: r.ny * 60 }); if (r.ny < 0) { mx = x; } } break;
      case 'itu': if (r.floe) { im('front', 'floe', 0, x, y - 1, { oy: 0, sx: fade }); mx = x + side * 22; } else if (r.ny < 0) { im('front', 'ice', 0, x, y + 1, { oy: 1, sx: 1, sy: Math.max(.05, r.len / 46) * fade }); glow(x, y - 24, 40, 0x8ab8ff, .25); } else if (r.nx) { for (let i = 0; i < 4; i++) { const u = rnd(); if (r.fire < 1) ps.push({ x: x + r.nx * u * r.len, y: y + (rnd() - .5) * (8 + u * 36), vx: r.nx * 160, vy: (rnd() - .5) * 30, g: 0, l: .3, t: 0, c: c[1 + Math.floor(rnd() * 3)], s: rnd() < .3 ? 3 : 2 }); } glow(x + r.nx * r.len / 2, y, 70, 0x8ab8ff, .3 * fade); } else if (r.fire < .9) { for (const o of [0, -11, 11]) im('front', 'icicle', 0, x + o, y + Math.max(0, r.len - Math.abs(o)), { oy: 1, s: o ? .8 : 1.1 }); if (r.len >= r.max && r.fire < .7) burst(x, y + r.max, 2, c, 120, { a: UP, w: 2.4, r: 24 }); } break;
      case 'kado': sprite0(x + r.nx * 12, y + r.ny * 12, r.fire); break;
    }
    if (r.nx && k !== 'kuro' && C.solid(w, mx, my - 2)) my = Math.floor((my - 2) / 16) * 16 + 1;   // 低い所の陣では、床の上に立たせる
    if (show) mon(layer, form, fr, mx, my, mo);
  }
  const zzz = (x, y, a) => { const u = (a * .5) % 1, X = Math.round(x + u * 8), Y = Math.round(y - u * 16); G.ui.fillStyle(0xffffff, 1 - u); G.ui.fillRect(X, Y, 5, 1).fillRect(X + 3, Y + 1, 1, 1).fillRect(X + 2, Y + 2, 1, 1).fillRect(X + 1, Y + 3, 1, 1).fillRect(X, Y + 4, 5, 1); };
  const sprite0 = (x, y, a) => { if (a < .5) im('front', 'rift', Math.floor(a * 16) % 8, x, y, { s: 1.1 - a }); glow(x, y, 40, 0x6a7aff, .6 - a); };

  function kasane(K, f8) {
    const c = KCOL[K.k], bob = Math.sin(t * 3) * 3, f = K.cd > .45 ? 2 + Math.floor(t * 10) % 2 : Math.floor(t * 3) % 2, p = w.P, left = K.life - K.t, a = left < 1.6 && Math.floor(t * 14) % 2 ? .5 : 1, big = K.t < .25 ? 1 + (1 - K.t / .25) * 1.2 : 1;
    if (K.k === 'ayame') { for (const q of K.pl) { const g = G.mid, x = q.x, y = q.y; g.lineStyle(3, 0x1f7a34, a).lineBetween(x - 40, y + 1, x + 40, y + 1); g.lineStyle(1, 0xffe0f0, a).lineBetween(x - 40, y, x + 40, y); for (let i = -3; i <= 3; i++) g.lineStyle(1, 0xff8ac0, .5 * a).lineBetween(x + i * 12, y, x + i * 5, y + 9); g.fillStyle(0xff8ac0, a).fillRect(x - 41, y - 2, 4, 4).fillRect(x + 38, y - 2, 4, 4); } im('ring', 'k_ayame', f, K.x, K.y + bob + 40, { oy: 1, a: .95 * a, s: big }); }
    else if (K.k === 'kagami') { const h = heroFrame(p); im('hero', 'mage2', h < 100 ? h : BASE[h - 100] || 0, K.x, p.y + 1, { s: fine('mage2'), oy: 43 / 44, fx: p.face > 0 && !p.climb, a }); glow(K.x, p.y - 16, 40, 0x8af0d0, .5); light(K.x, p.y - 16, 80); if (rnd() < .5) burst(K.x, p.y - 14, 1, COL.teke, 30, { g: -20, r: 24 }); }
    else if (K.k === 'wada') { im('mon', 'k_wada', Math.floor(t * 8) % 4, p.x - p.face * 4, p.y + 16, { oy: 1, fx: p.face < 0, a }); for (let i = -2; i <= 2; i++) im('front', 'waterhead', (f8 + i + 8) % 8, p.x + i * 20, p.y + 14 + Math.sin(t * 9 + i) * 2, { s: .8, a: .9 * a }); if (rnd() < .9) burst(p.x - p.face * 34, p.y + 10, 2, COL.fuka, 130, { a: UP - p.face * .8, w: 1 }); }
    else if (K.k === 'kadomori') { im('hero', 'k_kadomori', p.dash ? 2 + Math.floor(t * 16) % 2 : Math.floor(t * (Math.abs(p.vx) > 20 ? 9 : 3)) % 2, p.x, p.y + 1, { oy: 1, fx: p.face < 0, a, r: p.dash ? p.dash.y * p.face * .4 : 0 }); if (p.dash && rnd() < .9) ghost.push({ x: p.x, y: p.y, f: 2, t: 0, c: 0x8a94ff, k: 'k_kadomori', fx: p.face < 0 }); }
    else im('mon', 'k_' + K.k, f, K.x, K.y + bob + 34, { oy: 1, fx: p.face < 0, a, s: big });
    if (K.k === 'fubuki') for (let i = 0; i < 4; i++) ps.push({ x: p.x + (rnd() - .5) * W, y: p.y - 60 + (rnd() - .5) * H, vx: -220, vy: 60, g: 0, l: .5, t: 0, c: rnd() < .5 ? 0xffffff : 0xa8d0ff, s: rnd() < .3 ? 3 : 2 });
    glow(K.x, K.y, 90, c[0][1], .35); glow(K.x, K.y, 60, c[1][2], .25); light(K.x, K.y, 170); if (rnd() < .6) burst(K.x, K.y, 1, c[0].concat(c[1]), 60, { g: -30, r: 70, l: .7 });
  }

  // ---- 主人公 ----
  // コマの番号: 0から はもとの絵、100から は動きを足した絵 (mage_b)。現代の姿 (me_b) は、近い絵に読みかえる
  const BASE = { 10: 0, 11: 0, 12: 0, 16: 1, 17: 0, 18: 3, 19: 0, 28: 0, 29: 11, 30: 12, 31: 13, 32: 10, 33: 9, 34: 9, 39: 17 }, MEB = { 0: 9, 1: 8, 2: 7, 3: 8, 4: 7, 5: 9, 6: 7, 7: 8, 8: 9, 9: 8, 13: 12, 14: 7, 15: 9, 16: 0, 17: 1, 18: 2, 19: 2, 20: 5, 21: 5, 22: 6, 23: 6, 24: 3, 25: 4, 26: 4, 27: 10, 37: 12, 39: 11 };
  const beat = (u, n, r) => Math.floor(u * r) % n, POSE = {
    win: u => 100 + (u < .5 ? Math.floor(u * 8) : 4 + beat(u, 2, 4)), joy: u => 106 + beat(u, 4, 7), pet: u => u < .2 ? 110 : 111 + beat(u, 2, 4), item: u => u < .12 ? 113 : 114 + beat(u, 2, 4), hat: u => 120 + Math.min(3, Math.floor(u * 4)),
    nod: u => u < 1 && beat(u, 2, 4) === 0 ? 135 : 0, think: () => 136, fist: () => 137, sad: () => 138, wow: () => 127,
  };
  const setPose = (k, wait = 0) => { heroPose = k; poseT = t + wait; }, heroSheet = f => f < 100 ? [skin, f] : skin === 'me' ? (f - 100 in MEB ? ['me_b', MEB[f - 100]] : ['me', BASE[f - 100] || 0]) : ['mage_b', f - 100];
  function idle(p, o, dt) {   // 立っているとき。上や下を見る、しばらく待つと帽子を直したりギアを見たりする
    const calm = !GAME.cut && !w.bossOn && p.castT > .5 && !o.aim; hs.idle = calm ? hs.idle + dt : 0; hs.aim = o.aim && !GAME.cut ? hs.aim + dt : 0; if (hs.aim > .1 && p.castT > .3) return o.aim === 'u' ? 127 : 128;
    const u = hs.idle % 15; if (u > 6 && u < 7.4) return 120 + Math.min(3, Math.floor((u - 6) * 3)); if (u > 11.5 && u < 14) return u < 11.8 ? 124 : 125 + beat(u, 2, 2); return blink > 3.25 ? 2 : Math.floor(t * 2.2) % 2;
  }
  function moves(p, dt) { const v = Math.abs(p.vx); if (dt > 0) { if (p.ground && !p.dash && p.hurt <= 0 && hs.v > 100 && (v < hs.v - dt * 700 || p.face * p.vx < -30)) hs.brake = t; hs.v = v; } }
  function heroFrame(p, o = E0, dt = 0) {
    if (typeof heroPose === 'string') { const u = t - poseT; if (u >= 0) return POSE[heroPose](u); } else if (heroPose != null) return heroPose; if (w.over > 0) return w.over > .8 ? 139 : p.ground || w.over > .5 ? 17 : 16; if (p.hurt > 0) return 16; if (p.dash) return 22;
    if (p.climb) return 14 + (p.climbMove ? Math.floor(t * 8) % 2 : 0); if (p.stick) return 14; if (p.castT < .17 && p.castDir) { const q = p.castDir[1] < 0 ? 1 : p.castDir[1] > 0 ? 2 : 0; return p.castT < .09 ? [11, 12, 13][q] : 129 + q; } if (p.pull) return 22; if (p.swim && !p.ground) return 20 + Math.floor(t * 4) % 2;
    if (!p.ground) { hs.idle = 0; return p.wind ? 133 + beat(t, 2, 5) : p.vy < 30 || p.water ? 9 : beat(t, 2, 8) ? 132 : 10; } const v = Math.abs(p.vx); if (!GAME.cut && !p.water) { if (t - hs.brake < .11 && v > 6) return v > 70 ? 118 : 119; if (v > 25) { hs.idle = 0; return 3 + Math.floor(t * 13) % 6; } }
    if (t - hs.land < .17) return t - hs.land < .08 ? 116 : 117; return idle(p, o, dt);
  }
  function morph(p, dt) {   // 着がえ: 金の陣が足もとから頭へのぼり、光の中で姿が変わる
    const a = chg; chg += dt; const y = p.y - 4 - 44 * clamp((a - .15) / .7, 0, 1), k = a < .15 ? a / .15 : a > 1 ? Math.max(0, 1 - (a - 1) / .3) : 1; im('hero', 'ring_gold', Math.floor(t * 14) % 8, p.x, y, { a: k, s: .62 }); im('hero', 'ring_gold', Math.floor(t * 10) % 8, p.x, p.y - 2, { a: k * .8, s: .9 }); glow(p.x, p.y - 20, 50 + 50 * clamp(a, 0, 1), 0xffe08a, .7 * k); light(p.x, p.y - 20, 120 * k);
    if (rnd() < .8) burst(p.x, y, 1, COL.gold, 50, { r: 26, ry: 4, g: -90, l: .6 }); if (a < .85 && chg >= .85) { skin = 'mage'; sq = .3; doFlash(0xfff6d0, .55); burst(p.x, p.y - 20, 46, [0xffd24a, 0xffffff, 0xb070f0, 0x6ee0e8], 190, { g: 120, l: 1 }); shock(p.x, p.y - 20, 110, 0xffe08a, .6, 4); } if (chg > 1.4) chg = null;
  }
  const fine = k => 44 / M.sheet[k][0];   // 細かいドットの絵を、景色と同じ大きさにそろえる
  function hero(dt, o) {
    const p = w.P; sq += (0 - sq) * Math.min(1, dt * 11); blink = (blink + dt) % 3.4; ghost = ghost.filter(g => (g.t += dt) < .28); for (const g of ghost) if (g.t >= 0) im('mon', g.k || skin, g.f, g.x, g.y + 1, { s: g.k ? 1 : fine(skin), oy: g.k ? 1 : 43 / 44, fx: g.fx, fill: g.c, a: .5 * (1 - g.t / .28) });
    if (p.launch > .1 && rnd() < .7) ghost.push({ x: p.x, y: p.y, f: 9, t: .06, c: 0xff9a3a, fx: p.face < 0 });
    if (p.dead > 0) return; if (w.kas && w.kas.k === 'kadomori') return; if (p.inv > 0 && !GAME.cut && !w.over && Math.floor(t * 18) % 2 && !w.kas) return;
    moves(p, dt); const [hk, f] = heroSheet(heroFrame(p, o, dt)), sk = f === (hk === 'me_b' ? 2 : 18) && /_b$/.test(hk) && Math.abs(p.vx) > 20, q = { oy: 43 / 44, fx: sk ? p.vx < 0 : p.face < 0 && (!!p.stick || !p.climb), sx: (1 - sq * .8) * fine(skin), sy: (1 + sq) * fine(skin) }; if (pal) { const K = SAVE.formOf(pal.k), sh = M.sheet[K + '_s'] || M.sheet[K], a = clamp((t - pal.t) / .18, 0, 1), px = p.x + p.face * (13 + Math.min(30, sh[0] / 2)); mon('mon', K, 3, px, p.y + 1 - Math.abs(Math.sin((t - pal.t) * 7)) * 3, { fx: p.face > 0 === (K !== 'kado'), sx: a, sy: a }); glow(px, p.y - 14, 44, famCol(pal.k)[1], .4); if (rnd() < .12) burst(px, p.y - sh[1], 1, [0xff8ab0, 0xffd0e0], 20, { g: -30, l: .9, s: 3 }); }
    if (chg != null) morph(p, dt); im('hero', hk, f, p.x, p.y + 1, q); if (chg != null && chg > .25 && chg < 1.25) im('hero', hk, f, p.x, p.y + 1, { ...q, fill: 0xfff6d0, a: chg < .85 ? Math.min(1, (chg - .25) / .4) : (1.25 - chg) / .4 }); if (p.water && rnd() < .6) burst(p.x, p.y, 1, COL.fuka, 70, { r: 18, l: .3 }); if (p.wind && rnd() < .5) burst(p.x, p.y - 10, 1, COL.kaze, 40, { r: 24, g: -60, l: .3 });
    if (w.bubble > 0) { const a = w.bubble < 1.5 && Math.floor(t * 12) % 2 ? .35 : .9; im('front', 'bubbig', Math.floor(t * 3) % 2, p.x, p.y - 16, { a, s: 1 + Math.sin(t * 4) * .03 }); }
    if (w.bond >= 100 && !w.kas) { glow(p.x, p.y - 16, 34 + Math.sin(t * 6) * 4, 0xffd24a, .32); if (rnd() < .3) burst(p.x, p.y, 1, COL.gold, 30, { r: 26, g: -80, l: .7 }); }
  }
  function marks(p, o) {
    const g = G.ui; if (o.aim && w.party.length && !p.climb && p.castT > .5) { const u = o.aim === 'u', x = Math.round(p.x), y = Math.round(p.y - (u ? 54 : -7)); g.fillStyle(0xffffff, .9); for (let i = 0; i < 4; i++) g.fillRect(x - i, y + (u ? i : -i), i * 2 + 1, 1); }
    if (act.swap != null && t - act.swap < .7 && w.party.length && !w.kas) { const k = w.party[w.cur], u = t - act.swap, f = SAVE.formOf(k); mon('top', f, u < .4 ? 3 : 0, p.x, p.y - 46 - Math.min(6, u * 40), { a: u > .5 ? 1 - (u - .5) / .2 : 1 }); }
    for (const k in act) if (k.startsWith('tell') && act[k].t != null) { const a = act[k], u = t - a.t; if (u > .6) { delete act[k]; continue; } let x = a.x, y = a.y; const f = w.foes.find(f => 'tell' + f.id === k); if (f) { x = f.x; y = f.y - C.FOE[f.k].hh - 8; } y -= Math.min(1, u * 10) * 6; x = Math.round(x); y = Math.round(y); g.fillStyle(0x2a0a1a).fillRect(x - 3, y - 11, 6, 14); g.fillStyle(0xffd24a).fillRect(x - 2, y - 10, 4, 7).fillRect(x - 2, y - 1, 4, 3); }
  }

  // ---- 敵 ----
  function foe(f) {
    const F = C.FOE[f.k], tl = f.s === 1 && f.k !== 'migo' || (f.k === 'migo' && f.s === 1), fl = f.fl > 0 ? 0xffffff : undefined;
    if (f.k === 'hound') { if (f.s === 0) return; const fr = f.s === 1 ? 0 : f.s === 2 ? 1 + Math.floor(t * 14) % 3 : 0, a = f.s === 1 ? clamp(f.t / .5, .1, 1) : 1; im('foe', 'e_hound', fr, f.x, f.y + 6, { oy: 1, fx: f.dir < 0, a, r: f.s === 2 ? Math.atan2(f.vy, Math.abs(f.vx)) * f.dir * .5 : 0 }); glow(f.x, f.y - 12, 60, 0x5a6aff, .5); light(f.x, f.y - 12, 90); if (f.s === 1) { im('front', 'rift', Math.floor(t * 14) % 8, f.x, f.y - 10, { s: 1.2 }); for (const o of [0]) G.add.lineStyle(1, 0xb0a0ff, .5).lineBetween(f.x, f.y - 12, w.P.x, w.P.y - 14); } if (f.s === 2) ps.push({ x: f.x, y: f.y - 8, vx: 0, vy: 0, g: 0, l: .4, t: 0, c: 0x8a94ff, s: 3 }); return; }
    if (f.ko) { const z = f.k === 'zomb' && !f.burn && !f.again; if (z) { im('foe', 'e_zomb', 5, f.x, f.y + 2, { oy: 1, sy: .4 + (f.ko > 2.6 ? Math.sin(t * 40) * .06 : 0), sx: 1.2 }); return; } im('foe', 'e_' + f.k, 5, f.x, f.y - 14, { r: f.ko * 9 * Math.sign(f.vx || 1), a: clamp(1.3 - f.ko * 2, 0, 1), fill: f.ko < .08 ? 0xffffff : f.burn && Math.floor(f.ko * 20) % 2 ? 0xff7a1a : undefined }); return; }
    const fz = f.fz > 0, bb = f.bb > 0, mv = F.fly ? 7 : 4, fr = fl ? 5 : fz ? 2 : bb || f.st > .3 ? 5 : tl ? 4 : (f.k === 'rat' || f.k === 'shan') && f.s === 2 ? Math.floor(t * 14) % 2 : Math.floor(t * mv + f.id) % 2, jit = tl ? Math.round((rnd() - .5) * 2) : fz && f.fz < 1 ? Math.round((rnd() - .5) * 2) : 0, hop = !F.fly && f.s !== 1 && !fz ? Math.abs(Math.sin(t * 7 + f.id)) * 1.5 : 0, fx = f.k === 'shan' ? f.dir < 0 : f.dir > 0;
    im('foe', 'e_' + f.k, fr, f.x + jit, f.y + 1 - hop, { oy: 1, fx, fill: fl, tint: fz ? 0x9ad0ff : f.k === 'hunt' ? 0xffffff : undefined, sy: tl ? .9 : f.k === 'moon' && !f.g ? 1.1 : 1, sx: tl ? 1.08 : 1, a: f.k === 'hunt' ? .92 : 1 });
    if (fz) { im('front', 'ice', 0, f.x, f.y + 2, { oy: 1, a: .62, sx: (F.hw * 2 + 10) / 36, sy: (F.hh + 5) / 52 }); } if (bb) im('front', 'goobub', Math.floor(t * 4) % 2, f.x, f.y - F.hh / 2, { s: 1.1 }); if (f.st > .3 && !fz && !bb) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; G.ui.fillStyle(0xffe08a).fillRect(Math.round(f.x + Math.cos(a) * 10), Math.round(f.y - F.hh - 6 + Math.sin(a) * 3), 2, 2); }
    if (f.k === 'hunt') { glow(f.x, f.y - 14, 30, 0xb03ae0, .4); if (rnd() < .4) burst(f.x, f.y - 12, 1, [0x3a1a5a, 0x8a3ad0], 20, { g: -10, r: 16, l: .6 }); } if (f.k === 'migo') glow(f.x, f.y - 20, 16, 0x7af0ff, .3); if (dkIn > .1) light(f.x, f.y - 14, 30, .6);
    if (f.hp < f.mh && f.hp > 0) { const wd = 18, x = Math.round(f.x - wd / 2), y = Math.round(f.y - F.hh - 7); G.ui.fillStyle(0x140a20).fillRect(x - 1, y - 1, wd + 2, 4); G.ui.fillStyle(0xff5a7a).fillRect(x, y, Math.max(1, Math.round(wd * f.hp / f.mh)), 2); }
  }

  // ---- ボス ----
  const ORB = [0xff6a8a, 0xffa04a, 0xffe06a, 0x8af07a, 0x6ae0d0, 0x6aa8ff, 0xa88aff, 0xff8ae0];
  function boss(B, f8) {
    const k = B.k === 'kao' && (B.ph > 1 && !(B.s === 'change' && B.at < 1.1) && !(B.dead > 1.9 && !w.st.rush)) ? 'b_kao2' : 'b_' + B.k; if (!sc.textures.exists(k)) return; const D0 = B.dead, atk = !['rest', 'intro', 'change'].includes(B.s); let fr = D0 || B.soft ? 6 : atk ? 4 + Math.floor(t * 5) % 2 : Math.floor(t * 4) % 4, x = B.x, y = B.y, a = 1, sx = 1, sy = 1 + Math.sin(t * 2.4) * .012, wf = bossFlash > 0 ? .5 : 0; const calm = D0 > 1.9 && !w.st.rush;
    const in0 = clamp((t - bossT) / .9, 0, 1); if (B.s === 'intro' && in0 < 1) { a = in0; sy *= .7 + .3 * in0; } if (B.k === 'cthu' && B.s === 'dive' && B.n === 1 && B.y > B.A[3] + 60) a = 0;
    if (calm) { fr = Math.floor(t * 3) % 4; if (B.dead < 2.9) wf = 2.9 - B.dead; if (rnd() < .25) burst(x + (rnd() - .5) * 100, y - rnd() * 110, 1, [0xffffff, 0xffe08a, 0xc8a4ff], 30, { g: -50, l: 1.4 }); }
    else if (D0) { const u = B.dead; x += (rnd() - .5) * Math.max(0, 6 - u * 2); a = u > 1.8 ? clamp(1 - (u - 1.8) / 1.1, 0, 1) : 1; if (u < 2.2 && rnd() < .5) { const ex = x + (rnd() - .5) * 100, ey = y - 20 - rnd() * 90; sprite('hit', 5, ex, ey, { s: 1 + rnd() }); burst(ex, ey, 10, [0xffffff, 0xffd24a, 0xff7ac0], 170); quake(4); if (rnd() < .5) se('crash', .5, .8 + rnd() * .5, .06); } if (u > 1.8 && rnd() < .8) burst(x + (rnd() - .5) * 90, y - rnd() * 90, 3, [0xffffff, 0xffe08a, 0xc8a4ff], 60, { g: -120, l: 1.2 }); if (Math.floor(u * 9) % 2 && u < 1.8) wf = .6; }
    if (B.s === 'change') { sy *= 1 + Math.sin(t * 30) * .03; if (rnd() < .8) burst(x, y - 60, 3, COL.navi, 160, { g: 0, l: .6 }); }
    if (B.k === 'kaka' && B.s === 'spin' && !D0) { const r = B.n ? 22 : 6 + B.at * 14; sx *= Math.cos(t * r) >= 0 ? Math.max(.35, Math.cos(t * r)) : Math.min(-.35, Math.cos(t * r)); if (B.n && rnd() < .8) burst(x - B.dir * 30, B.A[3] - 4, 2, DUST[st.theme], 110, { a: UP, w: 2 }); }
    if (B.guard) { glow(x, y - 46, 90, 0x6af08a, .4 + Math.sin(t * 6) * .1); for (let i = 0; i < 3; i++) if (i < 3 - (B.gh || 0)) G.add.lineStyle(2, 0x9affa0, .7).strokeCircle(x, y - 46, 58 + i * 5); }
    if (B.k === 'tob') {
      const cy = y - 28, n = 8, sp = B.s === 'ringshot' ? 3 : B.s === 'rush' ? 6 : .9; B._a = (B._a || 0) + .016 * sp; const R = 47 + Math.sin(t * 2) * 3 + (B.s === 'cross' ? 8 : 0); G.low.lineStyle(2, 0xd0a040, .6 * a).strokeCircle(x, cy, R); for (let i = 0; i < n; i++) { const q = B._a + i * PI / 4, ox = x + Math.cos(q) * R, oy = cy + Math.sin(q) * R; im('foe', 'orb', (Math.floor(t * 8) + i) % 4, ox, oy, { tint: ORB[i], s: .8, a }); glow(ox, oy, 24, ORB[i], .5 * a); }
      { const r = B.s === 'rush' && !D0 ? t * 5 : 0; im('foe', k, fr, x, cy, { oy: 104 / 152, a, r }); if (wf > 0) im('foe', k, fr, x, cy, { oy: 104 / 152, a: a * wf, r, fill: 0xffffff }); } glow(x, cy, 80, 0xa88aff, .35 * a); light(x, cy, 160); if (B.dr) for (const d of B.dr) { im('mon', 'door', Math.floor(t * 8) % 4, d[0], d[1], {}); glow(d[0], d[1], 44, 0xb07aff, .6); } return;
    }
    if (B.k === 'cthu' && !D0) { const s = B.A[3]; if (rnd() < .3) burst(x, Math.min(s, y) - 4, 1, COL.fuka, 60, { r: 90, ry: 4, a: UP, w: 1 }); }
    if (B.k === 'hast' && !D0) { if (B.fk) for (const q of B.fk) im('foe', k, fr, q, y + 4, { oy: 1, a: .92 }); if (rnd() < .8) burst(x, B.A[3] - 2, B.fk ? 2 : 1, [0xffffff, 0xd0e8ff], 40, { r: 44, ry: 2, g: -40, l: .7 }); }
    const base = B.k === 'hast' || B.k === 'kao' || B.k === 'tick' ? 4 : 5; if ((!D0 || calm) && a > 0) G.low.fillStyle(0x000000, .28).fillEllipse(x, B.A[3] + 1, 90, 8);
    im('foe', k, fr, x, y + base, { oy: 1, a, sx, sy }); if (wf > 0) im('foe', k, fr, x, y + base, { oy: 1, a: a * wf, sx, sy, fill: 0xffffff }); const gc = { kaka: 0xffc83a, haha: 0x5ad06a, tick: 0xffa03a, cthu: 0x3ad0a0, hast: 0xffd84a, kao: B.ph > 1 ? 0xff3a5a : 0x9a5aff }[B.k]; glow(x, y - 50, 100, gc, (B.ph > 1 ? .3 : .18) * a); light(x, y - 50, 170);
    if (B.soft && !D0) for (let i = 0; i < 4; i++) { const q = t * 5 + i * PI / 2; G.ui.fillStyle(0xffe08a).fillRect(Math.round(x + Math.cos(q) * 26), Math.round(y - 112 + Math.sin(q) * 6), 3, 3); } if (B.ph > 1 && !D0 && rnd() < .5) burst(x, y - 40, 1, [gc, 0xffffff], 40, { r: 110, g: -70, l: .9 });
  }

  // ---- 弾と、予告つきの攻撃 ----
  function bullets(f8, vis) {
    for (const b of w.bul) {
      if (!vis(b.x, b.y, 30)) continue; const k = b.k || 'orb', i = (bulI[k] ?? 0) + (Math.floor(t * 10) & 1); let r = 0, s = 1, y = b.y, tint; if (['bolt', 'feather'].includes(k)) r = b.wait > 0 ? Math.atan2(w.P.y - 14 - b.y, w.P.x - b.x) : Math.atan2(b.vy, b.vx); else if (k === 'gear') { r = b.x / 11; s = b.r / 9; } else if (k === 'star' || k === 'snow') r = t * 8; else if (k === 'surge') s = 1.7; else if (k === 'sun') s = b.r / 9; if (k === 'star8') tint = ORB[(b.c || 0) % 8];
      if (b.wait > 0 && b.wait < .25) { s = 1.3; G.add.lineStyle(1, 0xff6a8a, .5).lineBetween(b.x, b.y, w.P.x, w.P.y - 14); } im('front', 'bul', i, b.x, y, { r, s, fx: (k === 'wave' || k === 'surge') && b.vx < 0, tint: b.own && k !== 'goo' && k !== 'sun' ? 0xffe08a : tint });
      const gc = b.own ? 0xffe08a : { orb: 0xc070ff, bolt: 0xff4a6a, spore: 0xa0d040, pollen: 0xff90b0, wave: 0xd8c8a8, surge: 0x4ab0f0, snow: 0xc8e0ff, feather: 0xffd84a, dark: 0xb03aff, star8: tint, sun: 0xffa03a }[k]; if (gc) glow(b.x, b.y, k === 'sun' ? 44 : 20, gc, .5); light(b.x, b.y, 40, .7); if (k === 'sun' || k === 'bolt' || k === 'dark') ps.push({ x: b.x, y: b.y, vx: 0, vy: 0, g: 0, l: .3, t: 0, c: gc, s: 2 }); if (k === 'wave' && rnd() < .5) burst(b.x, b.y + 6, 1, DUST[st.theme], 60, { a: UP, w: 1 });
    }
  }
  function hazards(f8) {
    const g = G.mid, U = G.ui; for (const h of w.haz) {
      const tel = h.t < h.tel, u = h.t / h.tel, bl = Math.floor(t * 14) % 2, on = clamp((h.t - h.tel) / .1, 0, 1), out = clamp((h.tel + h.act - h.t) / .15, 0, 1);
      switch (h.k) {
        case 'root': case 'vent': if (tel) { g.fillStyle(bl ? 0xff5a6a : 0xffd24a, .75).fillEllipse(h.x, h.y - 1, h.w * (.5 + u * .6), 6); g.fillStyle(0xff5a6a, .1 + u * .1).fillRect(h.x - h.w / 2, h.y - h.h * u, h.w, h.h * u); if (rnd() < .5) burst(h.x, h.y, 1, DUST[st.theme], 50, { a: UP, w: .8, r: h.w, ry: 1 }); }
          else if (h.k === 'vent') { P.steam.put(Math.floor(t * 14) % 4, h.x, h.y, h.h * on, 0, t * 160 % 48, { sx: .95 * out, tint: 0xffc89a }); glow(h.x, h.y - 40, 60, 0xff7a2a, .4 * out); } else if (h.water) { if (on) P.water.put(f8, h.x, h.y, h.h * out, 0, t * 200, { sx: 2 }); } else { im('front', 'root', 0, h.x, h.y + 3, { oy: 1, sy: on * out, sx: 1 }); im('front', 'root', 0, h.x - 9, h.y + 3, { oy: 1, sy: on * out * .7, sx: -.8 }); } break;
        case 'slam': case 'pillar': if (tel) { g.fillStyle(bl ? 0xff4a5a : 0xffb04a, .12 + u * .16).fillRect(h.x - h.w / 2, h.y, h.w, h.h); g.fillStyle(0xff4a5a, .8).fillRect(h.x - h.w / 2, h.y, 1, h.h).fillRect(h.x + h.w / 2 - 1, h.y, 1, h.h); if (h.k === 'slam') im('front', w.boss && w.boss.k === 'kao' ? 'hand' : 'hand', 0, h.x, h.y + 34 + Math.sin(t * 40) * u, { oy: 1, a: .9, sx: h.w / 28 }); }
          else if (h.k === 'slam') { im('front', 'hand', 0, h.x, h.y + h.h * on + 2, { oy: 1, sx: h.w / 28 }); im('front', 'hand', 0, h.x, h.y + h.h * on - 78, { oy: 1, sx: h.w / 28, crop: [0, 0, 28, 80] }); glow(h.x, h.y + h.h, 50, 0xffc84a, .6 * out); } else { P.water.put(f8, h.x, h.y + h.h, h.h, 0, t * -300, { sx: out * h.w / 36, tint: w.boss && w.boss.k === 'kao' ? 0xb080ff : 0xffffff }); im('front', 'waterhead', f8, h.x, h.y + h.h - 4, { s: 1.1 * out }); glow(h.x, h.y + h.h / 2, 80, 0x4ab0f0, .4 * out); if (rnd() < .8) burst(h.x, h.y + h.h, 2, COL.fuka, 140, { a: UP, w: 2 }); } break;
        case 'beam': { const X = h.dx ? Math.min(h.x, h.x + h.dx * h.len) : h.x, Y = h.y; if (tel) { G.add.fillStyle(bl ? 0xff5a7a : 0xffe08a, .25 + u * .4); h.dx ? G.add.fillRect(X, Y - 1, h.len, 2) : G.add.fillRect(X - 1, Y, 2, h.len); const m = h.w * (1 - u) * 1.6 + h.w / 2; G.add.fillStyle(0xffe08a, .35); h.dx ? G.add.fillRect(X, Y - m, h.len, 1).fillRect(X, Y + m, h.len, 1) : G.add.fillRect(X - m, Y, 1, h.len).fillRect(X + m, Y, 1, h.len); }
          else for (const [wd, c, a] of [[1.7, 0xa85aff, .4], [1.1, 0xffb0ff, .7], [.55, 0xffffff, 1]]) { const m = h.w * wd * out * on; G.add.fillStyle(c, a); h.dx ? G.add.fillRect(X, Y - m / 2, h.len, m) : G.add.fillRect(X - m / 2, Y, m, h.len); } if (!tel) for (let i = 0; i < h.len; i += 60) light(h.dx ? X + i : X, h.dx ? Y : Y + i, 70, .7); break; }
        case 'icicle': case 'rock': if (tel) im('front', 'icicle', 0, h.x + Math.round((rnd() - .5) * 3), h.y + 6, { oy: 1, s: .6 + u * .4 }), g.fillStyle(0xff5a6a, .25 + u * .3).fillRect(h.x - 1, h.y, 2, 40 * u); else im('front', 'icicle', 0, h.x, h.y + 6, { oy: 1 }); break;
      }
    }
  }
  function fluids(sx) {
    const g = G.fluid; for (const f of w.fl) {
      const x0 = Math.max(f.x0, Math.floor(sx / 4) * 4 - 4), x1 = Math.min(f.x1, sx + W + 8); if (x0 >= x1) continue; const lava = f.k === 'l', yb = f.y1, top = Math.round(f.lv); if (top >= yb) continue;
      if (lava) { g.fillStyle(0xc83a12).fillRect(x0, top + 5, x1 - x0, yb - top - 5); g.fillStyle(0x8a2010).fillRect(x0, top + 18, x1 - x0, Math.max(0, yb - top - 18)); for (let x = x0; x < x1; x += 4) { const y = top + Math.round(Math.sin(x * .06 + t * 1.6) * 1.6 + Math.sin(x * .13 - t) * 1); g.fillStyle(0xff7a1a).fillRect(x, y, 4, 7); g.fillStyle(0xffd86a).fillRect(x, y, 4, 2); if (((x * 7 + Math.floor(t * 2) * 13) % 97) < 6) g.fillStyle(0xffa83a).fillRect(x, y + 10 + (x % 9), 6, 1); } for (let x = Math.ceil(x0 / 70) * 70; x < x1; x += 70) { glow(x, top, 70, 0xff6a1a, .3); light(x, top, 110); } if (rnd() < .12) burst(x0 + rnd() * (x1 - x0), top, 5, COL.hino, 110, { a: UP, w: .6, g: 260 }); }
      else { const d = yb - top; g.fillStyle(st.theme === 'void' ? 0x5a3ac0 : 0x1a7ab8, .42).fillRect(x0, top + 3, x1 - x0, d - 3); g.fillStyle(0x0a2a6a, .2).fillRect(x0, top + Math.min(d, 46), x1 - x0, Math.max(0, d - 46)); for (let x = x0; x < x1; x += 4) { const y = top + Math.round(Math.sin(x * .07 + t * 2.2) * 1.5 + Math.sin(x * .17 - t * 1.4) * .8); g.fillStyle(0xd8fbff, .9).fillRect(x, y, 4, 1); g.fillStyle(0x6ad8f0, .7).fillRect(x, y + 1, 4, 2); } for (let i = 0; i < 7; i++) { const x = f.x0 + ((i * 83 + Math.floor(t * 6)) % Math.max(1, f.x1 - f.x0)), y = top + 8 + (i * 29) % Math.max(9, d - 10); if (x > x0 && x < x1) g.fillStyle(0xb8f0ff, .22).fillRect(x, y, 16 + i * 3, 1); } if (rnd() < .06) { const x = x0 + rnd() * (x1 - x0); ps.push({ x, y: yb - 6, vx: 0, vy: -26, g: 0, l: Math.max(.2, (d - 8) / 26), t: 0, c: 0xc8f4ff, s: 2 }); } if (f.lv !== f.to && rnd() < .8) burst(x0 + rnd() * (x1 - x0), top, 2, COL.mina, 60, { a: UP, w: 1 }); }
    }
  }
  // 画面のつぶだけを動かす (会話中)
  const V = window.VIEW = {
    COL, KCOL, ready: false, boot(parent, s) { const E = Phaser.Scale; game = V.game = new Phaser.Game({ type: Phaser.AUTO, parent, pixelArt: true, banner: false, disableContextMenu: true, audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false }, scale: { mode: E.NONE, width: s.w * Z, height: s.h * Z, zoom: s.z / Z }, scene: Main }); return game; },
    load, build, clear() { clear(); w = null; for (const k in P) P[k].end(); for (const k in G) G[k].clear(); if (darkI) darkI.visible = false; sc.flashR.setVisible(false); }, reset, resize, fit(s) { const g = game.scale; if (s.w * Z === g.width && s.h * Z === g.height && s.z / Z === g.zoom) return; g.setZoom(s.z / Z); g.resize(s.w * Z, s.h * Z); resize(); }, on, draw, burst, shock, quake, flash: doFlash, sprite, setWorld(x) { w = x; }, focus(h) { hold = h; }, pose: setPose, pal(k) { pal = k ? { k, t } : null; }, thaw(v) { thaw = v; }, tease: k => { npcHide[k] = 1; }, snap() { snap = true; }, change() { chg = 0; }, zoom(v) { const c = game.canvas, x = w.P.x - camX, y = w.P.y - 22 - camY; if (reduced && v > 1) return; c.style.transition = 'transform .4s'; if (v > 1) c.style.transformOrigin = `${x / W * 100}% ${y / H * 100}%`; c.style.transform = v > 1 ? `scale(${v})` : ''; }, get skin() { return skin; }, set skin(v) { skin = v; }, get stop() { return stop; }, set stop(v) { stop = v; }, get t() { return t; }, toScreen: (x, y) => [x - camX, y - camY],
  };
})();
