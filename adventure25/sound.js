// 音: 曲は途中の区間をくり返す。効果音は se.wav から切り出して鳴らす
(function () {
  // 押したらすぐ曲が鳴るように、タイトルの曲だけ先に読んでおく
  const RAW = {}; { const u = `assets/${window.META.bgm.theme.f}.mp3`; RAW[u] = fetch(u).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); }
  const M = window.META, S = { bgm: .7, se: .8 }; let ac = null, gB = null, gS = null, gD = null, seBuf = null, cur = null, want = null, tok = 0; const cache = new Map(), last = {};
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.connect(ac.destination);
    gB = ac.createGain(); gD = ac.createGain(); gS = ac.createGain(); gB.connect(gD); gD.connect(cp); gS.connect(cp); vol(S.bgm, S.se); ac.resume().catch(() => {});
    get('assets/se.wav').then(b => { seBuf = b; }).catch(() => {}); if (want) { const w = want; want = null; bgm(w); }
  }
  const load = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), get = u => (RAW[u] || Promise.resolve(null)).then(b => { delete RAW[u]; return b || load(u); }).then(b => new Promise((o, x) => { const p = ac.decodeAudioData(b, o, x); if (p && p.catch) p.catch(() => {}); }));
  function vol(b, s) { S.bgm = b; S.se = s; if (ac) { gB.gain.value = b * b * .62; gS.gain.value = s * s * .9; } }
  function stop(f = .5) { if (cur) { const c = cur; cur = null; const t = ac.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + f); c.s.stop(t + f + .05); } }
  function bgm(k, f = .5) {
    if (k === want) return; want = k; tok++; if (!ac) return; stop(f); if (!k) return; const my = tok, D = M.bgm[k]; if (!D) return;
    const go = b => { if (my !== tok) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = D.l[0]; s.loopEnd = D.l[1]; g.gain.value = D.v; s.connect(g); g.connect(gB); s.start(ac.currentTime + .02, k.startsWith('mao_') ? 0 : D.l[0]); cur = { s, g, k }; };
    if (cache.has(k)) { const b = cache.get(k); cache.delete(k); cache.set(k, b); go(b); return; }
    get(`assets/${D.f}.mp3`).then(b => { cache.set(k, b); while (cache.size > 4) cache.delete(cache.keys().next().value); go(b); }).catch(() => {});
  }
  // 1つの音が重なりすぎないように、同じ音は少し間をあける
  function se(n, v = 1, rate = 1, gap = .045) {
    if (!ac || !seBuf || S.se <= 0) return; const q = M.se[n]; if (!q) return; const t = ac.currentTime; if (last[n] && t - last[n] < gap) return; last[n] = t;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = seBuf; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(gS); s.start(t, q[0], q[1] + .02);
  }
  function duck(v, t = .1) { if (gD) { const n = ac.currentTime; gD.gain.cancelScheduledValues(n); gD.gain.setValueAtTime(gD.gain.value, n); gD.gain.linearRampToValueAtTime(v, n + t); } }
  function pause(p) { if (!ac) return; if (p) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); }
  document.addEventListener('visibilitychange', () => pause(document.hidden));
  window.SND = { init, vol, bgm, stop: f => { want = null; tok++; if (ac) stop(f); }, se, duck, get now() { return want; }, get state() { return ac ? ac.state : 'none'; }, get ready() { return !!seBuf; } };
})();
