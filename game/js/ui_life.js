// Screens for the life-sim layer: hangouts, gifts and shops, the bag and the step, odd jobs, the Crew board,
// the Level screen and the Wait button. Installed onto the UI class (ui.js calls install(UI)).
import * as G from './game.js';
import { D, S } from './game.js';
import * as uk from './uikit.js';
import * as SO from './social.js';
import { atWork } from './biz/own.js';
import * as JB from './jobs.js';
import * as LV from './levels.js';
import * as SPK from './speech.js';
import * as C from './clock.js';
import { W, say } from './words.js';
import * as MS from './milestones.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
// *stars* (hangouts) and (brackets) (gifts, jobs) are what happens, shown as narration, never in a bubble
export const isNarration = s => /^\s*(\*[^]*\*|\([^]*\))\s*$/.test(s);
const narr = s => String(s).replace(/^\s*[*(]\s*|\s*[*)]\s*$/g, '');
// a line can mix the two: "*A trucker leans over.* 'Breakfast for dinner?'" is a narration line, then a bubble.
// Stars split anywhere; brackets only at the start or end of a line (so "I (honestly) love it" stays speech).
export function parts(s) {
  s = String(s); const out = [];
  const push = (t, n) => { t = t.trim(); if (t) out.push({ t, n }); };
  let rest = s, m;
  while ((m = /\*([^*]+)\*/.exec(rest))) { push(rest.slice(0, m.index), false); push(m[1], true); rest = rest.slice(m.index + m[0].length); }
  push(rest, false);
  return out.flatMap(p => {
    if (p.n) return [p];
    const a = /^\(([^)]*)\)\s*(.*)$/.exec(p.t), b = /^(.*?)\s*\(([^)]*)\)$/.exec(p.t);
    if (a) return [{ t: a[1], n: true }, ...(a[2] ? [{ t: a[2], n: false }] : [])];
    if (b && b[1]) return [{ t: b[1], n: false }, { t: b[2], n: true }];
    return [p];
  }).filter(p => p.t);
}
const line = (s, who) => parts(s).map(p => p.n ? `<div class="narr">${esc(p.t)}</div>` : `<div class="bub${who === 'me' ? ' me' : ''}">${esc(p.t.replace(/^['"](.*)['"]$/, '$1'))}</div>`).join('');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const spoken = s => parts(s).filter(p => !p.n).map(p => p.t).join(' ');
const WHERE = { bench: 'the park bench', park: 'the park', diner: "Hal's Diner", bar: 'the bar', home: 'their place', street: 'around the block', van: 'the van' };
const TASTE_ICO = { love: '♥♥', like: '♥', ok: '·', dislike: '×', hate: '××' };
const TASTE_WORD = { love: 'loves it', like: 'likes it', ok: 'doesn\'t mind it', dislike: 'didn\'t like it', hate: 'hated it' };

// ---------------------------------------------------------------- faces from Mabel's town.png (Bob, Steve, Pete, the shop owners)
const TOWN = { img: null, json: null, p: null };
const TOWN_ID = { baek: 'hyunwoo' };
export function loadTown() {
  if (TOWN.p) return TOWN.p;
  TOWN.p = fetch('assets/sprites/town.json').then(r => r.json()).then(j => new Promise(res => { const i = new Image(); i.onload = () => { TOWN.img = i; TOWN.json = j; res(); }; i.onerror = () => res(); i.src = 'assets/sprites/town.png'; })).catch(() => {});
  return TOWN.p;
}
export function townPortrait(id, size) {
  const k = TOWN_ID[id] || id, f = TOWN.json && TOWN.json.frames[k + '_idle_0'];
  if (!f || !TOWN.img) return null;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#bfe0f2'; ctx.fillRect(0, 0, size, size);
  const s = Math.max(1, Math.floor(size / 12));                          // cropped like spritePortrait: head and shoulders
  ctx.drawImage(TOWN.img, f[0] + 5, f[1] + 7, 14, 14, Math.round((size - 14 * s) / 2), Math.round(size - 14 * s + s), 14 * s, 14 * s);
  return c;
}
// passers-by and crew on the map: an animation frame name, then draw it with the feet at (x, y)
export function townFrame(anim, t) {
  const a = TOWN.json && TOWN.json.anims[anim]; if (!a || !TOWN.img) return null;
  return a.frames[Math.floor(t * (a.fps || 4)) % a.frames.length];
}
export function drawTown(ctx, frame, x, y) {
  const r = TOWN.json.frames[frame]; if (!r) return;
  ctx.drawImage(TOWN.img, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3] + 1), r[2], r[3]);
}
export const hasTown = id => !!(TOWN.json && TOWN.json.frames[(TOWN_ID[id] || id) + '_idle_0']);

