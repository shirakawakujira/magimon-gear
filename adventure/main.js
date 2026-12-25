// 進行: 入力、1コマごとの流れ、物語の順番
(function () {
  const C = window.CORE, D = window.DATA, ST = window.STAGES, SO = window.STAGE_ORDER, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), DT = 1 / 120;
  const BGM = { forest: 'mao_field1', tower: 'tower', fire: 'fire', mine: 'mine', sea: 'sea', ice: 'ice', cave: 'cave', star: 'star', chase: 'chase', void: 'void' }, tune = () => BGM[w.bgm || w.st.bgm];
  let w = null, id = null, state = 'boot', paused = false, cut = 0, acc = 0, slow = 0, device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'key', prev = {}, flick = null, leave = null, deaths = 0, pend = null, cutAt = 0, settle = 0;   // settle: 会話が始まっても、空中にいたら地面に着くまで動かす時間

  // ---- 入力 ----
  const KEY = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyZ: 'jump', KeyX: 'cast', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyK: 'jump', KeyJ: 'cast', Space: 'jump' }, WASD = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK'];
  const MK = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyZ: 'ok', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyJ: 'ok', KeyK: 'ok', KeyX: 'back', KeyQ: 'tl', KeyE: 'tr', Backspace: 'back', Escape: 'menu' };
  const keys = {}, touch = {}, tap = {}, q = { swap: 0, sel: null }; let pad = {}, padPrev = {}, padRep = 0;
  function setDevice(d) { if (device !== d) { device = d; document.body.dataset.dev = d; hintNow(true); } }
  const inMenu = () => UI.top();
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; SND.init(); const typing = e.target.tagName === 'TEXTAREA';
    if (typing) { if (e.code === 'Escape') e.target.blur(); return; }
    if (inMenu()) { let k = MK[e.code]; if (e.code === 'Tab') { e.preventDefault(); k = e.shiftKey ? 'l' : 'r'; } if (UI.top()._any && !e.repeat && !/^(Shift|Alt|Control|Meta|Escape|F\d)/.test(e.code)) k = 'ok'; if (!k) return; e.preventDefault(); if (e.repeat && ['ok', 'back', 'menu'].includes(k)) return; const t = UI.top(); if (k === 'menu' && !(t._key && t.id === 'dlg') && !t.classList.contains('slides') && !t.classList.contains('credit')) k = 'back'; UI.key(k); return; }
    if (state !== 'play') return; if (['Escape', 'KeyP', 'Enter'].includes(e.code)) { e.preventDefault(); if (!e.repeat && !(e.code === 'Enter' && performance.now() - cutAt < 700 && (cutAt = performance.now()))) pause(); return; }   // 会話を送る Enter の連打では開かない
    if (KEY[e.code]) { if (!e.repeat) tap[KEY[e.code]] = true; keys[KEY[e.code]] = true; e.preventDefault(); if (e.code !== 'Space') setDevice(WASD.includes(e.code) ? 'wasd' : 'key'); else if (device === 'touch' || device === 'pad') setDevice('key'); }
    if (e.repeat) return; if (e.code === 'KeyQ') q.swap = -1; if (e.code === 'KeyE') q.swap = 1; if (/^Digit[1234]$/.test(e.code)) q.sel = +e.code[5] - 1;
  });
  addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = false; if (e.code === 'Space' && state === 'play' && !inMenu()) e.preventDefault(); });
  for (const k of ['pointerdown', 'pointerup', 'click']) addEventListener(k, () => SND.init(), true);   // スマホは、指を放したときに初めて音を出せる
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setDevice('touch'); }, true);
  addEventListener('contextmenu', e => { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
  const release = () => { for (const o of [tap, keys, touch]) for (const k in o) o[k] = false; flick = null; prev = { jump: true, cast: true }; }; addEventListener('blur', release);
  function readPad(dt) {
    let g = null; try { g = [...navigator.getGamepads()].find(p => p && p.connected); } catch (e) {} if (!g) { pad = {}; return; }
    const b = i => !!(g.buttons[i] && g.buttons[i].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0; pad = { l: ax < -.4 || b(14), r: ax > .4 || b(15), u: ay < -.5 || b(12), d: ay > .5 || b(13), jump: b(0) || b(1), cast: b(2) || b(3) };
    const now = { L: b(4), R: b(5), st: b(9), a: b(0), b: b(1), l: pad.l, r: pad.r, u: pad.u, d: pad.d }, hit = k => now[k] && !padPrev[k]; if (Object.values(now).some(Boolean) || pad.cast) { setDevice('pad'); SND.init(); }
    if (inMenu()) { padRep -= dt; for (const k of 'lrud') if (hit(k) || (now[k] && padRep < 0)) { UI.key(k); padRep = hit(k) ? .35 : .12; } if (hit('a')) UI.key('ok'); if (hit('b')) UI.key('back'); if (hit('L')) UI.key('tl'); if (hit('R')) UI.key('tr'); if (hit('st')) UI.key(UI.top().id === 'dlg' ? 'menu' : 'ok'); if (now.a || now.b) prev = { jump: true, cast: true }; }
    else if (state === 'play') { if (hit('L')) q.swap = -1; if (hit('R')) q.swap = 1; if (hit('st')) pause(); } padPrev = now;
  }
  function input() {
    const i = {}; for (const k of ['l', 'r', 'u', 'd', 'jump', 'cast']) { i[k] = !!(keys[k] || touch[k] || pad[k] || tap[k]); tap[k] = false; } if (i.l && i.r) i.l = i.r = false;
    i.jumpP = i.jump && !prev.jump; i.castP = i.cast && !prev.cast; i.swap = q.swap; i.sel = q.sel; q.swap = 0; q.sel = null; prev = { jump: i.jump, cast: i.cast };
    if (flick) { Object.assign(i, { cast: true, castP: true }, flick.aim ? { l: !!flick.l, r: !!flick.r, u: !!flick.u, d: !!flick.d } : {}); flick = null; } return i;
  }
  (() => {
    const st = $('stick'), nub = $('nub'), cb = $('bcast'), jb = $('bjump'), arrow = $('arrow'); let sid = null, cx = 0, cy = 0;
    st.addEventListener('pointerdown', e => { sid = e.pointerId; st.setPointerCapture(sid); cx = e.clientX; cy = e.clientY; const r = st.getBoundingClientRect(); $('base').style.transform = `translate(${cx - r.left}px,${cy - r.top}px)`; nub.style.transform = ''; e.preventDefault(); });
    st.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let x = e.clientX - cx, y = e.clientY - cy; const n = Math.hypot(x, y); if (n > 44) { x *= 44 / n; y *= 44 / n; } nub.style.transform = `translate(${x}px,${y}px)`; Object.assign(touch, { l: x < -14, r: x > 14, u: y < -21, d: y > 21 }); });
    const up = e => { if (e.pointerId !== sid) return; sid = null; nub.style.transform = ''; touch.l = touch.r = touch.u = touch.d = false; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    jb.addEventListener('pointerdown', e => { touch.jump = tap.jump = true; jb.setPointerCapture(e.pointerId); e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel']) jb.addEventListener(n, () => { touch.jump = false; });
    let c0 = null, ang = null; cb.addEventListener('pointerdown', e => { c0 = [e.clientX, e.clientY]; ang = null; cb.setPointerCapture(e.pointerId); e.preventDefault(); });
    cb.addEventListener('pointermove', e => { if (!c0) return; const x = e.clientX - c0[0], y = e.clientY - c0[1]; ang = Math.hypot(x, y) > 16 ? Math.round(Math.atan2(y, x) / (Math.PI / 4)) : null; arrow.style.opacity = ang == null ? 0 : 1; if (ang != null) arrow.style.transform = `rotate(${ang * 45}deg)`; });
    cb.addEventListener('pointerup', () => { if (!c0) return; c0 = null; arrow.style.opacity = 0; const a = ang == null ? null : (ang + 8) % 8; flick = a == null ? {} : { aim: true, r: a === 7 || a === 0, l: a === 5 || a === 4, u: a >= 5 && a <= 7, d: a >= 1 && a <= 3 }; }); cb.addEventListener('pointercancel', () => { c0 = null; arrow.style.opacity = 0; });
    $('bpause').addEventListener('click', () => pause());
  })();

  // ---- ヒント ----
  const HK = { key: { mv: '←→ か A・D', j: 'Z か スペース', c: 'X か J', down: '↓＋X', upc: '↑＋X', up: '↑', sw: 'Q・E', far: '←→＋X', drop: '↓＋Z' }, wasd: { mv: 'A・D', j: 'スペース', c: 'J', down: 'S＋J', upc: 'W＋J', up: 'W', sw: 'Q・E', far: 'A・D＋J', drop: 'S＋スペース' }, pad: { mv: 'スティック', j: '下ボタン', c: '左ボタン', down: '↓＋左ボタン', upc: '↑＋左ボタン', up: '↑', sw: 'L・R', far: '←→＋左ボタン', drop: '↓＋下ボタン' }, touch: { mv: '左のスティック', j: 'ジャンプボタン', c: '陣ボタン', down: '陣ボタン↓', upc: '陣ボタン↑', up: 'スティック↑', sw: '左上のアイコン', far: '陣ボタン←→', drop: 'スティック↓＋ジャンプボタン' } };
  // はじめて起きたことを、その場で1度だけ説明する。看板の文より先に出す
  let tip = null, tipQ = []; const tell = (k, t = D.TIP[k]) => { if (!SAVE.S.talk['tip_' + k] && !tipQ.some(q => q[0] === k)) tipQ.push([k, t]); };
  function tipOn(e) {
    const J = SAVE.S.join; switch (e.type) {
      case 'launch': tell('blast'); break; case 'limit': tell('limit', D.TIP.limit.replace('#', w.ringMax)); break; case 'hard': tell(e.c === 84 ? 'thorn' : 'crack', e.c === 84 ? D.TIP.thorn : J.guta ? D.TIP.crack2 : D.TIP.crack); break;
      case 'guard': if (e.k === 'tcho') tell('guard'); break; case 'revive': tell('revive'); break; case 'gulp': if (e.k) tell('gulp'); break; case 'drop': tell('drop'); break; case 'bubble': tell('bubble'); break;
      case 'check': tell('check'); break; case 'shard': tell('shard'); break; case 'hurt': if (e.kind === 'hunt') tell('hunt'); break;
    }
  }
  const named = () => !$('card').hidden && (device === 'touch' || $('card').classList.contains('bs'));   // 名前が出ているあいだは待つ。スマホはステージ名、ボス戦はボスの名前と重なる
  function hintNow() { if (!w || state !== 'play' || cut || w.done || w.over || named()) { UI.hint(''); return; }
    if (tip && tip.left <= 0) tip = null; while (!tip && tipQ.length) { const [k, t] = tipQ.shift(); SAVE.S.talk['tip_' + k] = 1; tip = { t, left: 3 + t.length * .08 }; } if (tip) { UI.hint(tip.t); return; } const x = w.P.x / 16, y = w.P.y / 16; let b = null; for (const h of w.st.hints) if (x > h.x - 3 && x < h.x + h.w && Math.abs(y - h.y) < 8) b = h; UI.hint(b ? (device === 'touch' && b.tt || b.t).replace(/\{(\w+)\}/g, (_, k) => `[${HK[device][k]}]`) : ''); }

  // ---- 1コマ ----
  function frame(dt) {
    readPad(dt); if (!w) return; if (cut) cutAt = performance.now(); const run = state === 'play' && !paused && !cut; if (cut && settle > 0 && !paused && !GAME.replay && VIEW.stop <= 0) { settle -= dt; for (let n = Math.round(dt / DT); n-- > 0 && settle > 0;) { w.P.inv = Math.max(w.P.inv, .3); C.step(w, {}, DT); for (const e of w.ev.splice(0)) on(e); if (w.P.ground) settle = 0; } }
    if (VIEW.stop > 0) VIEW.stop -= dt; else if (run) {
      if (slow > 0) { slow -= dt; dt *= .3; } acc += dt * GAME.speed; const lim = 12 * GAME.speed; let n = 0;
      while (acc >= DT && n++ < lim) { acc -= DT; const R = GAME.replay; C.step(w, R && R.length ? R.shift() : input(), DT); const ev = w.ev.splice(0); for (const e of ev) on(e); if (VIEW.stop > 0 || cut || state !== 'play') { acc = 0; break; } } if (n >= lim) acc = 0;
      SAVE.S.time += dt;
    }
    const P = w.P, aim = state === 'play' && device !== 'touch' && (keys.u || pad.u ? 'u' : keys.d || pad.d ? 'd' : null);
    try { VIEW.draw(paused ? 0 : Math.min(dt, .05), { aim }); } catch (e) { if (!GAME.err) { GAME.err = e; console.error('描画エラー', e); } }
    if (tip && !paused && !cut && !named()) tip.left -= dt; UI.hud(w); hintNow(); if (P.y > w.H * 16 + 900) P.y = w.H * 16 + 60;
  }

  // ---- できごと ----
  const seen = k => { if (!SAVE.S.seen[k]) { SAVE.S.seen[k] = 1; checkZk(); } };
  function checkZk() { if (!SAVE.S.item.t_trophy && UI.ZK().every(UI.seenZ)) { SAVE.S.item.t_trophy = 1; SAVE.save(); setTimeout(() => UI.toast('ずかんが 完成した！', 'マギモントロフィーを 手に入れた', 4000), 1500); } }
  function on(e) {
    const S = SAVE.S;
    if (e.type === 'join') { pend = e; VIEW.pend = e.k; return; }
    VIEW.on(e); tipOn(e);
    switch (e.type) {
      case 'trig': trig(e); break;
      case 'shard': { const i = w.st.shards.findIndex(s => Math.abs(s[0] * 16 + 8 - e.x) < 1 && Math.abs(s[1] * 16 - e.y) < 1), m = S.shard[id] || 0; if (i >= 0 && !(m & (1 << i))) { S.shard[id] = m | (1 << i); SAVE.save(); } break; }
      case 'chest': if (!((S.chest[id] || 0) & e.bit)) { S.chest[id] = (S.chest[id] || 0) | e.bit; S.item[e.item] = 1; SAVE.save(); scene(async () => { VIEW.pose('item', .3); await wait(1500); await UI.itemPop(e.item); VIEW.pose(null); }); } break;
      case 'ko': seen(e.k); S.stat.ko++; break;
      case 'corner': seen('hound'); break;
      case 'throw': S.stat.cast++; break;
      case 'bond': if (!S.talk.bond && S.join.aya && !w.bossOn) { S.talk.bond = 1; story('bond'); } break;
      case 'kasane': { S.kas[e.k] = 1; S.stat.kas++; seen(e.k); SND.se('kasane'); const first = !S.talk['k_' + e.k]; S.talk['k_' + e.k] = 1; cut++; UI.kcut(e.k).then(() => { cut--; if (first) UI.toast(D.NAME[e.k], KH[e.k], 3200); }); break; }
      case 'check': S.mid[id] = C.snap(w); SAVE.save(); break;   // 途中でやめても、ここから続けられる
      case 'bgm': if (!w.bossOn) SND.bgm(tune()); break; case 'bstun': UI.toast('いまが チャンス！', null, 1600); break;
      case 'over': deaths++; S.stat.dead++; SAVE.save(); UI.card('st', '', deaths % 4 === 0 && S.diff > 0 ? '難しさは、メニューで変えられるよ' : 'もう一度！', 1900); setTimeout(async () => { if (state === 'play') { $('iris').classList.remove('op'); await wait(620); $('iris').classList.add('op'); } }, 1050); break;
      case 'breset': $('card').hidden = true; SND.bgm(tune()); break;
      case 'boss': if (w.st.rush && w.st.rush.indexOf(e.k) > 0) { UI.card('bs', BOSS.INFO[e.k].title, D.NAME[e.k]); SND.se('boss'); } break;
      case 'bphase': UI.toast(D.CAP[e.k + '2'], null, 2600); slow = .5; break;
      case 'bdead': slow = 1.3; if (!(w.st.rush && w.st.rush.indexOf(w.boss.k) < w.st.rush.length - 1)) SND.bgm(null, 1.6); seen(w.boss.k); break;
      case 'goalopen': if (w.st.boss) { if (!w.st.rush) SND.se('win'); const k = w.st.rush ? 'win_SX' : 'win_' + w.st.boss; if (!S.talk[k]) { S.talk[k] = 1; story(k); } } break;
      case 'goal': state = 'clear'; SND.bgm(null, 1); clear(); break;
      case 'party': UI.toast(w.party.map(k => D.NAME[SAVE.formOf(k)]).join('・'), 'なかまが 入れかわった', 3000); break;
    }
  }
  const KH = { ayame: '糸の足場が ひろがる。しばらく 自由に登れるよ', kamado: '敵の弾を食べて、太陽にして打ち返す', wada: '波に乗って進む。触れた敵を はじき飛ばすよ', fubuki: 'まわりの敵が みんな こおる', kadomori: '陣のかわりに 突進する。ぶつかっても 平気', kagami: '反対がわで、同じ陣を 投げてくれる' };
  let line = Promise.resolve();   // 場面が重なったら、順番に出す
  function scene(fn) { cut++; settle = 1; release(); UI.hint(''); return line = line.then(async () => { try { await fn(); } catch (e) { console.error(e); } cut--; release(); }); }
  const story = (k, o) => scene(() => UI.say(D.SCENE[k], cmd(o)));
  const cmd = () => async (c, a, skip) => {
    if (c === 'change') { UI.magic = 1; if (skip) { VIEW.skin = 'mage'; return; } VIEW.zoom(2); VIEW.pose(24); await wait(550); SND.se('kasane'); VIEW.change(); await wait(1000); SND.se('join'); VIEW.pose('win'); await wait(1500); VIEW.pose(null); VIEW.zoom(1); await wait(350); return; }   // 現代の服から魔法使いの姿へ
    if (c === 'bgm') SND.bgm(a[0]); else if (c === 'thaw') { SND.se('burn'); VIEW.burst(w.P.x + 36, w.P.y - 20, 30, VIEW.COL.hino, 120, { g: -60 }); for (let i = 0; i <= 10; i++) { VIEW.thaw(i / 10); if (!skip) await wait(60); } VIEW.thaw(1); SND.se('freeze'); VIEW.flash(0xffffff, .5); if (!skip) await wait(300); }
    else if (c === 'slide') { if (!skip) { await UI.still(a[0], true); await wait(300); } } else if (c === 'slideoff') await UI.still(0, false); else if (c === 'navioff') { SND.se('warp', .8, .7); await UI.still(0, false); if (!skip) await wait(400); }
  };
  async function trig(e) {
    const S = SAVE.S, k = e.scene, first = k && !S.talk[k]; if (!k) return;
    if (k.startsWith('join_')) {
      const J = pend; pend = null; await scene(async () => { SND.bgm('mao_summon'); const n = w.st.deco.find(d => d.k === J.k); if (n) { VIEW.focus({ x: (n.x * 16 + w.P.x) / 2, y: n.y * 16 - 20 }); w.P.face = n.x * 16 > w.P.x ? 1 : -1; } await wait(350); if (D.SCENE[k]) await UI.say(D.SCENE[k], cmd()); VIEW.focus(null); VIEW.pend = null; VIEW.on(J); S.join[J.k] = 1; S.talk[k] = 1; seen(J.k); SAVE.save(); const f = SAVE.formOf(J.k); UI.toast(`${D.NAME[J.k]}が なかまに なった！`, f !== J.k ? `育てた ${D.NAME[f]}の姿で たたかってくれるよ` : null, 2600); VIEW.pal(J.k); VIEW.pose('pet'); await wait(1300); VIEW.pose('joy'); await wait(1100); VIEW.pal(null); VIEW.pose(null); SND.bgm(tune()); }); return;
    }
    if (k.startsWith('boss_')) {
      const B = w.boss; await scene(async () => { SND.bgm(null, .8); VIEW.focus({ x: B.x, y: Math.min(w.lock[3] - 40, B.y - 36) }); await wait(first ? 700 : 250); if (first) { await UI.say(D.SCENE[k], cmd()); S.talk[k] = 1; SAVE.save(); await UI.still(0, false); } VIEW.focus(null); }); SND.se('boss'); SND.bgm(w.boss.k === 'kao' || w.st.rush ? 'final' : 'mao_boss', .1); UI.card('bs', BOSS.INFO[B.k].title, D.NAME[B.k]); VIEW.quake(6); const T = D.BTIP[B.k]; if (T && w.party.includes(T[0])) tell('b_' + B.k, T[1]); return;
    }
    if (first && D.SCENE[k]) { S.talk[k] = 1; await story(k); }
  }

  // ---- ステージの開始と終わり ----
  const partyOpt = P => ({ party: P, know: UI.joined(), tier: Object.fromEntries(D.ORDER.map(f => [f, SAVE.tierOf(f)])) });
  async function enter(k) {   // 途中の記録があれば、最後にともした明かりから始める
    id = k; state = 'load'; await UI.iris(false); UI.load(true, [].concat(D.LOAD[Math.floor(Math.random() * D.LOAD.length)]).at(device === 'touch' ? -1 : 0)); SND.bgm(null, .4); await wait(30); const st = ST[k].build(), S = SAVE.S, p = SAVE.perks(); S.last = k; UI.preload(['face', 'face_m', 'navi', ...D.ORDER, ...D.ORDER.map(SAVE.formOf), ...(st.rush || [st.boss]).map(b => 'b_' + b)]); await VIEW.load(st);
    const seenJoin = Object.keys(S.join); w = C.createWorld(st, { ...partyOpt(UI.party(k)), diff: S.diff, maxHp: (S.diff < 1 ? 8 : 5) + p.hp, bond: 0, bondRate: p.bond, ringMax: p.ring, gapMul: p.gap, seenJoin, seed: 1 + Math.floor(Math.random() * 1e6), ...(GAME.hook ? GAME.hook(k) : null) }); w.chest = S.chest[k] || 0; const mid = S.mid[k]; if (mid && !C.restore(w, mid)) delete S.mid[k];
    VIEW.pend = null; pend = null; VIEW.build(w); VIEW.pose(null); VIEW.got = S.shard[k] || 0; VIEW.skin = k === 'S1' && !S.join.hino ? 'me' : 'mage'; UI.magic = 0; UI.reset(); tip = null; tipQ = []; UI.hud(w, true); $('hud').hidden = false; document.body.classList.add('play'); deaths = 0; acc = 0; slow = 0; VIEW.stop = 0; paused = false; cut = 0; release(); await wait(60);
    UI.load(false); state = 'play'; GAME.w = w; cut++; SND.bgm(tune()); UI.card('st', k === 'S1' ? 'マギモンネットワーク' : `${UI.no(k)}　${D.AREA[st.area].n}`, st.name); await UI.iris(true); cut--; const s = 'pre_' + k; if (D.SCENE[s] && !S.talk[s]) { S.talk[s] = 1; await wait(900); if (state === 'play') await story(s); }
    return new Promise(r => { leave = r; });
  }
  function out() { document.body.classList.remove('play'); $('hud').hidden = true; UI.hint(''); state = 'idle'; w = GAME.w = null; VIEW.clear(); }
  async function clear() {
    const S = SAVE.S, st = w.st, was = !!S.clear[id], n0 = SAVE.S.perk || 0; delete S.mid[id]; S.clear[id] = Math.max(S.clear[id] || 0, S.diff + 1); const t = w.playT, rec = !S.best[id] || t < S.best[id]; if (rec) S.best[id] = +t.toFixed(2); if (!(w.stats.hurt + w.stats.fall)) S.medal[id] = (S.medal[id] || 0) | 4; const n = SAVE.shards(), perk = D.PERK.filter(p => n >= p[0] && p[0] > n0); S.perk = n;
    const gift = []; if (ST[id].drop && !S.item[ST[id].drop]) { S.item[ST[id].drop] = 1; gift.push([ST[id].drop, D.NAME[st.boss] === undefined ? 'ごほうび' : D.NAME[st.rush ? 'navi' : st.boss] + 'から もらった']); } let evo = null; if (id === 'S6' && !S.forms.hmori) { S.forms.hmori = 1; S.form.tate = 'hmori'; evo = ['tate', 'hmori']; } if (id === 'SX' && !S.forms.kuda) { S.forms.kuda = 1; S.form.tate = 'kuda'; evo = ['hmori', 'kuda']; } SAVE.save(); checkZk();
    while (cut) await wait(60); await wait(1700); if (st.boss) { VIEW.shock(w.goal[0] * 16, w.goal[1] * 16, 400, 0xffe08a, 1.4, 8); VIEW.flash(0xffffff, .9); SND.se('gate'); await wait(900); } $('hud').hidden = true; SND.se('win'); const v = await UI.result(w, { rec: rec && was, perk, next: id === 'S7' && !S.end ? 'つづく' : 'マップへ' }); for (const [k, m] of gift) await UI.itemPop(k, m); if (evo) { SND.se('phase'); await UI.pop([UI.h('p', 'gd', 'おや、タテノコの ようすが……'), UI.monEl(evo[1], 100, { an: 1, max: 2.5 }), UI.h('h2', '', `${D.NAME[evo[1]]}に 進化した！`), UI.h('p', 'sub', '盾が大きくなった。「すがた」で もとの姿にも 戻れるよ')]); }
    if (leave) { const f = leave; leave = null; f(v === 'again' ? 'again' : 'clear'); }
  }
  async function pause() {
    if (state !== 'play' || paused || cut || w.over || w.done) return; paused = true; release(); SND.se('sel'); SND.duck(.4); UI.hint(''); const v = await UI.pause(w); paused = false; SND.duck(1); release(); SAVE.save();
    if (v === 'retry') { C.retry(w); for (const e of w.ev.splice(0)) if (e.type !== 'end') on(e); VIEW.snap(); } else if (v === 'map' && leave) { const f = leave; leave = null; state = 'idle'; f('quit'); }
  }

  // ---- 全体の流れ ----
  async function play(k) {
    for (;;) { const v = await enter(k); const S = SAVE.S; if (v === 'again') continue; await UI.iris(false); out(); if (v !== 'clear') return; await after(k); return; }
  }
  async function after(k) {
    const S = SAVE.S, run = async s => { if (S.talk[s]) return; S.talk[s] = 1; SAVE.save(); $('iris').classList.add('op'); document.body.classList.add('dark'); await UI.still('scene4', true); SND.bgm('event'); await UI.say(D.SCENE[s], cmd()); await UI.iris(false); await UI.still(0, false); };
    if (k === 'S2') await run('after_1'); if (['S3', 'S4', 'S5'].every(q => S.clear[q])) await run('after_4'); if (k === 'S6') await run('after_5');
    if (k === 'S7' && !S.end) { SND.bgm('ending'); await UI.iris(true); const e1 = await UI.slides(D.ENDING); S.end = 1; SAVE.save(); const e2 = await UI.credits(); e1(); await UI.iris(false); e2(); await UI.iris(true); SND.bgm('theme'); await UI.pop([UI.h('h2', '', 'おめでとう！'), UI.h('p', '', `かかった時間　${UI.tm(S.time)}`), UI.h('p', '', `投げた陣　${S.stat.cast}回　／　カサネ　${S.stat.kas}回`), UI.h('p', 'gd', 'マップに 新しいステージ「ゆめの連戦」が あらわれた')]); await UI.iris(false); }
  }
  async function main() {
    UI.load(true); await new Promise(r => { if (VIEW.ready) r(); else VIEW.onReady = r; }); if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, wait(2500)]); UI.load(false);
    for (;;) {
      SND.bgm('theme'); UI.iris(true); const v = await UI.title(); if (v === 're') continue; if (v === 'new') { const g = SAVE.gearLocal(), d = await UI.diff(); SAVE.reset(d); if (g && await UI.pop([UI.h('p', '', 'この端末に、マギモンギアの記録が あるみたい。\n育てたマギモンを つれていく？')], [['いまは しない', 0], ['つれていく', 1, 'go first']])) { const r = SAVE.gear(g); if (r) await UI.gearPop(r); }
        await UI.iris(false); SND.bgm('event'); UI.iris(true); const off = await UI.slides(D.OPENING); await UI.iris(false); off(); await play('S1'); } else await UI.iris(false);
      if (!SAVE.S.clear.S1) { if (v === 'cont') await play('S1'); if (!SAVE.S.clear.S1) continue; }
      for (;;) { SND.bgm('map'); const S = SAVE.S; let sel = S.last; if (S.clear[sel]) { const L = SO.filter(k => UI.unlocked(k) && !S.clear[k]), i = SO.indexOf(sel); sel = L.find(k => S.mid[k]) || L.find(k => SO.indexOf(k) > i) || L[0] || sel; } UI.iris(true); const m = UI.map(sel);
        if (S.moved) { S.moved = 0; SAVE.save(); await wait(500); await UI.pop([UI.h('h2', '', 'ステージが 7つに まとまったよ'), UI.h('p', '', 'どのステージにも ボスがいて、道のりは 長くなった。\n途中でやめても、最後にともした明かりから 続けられるよ。'), UI.h('p', 'sub', 'クリアしたところ、なかま、たからもの、ずかんは、そのまま 引き継いでいるよ')]); } const r = await m; if (r[0] === 'title') { await UI.iris(false); break; } await play(r[1]); }
    }
  }
  const fit = () => { const d = devicePixelRatio || 1, W = Math.round(innerWidth * d), H = Math.round(innerHeight * d), z = Math.max(1, Math.floor(Math.min(W / 420, H / 228))); return { w: C.clamp(Math.ceil(W / z), 420, 640), h: C.clamp(Math.ceil(H / z), 228, 320), z: z / d }; };
  function resize() { UI.fit(); const mp = document.querySelector('.map'); if (mp && mp._pan) mp._pan(); const s = fit(), g = VIEW.game; if (!g || !g.isBooted) return; VIEW.fit(s); }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); if (Object.keys(SAVE.S.join).length) SAVE.save(); if (state === 'play') pause(); } }); addEventListener('pagehide', () => { if (Object.keys(SAVE.S.join).length) SAVE.save(); });
  window.GAME = { frame, w: null, replay: null, speed: 1, hook: null, pick: i => { q.sel = i; }, setDiff: v => { if (w) w.diff = v; }, setParty: P => { if (!w) return; const c = w.party[w.cur]; w.party = P.slice(); w.cur = Math.max(0, P.indexOf(c)); UI.hud(w, true); }, get state() { return state; }, get cut() { return cut; }, get paused() { return paused; }, keys, on };
  document.body.dataset.dev = device; SND.vol(SAVE.opt.bgm, SAVE.opt.se); if (matchMedia('(prefers-reduced-motion: reduce)').matches && SAVE.opt.shake === true && !localStorageHas()) SAVE.opt.shake = false; function localStorageHas() { try { return !!localStorage.getItem('magimon-adv7-save-opt') || localStorage.getItem('magimon-adv-save-opt'); } catch (e) { return false; } }
  VIEW.boot('game', fit()); main();
})();
