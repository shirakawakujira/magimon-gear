// 画面の部品: HUD、会話、タイトル、マップ、メニュー (DOM)
(function () {
  const D = window.DATA, M = window.META, $ = id => document.getElementById(id), ST = window.STAGES, SO = window.STAGE_ORDER, se = (...a) => SND.se(...a), wait = ms => new Promise(r => setTimeout(r, ms));
  let U = 2; const h = (t, c, ...k) => { const [tag, id] = t.split('#'), e = document.createElement(tag || 'div'); if (id) e.id = id; if (c) e.className = c; e.append(...k.flat().filter(q => q != null && q !== false)); return e; };
  const btn = (txt, fn, c = '') => { const b = h('button', 'bt ' + c, txt); b.type = 'button'; b.addEventListener('click', () => fn(b)); return b; };
  function fit() { const d = devicePixelRatio || 1, W = innerWidth, H = innerHeight; U = Math.max(1, Math.floor(Math.min(W / 640, H / 350) * d * 2) / 2 / d); if (Math.min(W / 640, H / 350) < 1) U = Math.max(.6, Math.min(W / 640, H / 350)); document.documentElement.style.setProperty('--u', U + 'px'); }

  // ドット絵を1コマ切り出す。z は拡大率
  function spr(k, f = 0, z = 1, o = {}) { const s = M.sheet[k] || o.size || [32, 32, 1], e = h('i', 'sp'); const set = n => { e.style.backgroundPosition = `calc(var(--u)*${-n * s[0] * z}) 0`; }; e.style.cssText = `width:calc(var(--u)*${s[0] * z});height:calc(var(--u)*${s[1] * z});background-image:url(assets/${k}.png);background-size:calc(var(--u)*${s[0] * z * s[2]}) calc(var(--u)*${s[1] * z})`; set(f); e.set = set; if (o.flip) e.style.transform = 'scaleX(-1)'; if (o.an) { e.dataset.an = 1; e._f = 0; anim.add(e); } return e; }
  const anim = new Set(); setInterval(() => { for (const e of anim) { if (!e.isConnected) { if (e._w) anim.delete(e); continue; } e._w = 1; e._f ^= 1; e.set(e._f); } }, 460);
  const item = (k, z = 3) => spr('items', M.items.indexOf(k), z);
  // マギモン1体 (帽子つき)。マスに収まるように拡大率を決める
  function monEl(form, box = 48, o = {}) {
    const s = M.sheet[form], z = Math.max(.5, Math.min(o.max || 3, Math.floor(box / Math.max(s[0], s[1]) * 2) / 2)), e = h('div'), sp = spr(form, o.f || 0, z, o); e.style.cssText = `position:relative;width:calc(var(--u)*${s[0] * z});height:calc(var(--u)*${s[1] * z});flex:none`; e.append(sp); const fam = D.formFam[form], hat = o.hat !== undefined ? o.hat : fam && SAVE.S.hat[fam];
    if (hat && D.HEAD[form]) { const a = D.HEAD[form], q = item(hat, form === 'tekeko' || form === 'hime' ? z * 2 : z), k = form === 'tekeko' || form === 'hime' ? 2 : 1; q.style.position = 'absolute'; q.style.left = `calc(var(--u)*${(a[0] - 7 * k) * z})`; q.style.top = `calc(var(--u)*${(a[1] - 8 * k - (hat === 'h_halo' || hat === 'h_orbit' ? 4 : 0)) * z})`; e.append(q); } return e;
  }
  const bigK = k => 'b_' + k, foeK = k => 'e_' + k;
  function zkEl(k, box) {   // 図鑑の絵
    if (D.formFam[k] || k === 'navi') { const s = M.sheet[k], z = Math.max(.5, Math.min(3, Math.floor(box / Math.max(s[0], s[1]) * 2) / 2)); return spr(k, 0, z, { an: box > 60 }); }
    const n = M.sheet['k_' + k] ? 'k_' + k : M.sheet[foeK(k)] ? foeK(k) : k === 'kagami' ? 'mage2' : k === 'kado' ? 'kado' : bigK(k), s = M.sheet[n]; let z = box / Math.max(s[0], s[1]); z = z >= 1 ? Math.min(3, Math.floor(z * 2) / 2) : z; return spr(n, 0, z, { an: box > 60 });
  }

  // ---- 重ね順と、キーでの選択 ----
  const stack = [];
  const top = () => { if (!$('pop').hidden) return $('pop'); return stack[stack.length - 1] || null; };
  const foc = e => [...e.querySelectorAll('.bt,.nd,.cell,.tab')].filter(b => !b.disabled && b.offsetParent !== null);
  function show(e, o = {}) { stack.push(e); e._back = o.back; $('ui').append(e); const f = o.focus || foc(e)[0]; if (f) f.focus({ preventScroll: true }); return e; }
  function hide(e) { const i = stack.indexOf(e); if (i >= 0) stack.splice(i, 1); e.remove(); const t = top(); if (t) { const f = t._last && t._last.isConnected ? t._last : foc(t)[0]; if (f) f.focus({ preventScroll: true }); } }
  document.addEventListener('focusin', e => { const t = top(); if (t && t.contains(e.target)) t._last = e.target; });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.bt,.cell,.tab'); if (b) se(b.classList.contains('bk') ? 'back' : 'ok', .6); }, true);
  function key(k) {
    const t = top(); if (!t) return false; if (t._key && t._key(k)) return true;
    if (k === 'back') { if (t._back) { se('back', .6); t._back(); } return true; }
    const L = foc(t); if (!L.length) return true; let c = document.activeElement; if (!L.includes(c)) c = null; if (!c) { (t._last && L.includes(t._last) ? t._last : L[0]).focus(); return true; }
    if (k === 'ok') { if (c.classList.contains('nd')) se('ok', .6); c.click(); return true; }
    const r = c.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9; const [dx, dy] = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[k];
    for (const b of L) { if (b === c) continue; const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, p = x * dx + y * dy, s = dx ? Math.max(0, Math.abs(y) - (q.height + r.height) / 2.4) : Math.max(0, Math.abs(x) - (q.width + r.width) / 2.4), off = Math.abs(x * dy + y * dx); if (p < 3) continue; const d = p + s * 4 + off * (t.classList.contains('map') ? 1.6 : .4); if (d < bd) { bd = d; best = b; } }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); se('sel', .5); } return true;
  }

  // ---- HUD ----
  let hv = {};
  function hud(w, force) {
    if (!w) return; const hp = w.hp, S = SAVE.S; if (force || hv.hp !== hp || hv.mh !== w.maxHp) { const el = $('hearts'); el.replaceChildren(...Array.from({ length: w.maxHp }, (_, i) => spr('heart', i < hp ? 0 : 1, 2))); el.setAttribute('aria-label', `体力 ${hp}／${w.maxHp}`); if (hv.hp > hp) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } hv.hp = hp; hv.mh = w.maxHp; }
    const pk = w.party.join() + JSON.stringify(S.form) + JSON.stringify(S.hat); if (force || hv.pk !== pk) { hv.pk = pk; $('slots').replaceChildren(...w.party.map((k, i) => { const b = h('button', '', monEl(SAVE.formOf(k), 30, { max: 1 }), h('small', '', String(i + 1))); b.setAttribute('aria-label', D.NAME[SAVE.formOf(k)] + 'に切り替え'); b.addEventListener('pointerdown', e => { e.preventDefault(); GAME.pick(i); }); return b; })); hv.cur = -1; }
    if (hv.cur !== w.cur) { hv.cur = w.cur; [...$('slots').children].forEach((b, i) => b.classList.toggle('sel', i === w.cur)); }
    const K = w.kas, bd = K ? 1 - K.t / K.life : w.bond / 100, bk = Math.round(bd * 100) + (K ? 'k' : ''); if (hv.bk !== bk) { hv.bk = bk; const b = $('bond'); b.firstElementChild.style.transform = `scaleX(${Math.max(0, bd)})`; b.classList.toggle('full', bd >= 1 || !!K); b.lastElementChild.textContent = K ? D.NAME[K.k] : bd >= 1 ? (CORE.KASANE.some(q => w.party.includes(q.a) && w.party.includes(q.b)) ? 'カサネできる' : 'きずな いっぱい') : 'きずな'; }
    const n = SAVE.bits(S.shard[w.st.id] || 0), sh = n + '/' + w.st.shards.length; if (hv.sh !== sh) { hv.sh = sh; $('shn').textContent = `${n}／${w.st.shards.length}`; $('shc').hidden = !w.st.shards.length; }
    const B = w.boss, bb = $('bossbar'); if (B && w.bossOn && B.s !== 'intro' && !B.dead) { const v = Math.max(0, B.hp / B.mh).toFixed(3); if (hv.bv !== v || bb.hidden || hv.bn !== B.k) { hv.bv = v; hv.bn = B.k; bb.hidden = false; bb.querySelector('b').textContent = D.NAME[B.k]; bb.querySelector('u').style.transform = bb.querySelector('i').style.transform = `scaleX(${v})`; bb.classList.toggle('p2', B.ph > 1); } } else if (!bb.hidden) bb.hidden = true;
  }
  let hh = ''; function hint(t) { const e = $('hint'); if (t === hh) return; hh = t; e.classList.remove('on'); if (!t) return; e.replaceChildren(...(t.match(/[^。]+。?/g) || []).map(q => h('span', '', ...q.split(/(\[[^\]]+\])/).map(p => p[0] === '[' ? h('b', '', p.slice(1, -1)) : p)))); void e.offsetWidth; e.classList.add('on'); }
  let tt; function toast(a, b, ms = 2000) { const e = $('toast'); e.className = 'ot on'; e.replaceChildren(a, ...(b ? [h('small', '', b)] : [])); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }
  let ct; function card(kind, a, n, ms = 2600) { const e = $('card'); e.hidden = true; e.className = kind + ' ot'; e.replaceChildren(h('div', 'a', a), h('div', 'n', n), h('div', 'l')); void e.offsetWidth; e.hidden = false; clearTimeout(ct); ct = setTimeout(() => { e.hidden = true; }, ms); }
  function kcut(k) { const e = $('kcut'), c = VIEW.KCOL[k].map(q => '#' + q[1].toString(16).padStart(6, '0')); e.style.setProperty('--k1', c[0]); e.style.setProperty('--k2', c[1]); const s = k === 'kagami' ? spr('face', 5, 2) : spr('k_' + k, 2, 2.5); e.replaceChildren(h('div', 'band'), s, h('div', 't ot', h('small', '', 'カサネ'), D.NAME[k])); e.hidden = false; return wait(950).then(() => { e.hidden = true; }); }
  const iris = async op => { $('iris').classList.toggle('op', op); await wait(470); };
  const pre = {}, preload = L => { for (const k of L) if (M.sheet[k] && !pre[k]) { pre[k] = new Image(); pre[k].src = `assets/${k}.png`; } };   // 顔やアイコンが遅れて出ないように、先に読む
  function load(on, tip) { $('load').classList.toggle('on', !!on); if (on) { $('ltxt').textContent = '読みこみ中'; $('ltip').textContent = tip || ''; } }

  // ---- 会話 ----
  const EX = { mag: { joy: 3, open: 4, sad: 5, blink: 2 }, navi: { joy: 5, smile: 5, blink: 2, red: 6, open: 3 }, me: { joy: 1, firm: 2, wow: 3, sad: 4, mirror: 5 } }; let dl = null;
  function face(who, ex) { const f = $('dface'); let big = false; if (who === 'me') f.replaceChildren(spr('face', EX.me[ex] || 0, 1.2)); else if (who === 'navi') f.replaceChildren(spr('navi', EX.navi[ex] || 0, 2)); else if (M.sheet[bigK(who)] && !D.formFam[who]) { big = true; const s = spr(bigK(who), ex === 'open' ? 4 : 0, 1); if (who === 'tob') s.style.marginTop = 'calc(var(--u)*-38)'; f.replaceChildren(s); } else { const s = M.sheet[who], z = s[0] > 48 || s[1] > 48 ? 1.5 : 2; f.replaceChildren(spr(who, EX.mag[ex] || 0, z, { flip: who === 'kado' })); } $('dlg').classList.toggle('big', big); }
  function type(p, txt, sp, blip) {   // 1文字ずつ出す
    const a = [...txt], sh = h('span'); p.replaceChildren('', sh); const tn = p.firstChild; sh.textContent = txt; let i = 0, tm = 0, done = false, ok; const pr = new Promise(r => { ok = r; }); const fin = () => { if (done) return; done = true; clearInterval(tm); tn.data = txt; sh.textContent = ''; ok(); };
    tm = setInterval(() => { i++; if (i >= a.length) return fin(); tn.data = a.slice(0, i).join(''); sh.textContent = a.slice(i).join(''); if (blip && i % 3 === 1 && !/[\s。、…！？（）]/.test(a[i])) se(blip, .3, .96 + Math.random() * .08, .05); }, sp); return { fin, pr, get done() { return done; } };
  }
  async function say(lines, cmd) {
    const el = $('dlg'); document.body.classList.add('cut'); el.hidden = true; dl = { skip: false }; const my = dl; stack.push(el); el._key = k => { if (k === 'ok' || k === 'back') my.next && my.next(); if (k === 'menu') { my.skip = true; my.next && my.next(1); } return true; };
    for (const ln of lines) {
      if (ln[0] === '@') { const [c, ...a] = ln.slice(1).split(' '); if (cmd) { el.hidden = true; await cmd(c, a, my.skip); } continue; } if (my.skip) continue;
      const i = ln.indexOf('|'), [who, ex] = ln.slice(0, i).split('.'), txt = ln.slice(i + 1), solo = who === 'me' && txt[0] === '（'; el.hidden = false; el.classList.remove('w'); face(who, ex); $('dname').textContent = who === 'me' ? '' : D.NAME[who]; const T = type($('dtext'), txt, 26 / SAVE.opt.spd, who === 'me' ? null : who === 'navi' || who === 'kao' ? 'talkn' : D.formFam[who] ? 'talkm' : 'talk');
      await new Promise(r => { my.next = all => { if (!T.done) { T.fin(); if (!all) return; } my.next = null; r(); }; T.pr.then(() => el.classList.add('w')); }); if (!my.skip) se('page', .35);
    }
    const k = stack.indexOf(el); if (k >= 0) stack.splice(k, 1); el.hidden = true; dl = null; document.body.classList.remove('cut');
  }
  $('dlg').addEventListener('click', e => { if (e.target.closest('#dskip')) { if (dl) { dl.skip = true; dl.next && dl.next(1); } return; } if (dl && dl.next) dl.next(); });
  async function slides(list) {
    const img = h('img'), p = h('p'), im = h('div', 'im', img), sk = btn('スキップ', () => { skip = true; nx && nx(1); }, 'skip'), e = h('div', 'scr slides d', im, p, sk); let nx = null, skip = false, cur = ''; img.alt = ''; $('ui').append(e); stack.push(e); e._key = k => { if (k === 'ok') nx && nx(); if (k === 'menu' || k === 'back') { skip = true; nx && nx(1); } return true; }; e.addEventListener('click', q => { if (!q.target.closest('.skip')) nx && nx(); });
    for (const [s, txt] of list) { if (skip) break; if (s !== cur) { cur = s; e.classList.add('d'); p.replaceChildren(); await wait(420); img.src = `assets/${s}.png`; await (img.decode ? img.decode().catch(() => {}) : 0); img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; e.classList.remove('d'); await wait(300); } const T = type(p, txt, 34 / SAVE.opt.spd, null); await new Promise(r => { nx = all => { if (!T.done) { T.fin(); if (!all) return; } nx = null; r(); }; }); if (!skip) se('page', .35); }
    const i = stack.indexOf(e); if (i >= 0) stack.splice(i, 1); return () => e.remove();
  }
  async function still(s, on) { if (!on) { const o = $('ui').querySelector('.still'); if (o) o.remove(); return; } still(0, 0); const e = h('div', 'scr slides still', h('div', 'im', Object.assign(h('img'), { src: `assets/${s}.png`, alt: '' })), h('p')); $('ui').append(e); await wait(500); }
  async function credits() {
    const box = h('div', 'in', ...D.CREDIT.map(([a, b, k]) => h('div', '', a && !b ? h('h2', '', a) : a ? h('small', '', a) : '', k ? h('div', 'row', monBox(k), b) : b ? h('div', '', b) : '', !a && !b ? h('br') : ''))), e = h('div', 'scr credit', box); $('ui').append(e); stack.push(e); let y = 0, sp = 1, stop = false, last = performance.now(); e._key = k => { if (k === 'ok') sp = sp > 1 ? 1 : 4; if (k === 'back' || k === 'menu') stop = true; return true; }; e.addEventListener('click', () => { sp = sp > 1 ? 1 : 4; });
    await new Promise(r => { const f = n => { const dt = Math.min(.05, (n - last) / 1000); last = n; y += dt * 26 * U * sp; box.style.transform = `translateY(${-y}px)`; if (stop || y > box.scrollHeight - innerHeight * .55) return r(); requestAnimationFrame(f); }; requestAnimationFrame(f); }); if (!stop) await wait(3500); stack.splice(stack.indexOf(e), 1); return () => e.remove();
  }
  const monBox = k => k === 'navi' ? spr('navi', 0, 1.5, { an: 1 }) : monEl(k, 56, { an: 1, max: 1.5, hat: null });

  // ---- 小さなお知らせ (OKで閉じる) ----
  function pop(kids, btns) { return new Promise(r => { const p = $('pop'), box = h('div', 'pn', kids), done = v => { p.hidden = true; p._key = null; const t = top(); if (t) { const f = t._last && t._last.isConnected ? t._last : foc(t)[0]; f && f.focus({ preventScroll: true }); } r(v); }; box.append(h('div', 'row', ...(btns || [['OK', 1, 'go']]).map(([t, v, c]) => btn(t, () => done(v), c || '')))); p.replaceChildren(box); p.hidden = false; p._back = () => done(btns ? (btns.find(q => !q[1]) || btns[btns.length - 1])[1] : 1); const b = box.querySelector('.bt.first') || box.querySelector('.bt'); b.focus({ preventScroll: true }); }); }
  const itemPop = (k, head) => { se('chest', .8); return pop([h('p', 'gd', head || 'たからばこを 見つけた！'), item(k, 5), h('h2', '', D.ITEM[k][0]), h('p', 'sub', D.ITEM[k][1]), k[0] === 'h' ? h('p', 'sub', 'メニューの「なかま」で、マギモンにつけられるよ') : null]); };

  // ---- 進み具合 ----
  const clr = id => SAVE.S.clear[id] || 0, unlocked = id => { const i = SO.indexOf(id); if (id === '0-1') return true; if (id === 'X-1') return !!SAVE.S.end; const A = ST[id].area, f = SO.filter(k => ST[k].area === A && k !== 'X-1'), n = f.indexOf(id); if (n > 0) return !!clr(f[n - 1]); if (A === 1) return !!clr('0-1'); if (A <= 4) return !!clr('1-B'); if (A === 5) return ['2-B', '3-B', '4-B'].every(clr); return i > 0 && !!clr('5-B'); };
  const joined = () => D.ORDER.filter(k => SAVE.S.join[k]);
  function party(id) { const m = ST[id], J = joined(), need = m.need.filter(k => J.includes(k)); if (id === '0-1' && !SAVE.S.clear['0-1']) return []; const mine = (SAVE.S.party[id] || []).filter(k => J.includes(k)), out = mine.length ? mine.slice() : []; for (const k of need) if (!out.includes(k)) { if (out.length >= 4) { const j = out.findIndex(q => !need.includes(q)); out.splice(j, 1); } out.push(k); } if (!mine.length) { if (m.joins && J.includes(m.joins) && !out.includes(m.joins) && out.length < 4) out.push(m.joins); for (const k of SAVE.S.fav.concat(J)) if (out.length < 4 && J.includes(k) && !out.includes(k) && !(m.joins && !J.includes(m.joins))) out.push(k); } return out.slice(0, 4); }

  // ---- タイトル ----
  function title() {
    return new Promise(r => { const has = SAVE.has() && Object.keys(SAVE.S.join).length > 0, e = h('div', 'scr title'), go = v => { hide(e); r(v); };
      const mn = h('div', 'mn', has ? btn('つづきから', () => go('cont'), 'go') : btn('はじめから', () => go('new'), 'go'), has ? btn('はじめから', async () => { if (await pop([h('p', '', 'いまの記録は 消えてしまうよ。\nはじめから 始める？')], [['やめる', 0], ['始める', 1, 'go']])) go('new'); }) : btn('引き継ぎ', () => menu('data')), has ? btn('引き継ぎ', () => menu('data')) : btn('せってい', () => menu('set')), has ? btn('せってい', () => menu('set')) : null, btn('全画面', full)); if (!document.fullscreenEnabled) mn.lastChild.remove();
      e.append(h('div', 'logo'), mn, h('p', 'cr', '音楽：魔王魂 ほか ／ 効果音：Lumina SFX')); e._home = () => go('re'); show(e); });
  }
  const full = () => { const d = document; d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(() => toast('この画面では 全画面にできないみたい')); };
  function diff() { return new Promise(r => { const e = h('div', 'scr tbg'), go = v => { hide(e); r(v); }; e.append(h('div', 'pn col', h('h2', '', '難しさを えらぼう'), ...[[0, 'やさしい', '体力が多くて、落ちても体力がへらない'], [1, 'ふつう', 'はじめての人に おすすめ'], [2, 'むずかしい', '敵が速くて、ボスが強い']].map(([v, a, b]) => h('div', 'row', btn(a, () => go(v), v === 1 ? 'go' : ''), h('span', 'sub', b))), h('p', 'sub', 'あとから せっていで いつでも変えられるよ'))); [...e.querySelectorAll('.bt')].forEach(b => { b.style.width = 'calc(var(--u)*110)'; }); show(e, { focus: e.querySelectorAll('.bt')[1], back: () => go(1) }); }); }

  // ---- マップ ----
  const NP = { '0-1': [40, 224], '1-1': [82, 240], '1-2': [122, 226], '1-3': [160, 242], '1-B': [196, 218], '2-1': [486, 228], '2-2': [530, 248], '2-3': [584, 246], '2-B': [640, 220], '3-1': [256, 262], '3-2': [298, 288], '3-3': [350, 292], '3-B': [400, 268], '4-1': [72, 98], '4-2': [112, 126], '4-3': [174, 128], '4-B': [220, 100], '5-1': [490, 82], '5-2': [530, 110], '5-3': [598, 112], '5-B': [642, 88], '6-1': [316, 146], '6-2': [346, 172], '6-B': [380, 172], 'X-1': [410, 146] };
  function map(sel) {
    return new Promise(r => {
      const S = SAVE.S, wd = h('div', 'wd', Object.assign(h('img'), { src: 'assets/worldmap.png', alt: '' })), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 720 340'); wd.append(svg); const line = (a, b, on) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); [['x1', a[0]], ['y1', a[1]], ['x2', b[0]], ['y2', b[1]], ['stroke', on ? '#fff0a0' : '#a890d8'], ['stroke-width', 2], ['stroke-dasharray', '3 4'], ['opacity', on ? 1 : .5]].forEach(q => l.setAttribute(...q)); svg.append(l); };
      const open = SO.filter(unlocked); for (let i = 1; i < SO.length; i++) { const a = SO[i - 1], b = SO[i]; if (ST[a].area === ST[b].area && open.includes(b) || b === '1-1' && open.includes(b)) line(NP[a], NP[b], clr(b)); } for (const b of ['2-1', '3-1', '4-1']) if (open.includes(b)) line(NP['1-B'], NP[b], clr(b)); if (open.includes('5-1')) line(NP['4-B'], NP['5-1'], clr('5-1')); if (open.includes('6-1')) line(NP['5-B'], NP['6-1'], clr('6-1'));
      [[2, 560, 215], [3, 332, 275], [4, 150, 90], [5, 566, 80], [6, 362, 140]].forEach(([a, x, y]) => { if (!open.some(k => ST[k].area === a)) { const f = h('div', 'fogi'); f.style.left = x / 7.2 + '%'; f.style.top = y / 3.4 + '%'; wd.append(f); } });
      const mk = h('div', 'mk', spr('mage', 0, 1.2, { an: 1 })), nm = h('h2'), inf = h('div', 'sub'), md = h('div', 'md'), pt = h('div', 'pt'); let cur = null; const N = {}, go = v => { hide(e); r(v); };
      const pan = () => { const [x, y] = NP[cur], a = wd.offsetWidth, b = wd.offsetHeight, ph = bp.offsetHeight + 12 * U, W = innerWidth, H = innerHeight, tx = Math.min(0, Math.max(W - a, W / 2 - x / 720 * a)), ty = Math.min(0, Math.max(H - ph - b, (H - ph) / 2 + 14 * U - y / 340 * b)); wd.style.transform = `translate(${Math.round(tx)}px,${Math.round(ty)}px)`; };
      const pick = id => { cur = id; const m = ST[id], [x, y] = NP[id]; mk.style.left = x / 7.2 + '%'; mk.style.top = y / 3.4 + '%'; for (const k in N) N[k].classList.toggle('sel', k === id); nm.replaceChildren(h('small', '', id === 'X-1' ? 'おまけ' : id), m.name); const st = m.build(), n = SAVE.bits(S.shard[id] || 0), b = S.best[id], ch = st.dev.some(d => d.k === 'chest'); inf.textContent = `${D.AREA[m.area].n}${b ? '　最速 ' + tm(b) : ''}`; md.replaceChildren(h('span', clr(id) ? 'y' : '', clr(id) ? '★クリア' : '☆まだ'), ...(st.shards.length ? [h('span', n === st.shards.length ? 'y' : '', `かけら ${n}／${st.shards.length}`)] : []), ...(ch ? [h('span', S.chest[id] ? 'y' : '', S.chest[id] ? '宝箱 あけた' : '宝箱 まだ')] : []), ...(clr(id) ? [h('span', (S.medal[id] || 0) & 4 ? 'y' : '', '無傷')] : [])); pt.replaceChildren(...party(id).map(k => h('span', '', monEl(SAVE.formOf(k), 28, { max: 1 })))); if (e && e.isConnected) pan(); };
      for (const id of open) { const b = h('button', `nd${clr(id) ? ' c' : ' nw'}${/B$/.test(id) || id === 'X-1' ? ' b' : ''}`, h('i')); b.type = 'button'; b.setAttribute('aria-label', id + ' ' + ST[id].name); b.style.left = NP[id][0] / 7.2 + '%'; b.style.top = NP[id][1] / 3.4 + '%'; b.addEventListener('focus', () => { if (cur !== id) { pick(id); se('sel', .5); } }); let pd = 0; b.addEventListener('pointerdown', () => { pd = cur === id ? 1 : 0; }); b.addEventListener('click', q => { if (q.detail === 0 || pd) { se('ok', .6); go(['go', id]); } }); N[id] = b; wd.append(b); }
      const P = SAVE.perks(), n = SAVE.shards(), nx = D.PERK.find(p => p[0] > n), tp = h('div', 'tp', h('div', 'pn', h('div', 'row', h('span', 'gd', '異界マップ'), h('span', '', `ほしのかけら ${n}`), nx ? h('span', 'sub', `あと ${nx[0] - n} こで ごほうび`) : h('span', 'sub', 'ぜんぶ集めた！'))), h('div', 'row', btn('メニュー', () => menu('mon')), btn('タイトルへ', () => go(['title']), 'bk')));
      const bp = h('div', 'pn bp', h('div', '', nm, inf, md), h('div', 'col', pt, btn('入れかえ', async () => { await partyEdit(cur); pick(cur); })), btn('出発', () => go(['go', cur]), 'go')), e = h('div', 'scr map', wd, tp, bp); wd.append(mk); const s0 = open.includes(sel) ? sel : open[open.length - 1]; pick(s0); wd.style.transition = 'none'; e._home = () => go(['title']); show(e, { focus: N[s0], back: () => menu('mon') }); pan(); void wd.offsetWidth; wd.style.transition = ''; e._sync = () => { pick(cur); pan(); }; e._pan = pan;
    });
  }
  const tm = s => `${Math.floor(s / 60)}分${String(Math.floor(s % 60)).padStart(2, '0')}秒`;

  // ---- つれていく4体 ----
  function partyEdit(id, w) {
    return new Promise(r => {
      const need = ST[id].need.filter(k => SAVE.S.join[k]); let P = w ? w.party.slice() : party(id); const lock = w && w.st.id === '6-2' ? P.slice() : need, e = h('div', 'scr dim'), sl = h('div', 'row'), g = h('div', 'grid sc'), msg = h('p', 'sub', '色のついた マギモンが、いっしょに行くよ（4体まで）'); g.style.maxHeight = 'calc(var(--u)*170)';
      const done = () => { if (!w) { SAVE.S.party[id] = P; SAVE.S.fav = [...new Set(P.concat(SAVE.S.fav))].slice(0, 4); SAVE.save(); } hide(e); r(P); };
      const drawS = () => { sl.replaceChildren(...[0, 1, 2, 3].map(i => { const k = P[i]; return h('div', 'cell' + (k ? ' on' : ''), k ? monEl(SAVE.formOf(k), 46, { max: 1.5 }) : ''); })); [...g.children].forEach(c => c.classList.toggle('on', P.includes(c.dataset.k))); };
      for (const k of joined()) { const b = h('button', 'cell', h('div', 'cl', monEl(SAVE.formOf(k), 44, { max: 1 })), need.includes(k) ? h('small', '', '必要') : null); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', D.NAME[k]); b.addEventListener('focus', () => { msg.textContent = `${D.NAME[SAVE.formOf(k)]}　床：${D.FAM[k].move[0]}`; }); b.addEventListener('click', () => { if (P.includes(k)) { if (lock.includes(k)) { msg.textContent = 'このステージでは、' + D.NAME[k] + 'の力が 必要なんだ'; se('no', .6); return; } if (P.length > 1) P = P.filter(q => q !== k); } else if (P.length < 4) P.push(k); else { const j = P.map((q, i) => i).reverse().find(i => !lock.includes(P[i])); if (j == null) { msg.textContent = 'いまは 入れかえられないよ'; se('no', .6); return; } P[j] = k; } drawS(); }); g.append(b); }
      e.append(h('div', 'pn col', h('h2', '', 'つれていく なかま'), sl, g, msg, h('div', 'row', btn('決定', done, 'go')))); e.firstChild.style.width = 'min(94vw,calc(var(--u)*470))'; drawS(); show(e, { back: done });
    });
  }

  // ---- メニュー ----
  const TABS = [['mon', 'なかま'], ['zk', 'ずかん'], ['tr', 'たから'], ['ru', 'うわさ'], ['set', 'せってい'], ['data', 'データ']];
  function menu(tab, o = {}) {
    return new Promise(r => {
      const e = h('div', 'scr dim'), body = h('div', 'sc'), foot = h('p', 'sub'), tabs = h('div', 'tabs'), T = o.only ? TABS.filter(t => o.only.includes(t[0])) : Object.keys(SAVE.S.join).length ? TABS : TABS.filter(t => t[0] === tab), done = () => { hide(e); const m = stack[stack.length - 1]; if (m && m._sync) m._sync(); r(); };
      const go = k => { [...tabs.children].forEach(b => b.classList.toggle('on', b.dataset.k === k)); foot.textContent = ''; body.className = 'sc'; body.replaceChildren(); ({ mon: tMon, zk: tZk, tr: tTr, ru: tRu, set: tSet, data: tData })[k](body, foot, e); };
      for (const [k, n] of T) { const b = h('button', 'tab', n); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => go(k)); tabs.append(b); } tabs.append(btn('とじる', done, 'x bk')); e.append(h('div', 'pn win', tabs, body, foot)); show(e, { back: done }); go(tab); const f = tabs.querySelector('.on'); f && f.focus();
    });
  }
  let lastTalk = {};
  function tMon(b, foot) {
    const S = SAVE.S, L = joined(), list = h('div', 'grid sc'), big = h('div', 'big sc'); b.className = 'two'; b.append(list, big);
    const naviOn = !S.clear['5-B'] || S.end, all = naviOn && S.clear['0-1'] ? L.concat('navi') : L; if (!all.length) { big.append(h('p', 'sub', 'まだ だれもいない')); return; }
    const open = k => { [...list.children].forEach(c => c.classList.toggle('on', c.dataset.k === k)); const f = k === 'navi' ? 'navi' : SAVE.formOf(k), bal = h('div', 'bal'), stg = h('div', 'stg', bal, k === 'navi' ? spr('navi', 0, 2, { an: 1 }) : monEl(f, 88, { an: 1, max: 2 })); bal.hidden = true;
      const talk = () => { const T = k === 'navi' ? (S.end ? D.TALK.navi2.concat(D.TALK.navi) : D.TALK.navi) : D.TALK[f]; let i; do i = Math.floor(Math.random() * T.length); while (T.length > 1 && i === lastTalk[f]); lastTalk[f] = i; bal.textContent = T[i]; bal.hidden = false; const s = stg.querySelector('.sp'); s.set(k === 'navi' ? 5 : 3); s._f = 1; se(k === 'navi' ? 'talkn' : 'talkm', .7); };
      const F = D.FAM[k], act = h('div', 'row', btn('はなす', talk, 'go')); if (F) { act.append(btn('きせかえ', () => dress(k, () => open(k)))); if (F.forms.filter(q => S.forms[q]).length) act.append(btn('すがた', () => { const fs = [F.forms[0], ...F.forms.slice(1).filter(q => S.forms[q])]; S.form[k] = fs[(fs.indexOf(f) + 1) % fs.length]; SAVE.save(); open(k); redraw(); })); }
      big.replaceChildren(h('h2', '', D.NAME[f]), stg, F ? h('dl', 'mv', ...['床', '壁', '天井'].flatMap((n, i) => [h('dt', '', n), h('dd', '', F.move[i])])) : h('p', 'sub', '「マギモンアドベンチャー」の案内役'), act); };
    const redraw = () => { [...list.children].forEach(c => { const k = c.dataset.k; if (k !== 'navi') c.firstChild.replaceChildren(monEl(SAVE.formOf(k), 44, { max: 1 })); }); };
    for (const k of all) { const c = h('button', 'cell', h('div', 'cl', k === 'navi' ? spr('navi', 0, 1) : monEl(SAVE.formOf(k), 44, { max: 1 }))); c.type = 'button'; c.dataset.k = k; c.setAttribute('aria-label', D.NAME[k]); c.addEventListener('click', () => open(k)); c.addEventListener('focus', () => open(k)); list.append(c); } open(all[0]); if (!S.gear) foot.textContent = 'マギモンギアで育てた姿は、「データ」から つれてこられるよ';
  }
  function dress(fam, cb) {
    const S = SAVE.S, hs = Object.keys(D.ITEM).filter(k => k[0] === 'h' && S.item[k]); if (!hs.length) { pop([h('p', '', 'きせかえは、まだ 持っていないみたい。\n宝箱から 見つかるよ')]); return; }
    const e = h('div', 'scr dim'), done = () => { SAVE.save(); hide(e); cb(); }, g = h('div', 'grid sc'), pv = h('div', 'stg'), msg = h('p', 'sub', 'えらぶと つけられるよ'), drawP = () => pv.replaceChildren(monEl(SAVE.formOf(fam), 88, { an: 1, max: 2 })); g.style.maxHeight = 'calc(var(--u)*110)';
    for (const k of [null, ...hs]) { const c = h('button', 'cell' + ((S.hat[fam] || null) === k ? ' on' : ''), k ? item(k, 2.5) : h('span', 'sub', 'なし')); c.type = 'button'; c.setAttribute('aria-label', k ? D.ITEM[k][0] : 'なし'); c.addEventListener('focus', () => { msg.textContent = k ? `${D.ITEM[k][0]}　${D.ITEM[k][1]}` : 'はずす'; }); c.addEventListener('click', () => { if (k) S.hat[fam] = k; else delete S.hat[fam]; [...g.children].forEach(q => q.classList.toggle('on', q === c)); drawP(); }); g.append(c); }
    drawP(); e.append(h('div', 'pn col', h('h2', '', 'きせかえ'), pv, g, msg, h('div', 'row', btn('決定', done, 'go')))); e.firstChild.style.width = 'min(94vw,calc(var(--u)*430))'; show(e, { back: done });
  }
  const ZK = () => Object.keys(D.ZK); const seenZ = k => !!(SAVE.S.seen[k] || (D.formFam[k] && ((D.FAM[D.formFam[k]].forms[0] === k && SAVE.S.join[D.formFam[k]]) || SAVE.S.forms[k])) || (k === 'navi' && SAVE.S.talk.p_start));
  function tZk(b, foot) {
    const L = ZK(), n = L.filter(seenZ).length, list = h('div', 'grid sc'), big = h('div', 'big sc'); b.className = 'two'; b.append(list, big); foot.textContent = `出会った数 ${n}／${L.length}`;
    const open = k => { const s = seenZ(k); [...list.children].forEach(c => c.classList.toggle('on', c.dataset.k === k)); big.replaceChildren(h('h2', '', s ? D.NAME[k] : '？？？'), h('div', 'stg', s ? zkEl(k, 104) : h('span', 'sub', 'まだ 出会っていない')), h('p', '', s ? D.ZK[k] : '')); };
    for (const k of L) { const s = seenZ(k), c = h('button', 'cell' + (s ? '' : ' no'), h('div', 'cl', zkEl(k, 44))); c.type = 'button'; c.dataset.k = k; c.setAttribute('aria-label', s ? D.NAME[k] : 'まだ出会っていない'); c.addEventListener('click', () => open(k)); c.addEventListener('focus', () => open(k)); list.append(c); } open(L.find(seenZ) || L[0]);
  }
  function tTr(b, foot) {
    const L = Object.keys(D.ITEM).sort((a, c) => (a[0] === 't' ? 0 : 1) - (c[0] === 't' ? 0 : 1)), list = h('div', 'grid sc'), big = h('div', 'big sc'), O = SAVE.S.item; b.className = 'two'; b.append(list, big); foot.textContent = `持っている数 ${L.filter(k => O[k]).length}／${L.length}`;
    const open = k => { [...list.children].forEach(c => c.classList.toggle('on', c.dataset.k === k)); big.replaceChildren(h('h2', '', O[k] ? D.ITEM[k][0] : '？？？'), h('div', 'stg', O[k] ? item(k, 6) : h('span', 'sub', 'まだ 見つけていない')), h('p', '', O[k] ? D.ITEM[k][1] : ''), O[k] && k[0] === 'h' ? h('p', 'sub', 'きせかえ：マギモンに つけられる') : ''); };
    for (const k of L) { const c = h('button', 'cell' + (O[k] ? '' : ' no'), item(k, 2.5)); c.type = 'button'; c.dataset.k = k; c.setAttribute('aria-label', O[k] ? D.ITEM[k][0] : 'まだ見つけていない'); c.addEventListener('click', () => open(k)); c.addEventListener('focus', () => open(k)); list.append(c); } open(L.find(k => O[k]) || L[0]);
  }
  function tRu(b, foot) {
    const S = SAVE.S, L = D.RUMOR.filter(q => S.clear[q[0]] || S.join[ST[q[0]].joins]); const n = SAVE.shards(); b.append(h('div', 'list', h('h2', '', 'カサネの うわさ'), h('p', 'sub', 'きずなが いっぱいのとき、ふたつの陣を 重ねると……？'), ...(L.length ? L.map(q => h('p', '', (S.kas[q[1]] ? '✓ ' : '・ ') + q[2] + (S.kas[q[1]] ? `（${D.NAME[q[1]]}）` : ''))) : [h('p', '', 'まだ 何も 届いていない')]), h('h2', '', 'かけらの ごほうび'), ...D.PERK.map(p => h('p', n >= p[0] ? 'gd' : 'sub', `${p[0]}こ　${n >= p[0] ? p[2] : '？？？'}`)))); foot.textContent = `ほしのかけら ${n}`;
  }
  function tSet(b) {
    const o = SAVE.opt, S = SAVE.S, s = h('div', 'set'), up = () => { SAVE.saveOpt(); SND.vol(o.bgm, o.se); b.replaceChildren(); tSet(b); }, keep = i => () => { up(); const q = b.querySelectorAll('.bt')[i]; q && q.focus(); }; let bi = 0;
    const vol = (n, k) => { const i = bi; bi += 2; s.append(h('span', '', n), h('div', 'row', btn('－', () => { o[k] = Math.max(0, +(o[k] - .1).toFixed(1)); keep(i)(); }), h('span', '', String(Math.round(o[k] * 10)).padStart(2, '0')), btn('＋', () => { o[k] = Math.min(1, +(o[k] + .1).toFixed(1)); keep(i + 1)(); }))); };
    const pickR = (n, L, cur, f) => { s.append(h('span', '', n), h('div', 'row', ...L.map(([v, t]) => { const i = bi++; return btn(t, () => { f(v); keep(i)(); }, cur === v ? 'on' : ''); }))); };
    vol('音楽', 'bgm'); vol('効果音', 'se'); pickR('文字の速さ', [[.6, 'ゆっくり'], [1, 'ふつう'], [3, 'はやい']], o.spd, v => { o.spd = v; }); pickR('画面のゆれ', [[true, 'あり'], [false, 'なし']], o.shake, v => { o.shake = v; }); pickR('画面の光', [[true, 'あり'], [false, 'ひかえめ']], o.flash, v => { o.flash = v; });
    if (Object.keys(S.join).length) pickR('難しさ', [[0, 'やさしい'], [1, 'ふつう'], [2, 'むずかしい']], S.diff, v => { S.diff = v; SAVE.save(); GAME.setDiff(v); }); b.append(s);
  }
  function tData(b, foot, e) {
    const ta = h('textarea'); ta.placeholder = 'ここに コードを はりつけてね'; ta.setAttribute('aria-label', 'コード'); const local = SAVE.gearLocal(), fin = async r => { if (!r) { se('no', .7); foot.textContent = 'コードを 読めなかった。はじめから終わりまで コピーできているか、たしかめてみて'; return; } se('win', .8); await gearPop(r); if (r.t === 'adv') { const s = stack.find(q => q._home); while (s && top() !== s) hide(top()); s && s._home(); } else foot.textContent = '引き継ぎが できたよ'; };
    b.append(h('div', 'list', h('h2', '', 'バックアップ'), h('p', 'sub', '記録は、このブラウザの中に 残るよ。別の端末で遊ぶときや、念のためのときは、コードを 作っておこう。'), h('div', 'row', btn('コードを作る', async () => { const c = await SAVE.code(); ta.value = c; let ok = false; try { await navigator.clipboard.writeText(c); ok = true; } catch (x) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (y) {} } foot.textContent = ok ? 'コードを コピーしたよ。メモなどに 残しておいてね' : 'コードを 作ったよ。下の文字を ぜんぶ コピーしてね'; }), btn('コードを読みこむ', async () => { const v = ta.value; if (/MA[12]/i.test(v.normalize('NFKC')) && Object.keys(SAVE.S.join).length && !await pop([h('p', '', 'いまの記録は、コードの記録に 置きかわるよ')], [['やめる', 0], ['読みこむ', 1, 'go']])) return; fin(await SAVE.read(v)); }, 'go')), ta, h('h2', '', 'マギモンギアから つれてくる'), h('p', 'sub', 'マギモンギアの「セーブデータ」で作ったコードを 上にはると、育てたマギモンの姿、きせかえ、たからもの、ずかんを 引き継げる。マギモンギアの記録は、そのまま残るよ。'), local ? h('div', 'row', btn('この端末の ギアから 引き継ぐ', () => fin(SAVE.gear(local)))) : ''));
    if (!SAVE.ok) foot.textContent = 'このブラウザでは 記録を残せないみたい。終わる前に コードを作っておいてね';
  }
  const gearPop = r => r.t === 'adv' ? pop([h('h2', '', '記録を 読みこんだよ'), h('p', 'sub', 'タイトルから つづきを 始めよう')]) : pop([h('h2', '', 'マギモンギアと つながった！'), h('div', 'row', ...(r.got.length ? r.got : r.mon ? [r.mon] : []).slice(0, 4).map(k => monEl(k, 60, { an: 1, max: 2 }))), h('p', '', r.got.length ? r.got.map(k => D.NAME[k]).join('、') + 'が、異界でも 力を貸してくれる！' : r.mon ? D.NAME[r.mon] + 'が、異界で 待っているよ' : ''), h('p', 'sub', [r.items && `たからもの ${r.items}こ`, r.seen && `ずかん ${r.seen}体`].filter(Boolean).join('、') + (r.items || r.seen ? 'も いっしょに届いた' : ''))]);

  // ---- ステージ中のメニュー、結果 ----
  const KEYS = [['走る', '←→ か A・D'], ['ジャンプ', 'Z か スペース か K'], ['陣を投げる', 'X か J（押しつづけると、放すまで待つ）'], ['投げる向き', '↑↓ か W・S を押しながら'], ['マギモンを切り替え', 'Q・E か 1〜4'], ['メニュー', 'Esc'], ['ゲームパッド', 'スティック、下と左のボタン、L・R'], ['スマホ', '左でスティック。陣ボタンは引いた向きに投げる']];
  function pause(w) {
    return new Promise(r => { const e = h('div', 'scr dim'), go = v => { hide(e); r(v); }, L = h('div', 'col', btn('つづける', () => go('back'), 'go'), btn('なかまを 入れかえる', async () => { if (!w.party.length) { se('no'); return; } const P = await partyEdit(w.st.id, w); GAME.setParty(P); }), btn('チェックポイントから', () => go('retry')), btn('うわさと ずかん', () => menu('ru', { only: ['ru', 'zk'] })), btn('せってい', () => menu('set', { only: ['set'] })), btn('マップへ もどる', async () => { if (await pop([h('p', '', 'マップに もどる？\n集めたかけらは 残るよ')], [['やめる', 0], ['もどる', 1, 'go']])) go('map'); }, 'bk'));
      e.append(h('div', 'pn', h('div', 'row', L, h('div', 'col', h('h2', '', w.st.name), h('p', 'sub', `かけら ${SAVE.bits(SAVE.S.shard[w.st.id] || 0)}／${w.st.shards.length}　時間 ${tm(w.playT)}`), h('dl', 'keys', ...KEYS.flatMap(([a, b]) => [h('dt', '', a), h('dd', '', b)])))))); e.querySelector('.row').style.cssText = 'gap:calc(var(--u)*22);align-items:start;flex-wrap:nowrap'; if (!SAVE.S.clear['0-1']) L.lastChild.remove(); show(e, { back: () => go('back') }); });
  }
  function result(w, R) {
    return new Promise(r => { const s = w.stats, e = h('div', 'scr dim'), go = v => { hide(e); r(v); }, star = (on, i) => { const q = h('dd', 'st' + (on ? ' y' : ''), on ? '★' : '☆'); q.style.animationDelay = .3 + i * .22 + 's'; if (on) setTimeout(() => se('shard', .8, 1 + i * .12), 350 + i * 220); return q; }, n = SAVE.bits(SAVE.S.shard[w.st.id] || 0), rows = [];
      if (w.st.shards.length) rows.push(['ほしのかけら', `${n}／${w.st.shards.length}`, n === w.st.shards.length]); if (w.st.dev.some(d => d.k === 'chest')) rows.push(['宝箱', w.chest ? 'あけた' : 'まだ', !!w.chest]); rows.push(['受けた傷', s.hurt + s.fall ? `${s.hurt + s.fall}回` : 'なし', !(s.hurt + s.fall)]); rows.push(['タイム', tm(w.playT) + (R.rec ? '　新記録！' : ''), R.rec || null]);
      e.append(h('div', 'pn res', h('p', 'gd', w.st.name), h('h2', '', 'ステージクリア！'), h('dl', '', ...rows.flatMap(([a, b, c], i) => [h('dt', '', a), h('dd', '', b), c == null ? h('dd') : star(c, i)])), ...R.perk.map(p => h('p', 'gd', `かけら ${p[0]}こ達成！ ${p[2]}`)), h('div', 'row', btn(R.next || 'マップへ', () => go('map'), 'go'), btn('もう一度', () => go('again'))))); show(e, { back: () => go('map') }); });
  }
  window.UI = { preload, h, btn, spr, monEl, item, show, hide, top, key, hud, hint, toast, card, kcut, iris, load, loading: v => { $('ltxt').textContent = `読みこみ中 ${Math.round(v * 100)}%`; }, say, slides, still, credits, pop, itemPop, title, diff, map, menu, pause, result, partyEdit, party, unlocked, joined, seenZ, ZK, gearPop, tm, fit, reset() { hv = {}; }, get stack() { return stack; } };
  fit();
})();