export function install(UI) {
  const P = UI.prototype;
  const basePortrait = P.portrait, baseBlink = P.portraitBlink;
  P.portrait = function (id, size = 56) { return (hasTown(id) && townPortrait(id, size)) || basePortrait.call(this, id, size); };
  P.portraitBlink = function (id, size) { return hasTown(id) ? null : baseBlink.call(this, id, size); };

  // ---------------------------------------------------------- a person from the map: hang out, give something, visit
  P.personSheet = function (t) {
    const st = S.tenants[t]; if (!st) return;
    const c = G.cast(t), l = G.lot(st.house);
    uk.sfx('flip', { vol: .6 });
    this.modal(`<div class="row" style="gap:8px"><span data-portrait="${t}"></span><div class="grow"><div class="name" style="font-size:var(--f3)">${esc(c.name)}</div>${this.heartsHtml(t)}
      <div class="sub">${esc(l ? l.address : '')}</div>${this.tenantStatus ? this.tenantStatus(t) : ''}</div></div>
      <div class="btns3"><button class="btn blue" id="psHang" ${SO.canHang(t) ? '' : 'disabled'}>${SO.canHang(t) ? 'Hang out' : atWork(t) ? 'At work' : 'Hung out'}</button><button class="btn pink" id="psGift">Give a gift</button><button class="btn teal" id="psVisit">Visit</button></div>
      <button class="btn small gray wide" id="mNo" style="margin-top:6px">Close</button>`);
    this.faces($('overlay'), 56, 52);
    $('mNo').onclick = () => this.closeModal();
    $('psHang').onclick = () => this.openHangouts(t);
    $('psGift').onclick = () => this.openGift(t);
    $('psVisit').onclick = () => { this.closeModal(); if (st.house) this.tapLot(G.lot(st.house)); };
  };

  // ---------------------------------------------------------- hangouts
  P.openHangouts = function (t) {
    const c = G.cast(t);
    if (!SO.canHang(t)) { uk.sfx('nope'); return this.toast(atWork(t) ? `${c.name} is at work.` : `You already hung out with ${c.name} today.`); }
    const list = SO.hangoutsFor(t), night = S.energy <= 0;
    const rows = list.map(x => {
      const k = SO.hangCost(x);
      const can = S.cash >= k.cash && (night || S.energy >= k.energy);
      return `<button class="lrow hang" data-h="${x.id}" ${can ? '' : 'disabled'} style="width:100%;text-align:left"><div class="grow"><div class="name">${esc(x.name)}</div><div class="sub">${esc(WHERE[x.where] || x.where)}${x.who === t ? ' · <b style="color:#c23a78">one of their favorites</b>' : ''}</div></div>
        <div class="cost">${night ? 'tomorrow −' + k.energy : k.energy}${uk.icon('bolt', 1)}${k.cash ? '<br>' + money(k.cash) : ''}</div></button>`;
    }).join('');
    this.modal(`<h2>Hang out with ${esc(c.name)}</h2><div class="sub">${night ? 'Only the bar and the diner are open. A late night costs you energy tomorrow.' : 'Spend a little time. About half a heart, more if it\'s their kind of thing.'}</div>
      <div class="hlist">${rows || `<div class="sub hand" style="padding:8px">${night ? 'Nothing open that suits them tonight.' : 'Nothing to do together right now.'}</div>`}</div>
      <button class="btn small gray wide" id="mNo" style="margin-top:6px">Not now</button>`);
    $('mNo').onclick = () => this.closeModal();
    uk.deal($('overlay'), '.hlist > *');
    $('overlay').querySelectorAll('[data-h]').forEach(b => b.onclick = () => {
      const r = SO.startHang(t, b.dataset.h);
      if (!r.ok) { uk.sfx('nope'); return this.toast(r.why, 'bad'); }
      this.playScene(r.scene);
    });
  };
  // the scene plays one line at a time; tap to hurry it along
  P.playScene = async function (sc) {
    const o = $('overlay'); o.className = ''; o.classList.remove('hidden');
    o.innerHTML = `<div class="modal scene"><div class="scenehead"><span data-portrait="${sc.who}"></span><div class="grow"><div class="name">${esc(sc.name)}</div><div class="sub">${esc(G.cast(sc.who).name)} · ${esc(WHERE[sc.where] || sc.where)}${sc.late ? ' · a late one' : ''}</div></div><span data-portrait="you"></span></div>
      <div class="chat sclines" id="scLines"></div><div class="replies" id="scReplies"></div></div>`;
    this.faces(o, 48, 44);
    const box = $('scLines'), rep = $('scReplies');
    let hurry = false; o.onpointerdown = e => { if (!e.target.closest('button')) hurry = true; };
    const add = async (s, who) => {
      const n0 = box.children.length; box.insertAdjacentHTML('beforeend', line(s, who));
      [...box.children].slice(n0).forEach(el => uk.enter(el, 'pop')); box.scrollTop = box.scrollHeight;
      if (who !== 'me' && spoken(s)) { G.emit('say', { who: sc.who, text: spoken(s), where: 'scene' }); uk.sfx('text', { vol: .35 }); }
      if (!hurry) await uk.pause(Math.min(4500, 650 + s.length * 30)); else await uk.pause(60);
    };
    const choose = beat => new Promise(res => {
      rep.innerHTML = `<span class="label">You say...</span>` + beat.replies.map((r, i) => `<button class="reply" data-r="${i}"><span class="n">${i + 1}</span>${esc(r.label)}</button>`).join('');
      uk.deal(rep, '.reply');
      rep.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { uk.bump(b); res(+b.dataset.r); });
    });
    for (const s of sc.open) await add(s);
    for (let bi = 0; bi < sc.beats.length; bi++) {
      hurry = false;
      for (const s of sc.beats[bi].say) await add(s);
      if (!sc.beats[bi].replies.length) continue;
      const ri = await choose(sc.beats[bi]);
      rep.innerHTML = '';
      const r = SO.hangReply(sc, bi, ri);
      await add(r.label, 'me');
      if (r.pts > 0) this.setMood(sc.who, 'happy', 8); else if (r.pts < 0) this.setMood(sc.who, 'grumpy', 8);
      for (const s of r.then) await add(s);
    }
    hurry = false;
    for (const s of sc.end) await add(s);
    const got = SO.endHang(sc);
    rep.innerHTML = `<div class="scend">${this.heartMove(sc.who, got, true)}<span class="big ${got < 0 ? 'bad' : ''}">${esc(got ? this.likes(sc.who, got) : G.cast(sc.who).name)}</span></div><button class="btn green wide" id="scDone">Done</button>`;
    uk.enter(rep.firstElementChild, 'pop');
    if (got > 0) { uk.sfx('level', { vol: .5 }); const r = rep.getBoundingClientRect(), a = this.app.getBoundingClientRect(); uk.confetti(this.fx, { n: 18, colors: ['#ec5d8c', '#ffd23f', '#fff'], at: [r.left - a.left + r.width / 2, r.top - a.top] }); }
    o.onpointerdown = null;
    $('scDone').onclick = () => { this.closeModal(); this.refresh(); };
  };

  // ---------------------------------------------------------- gifts, the bag, the shops
  P.openGift = function (t) {
    const c = G.cast(t), bag = SO.bagList();
    const known = (S.tenants[t].known || {});
    const rows = bag.map(i => `<div class="lrow"><div class="grow"><div class="name">${esc(i.name)}${i.n > 1 ? ' ×' + i.n : ''}</div><div class="sub">${known[i.id] ? `<b class="taste ${known[i.id]}">${TASTE_ICO[known[i.id]]}</b> ${esc(c.name)} ${TASTE_WORD[known[i.id]]}` : 'Who knows?'}</div></div>
      <button class="btn small pink" data-give="${i.id}">Give</button></div>`).join('');
    this.modal(`<h2>A gift for ${esc(c.name)}</h2><div class="sub">${S.tenants[t].giftDay === S.day ? 'You already gave them something today. A second one just confuses people.' : 'One gift a day counts. Watch their face.'}</div>
      <div class="hlist">${rows || `<div class="sub hand" style="padding:8px">${esc(W.bagEmpty)} ${esc(W.bagWhere)}</div>`}</div>
      <div class="btns"><button class="btn gray" id="mNo">Close</button>${bag.length ? '' : `<button class="btn gold" id="gShop">Go shopping</button>`}</div>`);
    $('mNo').onclick = () => this.closeModal();
    if ($('gShop')) $('gShop').onclick = () => this.openShop('baek');
    $('overlay').querySelectorAll('[data-give]').forEach(b => b.onclick = () => this.giveGift(t, b.dataset.give));
  };
  P.giveGift = function (t, id) {
    const it = SO.item(id) || { name: id };
    const r = SO.give(t, id);
    if (!r.ok) { uk.sfx('nope'); return this.toast(r.why, 'bad'); }
    const good = r.pts > 0, bad = r.pts < 0;
    this.setMood(t, good ? 'happy' : bad ? 'grumpy' : null, 12);
    this.modal(`<div class="row" style="gap:8px"><span data-portrait="${t}"></span><div class="grow"><div class="name">${esc(G.cast(t).name)}</div>${this.heartsHtml(t)}<div class="sub">You gave: ${esc(it.name)}</div></div></div>
      <div class="chat" id="gLines"></div><div class="scend">${this.heartMove(t, r.pts, true)}<span class="big ${bad ? 'bad' : ''}">${r.pts ? esc(this.likes(t, r.pts)) : r.how === 'again' ? 'No ♥ (twice in a day)' : ''}</span></div>
      <button class="btn green wide" id="mNo">Done</button>`);
    this.faces($('overlay'), 56, 52);
    const box = $('gLines');
    r.lines.forEach((s, i) => setTimeout(() => { const n0 = box.children.length; box.insertAdjacentHTML('beforeend', line(s)); [...box.children].slice(n0).forEach(el => uk.enter(el, 'pop')); if (spoken(s)) G.emit('say', { who: t, text: spoken(s), where: 'gift' }); }, i * (uk.still() ? 0 : 900)));
    uk.sfx(good ? 'pop' : bad ? 'wah' : 'tap'); if (good && r.how === 'love') uk.confetti(this.fx, { n: 20, colors: ['#ec5d8c', '#fff'] });
    $('mNo').onclick = () => { this.closeModal(); this.refresh(); };
    if (this.house && this.screen === 'house') { const p = this.house.people.find(q => q.id === t); const sp = r.lines.map(spoken).find(Boolean); if (p && sp) this.house.say(p, sp); }
  };
  P.openShop = function (k) {
    const sh = SO.SHOPS[k];
    if (!SO.shopOpen(k)) { uk.sfx('nope'); return this.toast(`${sh.name} opens at Level 2.`, '', 'lock'); }
    const sc = R_score(), pool = SPK.townLines(sh.who).concat(SPK.townLines(sh.who + '_weather')).concat(sc >= 20 ? SPK.townLines(sh.who + '_good') : sc <= -20 ? SPK.townLines(sh.who + '_bad') : []);
    const hello = pool.length ? SPK.fill(pool[Math.floor(Math.random() * pool.length)]) : 'Look around. Don\'t lick anything.';
    const rows = SO.stock(k).map(i => `<div class="lrow"><div class="grow"><div class="name">${esc(i.name)}${S.bag[i.id] ? ` <span class="sub">(${S.bag[i.id]} in your bag)</span>` : ''}</div><div class="sub">${esc(i.line || '')}</div></div>
      <button class="btn small gold" data-buy="${i.id}" ${S.cash >= SO.costOf(i, k) ? '' : 'disabled'}>${money(SO.costOf(i, k))}</button></div>`).join('');
    const other = k === 'baek' ? 'vinny' : 'baek';
    this.modal(`<div class="row" style="gap:8px"><span data-portrait="${sh.who}"></span><div class="grow"><div class="name" style="font-size:var(--f3)">${esc(sh.name)}</div><div class="bub">${esc(hello)}</div></div></div>
      ${SO.halfOff(k) ? `<div class="sub" id="shHalf">Half price for you. It's your store.</div>` : ''}<div class="hlist">${rows}</div>
      <div class="btns"><button class="btn gray" id="mNo">Leave</button><button class="btn purple" id="shOther">${esc(SO.SHOPS[other].name)}${SO.shopOpen(other) ? '' : ' ' + uk.icon('lock', 1)}</button></div>`);
    this.faces($('overlay'), 56, 52);
    G.emit('say', { who: sh.who, text: hello, where: 'shop' });
    $('mNo').onclick = () => { this.closeModal(); this.refresh(); };
    $('shOther').onclick = () => this.openShop(other);
    $('overlay').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const r = SO.buyItem(b.dataset.buy, k);
      if (!r.ok) { uk.sfx('nope'); return this.toast(r.why, 'bad'); }
      uk.sfx('coin'); uk.bump(b); this.toast(`In your bag: ${SO.item(b.dataset.buy).name}`, 'good');
      this.openShop(k);
    });
  };
  P.openBag = function () {
    const bag = SO.bagList(), keeps = Object.keys(S.keeps || {});
    this.modal(`<h2>Your bag</h2><div class="hlist">${bag.map(i => `<div class="lrow"><div class="grow"><div class="name">${esc(i.name)}${i.n > 1 ? ' ×' + i.n : ''}</div><div class="sub">${esc(i.line || '')}</div></div></div>`).join('') || `<div class="sub hand" style="padding:8px">${esc(W.bagEmpty)}</div>`}</div>
      ${keeps.length ? `<div class="name" style="margin-top:6px">Keepsakes</div><div class="sub">${keeps.map(k => esc(k) + (S.keeps[k] > 1 ? ' ×' + S.keeps[k] : '')).join(' · ')}</div>` : ''}
      <div class="sub" style="margin-top:6px">${esc(W.bagWhere)} Give gifts from a tenant's card.</div>
      <div class="btns"><button class="btn gray" id="mNo">Close</button><button class="btn gold" id="bShop">Baek's</button><button class="btn purple" id="bPawn">Vinny's${SO.shopOpen('vinny') ? '' : ' ' + uk.icon('lock', 1)}</button></div>`);
    $('mNo').onclick = () => this.closeModal();
    $('bShop').onclick = () => this.openShop('baek');
    $('bPawn').onclick = () => this.openShop('vinny');
  };
  P.openStep = function () {
    if (!S.step.length) return this.toast(W.stepNone);
    const list = S.step.slice();
    this.modal(`<h2>On your step</h2>${list.map(g => `<div class="card warm"><div class="row" style="gap:8px">${g.who ? `<span data-portrait="${g.who}"></span>` : '<span class="is is-heart"></span>'}<div class="grow"><div class="name">${esc(SO.item(g.item) ? SO.item(g.item).name : g.item)}</div>
      <div class="note">${esc(g.line)}</div>${g.energy ? `<div class="sub">+${g.energy}${uk.icon('bolt', 1)} when you take it</div>` : ''}</div></div></div>`).join('')}
      <button class="btn green wide" id="stTake">Take ${list.length > 1 ? 'them' : 'it'} inside</button>`);
    this.faces($('overlay'), 48, 44);
    uk.deal($('overlay'), '.card');
    $('stTake').onclick = () => {
      const r = SO.takeStep(); this.closeModal();
      uk.sfx('pop'); uk.confetti(this.fx, { n: 14, colors: ['#ec5d8c', '#ffd23f'] });
      this.toast(r.energy ? `Taken inside. +${r.energy} energy.` : 'Taken inside. Somebody likes you.', 'good', 'heart');
      this.refresh(); if (this.screen === 'me') this.renderMe();
    };
  };

  // ---------------------------------------------------------- odd jobs
  P.openJob = async function (id) {
    const j = JB.job(id); if (!j) return;
    const r = JB.start(id);
    if (!r.ok) { uk.sfx('nope'); return this.toast(r.why, 'bad'); }
    this.refresh();
    const o = $('overlay'); o.className = ''; o.classList.remove('hidden');
    o.innerHTML = `<div class="modal scene"><div class="scenehead"><span class="is is-pin"></span><div class="grow"><div class="name">${esc(j.name)}</div><div class="sub">Want ad · pays ${money(j.pays[0])} to ${money(j.pays[1])}</div></div></div><div class="chat sclines" id="scLines"></div><div class="replies" id="scReplies"></div></div>`;
    const box = $('scLines'), rep = $('scReplies');
    const add = async s => { const n0 = box.children.length; box.insertAdjacentHTML('beforeend', line(s)); [...box.children].slice(n0).forEach(el => uk.enter(el, 'pop')); box.scrollTop = box.scrollHeight; await uk.pause(Math.min(4000, 500 + s.length * 26)); };
    for (const s of r.say) await add(s);
    rep.innerHTML = `<span class="label">You...</span>` + r.replies.map((x, i) => `<button class="reply" data-r="${i}"><span class="n">${i + 1}</span>${esc(x.label)} <span class="odds">${Math.round((x.odds == null ? 1 : x.odds) * 100)}%</span></button>`).join('');
    uk.deal(rep, '.reply');
    const ri = await new Promise(res => rep.querySelectorAll('[data-r]').forEach(b => b.onclick = () => res(+b.dataset.r)));
    rep.innerHTML = '';
    box.insertAdjacentHTML('beforeend', line(r.replies[ri].label, 'me'));
    const out = JB.finish(id, ri);
    for (const s of out.say) await add(s);
    rep.innerHTML = `<div class="scend"><span class="big ${out.win ? '' : 'meh'}">${out.win ? 'It worked!' : 'Well...'} +${money(out.cash)}</span></div><button class="btn green wide" id="scDone">Done</button>`;
    uk.enter(rep.firstElementChild, 'pop'); uk.sfx(out.win ? 'coin' : 'wah', { vol: .6 });
    $('scDone').onclick = () => { this.closeModal(); this.refresh(); };
  };
  P.jobsHtml = function () {
    const night = S.energy <= 0, list = JB.today();
    if (!list.length) return `<div class="sticky note">${esc(W.jobsNone)}</div>`;
    return list.map((j, i) => {
      const st = j.state, can = !night && (st === 'started' || (!st && S.energy >= (j.energy || 1)));
      return `<div class="ad wantad" style="--r:${[-1.5, 1, -0.5][i % 3]}deg"><span class="is is-pin pinx"></span><div class="name">${esc(j.name)}</div><div class="sub">${esc((j.say || [''])[0])}</div>
        <div class="row"><span class="grow sub">Pays ${money(j.pays[0])}–${money(j.pays[1])} · ${j.energy || 1}${uk.icon('bolt', 1)}</span>
        ${st === 'won' || st === 'lost' ? `<span class="tag ${st === 'won' ? 'good' : 'warn'}">Done</span>` : `<button class="btn small green" data-job="${j.id}" ${can ? '' : 'disabled'}>${st === 'started' ? 'Finish it' : night ? 'Tomorrow' : 'Take it'}</button>`}</div></div>`;
    }).join('') + (night ? `<div class="sticky note">${esc(W.jobsNight)}</div>` : '');
  };

  // ---------------------------------------------------------- the Crew board: every broken thing, and who you send
  // The big choice (Basil 12-24, Kelly's picture): "Fix it yourself" or "Send somebody", then who. diyOf: what doing it yourself costs, and how it goes
  // (ui_fix.js changes it for the repairs that are a game)
  P.diyOf = function (p) { return G.canDIY(p) ? { ok: true, cost: `${money(G.partsCost(p))} + ${G.problemCost(p, 'diy')}⚡`, sub: `now · ${Math.round(G.fixOdds(p, 'diy') * 100)}%` } : { ok: false, sub: 'too far gone' }; };
  P.worseLine = function (p) { const w = G.worsensIn(p); return p.stage >= 3 ? 'A disaster. It costs you every day.' : w === 1 ? 'Gets worse tomorrow!' : `Gets worse in ${w} days.`; };
  P.fixButtons = function (p) {
    const me = this.diyOf(p);
    return `<div class="cl-two"><button class="btn green" ${me.ok ? `data-fix="${p.id}:diy"` : 'disabled'}>Fix it yourself</button><button class="btn plain" data-send="${p.id}">Send somebody</button></div>
      <div class="sub cl-cost">Yourself: ${esc([me.cost, me.sub].filter(Boolean).join(' · ')).replace('⚡', uk.icon('bolt', 1))}</div>`;
  };
  // the two choices' taps, on the house menu and the Crew board
  P.fixWire = function (el, after) {
    el.querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { const [pid, how] = b.dataset.fix.split(':'); this.doFix(pid, how, after); });
    el.querySelectorAll('[data-send]').forEach(b => b.onclick = () => { uk.sfx('pop'); this.openSend(b.dataset.send, after); });
  };
  P.openSend = function (pid, after) {
    const p = S.problems.find(x => x.id === pid); if (!p) return; const def = D.game.problems[p.type];
    const rows = ['cheap', 'pro', 'pete'].map(how => {
      const open = G.crewOpen(how), who = { cheap: 'bob', pro: 'steve', pete: 'pete' }[how];
      return `<button class="cl-row" ${open ? `data-fix="${p.id}:${how}"` : 'disabled'}><span data-portrait="${who}"></span><span class="t"><span class="name">${G.CREW[how].name}</span><span class="sub">${open ? cap(how === 'cheap' ? `today · ${Math.round(G.fixOdds(p, how) * 100)}%` : `${G.CREW[how].when} · 100%`) : uk.icon('lock', 1) + 'Level 2'}</span></span>${open ? `<span class="price">${money(G.problemCost(p, how))}</span><span class="go">&#9654;</span>` : ''}</button>`;
    }).join('');
    this.modal(`<h2>Send somebody</h2><div class="sub">${esc(def.title)} · ${esc(G.lot(p.house).address)}</div>${G.tenantsIn(p.house).some(G.realOf) ? '' : `<div class="sub" style="color:#5b5266">"${esc(def.quote)}"</div>`}
      <div class="cl-paper">${rows}</div><button class="btn gray wide" id="mNo">Not now</button>`);
    this.faces($('overlay'), 40, 40);
    $('mNo').onclick = () => this.closeModal();
    $('overlay').querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { const how = b.dataset.fix.split(':')[1]; if (S.cash >= G.problemCost(p, how)) this.closeModal(); this.doFix(pid, how, after); });
  };
  P.doFix = function (pid, how, after) {
    const p = S.problems.find(x => x.id === pid); if (!p) return;
    const r = G.fix(p, how);
    if (!r.ok) { uk.sfx('nope'); return this.toast(r.why, 'bad'); }
    this.toast(r.text, r.botched ? 'bad' : 'good', how === 'diy' ? 'bolt' : null);
    if (!r.botched) uk.sfx(how === 'diy' ? 'pop' : 'coin');
    if (r.thanks && this.house && this.screen === 'house') { const q = this.house.people.find(z => z.id === r.thanks.who); if (q) setTimeout(() => this.house.say(q, r.thanks.text), 900); }
    if (after) after();
  };
  P.renderCrew = function () {
    const tab = this.crewTab || 'broken';
    const probs = S.problems.filter(p => G.owned(p.house)).sort((a, b) => !!a.fixAt - !!b.fixAt || b.stage - a.stage || (G.worsensIn(a) || 9) - (G.worsensIn(b) || 9));
    const open = probs.filter(p => !p.fixAt).length;
    const jobs = JB.today(), jobsLeft = jobs.filter(j => !j.state || j.state === 'started').length;
    const onJob = who => probs.filter(p => p.fixAt && p.crew === who).map(p => `${D.game.problems[p.type].title} at ${G.lot(p.house).address}`);
    const crew = [['bob', "BOB'S FIX-IT", W.crewBob, '#f2913a', []], ['steve', 'STEVE · REPAIRS', W.crewSteve, '#3d8fe0', onJob('Steve')], ['pete', 'PETE THE PRO', G.crewOpen('pete') ? W.crewPete : W.crewLockedPete, G.crewOpen('pete') ? '#8d5ad6' : '#b9b7c0', onJob('Pete')]];
    let h = `<div class="ptabs crewtabs"><button class="${tab === 'broken' ? 'on' : ''}" data-ct="broken">${esc(W.crewBroken(open))}</button><button class="${tab === 'jobs' ? 'on' : ''}" data-ct="jobs">${esc(W.crewJobs(jobsLeft))}</button></div>`;
    if (tab === 'jobs') h += this.jobsHtml();
    else {
      h += `<div class="crewrow">${crew.map(([id, n, d, c, job], i) => `<div class="bcard mini ${id === 'pete' && !G.crewOpen('pete') ? 'locked' : ''}" style="--r:${[-2, 1.5, -1][i]}deg"><span class="is is-pin pinx"></span>
        <div class="row" style="gap:6px"><span data-portrait="${id}"></span><div class="grow"><div class="logo">${n}</div></div></div><div class="stripe" style="background:${c}"></div><div class="tagline">${esc(d)}</div>
        ${job.length ? `<div class="sticky">On the job: ${esc(job.join(', '))}</div>` : id === 'pete' && !G.crewOpen('pete') ? '' : `<div class="sub" style="color:#2f7f3a">${esc(W.crewAvailable)}</div>`}</div>`).join('')}</div>`;
      if (!probs.length) h += `<div class="sticky note">${esc(say('crewNothing'))}</div>`;
      for (const p of probs) {
        const def = D.game.problems[p.type], l = G.lot(p.house), w = G.worsensIn(p);
        h += `<div class="card problem crewjob"><div class="row"><span class="grow"><span class="name" style="color:#c0362f">${esc(def.title)}</span><br><span class="sub">${esc(l.address)}${G.tenantsIn(p.house).length ? ' · ' + esc(G.names(G.tenantsIn(p.house))) : ''}</span></span>
          <span class="stage-dots">${'●'.repeat(p.stage)}${'○'.repeat(3 - p.stage)}</span></div>
          <div class="sub ${w === 1 ? 'warnline' : ''}">${p.fixAt ? `${p.crew || 'Steve'} comes ${p.fixAt - S.day <= 1 ? 'tomorrow' : 'in ' + (p.fixAt - S.day) + ' days'}.` : this.worseLine(p)}</div>
          ${p.fixAt ? '' : this.fixButtons(p)}<button class="btn small plain" data-go="${p.house}" style="margin-top:4px">Go there &#9654;</button></div>`;
      }
    }
    this.putObj(`<div class="obj cork"><div class="scroll">${h}</div></div>`);
    const el = $('listPanel');
    this.faces(el, 40, 36);
    el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { if (this.crewTab === b.dataset.ct) return; this.crewTab = b.dataset.ct; this.enterKind = 'scroll-' + (b.dataset.ct === 'jobs' ? 'right' : 'left'); uk.sfx('flip', { vol: .5 }); this.renderCrew(); });
    this.fixWire(el, () => this.renderCrew());
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { this.tab('map'); this.map.focus(b.dataset.go, 4); setTimeout(() => this.openHouse(b.dataset.go), 380); });
    el.querySelectorAll('[data-job]').forEach(b => b.onclick = () => this.openJob(b.dataset.job));
  };

  // ---------------------------------------------------------- the Level screen
  // on the license (ui.js renderMe): the level, its bar and the next thing it opens. The rest is a tap away, in the level list
  P.levelCard = function (named) {
    const pr = LV.progress(), t = `Level ${pr.level}${W.levelNames[pr.level] ? ' · ' + esc(W.levelNames[pr.level]) : ''}`, nx = pr.next && pr.next.length ? pr.next[0][1] : '';
    return `<div class="${named ? 'sub lvname' : 'name'}">${t}</div><div class="xpbar"><i style="width:${Math.round(pr.into * 100)}%"></i></div><div class="sub">${pr.next ? esc(nx ? 'Next up: ' + nx : W.levelNext(pr.level + 1, Math.ceil(pr.need))) : esc(W.levelMax)} <span class="go">&#9654;</span></div>`;
  };
  P.openLevels = function () {
    const pr = LV.progress(), L = pr.level;
    const rows = [];
    for (let l = 1; l <= LV.MAX; l++) {
      const u = l === 1 ? [['', 'Grandma\'s basement, Bob, Steve, Dogwood Street, Baek\'s Corner Mart']] : LV.UNLOCKS[l] || [];
      rows.push(`<div class="lvrow ${l <= L ? 'done' : l === L + 1 ? 'next' : 'later'}"><span class="lvn">${l <= L ? '✓' : l}</span><div class="grow"><div class="name">${W.levelNames[l] ? l + '. ' + esc(W.levelNames[l]) : 'Level ' + l}${l > 1 ? ` <span class="sub">${LV.XP_AT[l]} XP</span>` : ''}</div><div class="sub">${esc(u.map(x => x[1]).join(' · '))}</div></div></div>`);
    }
    const log = S.xpLog || {};
    const src = Object.keys(log).sort((a, b) => log[b] - log[a]).map(k => `${esc(k)} ${Math.round(log[k])}`).join(' · ');
    this.modal(`<h2>Level ${L}${W.levelNames[L] ? ' · ' + esc(W.levelNames[L]) : ''}</h2><div class="xpbar big"><i style="width:${Math.round(pr.into * 100)}%"></i></div>
      <div class="sub">${Math.floor(pr.xp)} XP${pr.next ? ' · ' + esc(W.levelNext(L + 1, Math.ceil(pr.need))) : ''}</div>
      ${MS.worthHtml()}
      <div class="sub">XP comes from rent you collect, fixes, new hearts, leases signed, houses sold for a profit, hangouts, odd jobs and shifts at Hal's.</div>
      <div class="lvlist">${rows.join('')}</div>${src ? `<div class="sub" style="margin-top:4px">So far: ${src}</div>` : ''}
      ${MS.pagesHtml()}
      <button class="btn gray wide" id="mNo" style="margin-top:6px">Close</button>`);
    uk.deal($('overlay'), '.lvlist > *');
    const nx = $('overlay').querySelector('.lvrow.next'); if (nx) setTimeout(() => nx.scrollIntoView({ block: 'center' }), 50);
    MS.bindPages(this, $('overlay'));                  // (Fern: net worth and the front pages you have, js/milestones.js)
    $('mNo').onclick = () => this.closeModal();
  };

  // ---------------------------------------------------------- Wait a while
  P.waitAWhile = function () {
    const a = C.clockText(G.hour());
    const r = G.waitAWhile();
    if (!r.ok) { uk.sfx('nope'); return this.toast(r.why); }
    uk.sfx('tick'); uk.bump($('chipEnergy'));
    this.toast(say('waitDone').replace('{a}', a).replace('{b}', C.clockText(G.hour())), '', 'sun');
    this.refresh();
  };
}
const R_score = () => (S.rep && S.rep.score) || 0;
