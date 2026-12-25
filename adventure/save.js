// セーブ、バックアップコード、マギモンギアからの引き継ぎ
(function (root) {
  const KEY = 'magimon-adv7-save', OLDKEY = 'magimon-adv-save', D = root.DATA, clone = o => JSON.parse(JSON.stringify(o));
  const blank = () => ({ v: 2, diff: 1, clear: {}, shard: {}, chest: {}, best: {}, medal: {}, join: {}, seen: {}, talk: {}, item: {}, form: {}, forms: {}, hat: {}, party: {}, fav: ['hino', 'fuka', 'kuro', 'aya'], perk: 0, kas: {}, mid: {}, moved: 0, time: 0, gear: 0, end: 0, last: 'S1', stat: { ko: 0, cast: 0, dead: 0, kas: 0 }, opt: null });
  const OPT = { bgm: .7, se: .8, shake: true, flash: true, spd: 1 };
  let S = blank(), opt = { ...OPT }, ok = true;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { ok = false; return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { ok = false; return false; } } };
  function merge(o) { const b = blank(); if (!o || typeof o !== 'object') return null; if (o.v === 1) return convert(o); if (o.v !== 2) return null; for (const k in b) { const t = b[k]; if (o[k] == null) continue; if (typeof t !== typeof o[k] || Array.isArray(t) !== Array.isArray(o[k])) continue; b[k] = t && typeof t === 'object' && !Array.isArray(t) ? { ...t, ...o[k] } : o[k]; } return b; }
  // 25ステージだったころの記録を、7ステージに合わせる。元の記録は、別の名前のまま残す
  const OLD = { S1: ['0-1'], S2: ['1-1', '1-2', '1-3', '1-B'], S3: ['2-1', '2-2', '2-3', '2-B'], S4: ['3-1', '3-2', '3-3', '3-B'], S5: ['4-1', '4-2', '4-3', '4-B'], S6: ['5-1', '5-2', '5-3', '5-B'], S7: ['6-1', '6-2', '6-B'], SX: ['X-1'] };
  const OLDN = { S1: 10, S2: 28, S3: 27, S4: 27, S5: 28, S6: 28, S7: 19 }, OLDPERK = [15, 35, 60, 85, 110, 135, 167], OLDTALK = { '1-1': 'pre_S2', '1-3': 's_tree', '2-1': 'pre_S3', '2-3': 's_mine', '3-1': 'pre_S4', '3-3': 's_deep', '4-1': 'pre_S5', '4-2': 's_cave', '4-3': 's_tower', '5-3': 's_light', '6-1': 'pre_S7', 'X-1': 'pre_SX' };
  const OLDCH = { h_ribbon: '0-1', t_shroom: '1-1', h_flower: '1-2', t_scroll: '1-3', t_vase: '2-1', h_cat: '2-2', t_lamp: '2-3', t_shell: '3-1', h_star: '3-2', h_top: '3-3', t_shard: '4-1', h_crown: '4-2', h_halo: '4-3', t_orb: '5-1', h_flame: '5-2', h_orbit: '5-3', h_horn: '6-1', h_witch: '6-2' };
  function convert(o) {
    const q = k => o[k] && typeof o[k] === 'object' ? o[k] : {}, m = merge({ ...clone(o), v: 2, clear: {}, shard: {}, chest: {}, best: {}, medal: {}, party: {}, mid: {}, talk: {}, last: 'S1' }), ST = root.STAGES;
    for (const k in OLD) { const L = OLD[k], b = L[L.length - 1]; if (q('clear')[b]) m.clear[k] = q('clear')[b]; if (L.includes(o.last)) m.last = k; if (!OLDN[k]) continue;
      const st = ST[k].build(), got = L.reduce((a, s) => a + bits(q('shard')[s] || 0), 0), n = Math.min(st.shards.length, Math.round(st.shards.length * got / OLDN[k])); if (n) m.shard[k] = 2 ** n - 1;
      let c = 0; st.dev.filter(d => d.k === 'chest').forEach((d, i) => { if (q('chest')[OLDCH[d.item]]) c |= 1 << i; }); if (c) m.chest[k] = c; }
    for (const k in q('talk')) { const s = k.replace(/^(pre|win)_/, ''); m.talk[k === 'win_X-1' ? 'win_SX' : OLDTALK[s] && k === 'pre_' + s ? OLDTALK[s] : k] = q('talk')[k]; }
    // もう もらったごほうびは、減らさない
    const sum = () => Object.values(m.shard).reduce((a, v) => a + bits(v), 0), old = Object.values(q('shard')).reduce((a, v) => a + bits(v), 0), goal = (D.PERK[OLDPERK.filter(p => old >= p).length - 1] || [0])[0];
    for (const k in OLDN) { const all = ST[k].build().shards.length; while (sum() < goal && bits(m.shard[k] || 0) < all) m.shard[k] = (m.shard[k] || 0) * 2 + 1; } m.perk = sum(); m.moved = m.clear.S1 ? 1 : 0; return m;
  }
  function load() { let o = null; try { o = JSON.parse(ls.get(KEY)); } catch (e) {} if (!o) { try { o = JSON.parse(ls.get(OLDKEY)); } catch (e) {} } let m = null; try { m = merge(o); } catch (e) { root.console && console.error(e); } let p = null; try { p = JSON.parse(ls.get(KEY + '-opt') || ls.get(OLDKEY + '-opt')); } catch (e) {} if (p) Object.assign(opt, p); if (m) { S = m; return true; } return false; }
  const save = () => ls.set(KEY, JSON.stringify(S)), saveOpt = () => ls.set(KEY + '-opt', JSON.stringify(opt));
  const has = () => !!(ls.get(KEY) || ls.get(OLDKEY));
  function reset(diff) { const o = S; S = blank(); S.diff = diff; if (o.gear && !Object.keys(o.join).length) for (const k of ['gear', 'form', 'forms', 'hat', 'item', 'seen']) S[k] = o[k]; api.S = S; save(); }   // 始める前にギアから引き継いだ分は残す

  // ---- コード ----
  const u8b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const b64u8 = b => { b = b.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  async function zip(data, inflate) { const cs = inflate ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(cs)).arrayBuffer()); }
  async function code() { const js = JSON.stringify(S), raw = new TextEncoder().encode(js); try { if (root.CompressionStream && root.DecompressionStream) { const c = 'MA2:' + u8b64(await zip(raw)); if (JSON.stringify(await unpack(c)) === js) return c; } } catch (e) {} return 'MA1:' + u8b64(raw); }
  const clean = v => { v = String(v || '').normalize('NFKC').replace(/[\u2014\u2015\u2500]/g, '--').replace(/[\u2013\u2010\u2011\u2212\u30fc]/g, '-'); const i = v.search(/M[AG][12]\s*:/i); if (i < 0) return ''; v = v.slice(i); return v.slice(0, 3).toUpperCase() + ':' + v.slice(v.indexOf(':') + 1).replace(/[^A-Za-z0-9+\/=_-]/g, ''); };
  async function unpack(v) { v = clean(v); if (!v) return null; const u = b64u8(v.slice(4)), t = v[2] === '2' ? await zip(u, 1) : u; return JSON.parse(new TextDecoder().decode(t)); }
  // どちらのゲームのコードでも読める。返り値 {t:'adv'|'gear', ...}
  async function read(v) { const c = clean(v); if (!c) return null; try { const o = await unpack(c); if (c[1] === 'A') { const m = merge(o); if (!m) return null; S = m; api.S = S; save(); return { t: 'adv' }; } return gear(o); } catch (e) { return null; } }
  function gear(o) {   // マギモンギアのセーブ。読むだけで、書きかえない
    const J = k => { try { return typeof o[k] === 'string' ? JSON.parse(o[k]) : null; } catch (e) { return null; } }, cur = J('magimon-gear-v1'), book = J('magimon-gear-book') || [], seen = J('magimon-gear-seen') || {}, it = J('magimon-gear-items'); if (!cur && !it && !Object.keys(seen).length && !(Array.isArray(book) && book.length)) return null;
    const got = []; let hat = 0, items = 0, sn = 0;
    const add = (q, main) => { if (!q || !D.formFam[q.mon]) return; const f = D.formFam[q.mon], i = D.FAM[f].forms.indexOf(q.mon); if (i > 0 && !S.forms[q.mon]) S.forms[q.mon] = 1; if (i > 0) got.push(q.mon); if (i > 0 && (main || !S.form[f])) S.form[f] = q.mon; if (q.hat && D.ITEM[q.hat]) { S.item[q.hat] = 1; if (main || !S.hat[f]) { S.hat[f] = q.hat; hat++; } } };
    if (Array.isArray(book)) book.forEach(b => add(b && { hat: b.st && b.st.hat, mon: b.m }, 0)); add(cur, 1);
    if (it && it.own) for (const k in it.own) if (D.ITEM[k] && !S.item[k]) { S.item[k] = 1; items++; }
    for (const k in seen) { const n = k.replace(/^e_/, ''); if (D.ZK[n] && !S.seen[n]) { S.seen[n] = 1; sn++; } }
    S.gear = 1; save(); return { t: 'gear', mon: cur && D.formFam[cur.mon] ? cur.mon : null, got: [...new Set(got)], items, seen: sn, hat };
  }
  function gearLocal() { const o = {}; let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('magimon-gear')) { o[k] = localStorage.getItem(k); n++; } } } catch (e) {} const J = k => { try { return JSON.parse(o['magimon-gear-' + k]); } catch (e) { return null; } }, c = J('v1'), b = J('book'), t = J('items'); return n && (c && c.mon || Array.isArray(b) && b.length || t && t.own && Object.keys(t.own).length) ? o : null; }   // 開いただけで何も育てていないギアは、すすめない

  // ---- 集計 ----
  const shards = () => Object.values(S.shard).reduce((a, m) => a + bits(m), 0), bits = m => { let n = 0; while (m) { n += m & 1; m = Math.floor(m / 2); } return n; };
  function perks() { const n = shards(), P = D.PERK.filter(p => n >= p[0]).map(p => p[1]); return { hp: P.filter(k => k === 'hp').length, bond: P.includes('all') ? 2 : P.includes('bond') ? 1.4 : 1, ring: P.includes('ring') ? 3 : 2, gap: P.includes('fast') ? .7 : 1 }; }
  const formOf = f => { const k = S.form[f]; return k && S.forms[k] ? k : D.FAM[f].forms[0]; }, tierOf = f => D.FAM[f].forms.indexOf(formOf(f)) + 1;
  const api = { S, opt, load, save, saveOpt, has, reset, code, read, gear, gearLocal, shards, bits, perks, formOf, tierOf, get ok() { return ok; } };
  load(); api.S = S; root.SAVE = api;
})(typeof window !== 'undefined' ? window : globalThis);
