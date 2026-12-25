// 地形の絵を、マス目から1ドットずつ塗って作る (256x256 の板に分けて返す)
(function (root) {
  const S = 16, hex = h => { const n = parseInt(h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; }, R = a => a.map(hex);
  const TH = {
    forest: { b: R(['#0e0a1a', '#1a1329', '#281d3c', '#392c52', '#4f416c', '#6c5e8a']), t: R(['#0d3a2e', '#1f7a3c', '#3aa84a', '#7ad86a', '#d0f8a0']), k: R(['#0b1a20', '#122a2c', '#1b3c38', '#274f46']), trim: R(['#123028', '#2a5a44', '#4a8460']), top: 'grass', glow: 0 },
    fire: { b: R(['#120507', '#22090c', '#381010', '#521b16', '#73301e', '#9a5030']), t: R(['#6a1a10', '#c03c14', '#ff7a1a', '#ffc83a', '#fff4b0']), k: R(['#1a080a', '#2a0d0e', '#3c1614', '#521f18']), trim: R(['#3a1812', '#7a3a1c', '#c0702a']), top: 'lava', glow: 1 },
    sea: { b: R(['#04121e', '#082130', '#0e3444', '#174b5a', '#286a74', '#4a9494']), t: R(['#0c4a48', '#1a7e6c', '#38bc94', '#84ecc4', '#dcfff0']), k: R(['#062030', '#0a3042', '#104256', '#18566a']), trim: R(['#0e3c4c', '#2a7480', '#66b4b0']), top: 'algae', glow: 0 },
    ice: { b: R(['#0a0f2c', '#141d48', '#20306a', '#31498e', '#4c6eb8', '#7ca8e4']), t: R(['#5a80c4', '#9cbcf0', '#d0e4ff', '#f4faff', '#ffffff']), k: R(['#0e1636', '#17224c', '#223264', '#30447c']), trim: R(['#22386e', '#4a6eb0', '#96bcf0']), top: 'snow', glow: 0 },
    star: { b: R(['#0c0724', '#170e3a', '#251a56', '#372a76', '#50409c', '#7866c4']), t: R(['#5a3a12', '#a87420', '#e4b040', '#ffe28a', '#fffce4']), k: R(['#140c30', '#1f1444', '#2c1e5a', '#3c2a70']), trim: R(['#4a3414', '#a87a24', '#f0c860']), top: 'gold', glow: 0 },
    void: { b: R(['#07030e', '#10071c', '#1d0e32', '#2e174c', '#46226c', '#663494']), t: R(['#4a1048', '#98246e', '#e04a9c', '#ff8ad0', '#ffe4f8']), k: R(['#0e0618', '#180a28', '#24103a', '#34184e']), trim: R(['#3c1450', '#80307c', '#e070c0']), top: 'crystal', glow: 1 },
  };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const h2 = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const sm = t => t * t * (3 - 2 * t), n1 = (x, s, k) => { const u = x / s, i = Math.floor(u), f = sm(u - i); return h2(i, k) * (1 - f) + h2(i + 1, k) * f; };

  // ---- 128x128 のくり返し模様。値は 0..5 の明るさ。CR はひびの近さ ----
  const TEX = {};
  function tex(style) {
    if (TEX[style]) return TEX[style]; const N = 128, V = new Float32Array(N * N), CR = new Uint8Array(N * N), ID = new Float32Array(N * N);
    if (style === 'brick' || style === 'plate') {
      const rh = style === 'plate' ? 32 : 16, bw = style === 'plate' ? 32 : 32;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const r = Math.floor(y / rh), o = style === 'plate' ? 0 : (r & 1) * 16, c = Math.floor(((x + o) % N) / bw), u = ((x + o) % N) % bw, v = y % rh, id = h2(c + 7, r + 31), half = style === 'brick' && id > .72 && u >= 16, uu = half ? u - 16 : u, w = style === 'brick' && id > .72 ? 16 : bw;
        let L = 2.2 + (half ? h2(c + 91, r) : id) * 1.1 + (n1(x + r * 40, 5, y >> 1) - .5) * .6 - v / rh * .7;
        if (uu === 0 || v === 0) L = .3; else if (v === 1 || uu === 1) L += .9; else if (v === rh - 1 || uu === w - 1) L -= .9;
        if (style === 'plate') { const cx = Math.min(uu, w - 1 - uu), cy = Math.min(v, rh - 1 - v); if (cx >= 4 && cx <= 5 && cy >= 4 && cy <= 5) L = (uu + v) & 1 ? 4.6 : .8; if (id > .7 && v > 9 && v < 23 && uu > 7 && uu < 25) L = v % 4 < 2 ? .6 : 2.8; }
        else if (id < .16) { const q = Math.abs(uu - 6 - v * .8 - (h2(v >> 1, c) * 3)); if (q < 1) L -= 1.6; }
        V[y * N + x] = L; CR[y * N + x] = (uu === 0 || v === 0) ? 1 : 0; ID[y * N + x] = id;
      }
    } else {
      const g = style === 'facet' ? 21.34 : 16, n = Math.round(N / g), P = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push([(i + .5 + (h2(i, j + 50) - .5) * .85) * g, (j + .5 + (h2(i + 50, j) - .5) * .85) * g, h2(i + 9, j + 9)]);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let a = 1e9, b = 1e9, q = null, dx = 0, dy = 0; const ci = Math.floor(x / g), cj = Math.floor(y / g);
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = P[((cj + j + n) % n) * n + (ci + i + n) % n], px = p[0] + (ci + i < 0 ? -N : ci + i >= n ? N : 0), py = p[1] + (cj + j < 0 ? -N : cj + j >= n ? N : 0), ex = x - px, ey = (y - py) * (style === 'facet' ? .8 : 1.15), d = style === 'facet' ? Math.abs(ex) * .7 + Math.abs(ey) * .7 + Math.max(Math.abs(ex), Math.abs(ey)) * .3 : Math.hypot(ex, ey); if (d < a) { b = a; a = d; q = p; dx = ex; dy = ey; } else if (d < b) b = d; }
        const e = b - a; let L = 2.1 + q[2] * 1.2 - (dx * .45 + dy * .9) / g * 1.7; if (style === 'cobble') L += (h2(x >> 1, y >> 1) - .5) * .55; else L += ((dx * .7 + dy) > 0 ? -.5 : .5);
        if (e < 1.5) L = .3; else if (e < 3 && dx * .5 + dy < 0) L += .8; V[y * N + x] = L; CR[y * N + x] = e < 1.5 ? 2 : e < 3 ? 1 : 0; ID[y * N + x] = q[2];
      }
    }
    return TEX[style] = { V, CR, ID };
  }
  const STY = { mine: 'plate', tower: 'brick', cave: 'cobble', star: 'brick', chase: 'brick', sea: 'brick', forest: 'cobble', fire: 'cobble', ice: 'facet', void: 'facet' };

  function plan(st) {
    const W = st.w, H = st.h, g = st.g, T = TH[st.theme], N = W * H, sol = new Uint8Array(N), up = new Uint8Array(N), dn = new Uint8Array(N), lf = new Uint8Array(N), rt = new Uint8Array(N), ind = new Uint8Array(N);
    for (let i = 0; i < N; i++) sol[i] = g[i] === 83 ? 1 : g[i] === 73 ? 2 : 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (sol[i]) { up[i] = y ? (sol[i - W] ? Math.min(99, up[i - W] + 1) : 0) : 99; lf[i] = x ? (sol[i - 1] ? Math.min(99, lf[i - 1] + 1) : 0) : 99; } }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (sol[i]) { dn[i] = y < H - 1 ? (sol[i + W] ? Math.min(99, dn[i + W] + 1) : 0) : 99; rt[i] = x < W - 1 ? (sol[i + 1] ? Math.min(99, rt[i + 1] + 1) : 0) : 99; } }
    // 屋根のある場所には奥の壁を塗る
    for (let x = 0; x < W; x++) { let run = 0, lid = 0; for (let y = 0; y < H; y++) { const i = y * W + x; if (sol[i]) { run++; lid = run >= 3 || (y < 6 && run === y + 1) ? 26 : 0; } else { run = 0; if (lid > 0) { ind[i] = 1; lid--; } } } }
    // 宙にうく細い柱の下は、外のまま。門や壁がある所だけ、奥の壁を残す
    { const seen = new Uint8Array(N); for (let s = 0; s < N; s++) { if (!ind[s] || seen[s]) continue; const Q = [s]; let x0 = W, x1 = 0, keep = false; seen[s] = 1; for (let n = 0; n < Q.length; n++) { const i = Q[n], x = i % W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (g[i] !== 46 && g[i] !== 94) keep = true; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && !sol[j] && ind[j]) { seen[j] = 1; Q.push(j); } }
      if (keep || x1 - x0 > 7) continue; const open = q => Q.some(i => { const x = i % W + q; return x >= 0 && x < W && !sol[i + q] && !ind[i + q]; }); if (open(-1) && open(1)) for (const i of Q) ind[i] = 0; } }
    if (st.vertical) for (let i = 0; i < N; i++) if (!sol[i]) ind[i] = 1;
    for (const r of st.rooms || []) for (let y = Math.max(0, r[1]); y <= Math.min(H - 1, r[3]); y++) for (let x = Math.max(0, r[0]); x <= Math.min(W - 1, r[2]); x++) if (!sol[y * W + x]) ind[y * W + x] = 1;
    for (let p = 0; p < 2; p++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!sol[i] && !ind[i] && (ind[i - 1] || sol[i - 1]) && (ind[i + 1] || sol[i + 1]) && (ind[i - W] || sol[i - W])) ind[i] = 1; }
    const win = [], used = new Uint8Array(N), ww = 6, wh = 7;
    if (!st.dark || st.theme === 'star') for (let y = 2; y < H - wh - 1; y++) for (let x = 2 + (y * 5) % 7; x < W - ww - 1; x += 1) { if ((x + 3) % 11 || used[y * W + x] || (st.theme !== 'star' && st.darks.some(r => x + ww >= r[0] && x <= r[1]))) continue; let ok = true; for (let v = -1; v <= wh && ok; v++) for (let u = -1; u <= ww; u++) { const i = (y + v) * W + x + u; if (sol[i] || !ind[i] || used[i]) { ok = false; break; } } if (ok) { win.push([x * S, y * S, (x + ww) * S, (y + wh) * S]); for (let v = -2; v <= wh + 1; v++) for (let u = -2; u <= ww + 1; u++) { const i = (y + v) * W + x + u; if (i >= 0 && i < N) used[i] = 1; } } }
    // 面までの距離 (3 = 1ドット)
    const pw = W * S, ph = H * S, dS = new Uint8Array(pw * ph), dO = new Uint8Array(pw * ph);
    for (let y = 0; y < ph; y++) { const r = (y >> 4) * W; for (let x = 0; x < pw; x++) { const s = sol[r + (x >> 4)]; dS[y * pw + x] = s ? 255 : 0; dO[y * pw + x] = s ? 0 : 255; } }
    for (const D of [dS, dO]) {
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const i = y * pw + x; let v = D[i]; if (!v) continue; if (x) v = Math.min(v, D[i - 1] + 3); if (y) { v = Math.min(v, D[i - pw] + 3); if (x) v = Math.min(v, D[i - pw - 1] + 4); if (x < pw - 1) v = Math.min(v, D[i - pw + 1] + 4); } D[i] = v; }
      for (let y = ph - 1; y >= 0; y--) for (let x = pw - 1; x >= 0; x--) { const i = y * pw + x; let v = D[i]; if (!v) continue; if (x < pw - 1) v = Math.min(v, D[i + 1] + 3); if (y < ph - 1) { v = Math.min(v, D[i + pw] + 3); if (x) v = Math.min(v, D[i + pw - 1] + 4); if (x < pw - 1) v = Math.min(v, D[i + pw + 1] + 4); } D[i] = v; }
    }
    return { st, T, W, H, sol, up, dn, lf, rt, ind, win, dS, dO, pw, ph, sty: STY[st.bgm] || 'cobble' };
  }

  const blade = (x, k) => { const a = h2(x, k); return a > .62 ? 1 + Math.floor(h2(x, k + 5) * 4) : a > .3 ? 1 : 0; };
  function chunk(p, cx, cy, Q = 256) {   // 1枚分の色。何もなければ null
    const { st, T, W, sol, up, dn, lf, rt, ind, win, dS, dO, pw, ph } = p, x0 = cx * Q, y0 = cy * Q, w = Math.min(Q, pw - x0), h = Math.min(Q, ph - y0), out = new Uint32Array(w * h), tx = tex(p.sty), ti = tex('facet'), I = TH.ice, B = T.b, U = T.t, K = T.k, M = T.trim; let any = false;
    const wins = win.filter(q => q[0] - 8 < x0 + w && q[2] + 8 > x0 && q[1] - 8 < y0 + h && q[3] + 8 > y0), natural = p.sty === 'cobble' || p.sty === 'facet';
    for (let py = 0; py < h; py++) {
      const Y = y0 + py, ty = Y >> 4, fy = Y & 15;
      for (let px = 0; px < w; px++) {
        const X = x0 + px, tX = X >> 4, fx = X & 15, i = ty * W + tX, s = sol[i], bay = BAY[(Y & 3) * 4 + (X & 3)]; let c = 0;
        if (s) {
          const d = dS[Y * pw + X] / 3, dt = up[i] * 16 + fy, db = dn[i] * 16 + 15 - fy, dl = lf[i] * 16 + fx, dr = rt[i] * 16 + 15 - fx, t = s === 2 ? ti : tx, q = (Y & 127) * 128 + (X & 127), R0 = s === 2 ? I.b : B;
          let L = t.V[q] + (s === 2 ? .8 : 0); const dk = Math.max(0, 1 - Math.max(0, d - 9) / 46); L = L * (.16 + .84 * dk * dk) - (1 - dk) * .3;
          if (d < 4) { if (dt < 4 && dt <= dl && dt <= dr) L += 1.2; else if (dl < 3 && dl < dr) L += .9; else if (dr < 3) L -= .5; else if (db < 4) L -= 1.1; }
          let e = Math.floor(L + bay); c = R0[e < 0 ? 0 : e > 5 ? 5 : e];
          if (T.glow && s === 1 && t.CR[q] === 2 && d > 3 && d < 40) { const a = n1(X + Math.sin(Y / 11) * 6, 23, Math.floor(Y / 23)) * (1 - (Y % 23) / 23) + n1(X + Math.sin(Y / 11) * 6, 23, Math.floor(Y / 23) + 1) * (Y % 23) / 23; if (a > .7) c = U[d < 22 ? 2 : 1]; else if (a > .62) c = U[0]; }
          if (d <= 1.01) c = R0[0];
          const top = s === 2 ? 'snowice' : T.top;
          if (up[i] < 1 || dt < 20) {
            if (top === 'grass') { const n = 4 + Math.floor(n1(X, 7, 1) * 4) + (h2(X >> 1, 2) > .7 ? 2 : 0) + (dl < 3 || dr < 3 ? 2 : 0); if (dt < n) c = dt === 0 ? U[h2(X, 4) > .35 ? 3 : 4] : dt < 2 ? U[3] : dt < n - 2 ? U[h2(X >> 1, Y) > .78 ? 3 : 2] : U[dt === n - 1 ? 0 : 1]; }
            else if (top === 'algae') { if (dt < 6) c = dt === 0 ? B[5] : dt === 5 ? B[0] : dt === 4 ? B[2] : B[4]; const n = Math.floor(n1(X, 9, 4) * 9) - 2; if (dt < n) c = U[dt === 0 ? 3 : dt < n - 2 ? 2 : 1]; }
            else if (top === 'snow') { const n = 6 + Math.floor(n1(X, 9, 1) * 5) + (h2(X >> 2, 6) > .8 ? 2 : 0); if (dt < n) c = dt < 2 ? U[4] : dt < n - 4 ? U[3] : dt < n - 2 ? U[2] : dt < n - 1 ? U[1] : U[0]; }
            else if (top === 'snowice') { if (dt < 5) c = dt === 0 ? I.t[4] : dt === 1 ? I.t[2] : (X + Y * 2 & 15) < 5 ? I.t[3] : I.t[1]; }
            else if (top === 'lava') { const n = 2 + Math.floor(n1(X, 6, 1) * 3); if (dt < n) c = dt === 0 ? B[5] : B[4]; else if (dt === n && h2(X >> 2, 8) > .55) c = U[1]; if (dt < 9 && h2(X >> 3, 5) > .82 && Math.abs((X & 7) - 3.5 + Math.sin(dt) * 1.5) < 1.2) c = U[dt < 4 ? 3 : 2]; }
            else if (top === 'gold') { if (dt < 4) c = [U[4], U[3], U[2], U[1]][dt]; else if (dt === 4) c = B[0]; else if (dt < 9) c = (X & 7) < 4 ? B[dt === 5 ? 5 : 4] : B[1]; else if (dt === 9) c = B[0]; }
            else if (top === 'crystal') { const n = 3 + Math.floor(n1(X, 5, 1) * 5); if (dt < n) c = dt === 0 ? U[3] : dt === 1 ? U[2] : dt < n - 1 ? U[1] : U[0]; if (dt < 12 && h2(X >> 2, 5) > .86 && dt < 12 - Math.abs((X & 3) - 1.5) * 4) c = U[(X & 3) < 2 ? 3 : 2]; }
          }
          if (p.sty === 'plate' && s === 1 && db < 4) c = M[db === 0 ? 0 : db === 3 ? 2 : 1];
          any = true;
        } else {
          const below = ty < p.H - 1 ? sol[i + W] : 0, above = ty > 0 ? sol[i - W] : 0;
          if (below === 1 && fy > 9) {   // 地面から生えるもの
            const u = 16 - fy;
            if (T.top === 'grass') { const n = blade(X, 11); if (u <= n) c = U[u === n ? 3 : 2]; }
            else if (T.top === 'algae') { if (h2(X >> 1, 13) > .84 && u <= 2 + h2(X >> 1, 14) * 4) c = U[u > 3 ? 3 : 2]; }
            else if (T.top === 'snow') { const n = Math.floor(n1(X, 11, 12) * 3.4); if (u <= n) c = U[u === n ? 4 : 3]; }
            else if (T.top === 'crystal') { const k = X >> 2; if (h2(k, 17) > .88 && u <= 6 - Math.abs((X & 3) - 1.5) * 2.4) c = U[(X & 3) < 2 ? 3 : 1]; }
          } else if (above === 1 && fy < 12) {   // 天井から下がるもの
            if (T.top === 'grass') { const n = h2(X, 21) > .55 ? Math.floor(h2(X, 22) * 4) : 0, r = h2(X >> 1, 23) > .93 ? 6 + Math.floor(h2(X >> 1, 24) * 6) : 0; if (fy < n) c = U[fy === n - 1 ? 0 : 1]; else if (fy < r) c = U[0]; }
            else if (T.top === 'snow') { const k = X >> 2, m = h2(k, 25) > .55 ? 3 + h2(k, 26) * 8 : 0, n = m - Math.abs((X & 3) - 1.5) * 3; if (fy < n) c = U[(X & 3) === 1 ? 3 : (X & 3) === 2 ? 2 : 1]; }
            else if (T.top === 'algae') { const r = h2(X >> 1, 23) > .88 ? 3 + Math.floor(h2(X >> 1, 24) * 9) : 0; if (fy < r) c = U[fy > r - 2 ? 2 : 0]; }
            else if (T.top === 'crystal') { const k = X >> 2, n = (h2(k, 25) > .72 ? 4 + h2(k, 26) * 7 : 0) - Math.abs((X & 3) - 1.5) * 2.5; if (fy < n) c = U[(X & 3) < 2 ? 1 : 0]; }
            else if (T.top === 'gold' && fy < 2) c = U[fy ? 0 : 1];
          }
          if (!c && ind[i]) {
            let hole = 0; for (const q of wins) if (X >= q[0] - 6 && X < q[2] + 6 && Y >= q[1] - 6 && Y < q[3] + 6) {
              const mx = (q[0] + q[2]) / 2, rw = (q[2] - q[0]) / 2, ax = Math.abs(X + .5 - mx); let m;   // m<0 = 穴の中
              if (natural) { const my = (q[1] + q[3]) / 2, rh = (q[3] - q[1]) / 2, an = Math.atan2(Y - my, X - mx); m = (Math.hypot(ax / rw, (Y - my) / rh) - .86 - Math.sin(an * 3 + q[0]) * .07 - Math.sin(an * 7 + q[1]) * .035) * rw; }
              else { const sy = q[1] + rw; m = Y < sy ? Math.hypot(ax, Y - sy) - rw : Math.max(ax - rw, Y - q[3] + 1); }
              if (m < 0) hole = m > -1.2 ? 3 : 1; else if (m < 4) hole = natural ? (m < 2 ? 2 : 0) : m < 1.5 ? 4 : 2;
            }
            if (hole === 1) { if (!natural && T.top !== 'grass' && (X & 31) === 0) c = K[0]; } else if (hole === 2) c = K[3]; else if (hole === 3) c = K[0]; else if (hole === 4) c = M[1];
            else {
              const q = ((Y + 40) & 127) * 128 + ((X + 24) & 127), o = dO[Y * pw + X] / 3; let L = tx.V[q] * .62 - .15; if (o < 12) L -= (12 - o) * .11; if (o > 60) L -= .3; const e = Math.floor(L + bay * .8); c = K[e < 0 ? 0 : e > 3 ? 3 : e];
            }
          }
          if (c) any = true;
        }
        out[py * w + px] = c;
      }
    }
    return any ? { w, h, d: out } : null;
  }
  // 草や木の置き場所。壁や天井に重ならず、がけからはみ出さず、看板や仕掛けもかくさない所だけに置く
  function deco(st) {
    let r = 7; for (const c of st.id || 'x') r = (r * 31 + c.charCodeAt(0)) % 99991; const R = () => (r = (r * 1103 + 12345) % 1000003) / 1000003, out = [], B = root.STAGE_BOX, L = B.boxes(st).concat(st.hints.filter(h => h.sign).map(h => [h.sign[0] - 10, h.sign[1] - 24, h.sign[0] + 10, h.sign[1]]));
    const g = st.g, W = st.w, H = st.h, S1 = (x, y) => x < 0 || y < 0 || x >= W || y >= H || g[y * W + x] === 83, O1 = (x, y) => y < 0 || (x >= 0 && x < W && y < H && g[y * W + x] === 46), open = (x, y, n) => { for (let j = 1; j <= n; j++) if (!O1(x, y - j)) return false; return true; }, ok = (x, y) => S1(x, y) && open(x, y, 2), last = {};
    for (let x = 2; x < W - 3; x++) for (let y = 3; y < H; y++) {
      if (!ok(x, y) || (st.fluids || []).some(f => x * 16 >= f.x0 - 16 && x * 16 < f.x1 && y * 16 > f.y0 - 32 && y * 16 <= f.y1)) continue;
      if (x - (last.b ?? -9) > 6 && R() < .2 && [0, 1, 2, 3].every(i => S1(x + i, y)) && [-1, 0, 1, 2, 3, 4].every(i => open(x + i, y, 6)) && !B.hits(L, [x * 16 - 6, y * 16 - 90, x * 16 + 70, y * 16])) { out.push({ big: 1, x: x * 16 + 32, y: y * 16 + 2, f: Math.floor(R() * 4), flip: R() < .5 }); last.b = x; continue; }
      if (R() >= .24) continue; const a = ok(x - 1, y), b = ok(x + 1, y), f = Math.floor(R() * 8), flip = R() < .5, X = x * 16 + 8 + (a && b ? Math.floor(R() * 6) - 3 : b ? 4 : -4);
      if ((!a && !b) || X - (last[y] ?? -99) < 13 || B.hits(L, [X - 12, y * 16 - 30, X + 12, y * 16])) continue; out.push({ x: X, y: y * 16 + 1, f, flip }); last[y] = X;
    }
    return out;
  }
  root.PAINT = { plan, chunk, deco, TH, hex };
})(typeof window !== 'undefined' ? window : globalThis);
